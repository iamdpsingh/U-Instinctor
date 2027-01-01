# ADR-0007: Hardened Audit Ledger — Full Tenancy 4-Tuple, RFC 8785 JCS Chain & `TRUNCATE` Block

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CISO, Data Engineer, Principal Architect
- **Traces to:** Constitution §5.3, §5.4, Errata `E6`–`E9`, `P19`, `P49`

## Context and Problem Statement

Audit review of Constitution §5.3/§5.4 surfaced four gaps: (1) `audit_ledger` lacked `org_id` and `environment`, violating the universal 4-tuple law (§1.5); (2) `P49` promised cryptographic model & policy provenance, yet `audit_entry.v1` lacked `model_id` and `policy_digest`; (3) `canonical_json` and genesis `prev_hash` were unspecified, preventing independent cross-language verification; (4) `BEFORE UPDATE OR DELETE` trigger did not block PostgreSQL `TRUNCATE`.

## Decision Drivers

- Bit-identical SHA-256 chain verification in Rust (`uinst audit verify`), Node.js, and Python auditor scripts.
- Complete DB-level append-only immutability and v1 schema backward compatibility.

## Decision Outcome

1. Add **optional additive** fields `org_id`, `environment`, `model_id`, `policy_digest`, `trace_id` to `audit_entry.v1.schema.json` (100% backward-compatible with v1 fixtures) and `NOT NULL` tenancy columns to `audit_ledger` DDL.
2. Pin canonicalization to **RFC 8785 JSON Canonicalization Scheme (JCS)** and per-tenant genesis `prev_hash` to `64 * "0"` (`sequence_num` starting at `1`).
3. Add `BEFORE TRUNCATE` statement trigger on `audit_ledger`, enable `FORCE RLS` on `tenants`, and `REVOKE ALL ... FROM PUBLIC`.

## Verification Artifact

- [`../../schemas/audit/audit_entry.v1.schema.json`](../../schemas/audit/audit_entry.v1.schema.json), [`../../infra/sql/001_multi_tenant_rls.sql`](../../infra/sql/001_multi_tenant_rls.sql), [`../../tests/security/test_policy_and_budget_logic.py`](../../tests/security/test_policy_and_budget_logic.py).
