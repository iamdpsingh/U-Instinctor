import http from "node:http";
import { randomUUID } from "node:crypto";

import { MultiProviderAiRouter } from "@uinst/ai-router";
import { CloudAuditLedger } from "@uinst/audit-ledger";
import { JetStreamEventBus } from "@uinst/event-bus";
import { redactText } from "@uinst/native-core";
import { CloudPolicyEngine } from "@uinst/policy-engine";
import { CardinalityGuardedMetrics } from "@uinst/telemetry";

import { UsageMeter } from "./metering.mjs";
import { generateEd25519KeyPair, MAX_TTL_SECONDS, signPasetoV4Public, verifyPasetoV4Public } from "./paseto-v4.mjs";
import { IdempotencyStore, problemDetails } from "./problem-details.mjs";

export {
  generateEd25519KeyPair,
  IdempotencyStore,
  MAX_TTL_SECONDS,
  problemDetails,
  signPasetoV4Public,
  UsageMeter,
  verifyPasetoV4Public,
};

function sendJson(res, status, body, contentType = "application/json") {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": contentType, "Content-Length": String(Buffer.byteLength(payload)) });
  res.end(payload);
}

function sendProblem(res, opts) {
  sendJson(res, opts.status, problemDetails(opts), "application/problem+json");
}

function readJsonBody(req, maxBytes = 262_144) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      raw += chunk;
      if (Buffer.byteLength(raw) > maxBytes) {
        reject(new Error("payload_too_large"));
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", reject);
  });
}

/**
 * Creates the U-Instinctor Control Plane HTTP server exposing:
 *   GET /healthz | GET /readyz | GET /v1/entitlements
 *   POST /v1/ingest | POST /v1/route | POST /v1/kill-switch
 */
