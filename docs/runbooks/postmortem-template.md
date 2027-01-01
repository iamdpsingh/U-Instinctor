# Post-Incident Review (PIR): `YYYY-MM-DD — <Short Incident Title>`

- **Severity:** `SEV1 | SEV2`
- **Incident Commander:** <Name / Role>
- **UTC Window:** `YYYY-MM-DD HH:MMZ` → `YYYY-MM-DD HH:MMZ` (Duration: `Xm`)
- **Affected Region / Mode / Pack:** `local | hybrid | us-east | eu-central | ap-south` · `dev-daemon | zero-prompt-router | self-healing-ops`
- **Blast Radius:** `Tenants: <N> | Events: <N> | Unauthorized Mutations: <0> | Unbudgeted Cost USD: <$0.00>`

## 1. Executive Summary

2–3 factual sentences stating what failed, customer impact, how containment (`Kill Switch` / `rollback_handle`) behaved, and confirmation of data/tenant isolation integrity.

## 2. Exact UTC Timeline

- `HH:MM:SSZ` — Triggering commit / webhook / provider event (`correlation_id: ...`).
- `HH:MM:SSZ` — Automated alert or circuit breaker tripped.
- `HH:MM:SSZ` — Global/Tenant Kill Switch or compensating `rollback_handle` executed.
- `HH:MM:SSZ` — `uinst audit verify` forensic hash-chain check completed; SLO recovery verified.

## 3. Root Cause & 5 Whys (Blameless System Analysis)

1. Why did the fault occur?
2. Why did Stage-1/2 or `edge-redactor` / `autonomy.rego` / Lua cap not block it earlier?
3. Why did pre-merge CI (`tests/contract`, `tests/security`, `tests/chaos`, `tests/evals`) miss this path?

## 4. Mandatory Closure Artifacts (Blocks Ticket Close Until Merged)

- [ ] **Permanent Regression Test Merged:** Path in `tests/security/` or `tests/chaos/` reproducing the exact failure mode.
- [ ] **ADR / Runbook / Policy Updated:** Linked commit SHA.
- [ ] **Statutory / Customer Notice Check (CISO + GC + CPO):** Confirmed whether CERT-In (6h), GDPR (72h), or Enterprise MSA notice applied.
