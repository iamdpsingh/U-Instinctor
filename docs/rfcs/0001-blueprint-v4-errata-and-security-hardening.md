# RFC-0001: Constitution v4.0 Errata Remediation & Production Security Hardening

- **RFC ID:** `0001`
- **Status:** `Approved`
- **Author(s):** CTO, Principal Architect, CISO, Data Engineer
- **Created:** `2026-12-30`
- **Affects Constitution Sections:** `§1.4, §4.1, §4.5, §5.3–§5.8`
- **Traces to Problem IDs / SPEC Requirements:** `P19`, `P22`, `P28`, `P32`, `P49`, `R-POL-1..2`, `R-AUD-1..2`

## 1. Executive Summary & ROI Justification

Line-by-line Council audit of `master_blueprint_U-Instinctor.md` v4.0 identified 15 production-blocking defects ([`../blueprint-errata.md`](../blueprint-errata.md) `E1–E15`) that would cause runtime crashes in OPA (`eval_conflict_error`), multi-shard Redis Cluster failures (`CROSSSLOT`), SQL `TRUNCATE` audit-tampering bypasses, and LAN-exposed dev databases. Fixing these before Phase 1 coding saves weeks of migration rework and closes critical security holes at \$0 extra infra cost.

## 2. Simplest Vertical Slice & Alternatives Considered

- **Proposed Minimal Design:** Keep `master_blueprint_U-Instinctor.md` untouched as historical baseline; ratify exact fixes in [`ADR-0005`](../adr/0005-rego-v1-deny-precedence-autonomy-policy.md) through [`ADR-0013`](../adr/0013-github-actions-supply-chain-hardening.md) and enforce them directly in `infra/`, `schemas/`, `packages/policy-engine/lua/`, and `tests/security/`.
- **Alternative (Fix ad-hoc during coding):** Rejected — different agents would patch SQL, Rego, and Lua inconsistently.

## 3. Detailed Technical Design

1. **Rego v1 Deny-Precedence (`E1–E3`, `ADR-0005`):** Priority-ranked `deny_candidates` set (`1: global_kill_switch_active` → `6: cooldown_active`) guaranteeing single deterministic `{allow, require_approval, reason}` output.
2. **Cluster-Safe Redis Budget Lua (`E4–E5`, `ADR-0006`):** Hash-tagged `t:{<tenant_id>}:budget:*` keys, strict integer validation, `TTL < 0` enforcement, and `release_budget.lua`.
3. **Audit Immutability & JCS Provenance (`E6–E9`, `ADR-0007`):** Full 4-tuple on `audit_ledger`, `BEFORE TRUNCATE` trigger, `FORCE RLS` on `tenants`, `REVOKE ALL FROM PUBLIC`, RFC 8785 JCS SHA-256 chain (`genesis = 64*'0'`), additive `model_id`/`policy_digest`/`trace_id`.
4. **Loopback Dev Compose & Policy Schema (`E10–E15`, `ADR-0008`, `ADR-0010`, `ADR-0012`):** `127.0.0.1` port bindings, pinned `opa:1.0.0`, complete `tenant_policy.v1.schema.json`, and PASETO `v4.public`.

## 4. Security, Privacy, Licensing & AI Safety Assessment

Eliminates fail-ambiguous OPA HTTP 500s, closes audit truncation vector (`T-12`), prevents local LAN credential exposure, and locks capability tokens against JWT algorithm-confusion bugs.

## 5. Verification, Rollout & Kill Criteria

Enforced on every PR via `tests/contract/test_schemas.py`, `tests/security/test_static_invariants.py`, `tests/security/test_policy_and_budget_logic.py`, and `.github/workflows/policy.yml` (`opa test`).

## 6. Council Sign-Off Table

| Role | Reviewer | Verdict | Notes & Conditions |
| :--- | :--- | :---: | :--- |
| **CTO (Accountable)** | `cto-fde-commander` | `Approve` | Eliminates Phase 1 rework risk |
| **Principal FDE** | `cto-fde-commander` | `Approve` | Unblocks CISO 48h pilot review |
| **CISO** | `legal-privacy-ciso-guardian` | `Approve` | Mandatory `BEFORE TRUNCATE` + loopback binds |
| **CFO (Margin/Spend)** | `executive-board-governor` | `Approve` | Protects `>= 75%` margin in Redis Cluster |
| **GC / CPO** | `legal-privacy-ciso-guardian` | `Approve` | Additive v1 schema preserves Apache-2.0 contract |
| **CAIO / Safety & Evals** | `frontier-ai-chief-scientist` | `Approve` | Adds `model_id` & `policy_digest` provenance |
| **System Design Engineer** | `system-data-architect` | `Approve` | Hash-tag co-location verified |
