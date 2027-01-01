import assert from "node:assert/strict";
import test from "node:test";

import { verifyAuditChain } from "@uinst/native-core";
import { CloudAuditLedger, computeMerkleRoot, GENESIS_PREV_HASH } from "../src/index.mjs";

test("CloudAuditLedger seals JCS SHA-256 chains via Rust native-core, detects 1-bit tamper, and emits WORM Merkle anchors", () => {
  const ledger = new CloudAuditLedger();

  const e1 = ledger.append("tenant-1", {
    audit_id: "a-1",
    action_kind: "shadow_patch",
    autonomy_tier: "T1",
    outcome: "success",
  });
  const e2 = ledger.append("tenant-1", {
    audit_id: "a-2",
    action_kind: "ops_restart",
    autonomy_tier: "T2",
    outcome: "success",
  });

  assert.equal(e1.sequence_num, 1);
  assert.equal(e1.prev_hash, GENESIS_PREV_HASH);
  assert.equal(e2.prev_hash, e1.entry_hash);
  assert.equal(ledger.verifyTenantChain("tenant-1"), true);

  // 1-bit tampering MUST fail Rust audit-chain verification.
  const tampered = ledger.entries("tenant-1").map((e) => ({ ...e }));
  tampered[0].outcome = "blocked";
  assert.equal(verifyAuditChain(tampered), false);

  const receipt = ledger.createWormAnchorReceipt("tenant-1");
  assert.equal(receipt.entryCount, 2);
  assert.equal(receipt.merkleRoot, computeMerkleRoot([e1.entry_hash, e2.entry_hash]));
  assert.equal(receipt.merkleRoot.length, 64);
});
