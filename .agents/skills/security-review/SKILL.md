---
name: security-review
description: Perform a fail-closed STRIDE and OWASP 2026 LLM/Agentic security audit covering edge redaction, prompt-injection tainting, OPA Rego, Postgres FORCE RLS, sandboxing, secrets, and CI supply chain.
---

# Skill: Fail-Closed Security & OWASP 2026 Audit

## When to Use

Invoke on **every** change touching `crates/edge-redactor`, `packages/policy-engine`, `packages/ai-router`, `packages/sandbox-runner`, `infra/sql`, `infra/policies`, `.github/workflows`, auth/SSO/KMS, or prompt templates.

## Mandatory Audit Gates

1. **Redaction Gate (`LLM02`/`LLM08`):** Is `redaction_state.status in {"verified_clean", "redacted"}` checked at *both* ingress and LLM egress? Zero raw payloads logged at `INFO`/`ERROR`?
2. **Prompt Injection & Taint (`LLM01`/`ASI01`):** Are external inputs wrapped in CSPRNG 128-bit `<untrusted_data nonce="...">` tags with tag-breakout escaping? Are outputs marked `tainted: true` and restricted to `allowlisted_endpoints` in `autonomy.rego`?
3. **Output & Execution Safety (`LLM10`/`ASI05`):** Zero string interpolation into shell/SQL? Strict JSON Schema/Zod parsing? Sandbox configured with RO rootfs, `egress: deny_all`, `cpu=2`, `mem=2GiB`, `pids=128`, `timeout=30s`?
4. **Tenant Isolation (`ASI06`/`LLM09`):** `ENABLE` + `FORCE ROW LEVEL SECURITY` on all tables? `uinst_app` has `NOBYPASSRLS`? `BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE` triggers intact on `audit_ledger`?
5. **Credential Custody (`ASI03`):** Zero secrets in worker env vars, Dockerfiles, SQL migrations (outside local-only dev bootstrap), or test fixtures? Outbound auth strictly via Credential-Injection Proxy?
6. **Autonomy & Reversibility (`ASI02`/`ASI10`):** `rollback_handle` persisted to WAL *prior* to OPA evaluation and mutation? T3 gated by signed approval (`TTL <= 15m`)?
7. **Run Automated Checks:** Execute `python3 tests/security/test_static_invariants.py` (plus `opa test`, `gitleaks`, and live RLS/canary suites). Any failure is a **Hard Stop**.
