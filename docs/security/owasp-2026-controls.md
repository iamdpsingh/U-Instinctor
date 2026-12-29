# OWASP 2026 Controls → Implementation → Test Traceability

Source matrix: Constitution §8.4. This file binds each control to a code location and a test so CI can prove coverage.

| OWASP | Control | Implementation path (planned) | Test (planned) | Phase |
| :--- | :--- | :--- | :--- | :--- |
| LLM01 / ASI01 | Nonce framing, taint propagation, OPA allowlist | `packages/ai-router/src/prompt/frame.ts`, `infra/policies/autonomy.rego` | `tests/security/prompt_injection/*`, `infra/policies/autonomy_test.rego` | 1 |
| LLM02 / LLM08 | Sync edge redaction, blocked apps | `crates/edge-redactor` | `tests/security/redactor_canaries` | 1 |
| LLM03 / ASI02 | Autonomy tiers, rollback handle law | `packages/policy-engine`, `crates/edge-wal` | `autonomy_test.rego`, `tests/chaos/rollback_*` | 1–3 |
| LLM04 / ASI04 | Lockfiles, ToolPort, sandbox egress deny | `packages/sandbox-runner`, `.github/workflows/security.yml` | `tests/security/sandbox_escape` | 2 |
| LLM05 / LLM09 / ASI06 | RLS semantic cache, invalidation keys | `infra/sql/001_multi_tenant_rls.sql`, `packages/ai-router/src/cache` | `tests/security/rls_isolation`, cache tests | 1 |
| LLM06 | Noise gate, Lua budgets, shedding | `packages/policy-engine/lua/*`, `packages/ai-router/src/gate` | `tests/load/spend_cap`, Lua concurrency test | 1 |
| LLM07 | Compile@1 gate, SLO post-verify | `packs/dev-daemon`, `packs/self-healing-ops` | `tests/evals/compile_at_1` | 2–3 |
| LLM10 / ASI05 | Zod/JSON-schema output parsing, no shell interpolation | `packages/core-contracts`, lint rule `no-shell-interp` | `tests/security/output_handling` | 1 |
| ASI03 | Credential-Injection Proxy, mTLS, SCIM revoke | `apps/control-plane/src/credproxy` | `tests/security/credential_proxy` | 3 |
| ASI07 / ASI08 | Authenticated envelopes, causation cap, cooldown | `packages/policy-engine`, NATS accounts | `tests/chaos/loop_storm` | 1–3 |
| ASI09 / ASI10 | Transparent diff + cost strip, kill switch, WORM audit | `apps/console-web`, `packages/audit-ledger` | `tests/security/kill_switch`, audit tamper | 1–4 |

CI rule (Phase 1+): `scripts/verify_all.sh` fails if a row's test path exists in this table but the directory is missing once its phase is active (`OWASP_ENFORCE_PHASE` env).