export function createControlPlaneServer({
  keyPair = generateEd25519KeyPair(),
  policyEngine = new CloudPolicyEngine(),
  aiRouter = new MultiProviderAiRouter(),
  eventBus = new JetStreamEventBus(),
  auditLedger = new CloudAuditLedger(),
  metrics = new CardinalityGuardedMetrics(),
  usageMeter = new UsageMeter(),
  idempotencyStore = new IdempotencyStore(),
} = {}) {
  function authenticate(req, res, pathname) {
    const auth = req.headers.authorization ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    const verified = verifyPasetoV4Public(token, keyPair.publicKey);
    if (!verified.valid) {
      sendProblem(res, {
        status: 401,
        title: "Unauthorized",
        detail: `${verified.reason}; fallback=${verified.fallbackMode}`,
        instance: pathname,
      });
      return null;
    }
    return verified.claims;
  }

  function requireIdempotencyKey(req, res, claims, pathname) {
    const key = String(req.headers["idempotency-key"] ?? "").trim();
    if (!key) {
      sendProblem(res, { status: 400, title: "Missing Idempotency-Key", detail: "Idempotency-Key header is required", instance: pathname });
      return null;
    }
    return `${claims.tenant_id}:${pathname}:${key}`;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    const method = req.method ?? "GET";

    if (method === "GET" && pathname === "/healthz") {
      return sendJson(res, 200, { status: "ok" });
    }
    if (method === "GET" && pathname === "/readyz") {
      return sendJson(res, 200, { status: "ready", kill_switch_active: policyEngine.killSwitchActive });
    }

    const claims = authenticate(req, res, pathname);
    if (!claims) return;

    if (method === "GET" && pathname === "/v1/entitlements") {
      return sendJson(res, 200, {
        tenant_id: claims.tenant_id,
        org_id: claims.org_id,
        plan: claims.plan ?? "pro",
        capabilities: claims.capabilities ?? ["dev_daemon", "zero_prompt"],
        exp: claims.exp,
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendProblem(res, { status: 400, title: "Bad Request", detail: err.message, instance: pathname });
    }

    if (method === "POST" && pathname === "/v1/kill-switch") {
      if (!claims.capabilities?.includes("admin:kill_switch")) {
        return sendProblem(res, { status: 403, title: "Forbidden", detail: "Missing admin:kill_switch capability", instance: pathname });
      }
      const result = await policyEngine.setGlobalKillSwitch(Boolean(body.active), body.reason ?? "api_trigger");
      auditLedger.append(claims.tenant_id, {
        audit_id: randomUUID(),
        action_kind: "global_kill_switch",
        autonomy_tier: "T3",
        outcome: "success",
      });
      return sendJson(res, 200, result);
    }

    const idemScope = requireIdempotencyKey(req, res, claims, pathname);
    if (!idemScope) return;
    const cached = idempotencyStore.get(idemScope);
    if (cached) {
      return sendJson(res, cached.status, { ...cached.body, idempotent_replay: true });
    }

    if (method === "POST" && pathname === "/v1/ingest") {
      const redacted = redactText(JSON.stringify(body.payload ?? ""));
      const pub = eventBus.publish({
        tenantId: claims.tenant_id,
        workspaceId: body.workspace_id ?? "default",
        pack: body.pack ?? "dev-daemon",
        idempotencyKey: String(req.headers["idempotency-key"]),
        severity: body.severity ?? "info",
        payload: redacted.scrubbed,
      });
      const status = pub.accepted ? 202 : 429;
      const resp = { accepted: pub.accepted, subject: pub.subject, redacted_count: redacted.redacted_count };
      idempotencyStore.set(idemScope, { status, body: resp });
      return sendJson(res, status, resp);
    }

    if (method === "POST" && pathname === "/v1/route") {
      const redacted = redactText(String(body.user_prompt ?? ""));
      const decision = await policyEngine.evaluateDecision({
        requested_tier: body.autonomy_tier ?? "T1",
        rollback_handle_id: body.rollback_handle_id ?? `rb-${randomUUID().slice(0, 8)}`,
        tainted: false,
        event: { causation_depth: 0, redaction_state: { status: redacted.status } },
        policy: { autonomy: { max_causation_depth: 3 }, security: { allowlisted_endpoints: [] } },
      });
      if (!decision.allow) {
        return sendProblem(res, { status: 403, title: "Policy Blocked", detail: decision.reason, instance: pathname });
      }

      const reserve = await policyEngine.reserveBudget({
        tenantId: claims.tenant_id,
        workspaceId: body.workspace_id ?? "default",
        reserveMicroUsd: body.max_cost_micro_usd ?? 5_000,
        wsDailyCapMicroUsd: claims.ws_daily_cap_micro_usd ?? 25_000_000,
        tenantMonthlyCapMicroUsd: claims.tenant_monthly_cap_micro_usd ?? 100_000_000,
      });
      if (!reserve.allowed) {
        return sendProblem(res, { status: 402, title: "Budget Cap Exceeded", detail: reserve.code, instance: pathname });
      }

      const routed = await aiRouter.route({
        tenantId: claims.tenant_id,
        orgId: claims.org_id,
        workspaceId: body.workspace_id ?? "default",
        environment: body.environment ?? "prod",
        kind: body.kind ?? "dev.stderr.failed",
        invalidationKey: body.invalidation_key ?? "head",
        autonomyTier: body.autonomy_tier ?? "T1",
        homeRegion: claims.home_region ?? "us-east",
        budgetMicroUsd: body.max_cost_micro_usd ?? 5_000,
        maxLatencyMs: body.max_latency_ms ?? 3_000,
        systemPrompt: body.system_prompt ?? "U-Instinctor",
        userPrompt: redacted.scrubbed,
      });

      const actualCost = body.actual_cost_micro_usd ?? 1_500;
      const refund = Math.max(0, (body.max_cost_micro_usd ?? 5_000) - actualCost);
      await policyEngine.releaseBudget({ tenantId: claims.tenant_id, workspaceId: body.workspace_id ?? "default", refundMicroUsd: refund });
      usageMeter.record({
        tenantId: claims.tenant_id,
        orgId: claims.org_id,
        workspaceId: body.workspace_id ?? "default",
        environment: body.environment ?? "prod",
        modelId: routed.modelId,
        inputTokens: routed.inputTokens ?? 0,
        outputTokens: routed.outputTokens ?? 0,
        costMicroUsd: actualCost,
        cacheStatus: routed.cacheStatus,
      });
      auditLedger.append(claims.tenant_id, {
        audit_id: randomUUID(),
        action_kind: "ai_route",
        autonomy_tier: body.autonomy_tier ?? "T1",
        outcome: "success",
      });
      metrics.inc("uinst_control_plane_routes_total", { environment: body.environment ?? "prod", outcome: "success" });

      const resp = { ...routed, cost_micro_usd: actualCost, redacted_count: redacted.redacted_count };
      idempotencyStore.set(idemScope, { status: 200, body: resp });
      return sendJson(res, 200, resp);
    }

    return sendProblem(res, { status: 404, title: "Not Found", detail: `Unknown route ${method} ${pathname}`, instance: pathname });
  });

  return { server, keyPair, policyEngine, aiRouter, eventBus, auditLedger, metrics, usageMeter };
}
