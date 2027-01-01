---
name: system-design-review
description: Audit distributed systems changes against U-Instinctor capacity models, p95 latency budgets, CAP/PACELC fail-closed choices, multi-tenant cell isolation, idempotency, backpressure, and cost envelopes.
---

# Skill: System & Data Design Review

## When to Use

Invoke when designing or reviewing services, queues, schemas, SQL migrations, caching layers, or multi-region topologies (`docs/architecture/system-design.md`).

## Checklist

1. **Back-of-Envelope & Latency Envelope:** Does the hot path stay within budget (Edge redaction+gate `< 50ms` p95; local triage `< 150ms` / cloud flash `< 400ms`; overhead ex-model `<= 30ms`)?
2. **Tenancy & Cell Isolation:** Are `(tenant_id, org_id, workspace_id, environment)` enforced at the storage engine (`FORCE RLS`, `t:{<tenant_id>}:*` hash-tagged Redis keys, `uinst.v1.<tenant>.<pack>` NATS subjects, immutable `home_region` cell)?
3. **CAP/PACELC Under Partition:**
   - Budget reservation, OPA policy, and `audit_ledger` sequence MUST choose **Consistency (fail-closed)**.
   - Edge offline WAL and caches choose **Availability with strict TTL expiry** (never execute expired mutations on reconnect).
4. **Idempotency & Outbox Durability:** Are state writes + outbox inserts atomic? Do consumers deduplicate on `(tenant_id, idempotency_key)` and bound `MaxAckPending` with 3-attempt DLQ quarantine?
5. **Overload Shedding & Loop Containment:** Token-bucket limits (`burst=100`, `20/s`), shedding `debug/info` while preserving `critical`; `causation_depth <= 3`; `300s` resource cooldown.
6. **Cost-per-Request Envelope:** Verify worst-case burst cannot breach workspace daily or tenant monthly caps (`>= 75%` SaaS gross margin invariant).
