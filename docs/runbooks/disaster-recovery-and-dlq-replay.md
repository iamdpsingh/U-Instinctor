# Disaster Recovery, Hardened DLQ Replay & Crypto-Shredding Runbook

> **Owners:** DevOps / Platform / SRE Lead, Data Engineer, Chief Privacy Officer
> **Traces:** `P36`, `P52`, `P53`, `P58`, `P59`, `ADR-0016`

## 1. Regional Cell Outage & Automatic Mode-1 Local-First Continuity (`RPO = 0`, `RTO < 60s`)

1. **Zero Developer Downtime on Cloud Outage (`ADR-0016`):**
   - When a regional SaaS cell (`us-east`, `eu-central`, `ap-south`) becomes unreachable, connected `uinst` daemons automatically fall back to **Mode 1 (`local` Standalone)** within 2 seconds: local SQLCipher WAL, embedded Rust Rego v1, `moka` cache, local SLM/BYOK, and detached worktree verification continue uninterrupted.
2. **PostgreSQL Primary Failover (`RTO < 60s`, `RPO = 0`):**
   - Verify synchronous standby replication LSN parity; promote regional standby; validate `FORCE ROW LEVEL SECURITY` and `uinst_app` (`NOBYPASSRLS`) role flags post-promotion before reopening gateway ingress.
3. **Reconnect Outbox Drain & Stale-TTL Protection:**
   - Upon cell recovery, `edge-sync` resumes from its last monotonic checkpoint. Any queued operational event whose `now() - timestamp > ttl_seconds` transitions directly to `outcome = "expired"` in `audit_ledger`—**never** executing stale mutations against recovered infrastructure.
   - **Residency Guardrail:** Never fail over tenant traffic across geographic regions (`eu-central` → `us-east`) unless the tenant's signed policy explicitly has `allow_cross_region_failover: true`.

## 2. Hardened 3-Gate Dead-Letter Queue (DLQ) Replay SOP (`P59`)

**Never** run a raw NATS stream replay on a DLQ. Every replayed message MUST pass all three deterministic gates in `uinst dlq replay --dry-run` first:

1. **Gate 1 — Fresh Edge Redaction Re-Scan:** Run `@uinst/native-core` `edge-redactor` under the *latest* redaction ruleset (`status in {"verified_clean", "redacted"}`).
2. **Gate 2 — TTL & Idempotency Verification:** Reject expired events unless an `org_admin` provides an explicit per-event `--override-expired-ttl` signed audit ticket, and verify `(tenant_id, idempotency_key)` has not already succeeded.
3. **Gate 3 — OPA Rego Dry-Run Simulation:** Evaluate `autonomy.rego` against current workspace policy + current `kill_switch_active` / `cooldown_active` state. Commit live replay only after dry-run reports `0` unexpected `T2/T3` side effects.

## 3. Statutory Right-to-Erasure & Tenant Offboarding Crypto-Shredding (`< 24h` SLA, `P58`)

1. Record signed erasure request (`correlation_id`) in compliance ticket register.
2. Purge active caches: `SCAN` + `UNLINK` `t:{<tenant_id>}:*` in Redis; execute owner-role scoped purge on `semantic_cache` and `events_outbox` for `tenant_id`.
3. Destroy or revoke the tenant's KMS KEK/DEK key grant in AWS/GCP/Azure KMS, rendering all historical `envelope_ciphertext`, `response_ciphertext`, and WORM payload blobs permanently undecryptable across backups within `< 24h`.
4. Issue signed Certificate of Destruction to the customer's CPO/DPO.
