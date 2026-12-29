# Phase 1 Execution Queue (`T1.1` → `T1.10`) — Agent-Ready Ticket Specs

> **Authority:** Constitution §9.1 · **Current Status:** [`STATUS.md`](../STATUS.md)
> **Rule:** One ticket and one domain boundary per PR (`CONSTRAINTS.md` §C7). Run `./scripts/verify_all.sh` before marking any ticket complete.

---

## `T1.1` — Initialize Rust + pnpm/Turborepo Workspace & Local Infra Gate
- **Domain Boundary:** Workspace root build manifests (`Cargo.toml`, `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`)
- **Traces:** `P09`, `P40`, Constitution §1.3, §4.1, §5.8
- **Already Completed in Phase 0:** `docker-compose.dev.yml` (loopback-pinned per ADR-0008), `scripts/verify_all.sh`
- **Remaining Deliverables:**
  1. Root `Cargo.toml` workspace declaring members `crates/edge-redactor`, `crates/edge-wal`, `crates/edge-observers`, `apps/edge-agent` with workspace-pinned Rust 1.82+ edition `2021`, `#![forbid(unsafe_code)]` lint profile, and permissive-only dependencies.
  2. Root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, and `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`, Node 22 LTS).
- **Acceptance & Verification:** `docker compose -f docker-compose.dev.yml config && cargo check --workspace && pnpm turbo run build lint test && ./scripts/verify_all.sh`

## `T1.2` — Schema-First Contracts & Rust/TypeScript Codegen
- **Domain Boundary:** `schemas/**`, `scripts/codegen_schemas.sh`, `packages/core-contracts/`
- **Traces:** `R-CORE-1`, `P07`, `P48`, `P54`, Constitution §4.2, §5.1–§5.3
- **Already Completed in Phase 0:** All 6 JSON Schemas (`schemas/events/*.json`, `schemas/audit/*.json`, `schemas/policies/*.json`) + golden contract test suite (`tests/contract/test_schemas.py`).
- **Remaining Deliverables:**
  1. `scripts/codegen_schemas.sh` deterministically generating TypeScript + Zod validators into `packages/core-contracts/src/generated/` and Rust `serde` structs into shared contract types.
  2. CI drift check verifying `scripts/codegen_schemas.sh` produces zero `git diff`.
- **Acceptance & Verification:** `./scripts/codegen_schemas.sh && git diff --exit-code && pnpm --filter @uinst/core-contracts test`

## `T1.3` — Fail-Closed Edge Redaction Engine (`crates/edge-redactor`)
- **Domain Boundary:** `crates/edge-redactor/`, `tests/security/redactor*`
- **Traces:** `R-RED-1..4`, `P08`, `P24`, OWASP `LLM02`/`LLM08`, Constitution §6.2
- **Deliverables:**
  1. Regex detectors (AWS `AKIA*`, GCP service JSON, JWT, Bearer/OAuth, PEM keys, Postgres/Mongo/Redis URIs, GitHub/Stripe/Slack/OpenAI/Anthropic/Google API keys).
  2. Contextual Shannon entropy scanner (`H >= 4.5` bits/char, `len >= 20`).
  3. PII detectors (emails, E.164 phones, SSN, India Aadhaar/PAN, Luhn-validated payment cards, configurable RFC1918/internal IPs).
  4. Session-scoped deterministic placeholder map (`<REDACTED_AWS_KEY_1>`) + SHA-256 `scanner_digest` + fail-closed `RedactionState`.
  5. Criterion benchmark proving p95 `< 50ms` on 16 KiB payloads + 50+ canary secret corpus test.
- **Acceptance & Verification:** `cargo test -p edge-redactor` (0/50+ canary secrets leaked)

## `T1.4` — Encrypted SQLite WAL & Transactional Outbox (`crates/edge-wal`)
- **Domain Boundary:** `crates/edge-wal/`, `tests/chaos/wal_crash*`
- **Traces:** `R-CORE-5`, `R-CORE-6`, `P53`, `P59`, Constitution §5.9
- **Deliverables:**
  1. `rusqlite` + SQLCipher WAL (`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;`) refusing any event whose `redaction_state.status` is not `verified_clean` or `redacted`.
  2. Persisted `rollback_handle` ledger table (enforcing the Reversibility Law before T1–T3 execution).
  3. Monotonic outbox checkpointing + `ttl_seconds` offline expiry transition (`EXPIRED`).
  4. Subprocess `SIGKILL` chaos test verifying zero corrupted frames and zero duplicate replay.
- **Acceptance & Verification:** `cargo test -p edge-wal`

## `T1.5` — PostgreSQL 16 `FORCE RLS` & Cross-Tenant Attack Suite
- **Domain Boundary:** `infra/sql/001_multi_tenant_rls.sql`, `tests/security/rls_isolation.test.ts`
- **Traces:** `R-AUD-2`, `P19`, `P32`, OWASP `LLM09`/`ASI06`, ADR-0004, ADR-0007
- **Already Completed in Phase 0:** Hardened `infra/sql/001_multi_tenant_rls.sql` + static DDL invariant tests.
- **Remaining Deliverables:**
  1. Live integration test against `pgvector/pgvector:pg16` connecting as `uinst_app` (`NOBYPASSRLS`).
  2. Attack tests: unset `app.tenant_id` returns 0 rows; Tenant B querying Tenant A's `events_outbox`, `semantic_cache` (`<=>` vector search), and `audit_ledger` returns 0 rows; `UPDATE`, `DELETE`, and `TRUNCATE` on `audit_ledger` raise hard exceptions.
- **Acceptance & Verification:** `pnpm test:security:rls`

