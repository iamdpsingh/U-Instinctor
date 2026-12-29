# Blueprint Errata — Defects Found in the Constitution and How They Are Corrected

The Constitution remains unchanged (ADR-0001). These corrections are implemented in the repo and will be folded into the Constitution via RFC-0001 at the next revision.

| # | Constitution § | Defect | Severity | Correction | ADR |
| :-- | :--- | :--- | :--- | :--- | :--- |
| E1 | 5.6 | Multiple complete `decision` rules ⇒ `eval_conflict_error` when ≥ 2 bodies match; no reason code | High | Deny-set + priority + `import rego.v1`; tests | 0005 |
| E2 | 5.6 | `not x in {...}` relies on future keywords without import | Med | `import rego.v1` | 0005 |
| E3 | 5.6 | T3 path ignores `cooldown_active`; tainted check only for T2/T3 but T1 PR push also egresses | Med | T3 denied under cooldown; tainted T1 cannot target non-allowlisted remote endpoints | 0005 |
| E4 | 5.5 | Budget keys miss tenant prefix; `CROSSSLOT` in Redis Cluster | High | `t:{tenant}:budget:*` hash-tagged keys | 0006 |
| E5 | 5.5 | No ARGV validation; TTL only set when `used == 0` | Med | Validation + `TTL < 0` check; add `release_budget.lua` | 0006 |
| E6 | 5.4 | `audit_ledger` missing `org_id`, `environment` (violates §1.5) | High | Columns added NOT NULL | 0007 |
| E7 | 5.4 | Immutability trigger does not block `TRUNCATE` | High | `BEFORE TRUNCATE` statement trigger | 0007 |
| E8 | 5.4 | `tenants` table lacks RLS; no `REVOKE ... FROM PUBLIC` | Med | RLS + revoke | 0007 |
| E9 | 5.3 / P49 | No `model_id` / `policy_digest` in audit schema; `canonical_json` and genesis hash undefined | Med | Additive optional fields; RFC 8785 JCS; genesis = 64×`0` | 0007 |
| E10 | 5.8 | Ports exposed on `0.0.0.0`; `opa:latest` unpinned | Med | Loopback binds; pinned tags; healthchecks | 0008 |
| E11 | 4.5 | MCP `permissions` keys non-standard; git tool names don't exist in reference server | Low | Declared intent; real tool names; enforce in ToolPort | 0010 |
| E12 | 4.1 | `schemas/policies/tenant_policy.v1.schema.json` listed but never defined | Med | Authored from §9.5 | — |
| E13 | 1.4 | "PASETO/JWT" undecided | Low | PASETO v4.public | 0012 |
| E14 | 4.1 | No `AGENTS.md`/CI workflows/CODEOWNERS/SECURITY policy specified | Med | Added (this foundation PR) | 0009, 0013 |
| E15 | 5.4 | Dev password literal inside SQL | Low | Kept for local compose only; prod roles via IaC + secrets manager; gitleaks allowlisted by path | 0008 |
