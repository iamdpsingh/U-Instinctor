# ADR-0005: OPA Rego v1 Deny-Precedence Single Deterministic Autonomy Policy

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Principal Architect, CISO, Agentic AI Architect
- **Traces to:** Constitution §5.6, Errata `E1`–`E3`, `P28`, OWASP `ASI02`/`ASI10`

## Context and Problem Statement

Constitution §5.6 wrote `decision := ...` as multiple complete Rego rules. In OPA, whenever an input violates two rules simultaneously (e.g. `redaction_unverified` AND `missing_rollback_handle`), OPA throws `eval_conflict_error: complete rules must not produce multiple outputs` instead of returning a structured `{allow, require_approval, reason}` decision for `audit_ledger`. It also omitted `import rego.v1`, Global Kill Switch handling, and T3 cooldown checks.

## Decision Drivers

- 100% deterministic reason codes on single and multi-violation inputs.
- Fail-closed `default decision` (`allow: false`) and `< 1s` Global Kill Switch override.
- Portable across both OPA 1.0 server and embedded pure-Rust `regorus`/WASM (`ADR-0017`).

## Considered Options

1. Keep multiple complete rules and catch HTTP 500 errors in the caller.
2. **Collect violations in a priority-ranked `deny_candidates` set (`import rego.v1`), emit the lowest-numbered priority reason when `count(deny_candidates) > 0`, and gate `T0–T3` allow/approval rules behind `count(deny_candidates) == 0`.**

## Decision Outcome

Chosen option: **Option 2**. Priority order: (1) `global_kill_switch_active`, (2) `redaction_unverified`, (3) `causation_depth_exceeded`, (4) `missing_rollback_handle`, (5) `tainted_unallowlisted_target`, (6) `cooldown_active`.

## Verification Artifact

- [`../../infra/policies/autonomy.rego`](../../infra/policies/autonomy.rego), [`../../infra/policies/autonomy_test.rego`](../../infra/policies/autonomy_test.rego), `.github/workflows/policy.yml`.
