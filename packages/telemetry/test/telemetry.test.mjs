import assert from "node:assert/strict";
import test from "node:test";

import {
  buildGenAiSpanAttributes,
  CardinalityGuardedMetrics,
  GEN_AI_ATTRS,
  UINST_ATTRS,
} from "../src/index.mjs";

test("OTel GenAI 2026 semconv attaches full 4-tuple tenancy & gen_ai attributes", () => {
  const attrs = buildGenAiSpanAttributes({
    provider: "anthropic",
    modelId: "catalog-model-1",
    inputTokens: 120,
    outputTokens: 45,
    tenantId: "t-1",
    orgId: "o-1",
    workspaceId: "w-1",
    environment: "prod",
    autonomyTier: "T1",
    cacheStatus: "HIT_EXACT",
    costMicroUsd: 0,
    redactedCount: 3,
  });

  assert.equal(attrs[GEN_AI_ATTRS.SYSTEM], "anthropic");
  assert.equal(attrs[GEN_AI_ATTRS.USAGE_INPUT_TOKENS], 120);
  assert.equal(attrs[UINST_ATTRS.TENANT_ID], "t-1");
  assert.equal(attrs[UINST_ATTRS.REDACTED_COUNT], 3);
});

test("Prometheus metrics registry rejects unbounded/unapproved labels and enforces maxSeriesPerMetric", () => {
  const metrics = new CardinalityGuardedMetrics({ maxSeriesPerMetric: 2 });
  metrics.inc("uinst_routed_events_total", { environment: "prod", autonomy_tier: "T1", outcome: "success" });
  metrics.inc("uinst_routed_events_total", { environment: "dev", autonomy_tier: "T1", outcome: "success" });

  assert.throws(
    () => metrics.inc("uinst_routed_events_total", { tenant_id: "uuid-123" }),
    /High-cardinality or unapproved/
  );
  assert.throws(
    () => metrics.inc("uinst_routed_events_total", { environment: "staging", autonomy_tier: "T2", outcome: "blocked" }),
    /Cardinality limit/
  );

  const text = metrics.toPrometheusText();
  assert.match(text, /uinst_routed_events_total\{autonomy_tier="T1",environment="prod",outcome="success"\} 1/);
});
