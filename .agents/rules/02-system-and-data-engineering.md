# Rule 02 — System, Distributed & Data Engineering Standards

Derived from installed `system-design`, `system-design-primer`, `postgres-patterns`, and `redis-patterns` skills + ADRs 0004–0008.

1. **4-Tuple Tenancy Propagation:** Every DB table, SQL transaction, Redis key, NATS subject, vector query, audit record, and OTel span MUST carry `(tenant_id, org_id, workspace_id, environment)`. Derive tenancy from authenticated identity—never trust raw request body fields.
2. **PostgreSQL Engine Isolation:** Every tenant table MUST enable `ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` in the creating migration. App role `uinst_app` has `NOBYPASSRLS`. Every transaction starts with `SET LOCAL app.tenant_id` and `SET LOCAL app.org_id`.
3. **Redis Cluster Safety & Atomic Lua:** Prefix all keys with hash-tagged `t:{<tenant_id>}:...` so multi-key Lua scripts (`reserve_budget.lua`, `release_budget.lua`) execute in a single hash slot without `CROSSSLOT` errors. Validate all `ARGV` integers and enforce positive `EXPIRE` TTLs.
4. **Durability & Idempotency:** Persist scrubbed events to SQLCipher WAL (`synchronous=FULL`) or Postgres `events_outbox` *before* acking or publishing to NATS JetStream (`Nats-Msg-Id: <idempotency_key>`, 24h dedup).
5. **CAP/PACELC Fail-Closed Posture:** Budget counters, OPA policy decisions, and `audit_ledger` sequence numbers choose **Consistency (fail-closed on partition)**; caches and offline edge queues choose **Availability with strict TTL expiry** (never execute stale operational mutations upon reconnect).
6. **Observability Hygiene:** Emit OTel spans using centralized constants from `packages/telemetry/src/semconv.ts`. Never place `event_id`, file paths, raw prompts, or PII into high-cardinality Prometheus metric labels.
