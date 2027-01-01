# Phase 3 Ticket Queue (`T3.1` → `T3.7`) — Hybrid Sync & Multi-Tenant Cloud Control Plane

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **Modes Unlocked:** **`hybrid` (Edge/VPC ↔ Cloud)** + **`cloud` (Multi-Tenant Regional Cell)**
> **Phase 3 Exit Gate:** `0` cross-tenant reads in live Postgres `FORCE RLS` + `pgvector` attack suite, `0` micro-USD spend cap overruns under 100-worker concurrency, `99.95%` multi-provider failover availability, and lossless offline→online NATS Leafnode WAL sync with expired-TTL protection.

---

## `T3.1` — PostgreSQL 16 `FORCE RLS` Store & Live Cross-Tenant Attack Suite

- **Boundary:** `infra/sql/`, `packages/storage-pg/`, `tests/security/rls_isolation.test.ts`
- **Max Non-Test LOC:** `<= 450 LOC`
- **Traces:** `R-AUD-2`, `P19`, `P32`, OWASP `LLM09`/`ASI06`, `ADR-0004`, `ADR-0007`
- **Deliverables:**
  1. Drizzle ORM repository wrapper forcing every DB operation inside a transaction beginning with `SET LOCAL app.tenant_id` and `SET LOCAL app.org_id` as `uinst_app` (`NOBYPASSRLS`).
  2. Monthly `audit_ledger` partition helper + owner-only TTL reaper for expired `semantic_cache` rows.
  3. Live attack test suite verifying: unset tenant returns `0` rows; Tenant B vector search (`<=>`) and SQL reads return `0` rows of Tenant A; `UPDATE`, `DELETE`, and `TRUNCATE` on `audit_ledger` throw hard DB exceptions.
- **Verification:** `pnpm test:security:rls`

## `T3.2` — Cloud Policy Engine, Hash-Tagged Redis Lua Budgets & `< 1s` Kill Switch

- **Boundary:** `packages/policy-engine/`
- **Max Non-Test LOC:** `<= 350 LOC`
- **Traces:** `R-POL-1..5`, `P22`, `P28`, `P38`, OWASP `LLM06`/`ASI02`, `ADR-0005`, `ADR-0006`
- **Deliverables:**
  1. Redis 7 `EVALSHA` client for `reserve_budget.lua` & `release_budget.lua` (`t:{<tenant_id>}:budget:*`), emitting 80% warning events and hard-blocking frontier egress at 100%.
  2. Distributed `300s` per-resource cooldown lock (`t:{<tenant_id>}:cooldown:<resource_id>`) + Redis pub/sub Global Kill Switch propagating `kill_switch_active=true` to all nodes in `< 1s`.
  3. OPA 1.0 HTTP client with `@uinst/native-core` embedded Rego verification and strict fail-closed `policy.blocked` fallback on timeout.
- **Verification:** `opa test -v infra/policies/ && pnpm --filter @uinst/policy-engine test` (includes 100-worker race test)

## `T3.3` — SDK-Free `ProviderPort` & Pareto Multi-Provider AI Router (`packages/ai-router`)

- **Boundary:** `packages/ai-router/`
- **Max Non-Test LOC:** `<= 650 LOC` (`ProviderPort <= 250 LOC`)
- **Traces:** `R-RTR-1..8`, `P22`, `P25`, `P26`, `P29`, `P33`, `P37`, `P43`, `P46`, `ADR-0018`
- **Deliverables:**
  1. Unified HTTP/2 + SSE `ProviderPort` supporting OpenAI-compatible, Anthropic, Gemini, Ollama, and vLLM endpoints without bloated vendor SDKs, loading catalogs from remote config (zero hardcoded model IDs).
  2. Pareto optimizer ($\arg\max [\alpha \hat{Q} - \beta \hat{C}/B - \gamma \hat{L}/L_{\max}]$) enforcing hard tenant `home_region`, latency $L_{\max}$, and reserved Lua budget constraints.
  3. EWMA health scorer + 60s half-open circuit breaker + rolling 50-call JSON-validity (`< 0.99`) model drift auto-quarantine.
  4. Tenant-isolated Redis exact cache + `FORCE RLS` `pgvector` HNSW semantic cache (`cosine >= 0.94`, exact `kind` + `embedding_model_id` + `invalidation_key`, dual-write migration ready, disabled on T3).
