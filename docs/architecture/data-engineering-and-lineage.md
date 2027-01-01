# Data Engineering, Lineage & Storage Propagation Architecture

> **Owners:** Data Engineer, System Design Engineer, Chief Privacy Officer (CPO)
> **Authority:** Constitution §1.5, §1.6, §3.4, §5.4, §5.9

## 1. End-to-End Data Lineage & Tenancy Propagation

Every byte moving through U-Instinctor carries an unbroken lineage tuple `(tenant_id, org_id, workspace_id, environment, correlation_id, causation_id, redaction_digest)`:

```mermaid
flowchart LR
  RAW["Raw OS / Webhook Signal"] --> RED["Rust edge-redactor (PII/Secret Scrub + SHA-256 Digest)"]
  RED --> WAL["Edge SQLCipher WAL + Outbox"]
  WAL --> NATS["NATS JetStream uinst.v1.<tenant>.<pack> (24h Dedup)"]
  NATS --> PG["PostgreSQL 16 FORCE RLS (events_outbox, semantic_cache, audit_ledger)"]
  NATS --> DLQ["Tenant-Partitioned Quarantine DLQ"]
  PG --> WORM["Per-Tenant KMS-Encrypted WORM Audit Archive + Merkle Root"]
  PG --> METER["Usage Metering Rollups (Billing Ledger)"]
```

### Hard Data-Layer Contracts

1. **Zero Raw Data Past TB1:** Unredacted payloads exist only in transient process memory inside `edge-redactor` (`< 10ms`) and are zeroized immediately after scrubbing. Neither `edge-wal`, NATS, Postgres, Redis, nor WORM archives ever receive unredacted payloads.
2. **Row & Column Access Propagation:**
   - **Row-Level:** Enforced at the PostgreSQL engine via `ENABLE` + `FORCE ROW LEVEL SECURITY` on every tenant table (`tenants`, `events_outbox`, `semantic_cache`, `audit_ledger`) using `current_setting('app.tenant_id', true)::uuid`.
   - **Column-Level Crypto:** Sensitive payload columns (`envelope_ciphertext`, `response_ciphertext`, diff blobs) are AES-256-GCM encrypted using per-tenant KMS Data Encryption Keys (DEKs) *before* `INSERT`, so even a raw block-storage backup snapshot yields zero plaintext without the tenant's KMS KEK.

## 2. Schema Evolution & Drift Handling (P15, §4.2)

1. **Internal Platform Contracts (`schemas/`):**
   - Strictly governed by JSON Schema Draft 2020-12 (`additionalProperties: false` on v1 envelopes, additive optional properties only within `v1`).
   - Breaking changes require a new `.v2.schema.json`, dual-reader projection in consumers, and a minimum 2-release deprecation window.
2. **Customer Pipeline Schema Drift (`ops.webhook.anomaly`):**
   - When an ingested customer webhook violates its registered schema (`anomaly_type: "schema_drift"`), U-Instinctor **halts blind retries**, routes the scrubbed payload to the tenant-scoped quarantine DLQ (preserving zero data loss), and triggers a T1 Shadow PR proposing the updated schema adapter + unit test.

## 3. Zero-Downtime Embedding Migration (`pgvector`)

Per Constitution §3.4, vector spaces across different embedding models or versions are mathematically incompatible:

1. Every row in `semantic_cache` stores `embedding_model_id` and `embedding_dim`.
2. Every similarity query MUST include `WHERE tenant_id = current_setting('app.tenant_id', true)::uuid AND embedding_model_id = $current_model AND invalidation_key = $head_or_rev`.
3. **Migration Cutover SOP:**
   - *Step 1 (Dual-Read / V2-Write):* Deploy `embedding_model_id = 'embed_v2'`; new cache writes use `v2`; cache lookups query `v2` first, falling back to unexpired `v1` rows for up to 24h.
   - *Step 2 (TTL Drain):* All `semantic_cache` rows have `expires_at <= 24h`; after 24h, `v1` rows naturally expire and are swept by the TTL reaper with zero downtime and zero false-positive vector collisions.

## 4. Right-to-Erasure & Crypto-Shredding SLA (`< 24h`, P58)

When a tenant offboards or exercises statutory erasure (GDPR Art. 17 / India DPDP Act):

1. Flush `t:{<tenant_id>}:*` keys in Redis and delete tenant rows in `semantic_cache` and `events_outbox`.
2. Destroy or revoke the tenant's KMS KEK/DEK vault entry, cryptographically shredding all encrypted payload blobs across backups and WORM exports within `< 24h` while preserving non-PII statutory billing invoice totals as required by tax law.
