import assert from "node:assert/strict";
import test from "node:test";

import {
  formatAuditPartitionName,
  InMemoryRlsPgPool,
  TenantPgRepository,
} from "../../packages/storage-pg/src/index.mjs";

const TENANT_A = {
  tenantId: "11111111-1111-4111-8111-111111111111",
  orgId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
};
const TENANT_B = {
  tenantId: "22222222-2222-4222-8222-222222222222",
  orgId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
};
const WS_SHARED = "33333333-3333-4333-8333-333333333333";

test("FORCE RLS blocks unset/malformed tenant, isolates SQL & pgvector cosine searches, and protects append-only audit_ledger", async () => {
  const pool = new InMemoryRlsPgPool();
  const repo = new TenantPgRepository(pool);
  const vec = [0.9, 0.1, 0.4, 0.2];

  await repo.insertOutboxEvent(TENANT_A, {
    event_id: "44444444-4444-4444-8444-444444444444",
    workspace_id: WS_SHARED,
    environment: "prod",
    idempotency_key: "idem-a-1",
    correlation_id: "55555555-5555-4555-8555-555555555555",
    kind: "dev.stderr.failed",
    redaction_status: "verified_clean",
    envelope_ciphertext: Buffer.from("cipher-a"),
  });

  await repo.upsertSemanticCache(TENANT_A, {
    cache_id: "66666666-6666-4666-8666-666666666666",
    workspace_id: WS_SHARED,
    environment: "prod",
    kind: "dev.stderr.failed",
    policy_version: "2026.12.4",
    invalidation_key: "sha-head-1",
    embedding_model_id: "embed-v1",
    embedding: vec,
    response_ciphertext: Buffer.from("tenant-a-secret-answer"),
    expires_at: new Date(Date.now() + 60_000).toISOString(),
  });

  await repo.appendAuditEntry(TENANT_A, {
    audit_id: "77777777-7777-4777-8777-777777777777",
    workspace_id: WS_SHARED,
    environment: "prod",
    sequence_num: 1,
    prev_hash: "0".repeat(64),
    entry_hash: "a".repeat(64),
    correlation_id: "55555555-5555-4555-8555-555555555555",
    action_kind: "shadow_patch",
    autonomy_tier: "T1",
    policy_decision: "allow",
    outcome: "success",
  });

  // 1. Unset app.tenant_id MUST return 0 rows on all tenant tables.
  const rawClient = await pool.connect("uinst_app");
  assert.equal((await rawClient.query("SELECT * FROM events_outbox")).rows.length, 0);
  assert.equal((await rawClient.query("SELECT * FROM audit_ledger")).rows.length, 0);
  assert.equal(
    (await rawClient.query("SELECT cache_id FROM semantic_cache", [WS_SHARED, "prod", "dev.stderr.failed", "embed-v1", "sha-head-1", vec, 0.94])).rows.length,
    0
  );

  // 2. Malformed tenant UUID rejected fail-closed.
  await assert.rejects(() => repo.listAuditEntries({ tenantId: "not-a-uuid", orgId: TENANT_A.orgId }), /Invalid tenant_id UUID/);

  // 3. Tenant B SQL + pgvector (<=>) search returns ZERO rows of Tenant A.
  assert.equal((await repo.listUnpublishedOutbox(TENANT_B)).rows.length, 0);
  assert.equal((await repo.listAuditEntries(TENANT_B)).rows.length, 0);
  const crossVec = await repo.searchSemanticCache(TENANT_B, {
    workspaceId: WS_SHARED,
    environment: "prod",
    kind: "dev.stderr.failed",
    embeddingModelId: "embed-v1",
    invalidationKey: "sha-head-1",
    embedding: vec,
  });
  assert.equal(crossVec.rows.length, 0, "Cross-tenant pgvector search MUST return 0 rows");

  // Tenant A gets its own exact vector hit.
  const ownVec = await repo.searchSemanticCache(TENANT_A, {
    workspaceId: WS_SHARED,
    environment: "prod",
    kind: "dev.stderr.failed",
    embeddingModelId: "embed-v1",
    invalidationKey: "sha-head-1",
    embedding: vec,
  });
  assert.equal(ownVec.rows.length, 1);

  // 4. UPDATE, DELETE, and TRUNCATE on audit_ledger MUST throw hard DB exceptions.
  await assert.rejects(() => rawClient.query("UPDATE audit_ledger SET outcome = 'failed'"), /append-only/);
  await assert.rejects(() => rawClient.query("DELETE FROM audit_ledger"), /append-only/);
  await assert.rejects(() => rawClient.query("TRUNCATE TABLE audit_ledger"), /append-only/);

  // 5. Owner-only semantic cache TTL reaper rejects uinst_app and succeeds for uinst_owner.
  await repo.upsertSemanticCache(TENANT_A, {
    cache_id: "88888888-8888-4888-8888-888888888888",
    workspace_id: WS_SHARED,
    environment: "prod",
    kind: "dev.stderr.failed",
    policy_version: "2026.12.4",
    invalidation_key: "sha-expired",
    embedding_model_id: "embed-v1",
    embedding: vec,
    response_ciphertext: Buffer.from("expired"),
    expires_at: new Date(Date.now() - 60_000).toISOString(),
  });
  await assert.rejects(() => rawClient.query("SELECT uinst_reap_expired_semantic_cache(100)"), /permission denied/);
  const ownerClient = await pool.connect("uinst_owner");
  const reaped = await ownerClient.query("SELECT uinst_reap_expired_semantic_cache(100)");
  assert.equal(reaped.rows[0].deleted, 1);

  assert.equal(formatAuditPartitionName(new Date("2027-01-15T00:00:00Z")), "audit_ledger_2027_01");
});
