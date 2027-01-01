import { withTenantTransaction } from "./rls-tx.mjs";

const ALLOWED_REDACTION = new Set(["verified_clean", "redacted"]);

/**
 * Multi-tenant PostgreSQL repository enforcing `FORCE RLS` transactions on every query.
 * Exposes append-only operations on `audit_ledger` (zero UPDATE/DELETE/TRUNCATE surface).
 */
export class TenantPgRepository {
  constructor(pool) {
    this.pool = pool;
  }

  insertOutboxEvent(tenancy, row) {
    if (!ALLOWED_REDACTION.has(row.redaction_status)) {
      throw new Error(`Fail-closed: invalid redaction_status '${row.redaction_status}'`);
    }
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(
        `INSERT INTO events_outbox
         (event_id, tenant_id, org_id, workspace_id, environment, idempotency_key, correlation_id, kind, redaction_status, envelope_ciphertext)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
         RETURNING event_id`,
        [
          row.event_id,
          tenancy.tenantId,
          tenancy.orgId,
          row.workspace_id,
          row.environment,
          row.idempotency_key,
          row.correlation_id,
          row.kind,
          row.redaction_status,
          row.envelope_ciphertext,
        ]
      )
    );
  }

  listUnpublishedOutbox(tenancy, limit = 100) {
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(
        `SELECT * FROM events_outbox WHERE published_at IS NULL ORDER BY created_at ASC LIMIT $1`,
        [limit]
      )
    );
  }

  upsertSemanticCache(tenancy, entry) {
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(
        `INSERT INTO semantic_cache
         (cache_id, tenant_id, org_id, workspace_id, environment, kind, policy_version, invalidation_key, embedding_model_id, embedding_dim, embedding, response_ciphertext, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING cache_id`,
        [
          entry.cache_id,
          tenancy.tenantId,
          tenancy.orgId,
          entry.workspace_id,
          entry.environment,
          entry.kind,
          entry.policy_version,
          entry.invalidation_key,
          entry.embedding_model_id,
          entry.embedding.length,
          entry.embedding,
          entry.response_ciphertext,
          entry.expires_at,
        ]
      )
    );
  }

  searchSemanticCache(tenancy, { workspaceId, environment, kind, embeddingModelId, invalidationKey, embedding, minCosine = 0.94 }) {
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(
        `SELECT cache_id, response_ciphertext, (1 - (embedding <=> $6)) AS similarity
         FROM semantic_cache
         WHERE workspace_id = $1 AND environment = $2 AND kind = $3
           AND embedding_model_id = $4 AND invalidation_key = $5
           AND expires_at > now() AND (1 - (embedding <=> $6)) >= $7
         ORDER BY embedding <=> $6 ASC LIMIT 1`,
        [workspaceId, environment, kind, embeddingModelId, invalidationKey, embedding, minCosine]
      )
    );
  }

  appendAuditEntry(tenancy, entry) {
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(
        `INSERT INTO audit_ledger
         (audit_id, tenant_id, org_id, workspace_id, environment, sequence_num, prev_hash, entry_hash, correlation_id, action_kind, autonomy_tier, policy_decision, cost_usd, outcome, payload_json)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         RETURNING audit_id`,
        [
          entry.audit_id,
          tenancy.tenantId,
          tenancy.orgId,
          entry.workspace_id,
          entry.environment,
          entry.sequence_num,
          entry.prev_hash,
          entry.entry_hash,
          entry.correlation_id,
          entry.action_kind,
          entry.autonomy_tier,
          entry.policy_decision,
          entry.cost_usd ?? 0,
          entry.outcome,
          entry.payload_json ?? {},
        ]
      )
    );
  }

  listAuditEntries(tenancy) {
    return withTenantTransaction(this.pool, tenancy, (tx) =>
      tx.query(`SELECT * FROM audit_ledger ORDER BY sequence_num ASC`, [])
    );
  }
}
