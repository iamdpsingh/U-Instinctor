# ADR-0004: Canonical Tenancy 4-Tuple & PostgreSQL `FORCE ROW LEVEL SECURITY`

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CTO, CISO, Data Engineer
- **Traces to:** Constitution §1.5, §5.4, `P32`, OWASP `LLM09`/`ASI06`

## Context and Problem Statement

Application-level `WHERE tenant_id = ?` filters inevitably suffer human or ORM omissions, causing catastrophic cross-tenant data or semantic-cache leakage in multi-tenant AI SaaS (`P32`).

## Decision Drivers

- Cryptographic and database-engine-enforced isolation even under application bugs.
- Uniform tenancy key across SQL, Redis, NATS, `pgvector`, KMS DEKs, and OTel spans.

## Considered Options

1. Application-level `WHERE` filtering only.
2. Separate physical PostgreSQL database per Pro/Team customer.
3. **Mandatory 4-tuple `(tenant_id, org_id, workspace_id, environment)` everywhere + PostgreSQL 16 `ENABLE` & `FORCE ROW LEVEL SECURITY` under a `NOBYPASSRLS` role (`uinst_app`).**

## Decision Outcome

Chosen option: **Option 3**. Every transaction executes `SET LOCAL app.tenant_id` and `SET LOCAL app.org_id` from the authenticated principal. If unset, `NULLIF(current_setting('app.tenant_id', true), '')::uuid` evaluates `NULL`, matching **zero rows (fail-closed)**. Enterprise tier additionally supports dedicated regional cells / VPCs.

## Verification Artifact

- [`../../infra/sql/001_multi_tenant_rls.sql`](../../infra/sql/001_multi_tenant_rls.sql) & [`../../tests/security/test_static_invariants.py`](../../tests/security/test_static_invariants.py).
