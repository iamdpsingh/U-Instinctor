export const GENESIS_PREV_HASH: string;
export function computeMerkleRoot(entryHashes: string[]): string;

export class CloudAuditLedger {
  append(tenantId: string, partialEntry: Record<string, unknown>): Record<string, unknown>;
  entries(tenantId: string): Array<Record<string, unknown>>;
  verifyTenantChain(tenantId: string): boolean;
  createWormAnchorReceipt(tenantId: string, wormBucketUri?: string): Record<string, unknown>;
}
