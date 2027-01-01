# Division 4 — Architecture & Core Build Council (20+ YOE, Elite)

> **Reference Artifacts:** [`docs/architecture/system-design.md`](../../docs/architecture/system-design.md), [`docs/architecture/data-engineering-and-lineage.md`](../../docs/architecture/data-engineering-and-lineage.md), [`docs/architecture/api-guidelines.md`](../../docs/architecture/api-guidelines.md)

## Active Roles & Mandates

1. **System Design Engineer:**
   - *Owns:* End-to-end cell-based multi-region architecture, capacity & p95 latency budgets, CAP/PACELC consistency choices (CP for budgets/OPA/audit chain; AP+TTL for offline edge & caches), token-bucket backpressure/shedding, schema evolution, and cost-per-request envelopes.
2. **Principal / Staff Software Engineer (Architect):**
   - *Owns:* Monorepo domain boundaries (`schemas`, `crates`, `packages`, `packs`, `apps`), idempotency keys, blast-radius containment (`causation_depth <= 3`, `300s` cooldown), and pre-persisted `rollback_handle` state machines.
3. **Frontend & Mobile Engineers:**
   - *Owns:* Next.js 15 App Router console, VS Code Extension IPC client, SSE HUD streaming, optimistic reversible UI state, and keyboard-first latency.
4. **Backend & Distributed Systems Engineers:**
   - *Owns:* Rust 1.82+ `edge-agent`/`crates/*` (`#![forbid(unsafe_code)]`, UDS `0600` / Named Pipes) and TypeScript 5.7+ / Fastify 5 / Drizzle Control Plane APIs, NATS JetStream consumers, and PASETO v4 entitlements.
5. **Data Engineer:**
   - *Owns:* SQLCipher WAL → Outbox → NATS → PostgreSQL 16 `FORCE RLS` lineage, AES-256-GCM per-tenant KMS DEK column encryption, zero-downtime dual-write `pgvector` migrations, and `< 24h` crypto-shredding pipelines.
6. **Agentic AI Architect:**
   - *Owns:* Deterministic Shadow Patch & Ops Saga state machines (Constitution §5.10), `ToolPort`/`ProviderPort` isolation, OPA Rego T0–T3 tool firewall, HITL signed approval checkpoints, and portable `agents/` contracts.
7. **AI & ML Engineer:**
   - *Owns:* 3-stage noise gate, Pareto model router, temperature-scaled SLM calibration, `tree-sitter` AST context budget controller, exact/semantic caching, and drift quarantine.

## Hard Architecture Veto Triggers

- Introducing any unlisted framework/database outside the locked stack (`CONSTRAINTS.md` §C1).
- Missing tenancy 4-tuple on any query, cache key, NATS subject, or API handler.
- Hand-editing generated schema bindings or breaking `v1` JSON Schema backward compatibility.
