import { createHash } from "node:crypto";

import { sealAuditEntry, verifyAuditChain } from "@uinst/native-core";

export const GENESIS_PREV_HASH = "0".repeat(64);

/**
 * Computes a deterministic binary SHA-256 Merkle root over sealed `entry_hash` leaves
 * matching `crates/audit-chain::merkle_root` for periodic WORM anchoring (`T3.5`).
 */
export function computeMerkleRoot(entryHashes) {
  if (!Array.isArray(entryHashes) || entryHashes.length === 0) {
    return GENESIS_PREV_HASH;
  }
  let level = entryHashes.map((h) => Buffer.from(h, "hex"));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      const digest = createHash("sha256").update(left).update(right).digest();
      next.push(digest);
    }
    level = next;
  }
  return level[0].toString("hex");
}

/**
 * Append-only cloud audit writer delegating RFC 8785 JCS SHA-256 sealing & verification
 * strictly to Rust `@uinst/native-core` (`crates/audit-chain`, ADR-0017).
 */
export class CloudAuditLedger {
  constructor() {
    this.chains = new Map(); // tenant_id -> sealed entries[]
  }

  append(tenantId, partialEntry) {
    if (!this.chains.has(tenantId)) {
      this.chains.set(tenantId, []);
    }
    const list = this.chains.get(tenantId);
    const prevHash = list.length === 0 ? GENESIS_PREV_HASH : list[list.length - 1].entry_hash;
    const sequenceNum = list.length + 1;

    const sealed = sealAuditEntry({
      ...partialEntry,
      tenant_id: tenantId,
      sequence_num: sequenceNum,
      prev_hash: prevHash,
    });

    list.push(sealed);
    return sealed;
  }

  entries(tenantId) {
    return [...(this.chains.get(tenantId) ?? [])];
  }

  verifyTenantChain(tenantId) {
    const list = this.chains.get(tenantId) ?? [];
    return verifyAuditChain(list);
  }

  createWormAnchorReceipt(tenantId, wormBucketUri = "s3://uinst-worm-audit/anchors") {
    const list = this.chains.get(tenantId) ?? [];
    const hashes = list.map((e) => e.entry_hash);
    const merkleRoot = computeMerkleRoot(hashes);
    return {
      tenantId,
      entryCount: list.length,
      firstSequence: list.length > 0 ? list[0].sequence_num : 0,
      lastSequence: list.length > 0 ? list[list.length - 1].sequence_num : 0,
      merkleRoot,
      wormTarget: `${wormBucketUri}/${tenantId}/${merkleRoot.slice(0, 16)}.json`,
      anchoredAt: new Date().toISOString(),
    };
  }
}
