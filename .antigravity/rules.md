# Antigravity Agent Rules — U-Instinctor

> **Canonical Operating Contract:** [`../AGENTS.md`](../AGENTS.md) · **Constitution:** [`../master_blueprint_U-Instinctor.md`](../master_blueprint_U-Instinctor.md) (§4.4)

1. **Constitution Authority:** `master_blueprint_U-Instinctor.md` (+ accepted ADRs in `DECISIONS.md`) is the binding source of truth. Never deviate from the locked stack (§1.3 / `CONSTRAINTS.md` §C1).
2. **Schema-First Discipline:** Author all cross-boundary contracts in `schemas/` first, verify via `tests/contract/`, and generate bindings with `scripts/codegen_schemas.sh`. Never hand-edit generated files.
3. **Tenancy Everywhere:** Every DB table, SQL query, Redis key (`t:{<tenant_id>}:...`), NATS subject, `pgvector` query, OTel span, and API handler MUST enforce `(tenant_id, org_id, workspace_id, environment)`.
4. **Zero Stubbed Security:** Never commit placeholder implementations of `edge-redactor`, Postgres `FORCE RLS`, OPA `autonomy.rego`, Redis budget Lua, Credential Proxy, or `rollback_handle` persistence.
5. **Fail-Closed Default:** Any unhandled error in redaction, policy check, budget reservation, or entitlement verification MUST abort execution and emit `policy.blocked`.
6. **Atomic Vertical Slices:** Scope every PR to one ticket (`T<phase>.<n>`) and one domain boundary unless schema codegen requires synchronized updates. Never push or open a PR unless the human owner explicitly instructs.
7. **Verification Gate:** Run `./scripts/verify_all.sh` before marking any ticket complete.
8. **Hard Stop Conditions (Halt & Escalate):**
   - Any failure in `tests/security/` (`canary_secret_leaked`, `rls_cross_tenant_read`, `prompt_injection_bypass`, `sandbox_escape`).
   - Any schema change breaking `v1` golden fixtures.
   - Any migration dropping data, disabling RLS, or weakening `audit_ledger` immutability triggers.
   - Any build/test step attempting to contact a production tenant or unallowlisted external domain.
   - 3 consecutive automated fix attempts failing on the same test (loop breaker).
