import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import {
  HttpProviderPort,
  ModelHealthTracker,
  MultiProviderAiRouter,
  parseSseEvents,
  rankParetoCandidates,
} from "../src/index.mjs";

const CATALOG = [
  {
    provider: "provider-a",
    modelId: "catalog-eu-primary",
    protocol: "openai-compatible",
    baseUrl: "http://127.0.0.1:0",
    regions: ["eu-central"],
    qualityScore: 0.94,
    estCostMicroUsd: 2_000,
    p95LatencyMs: 600,
  },
  {
    provider: "provider-b",
    modelId: "catalog-eu-fallback",
    protocol: "anthropic",
    baseUrl: "http://127.0.0.1:0",
    regions: ["eu-central"],
    qualityScore: 0.88,
    estCostMicroUsd: 1_500,
    p95LatencyMs: 500,
  },
  {
    provider: "provider-us-only",
    modelId: "catalog-us-frontier",
    protocol: "gemini",
    baseUrl: "http://127.0.0.1:0",
    regions: ["us-east"],
    qualityScore: 0.99,
    estCostMicroUsd: 500,
    p95LatencyMs: 200,
  },
];

test("Pareto optimizer enforces region residency, latency & budget constraints and excludes quarantined/open-circuit models", () => {
  let now = 1_000_000;
  const quarantined = [];
  const health = new ModelHealthTracker({
    failureThreshold: 2,
    openDurationMs: 60_000,
    nowFn: () => now,
    onQuarantine: (ev) => quarantined.push(ev),
  });

  // US-only model MUST be excluded for eu-central tenant when cross-region failover is false.
  const ranked = rankParetoCandidates(CATALOG, {
    homeRegion: "eu-central",
    budgetMicroUsd: 10_000,
    maxLatencyMs: 1_000,
    healthTracker: health,
  });
  assert.deepEqual(ranked.map((r) => r.model.modelId), ["catalog-eu-primary", "catalog-eu-fallback"]);

  // Trip circuit breaker on primary -> falls back to secondary; after 60s transitions to half-open.
  health.recordFailure("provider-a", "catalog-eu-primary");
  health.recordFailure("provider-a", "catalog-eu-primary");
  assert.equal(health.isAvailable("provider-a", "catalog-eu-primary"), false);
  now += 60_001;
  assert.equal(health.isAvailable("provider-a", "catalog-eu-primary"), true);

  // Rolling 50-call JSON validity < 0.99 triggers drift auto-quarantine.
  for (let i = 0; i < 49; i += 1) health.recordSuccess("provider-b", "catalog-eu-fallback", { jsonValid: true });
  health.recordSuccess("provider-b", "catalog-eu-fallback", { jsonValid: false }); // 49/50 = 0.98 < 0.99
  assert.equal(quarantined.length, 1);
  assert.equal(quarantined[0].event, "router.model.quarantined");
  assert.equal(health.isAvailable("provider-b", "catalog-eu-fallback"), false);
});

test("SDK-free ProviderPort fails over across live HTTP endpoints, caches exact hits, and disables semantic cache on T3", async () => {
  const srvFail = http.createServer((_req, res) => {
    res.writeHead(503);
    res.end("overloaded");
  });
  const srvOk = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ content: [{ text: '{"ok":true}' }], usage: { input_tokens: 12, output_tokens: 5 } }));
  });

  await new Promise((r) => srvFail.listen(0, "127.0.0.1", r));
  await new Promise((r) => srvOk.listen(0, "127.0.0.1", r));
  try {
    const liveCatalog = [
      { ...CATALOG[0], baseUrl: `http://127.0.0.1:${srvFail.address().port}` },
      { ...CATALOG[1], baseUrl: `http://127.0.0.1:${srvOk.address().port}` },
    ];
    let semSearchCalled = false;
    const fakeSemanticRepo = {
      async searchSemanticCache() {
        semSearchCalled = true;
        return { rows: [{ response_ciphertext: Buffer.from('{"cached":true}') }] };
      },
    };
    const router = new MultiProviderAiRouter({
      catalog: liveCatalog,
      providerPort: new HttpProviderPort(),
      semanticCacheRepo: fakeSemanticRepo,
    });

    // T3 request MUST bypass semantic cache and failover cleanly from 503 primary -> 200 Anthropic secondary.
    const r1 = await router.route({
      tenantId: "t-1",
      orgId: "o-1",
      workspaceId: "w-1",
      environment: "prod",
      kind: "ops.remediate",
      invalidationKey: "rev-1",
      autonomyTier: "T3",
      homeRegion: "eu-central",
      budgetMicroUsd: 50_000,
      maxLatencyMs: 2_000,
      systemPrompt: "sys",
      userPrompt: "fix",
      expectJson: true,
      embeddingModelId: "embed-v1",
      embedding: [1, 0],
    });
    assert.equal(semSearchCalled, false, "Semantic cache MUST be disabled on T3");
    assert.equal(r1.provider, "provider-b");
    assert.equal(r1.cacheStatus, "MISS");

    // Second identical call hits tenant-scoped exact cache.
    const r2 = await router.route({
      tenantId: "t-1",
      orgId: "o-1",
      workspaceId: "w-1",
      environment: "prod",
      kind: "ops.remediate",
      invalidationKey: "rev-1",
      autonomyTier: "T3",
      homeRegion: "eu-central",
      budgetMicroUsd: 50_000,
      maxLatencyMs: 2_000,
      systemPrompt: "sys",
      userPrompt: "fix",
    });
    assert.equal(r2.cacheStatus, "HIT_EXACT");

    const frames = parseSseEvents("event: delta\ndata: {\"t\":\"hi\"}\n\ndata: [DONE]\n\n");
    assert.equal(frames.length, 1);
    assert.equal(frames[0].event, "delta");
  } finally {
    await new Promise((r) => srvFail.close(r));
    await new Promise((r) => srvOk.close(r));
  }
});
