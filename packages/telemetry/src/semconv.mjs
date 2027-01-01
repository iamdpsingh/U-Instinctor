/**
 * Centralized OTel GenAI 2026 semantic conventions (`gen_ai.*`) and U-Instinctor (`uinst.*`) attributes (`T3.5`).
 */

export const GEN_AI_ATTRS = Object.freeze({
  SYSTEM: "gen_ai.system",
  OPERATION_NAME: "gen_ai.operation.name",
  REQUEST_MODEL: "gen_ai.request.model",
  RESPONSE_MODEL: "gen_ai.response.model",
  USAGE_INPUT_TOKENS: "gen_ai.usage.input_tokens",
  USAGE_OUTPUT_TOKENS: "gen_ai.usage.output_tokens",
  REQUEST_TEMPERATURE: "gen_ai.request.temperature",
});

export const UINST_ATTRS = Object.freeze({
  TENANT_ID: "uinst.tenant_id",
  ORG_ID: "uinst.org_id",
  WORKSPACE_ID: "uinst.workspace_id",
  ENVIRONMENT: "uinst.environment",
  AUTONOMY_TIER: "uinst.autonomy_tier",
  CACHE_STATUS: "uinst.cache_status",
  COST_MICRO_USD: "uinst.cost_micro_usd",
  REDACTED_COUNT: "uinst.redacted_count",
  POLICY_DECISION: "uinst.policy_decision",
  DEPLOYMENT_MODE: "uinst.deployment_mode",
});

export const ALLOWED_PROMETHEUS_LABELS = new Set([
  "environment",
  "autonomy_tier",
  "pack",
  "provider",
  "model_tier",
  "cache_status",
  "policy_decision",
  "outcome",
  "region",
]);

export function buildGenAiSpanAttributes({
  provider,
  modelId,
  operation = "chat",
  inputTokens = 0,
  outputTokens = 0,
  tenantId,
  orgId,
  workspaceId,
  environment,
  autonomyTier = "T0",
  cacheStatus = "MISS",
  costMicroUsd = 0,
  redactedCount = 0,
  policyDecision = "allow",
}) {
  return {
    [GEN_AI_ATTRS.SYSTEM]: provider,
    [GEN_AI_ATTRS.OPERATION_NAME]: operation,
    [GEN_AI_ATTRS.REQUEST_MODEL]: modelId,
    [GEN_AI_ATTRS.RESPONSE_MODEL]: modelId,
    [GEN_AI_ATTRS.USAGE_INPUT_TOKENS]: inputTokens,
    [GEN_AI_ATTRS.USAGE_OUTPUT_TOKENS]: outputTokens,
    [UINST_ATTRS.TENANT_ID]: tenantId,
    [UINST_ATTRS.ORG_ID]: orgId,
    [UINST_ATTRS.WORKSPACE_ID]: workspaceId,
    [UINST_ATTRS.ENVIRONMENT]: environment,
    [UINST_ATTRS.AUTONOMY_TIER]: autonomyTier,
    [UINST_ATTRS.CACHE_STATUS]: cacheStatus,
    [UINST_ATTRS.COST_MICRO_USD]: costMicroUsd,
    [UINST_ATTRS.REDACTED_COUNT]: redactedCount,
    [UINST_ATTRS.POLICY_DECISION]: policyDecision,
  };
}