- **Verification:** `pnpm --filter @uinst/ai-router test`

## `T3.4` — NATS JetStream Multi-Tenant Spine & Hybrid Edge-to-Cloud Sync

- **Boundary:** `packages/event-bus/`, `crates/edge-sync/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `R-CORE-2..7`, `P07`, `P18`, `P53`, `P59`, `ADR-0016`, Constitution §5.9
- **Deliverables:**
  1. Subject-isolated JetStream streams (`uinst.v1.<tenant_id>.<pack>`) with 24h `Nats-Msg-Id: <idempotency_key>` deduplication and workspace token-bucket ingress shedding (`burst=100`, `20/s`, preserving `critical`).
  2. Rust `edge-sync` relay streaming scrubbed outbox rows over TLS 1.3 / mTLS Leafnode with monotonic checkpoints, marking offline events past `ttl_seconds` as `EXPIRED` instead of executing stale actions.
  3. Hardened DLQ quarantine & 3-gate replay inspector (fresh `@uinst/native-core` redaction scan + explicit TTL check + Rego dry-run).
- **Verification:** `cargo test -p edge-sync && pnpm --filter @uinst/event-bus test`

## `T3.5` — Centralized OTel GenAI 2026 Telemetry & Hash-Chained Audit Writer

- **Boundary:** `packages/telemetry/`, `packages/audit-ledger/`
- **Max Non-Test LOC:** `<= 400 LOC`
- **Traces:** `R-AUD-1`, `P19`, `P31`, `P49`, Constitution §9.4
- **Deliverables:**
  1. `packages/telemetry/src/semconv.ts` centralizing all OTel GenAI 2026 `gen_ai.*` and `uinst.*` attributes + Prometheus metrics with automated label-cardinality guardrails.
  2. Cloud `audit-ledger` writer using `@uinst/native-core` (`crates/audit-chain`) JCS SHA-256 hashing + periodic Merkle-tree root calculation for WORM anchoring.
- **Verification:** `pnpm --filter @uinst/telemetry test && pnpm --filter @uinst/audit-ledger test`

## `T3.6` — Fastify 5 Control Plane API & PASETO v4 Entitlements (`apps/control-plane`)

- **Boundary:** `apps/control-plane/`
- **Max Non-Test LOC:** `<= 650 LOC`
- **Traces:** `R-ID-2`, `R-BIL-1..2`, `ADR-0012`, `docs/architecture/api-guidelines.md`
- **Deliverables:**
  1. Authenticated endpoints: `POST /v1/ingest`, `POST /v1/route`, `GET /v1/entitlements`, `POST /v1/kill-switch`, `GET /healthz`, `GET /readyz`.
  2. Ed25519 PASETO `v4.public` capability token issuer/verifier (`TTL <= 15m`); expired or offline tokens fail-closed on the edge to Mode 1 Local T0/T1 BYOK.
  3. Mandatory `Idempotency-Key` replay cache (24h), RFC 9457 Problem Details error handler, and unified usage metering writer (`< 1%` drift).
- **Verification:** `pnpm --filter @uinst/control-plane test`

## `T3.7` — Hybrid Customer-VPC / Air-Gapped Runner Deployment Pack

- **Boundary:** `infra/hybrid-vpc/`
- **Max Non-Test LOC:** `<= 300 LOC` (Helm chart + hardened Compose)
- **Traces:** `P39`, `P44`, `ADR-0016`
- **Deliverables:**
  1. Turnkey Helm chart + hardened Compose bundle deploying `uinst` VPC Runner + local vLLM/Ollama + NATS Leafnode inside a customer's AWS/GCP/Azure VPC (raw source code, webhooks, and secrets never leave the customer VPC; supports 100% air-gapped mode).
- **Verification:** `helm lint infra/hybrid-vpc/helm && docker compose -f infra/hybrid-vpc/docker-compose.vpc.yml config`
