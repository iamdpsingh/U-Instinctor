import { isValidUuid } from "./rls-tx.mjs";

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Deterministic in-process PG16 FORCE RLS + pgvector + append-only trigger simulator.
 * Mirrors `infra/sql/001_multi_tenant_rls.sql` & `002_audit_partitions_and_reaper.sql`
 * when running without Docker, while production uses a live `pg` Pool.
 */
export class InMemoryRlsPgPool {
  constructor() {
    this.tables = {
      events_outbox: [],
      semantic_cache: [],
      audit_ledger: [],
    };
  }

  async connect(role = "uinst_app") {
    const tables = this.tables;
    let localTenant = null;
    let inTx = false;

    const currentTenant = () => (inTx && isValidUuid(localTenant) ? localTenant : null);

    return {
      role,
      async query(sql, params = []) {
        const q = sql.trim().replace(/\s+/g, " ");
        if (q === "BEGIN") {
          inTx = true;
          return { rows: [], rowCount: 0 };
        }
        if (q === "COMMIT" || q === "ROLLBACK") {
          inTx = false;
          localTenant = null;
          return { rows: [], rowCount: 0 };
        }
        if (q.startsWith("SELECT set_config('app.tenant_id'")) {
          localTenant = params[0] ?? null;
          return { rows: [{ set_config: localTenant }], rowCount: 1 };
        }
        if (q.startsWith("SELECT set_config('app.org_id'")) {
          return { rows: [{ set_config: params[0] ?? null }], rowCount: 1 };
        }
        if (/^(UPDATE|DELETE|TRUNCATE)\b/i.test(q) && /\baudit_ledger\b/i.test(q)) {
          throw new Error("audit_ledger is append-only; UPDATE, DELETE, and TRUNCATE are strictly prohibited");
        }
        if (q.startsWith("SELECT uinst_reap_expired_semantic_cache")) {
          if (role !== "uinst_owner") {
            throw new Error("permission denied for function uinst_reap_expired_semantic_cache");
          }
          const nowMs = Date.now();
          const before = tables.semantic_cache.length;
          tables.semantic_cache = tables.semantic_cache.filter((r) => new Date(r.expires_at).getTime() > nowMs);
          return { rows: [{ deleted: before - tables.semantic_cache.length }], rowCount: 1 };
        }

        const tid = currentTenant();

        if (q.startsWith("INSERT INTO events_outbox")) {
          if (!tid || params[1] !== tid) {
            throw new Error("new row violates row-level security policy for table \"events_outbox\"");
          }
          const dup = tables.events_outbox.find((r) => r.tenant_id === tid && r.idempotency_key === params[5]);
          if (dup) return { rows: [], rowCount: 0 };
          tables.events_outbox.push({
            event_id: params[0], tenant_id: params[1], org_id: params[2], workspace_id: params[3],
            environment: params[4], idempotency_key: params[5], correlation_id: params[6],
            kind: params[7], redaction_status: params[8], envelope_ciphertext: params[9], published_at: null,
          });
          return { rows: [{ event_id: params[0] }], rowCount: 1 };
        }
        if (q.startsWith("SELECT * FROM events_outbox")) {
          const rows = tid ? tables.events_outbox.filter((r) => r.tenant_id === tid && r.published_at === null) : [];
          return { rows, rowCount: rows.length };
        }
        if (q.startsWith("INSERT INTO semantic_cache")) {
          if (!tid || params[1] !== tid) {
            throw new Error("new row violates row-level security policy for table \"semantic_cache\"");
          }
          tables.semantic_cache.push({
            cache_id: params[0], tenant_id: params[1], org_id: params[2], workspace_id: params[3],
            environment: params[4], kind: params[5], policy_version: params[6], invalidation_key: params[7],
            embedding_model_id: params[8], embedding_dim: params[9], embedding: params[10],
            response_ciphertext: params[11], expires_at: params[12],
          });
          return { rows: [{ cache_id: params[0] }], rowCount: 1 };
        }
        if (q.includes("FROM semantic_cache")) {
          if (!tid) return { rows: [], rowCount: 0 };
          const nowMs = Date.now();
          const [ws, env, kind, model, invKey, queryVec, minCos] = params;
          const matches = tables.semantic_cache
            .filter((r) =>
              r.tenant_id === tid && r.workspace_id === ws && r.environment === env &&
              r.kind === kind && r.embedding_model_id === model && r.invalidation_key === invKey &&
              new Date(r.expires_at).getTime() > nowMs
            )
            .map((r) => ({
              cache_id: r.cache_id,
              response_ciphertext: r.response_ciphertext,
              similarity: cosineSimilarity(r.embedding, queryVec),
            }))
            .filter((r) => r.similarity >= minCos)
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, 1);
          return { rows: matches, rowCount: matches.length };
        }
        if (q.startsWith("INSERT INTO audit_ledger")) {
          if (!tid || params[1] !== tid) {
            throw new Error("new row violates row-level security policy for table \"audit_ledger\"");
          }
          tables.audit_ledger.push({
            audit_id: params[0], tenant_id: params[1], org_id: params[2], workspace_id: params[3],
            environment: params[4], sequence_num: params[5], prev_hash: params[6], entry_hash: params[7],
            correlation_id: params[8], action_kind: params[9], autonomy_tier: params[10],
            policy_decision: params[11], cost_usd: params[12], outcome: params[13], payload_json: params[14],
          });
          return { rows: [{ audit_id: params[0] }], rowCount: 1 };
        }
        if (q.startsWith("SELECT * FROM audit_ledger")) {
          const rows = tid ? tables.audit_ledger.filter((r) => r.tenant_id === tid) : [];
          return { rows, rowCount: rows.length };
        }
        throw new Error(`Unsupported query in InMemoryRlsPgPool: ${q}`);
      },
      release() {},
    };
  }
}
