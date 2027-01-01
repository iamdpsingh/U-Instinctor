# Incident Response, Kill-Switch & Disaster Recovery Runbook

> **Owners:** CISO, COO, DevOps / Platform / SRE Lead
> **Consulted:** CTO, Principal FDE, General Counsel, Chief Privacy Officer

## 1. Severity Classification & SLA Matrix

| Severity | Trigger Definition | Acknowledge | Mitigate / Contain | Regulatory / Customer Notice Clock |
| :--- | :--- | :---: | :---: | :--- |
| **SEV1 (Critical)** | Any suspected cross-tenant read (`P32`), unredacted secret/PII leak (`P08`/`P24`), unauthorized destructive T2/T3 mutation (`P28`), sandbox escape (`P45`), or multi-tenant control-plane outage | **`<= 5 min`** | **`<= 15 min`** (Trip Kill Switch) | Evaluate immediately: **India CERT-In (6h)**, **GDPR (72h)**, Enterprise MSA notice (`<= 24h`) |
| **SEV2 (High)** | Single-cell degraded availability (`< 99.95%`), runaway remediation loop caught only at depth cap, provider cascade failing fallback, or budget reconciliation drift `> 1%` | `<= 15 min` | `<= 60 min` | Status page update `<= 30 min` |
| **SEV3 (Medium)** | Single-provider quarantine, elevated DLQ depth, non-security bug in Shadow Mode worktree cleanup | `<= 2 hours` | `<= 24 hours` | Changelog / ticket update |
| **SEV4 (Low)** | Minor UI/CLI regression, documentation defect, flaky non-security CI job | `<= 1 business day` | Next sprint | None |

## 2. Immediate Containment Playbooks (First 15 Minutes)

### Playbook A: Suspected Unsafe Autonomous Action or Loop Storm

1. **Trip Global / Tenant Kill Switch (`< 1s`):**
   - Set tenant or global autonomy ceiling override in Redis/OPA bundle to `T0` (`observe_only`).
   - Verify metric `uinst_mutations_executed_total{tier=~"T2|T3"}` drops to `0` within 5 seconds.
2. **Execute Pre-Registered Rollback Handles:**
   - Query `audit_ledger` by `correlation_id` for every action executed in the blast window; invoke compensating rollback handles in reverse sequence order.
3. **Preserve Forensic Evidence:**
   - Snapshot NATS stream sequence offsets, OPA decision logs, and `audit_ledger` hash chain (`uinst audit verify`) to immutable storage before restarting pods.

### Playbook B: Suspected Secret / PII Leakage Past Edge Redactor

1. **Block Egress:** Immediately set `allow_frontier_egress: false` for affected workspace/tenant.
2. **Rotate Exposed Credentials:** Page tenant `security_auditor` / `org_admin` with exact `correlation_id` and `scanner_digest` (never echo raw secret in ticket!).
3. **Purge Caches & Provider Logs:** Flush exact Redis key + `semantic_cache` rows by `correlation_id` / tenant; invoke provider zero-retention abuse-log deletion API if applicable; add missing pattern to `crates/edge-redactor` + regression canary test in `tests/security/` before re-enabling egress.

### Playbook C: Cross-Tenant Isolation Alert

1. **Freeze Cell:** Put affected regional Control Plane API in `503 Maintenance` (edge agents automatically fail-closed to local T0/T1 mode without breaking developer laptops).
2. **Audit RLS & KMS:** Verify `pg_policies` (`FORCE ROW LEVEL SECURITY`), role flags (`rolbypassrls = false`), Redis key prefix isolation, and KMS DEK access logs in CloudTrail/Cloud Audit Logs.
3. **Legal & CISO Escalation:** Convene CISO + GC + CPO immediately to determine whether any tenant payload crossed boundaries and trigger statutory breach notification clocks if confirmed.

### Playbook D: Poisoned DLQ Accumulation

1. **Never Blind-Replay:** Keep messages quarantined in tenant DLQ.
2. Run hardened DLQ inspector: (a) re-run `edge-redactor`, (b) check `ttl_seconds` (drop stale operational mutations), (c) run OPA dry-run simulation against current policy bundle before replaying non-expired events.

## 3. Blameless Post-Incident Review (PIR — Mandatory Within 5 Business Days for SEV1/SEV2)

Every PIR document (`docs/postmortems/YYYY-MM-DD-<slug>.md`) MUST contain:

1. Executive summary, exact UTC timeline, blast radius (`tenants`, `events`, `cost_usd`), and root cause (5 Whys).
2. Why existing deterministic gates (`edge-redactor`, `FORCE RLS`, `autonomy.rego`, Lua budget cap, `tests/security/`) did not catch it earlier.
3. **Concrete regression artifact:** Every SEV1/SEV2 PIR is blocked from closure until a permanent automated test in `tests/security/` or `tests/chaos/` reproduces the failure and passes on `main`.
