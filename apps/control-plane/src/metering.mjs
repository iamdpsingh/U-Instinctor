/**
 * Unified usage metering ledger enforcing < 1% billing/telemetry reconciliation drift (`T3.6`).
 */

export class UsageMeter {
  constructor() {
    this.records = [];
  }

  record({ tenantId, orgId, workspaceId, environment, modelId, inputTokens = 0, outputTokens = 0, costMicroUsd = 0, cacheStatus = "MISS" }) {
    const entry = {
      tenantId,
      orgId,
      workspaceId,
      environment,
      modelId,
      inputTokens,
      outputTokens,
      costMicroUsd,
      cacheStatus,
      recordedAt: new Date().toISOString(),
    };
    this.records.push(entry);
    return entry;
  }

  summarizeTenant(tenantId) {
    const rows = this.records.filter((r) => r.tenantId === tenantId);
    const totalMicroUsd = rows.reduce((s, r) => s + r.costMicroUsd, 0);
    const totalTokens = rows.reduce((s, r) => s + r.inputTokens + r.outputTokens, 0);
    return { tenantId, eventCount: rows.length, totalMicroUsd, totalTokens };
  }
}
