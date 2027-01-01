import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import { HttpProviderPort, MultiProviderAiRouter } from "@uinst/ai-router";
import {
  createControlPlaneServer,
  generateEd25519KeyPair,
  signPasetoV4Public,
  verifyPasetoV4Public,
} from "../src/server.mjs";

test("PASETO v4.public enforces Ed25519 signatures, TTL <= 15m, and expired fail-closed Local BYOK fallback", () => {
  const kp = generateEd25519KeyPair();
  assert.throws(() => signPasetoV4Public({ tenant_id: "t1" }, kp.privateKey, { ttlSeconds: 901 }), /TTL must be within/);

  const tok = signPasetoV4Public({ tenant_id: "t1", plan: "pro" }, kp.privateKey, { ttlSeconds: 600, nowSec: 1000 });
  assert.ok(tok.startsWith("v4.public."));
  assert.equal(verifyPasetoV4Public(tok, kp.publicKey, { nowSec: 1200 }).valid, true);

  const expired = verifyPasetoV4Public(tok, kp.publicKey, { nowSec: 1601 });
  assert.equal(expired.valid, false);
  assert.equal(expired.fallbackMode, "local_t0_t1_byok");
  assert.equal(expired.reason, "entitlement_token_expired");
});

test("Control Plane serves /healthz, /readyz, /v1/entitlements, /v1/ingest, /v1/route, /v1/kill-switch with RFC 9457 & idempotency", async () => {
  const mockModel = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "fixed" } }], usage: { prompt_tokens: 10, completion_tokens: 4 } }));
  });
  await new Promise((r) => mockModel.listen(0, "127.0.0.1", r));

  const aiRouter = new MultiProviderAiRouter({
    catalog: [{
      provider: "vllm",
      modelId: "catalog-local-1",
      protocol: "vllm",
      baseUrl: `http://127.0.0.1:${mockModel.address().port}`,
      regions: ["us-east"],
      qualityScore: 0.9,
      estCostMicroUsd: 1_500,
      p95LatencyMs: 120,
    }],
    providerPort: new HttpProviderPort(),
  });

  const cp = createControlPlaneServer({ aiRouter });
  await new Promise((r) => cp.server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${cp.server.address().port}`;
  const token = signPasetoV4Public(
    { tenant_id: "t-cp", org_id: "o-cp", home_region: "us-east", capabilities: ["dev_daemon", "admin:kill_switch"] },
    cp.keyPair.privateKey
  );

  try {
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    assert.equal((await fetch(`${base}/readyz`)).status, 200);

    // Missing auth returns RFC 9457 Problem Details (401).
    const unauth = await fetch(`${base}/v1/entitlements`);
    assert.equal(unauth.status, 401);
    assert.equal(unauth.headers.get("content-type"), "application/problem+json");

    // Valid PASETO token returns entitlements.
    const ent = await (await fetch(`${base}/v1/entitlements`, { headers: { Authorization: `Bearer ${token}` } })).json();
    assert.equal(ent.tenant_id, "t-cp");

    // Missing Idempotency-Key rejected with 400 Problem Details.
    const noIdem = await fetch(`${base}/v1/ingest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ payload: "hello" }),
    });
    assert.equal(noIdem.status, 400);

    // Route with Idempotency-Key succeeds, records usage & JCS audit, and replays idempotently.
    const routeHeaders = { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": "rk-1" };
    const r1 = await (await fetch(`${base}/v1/route`, { method: "POST", headers: routeHeaders, body: JSON.stringify({ user_prompt: "fix" }) })).json();
    const r2 = await (await fetch(`${base}/v1/route`, { method: "POST", headers: routeHeaders, body: JSON.stringify({ user_prompt: "fix" }) })).json();
    assert.equal(r1.text, "fixed");
    assert.equal(r2.idempotent_replay, true);
    assert.equal(cp.usageMeter.summarizeTenant("t-cp").eventCount, 1);
    assert.equal(cp.auditLedger.verifyTenantChain("t-cp"), true);

    // Global Kill Switch blocks subsequent T1 routes immediately.
    await fetch(`${base}/v1/kill-switch`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ active: true, reason: "drill" }),
    });
    const blocked = await fetch(`${base}/v1/route`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": "rk-2" },
      body: JSON.stringify({ user_prompt: "fix2" }),
    });
    assert.equal(blocked.status, 403);
  } finally {
    await new Promise((r) => cp.server.close(r));
    await new Promise((r) => mockModel.close(r));
  }
});