## `T1.6` — Policy Engine Client (OPA Rego T0–T3 + Atomic Redis Budget Lua)
- **Domain Boundary:** `packages/policy-engine/`
- **Traces:** `R-POL-1..5`, `P22`, `P28`, `P38`, OWASP `LLM06`/`ASI02`, ADR-0005, ADR-0006
- **Already Completed in Phase 0:** `infra/policies/autonomy.rego`, `infra/policies/autonomy_test.rego`, `packages/policy-engine/lua/{reserve,release}_budget.lua`.
- **Remaining Deliverables:**
  1. TypeScript `PolicyEngine` wrapper calling OPA sidecar + loading hash-tagged Redis Lua scripts (`EVALSHA`), failing closed (`policy.blocked`) on any network/timeout error.
  2. Distributed `300s` per-resource cooldown lock + `causation_depth <= 3` check + `< 1s` Global Kill Switch cache invalidation.
  3. 100-worker parallel Redis concurrency test proving spend never exceeds `ws_daily_cap_micro_usd` or `tenant_monthly_cap_micro_usd` by even 1 micro-USD.
- **Acceptance & Verification:** `opa test infra/policies -v && pnpm --filter @uinst/policy-engine test`

## `T1.7` — 3-Stage Noise Gate & Cost-Quality-Latency Pareto AI Router
- **Domain Boundary:** `packages/ai-router/`
- **Traces:** `R-RTR-1..8`, `P22`, `P25`, `P26`, `P29`, `P33`, `P37`, `P43`, `P46`, Constitution §3.1–§3.4, §6.1–§6.4
- **Deliverables:**
  1. Stage 1 deterministic coalescer/debouncer (`< 5ms`, `>= 85%` noise reduction on replay fixture).
  2. Stage 2 temperature-scaled (`ECE <= 0.03`) triage client with conservative escalation band `[0.15, 0.80]`.
  3. Stage 3 Pareto selector over remote-config capability profiles enforcing hard residency, latency, and budget constraints + health-scored 60s circuit breaker + rolling 50-call JSON-validity drift quarantine.
  4. Tenant-prefixed Redis exact cache + `FORCE RLS` `pgvector` semantic cache (`cosine >= 0.94`, exact `kind` + `invalidation_key` match, disabled for T3) + nonce-fenced prompt builder (`tainted` flag).
- **Acceptance & Verification:** `pnpm --filter @uinst/ai-router test`

## `T1.8` — Hash-Chained Audit Ledger & Centralized OTel GenAI 2026 Telemetry
- **Domain Boundary:** `packages/audit-ledger/`, `packages/telemetry/`
- **Traces:** `R-AUD-1`, `P19`, `P31`, `P49`, ADR-0007, Constitution §9.4
- **Deliverables:**
  1. RFC 8785 JCS canonicalizer + SHA-256 chain writer (`genesis = "0".repeat(64)`) + standalone `verifyChain()` detecting any 1-bit payload mutation, reordering, or sequence gap.
  2. `packages/telemetry/src/semconv.ts` centralizing all OTel GenAI 2026 `gen_ai.*` and `uinst.*` constants with cardinality-safe Prometheus metrics.
- **Acceptance & Verification:** `pnpm --filter @uinst/audit-ledger test && pnpm --filter @uinst/telemetry test`

## `T1.9` — Rust Edge Agent & CLI (`apps/edge-agent` — `uinst`)
- **Domain Boundary:** `apps/edge-agent/`
- **Traces:** `P39`, `P40`, `P56`, Constitution §5.7, §7, §10.1
- **Deliverables:**
  1. Static CLI binary (`uinst init`, `uinst status`, `uinst shadow list|apply|undo`, `uinst audit verify`, `uinst cache flush`, `--json` output mode) + hardware tier auto-detector (Tier L/M/H) + `rustls-platform-verifier`.
  2. Local IPC server (`axum` over Unix Domain Socket `0600` / Windows Named Pipe, per-boot 256-bit `X-UInst-Token`, SSE `/v1/stream/hud`, never binding `0.0.0.0`).
- **Acceptance & Verification:** `cargo test -p edge-agent`

## `T1.10` — Multi-Tenant Fastify Control Plane MVP (`apps/control-plane`)
- **Domain Boundary:** `apps/control-plane/`
- **Traces:** `R-ID-2`, `R-BIL-1..2`, ADR-0012, Constitution §1.4, §1.7, §9.1
- **Deliverables:**
  1. Fastify 5 + Zod API implementing `/v1/ingest`, `/v1/route`, `/v1/entitlements` (PASETO v4.public, `TTL <= 15m`), `/healthz`, `/readyz`.
  2. Mandatory tenancy transaction middleware (`SET LOCAL app.tenant_id`, `SET LOCAL app.org_id`), RFC 9457 Problem Details errors, `Idempotency-Key` enforcement, and unified usage metering writer.
- **Acceptance & Verification:** `./scripts/verify_all.sh` (all Phase 1 exit gates green)

---

## Subsequent Phases (Gated per `GOVERNANCE.md` §2)
- **Phase 2 (`T2.1–T2.6`):** `crates/edge-observers` (PTY/ConPTY + `tree-sitter` AST slicer), `packages/sandbox-runner` (detached Git worktrees), `packs/dev-daemon`, `packs/zero-prompt-router` HUD, `apps/vscode-extension`.
- **Phase 3 (`T3.1–T3.6`):** Credential-Injection Proxy, `packs/self-healing-ops` signed webhook/OTel ingestors, declarative YAML runbook engine, T2/T3 Saga state machine + SLO post-verifier + compensating rollback.
- **Phase 4 (`T4.1–T4.6`):** OIDC/SAML SSO + SCIM (`<= 60s` revocation), BYOK/KMS envelope crypto-shredding, MoR billing integration, WORM Merkle-anchored compliance export, `apps/console-web` Next.js 15 Porsche Cockpit.
