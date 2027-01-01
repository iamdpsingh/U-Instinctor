# CONSTRAINTS.md — Non-Negotiable Invariants

Every item here is **binding** on humans and AI agents. Violations block merge. Source: Constitution §1.3, §1.5–1.9, §4.2–4.6, §8; corrections from `DECISIONS.md`.

## C1. Locked technology stack (Constitution §1.3)

| Layer | Locked | Forbidden substitutes (non-exhaustive) |
| :--- | :--- | :--- |
| Edge agent, CLI `uinst` & shared native core | Rust ≥ 1.82 (`tokio`, `aho-corasick`, `rusqlite`+SQLCipher, `moka`, `regorus` Rego v1, `notify`, `axum` local IPC, `tree-sitter`, `ed25519-dalek`, `rustls-platform-verifier`) + **`napi-rs` (`@uinst/native-core`)** (`ADR-0017`) | Go/Python daemons, Electron, `openssl`, duplicating Rust security logic in TS |
| Control plane & AI router | TypeScript ≥ 5.7, Node.js 22 LTS, Fastify 5, Zod, Drizzle ORM, `@uinst/native-core`, unified HTTP/2+SSE `ProviderPort <= 250 LOC` (`ADR-0018`) | Express, NestJS, Prisma, Python services, 5 bloated vendor LLM SDKs |
| VS Code extension | TypeScript, VS Code Extension API | — |
| Web console | Next.js 15 App Router, Tailwind v4, Radix UI, TanStack Virtual | Other meta-frameworks / component kits |
| DB + vectors | PostgreSQL 16 + `pgvector`, `FORCE ROW LEVEL SECURITY` | Separate vector DBs (Pinecone, Weaviate…) |
| Cache / locks / budgets | Redis 7 + Lua | Memcached, app-level counters |
| Event bus | NATS JetStream (Leafnodes for edge/VPC) | Kafka, RabbitMQ, SQS |
| Policy | OPA + Rego bundles | Hand-rolled `if` chains for authorization |
| Sandbox | Firecracker (fallback gVisor); local: worktree + OS sandbox | Plain Docker with host network |
| Build | pnpm workspaces + Turborepo + Cargo workspace | npm/yarn, Nx, Bazel |

Adding any new runtime dependency category requires an ADR in `DECISIONS.md`.

## C2. Tenancy

- 4-tuple `(tenant_id, org_id, workspace_id, environment)` on **every** table, event, cache key, vector row, NATS subject, audit record, span, and API handler.
- Postgres: `ENABLE` + `FORCE ROW LEVEL SECURITY` on every tenant table; app role `uinst_app` is `NOBYPASSRLS`; every transaction begins with `SET LOCAL app.tenant_id` / `app.org_id`.
- Redis key prefix: `t:{<tenant_id>}:w:<workspace_id>:e:<env>:` (hash-tagged — ADR-0006).
- NATS subjects: `uinst.v1.<tenant_id>.<pack>`.
- **Cross-tenant cache sharing is forbidden. Zero exceptions.**
- Tenant home region is immutable after creation; no cross-region payload replication.

## C3. Security (fail-closed)

- Redaction runs **synchronously at the edge** before WAL, NATS, cache, or LLM. Downstream drops anything whose `redaction_state.status ∉ {verified_clean, redacted}`.
- Untrusted input → nonce-fenced `<untrusted_data nonce="…">`, outputs marked `tainted: true`; tainted outputs cannot drive T2/T3 to non-allowlisted targets.
- **Never** interpolate LLM output into a shell string. Parse with Zod/JSON Schema; call typed tools only.
- Workers/sandboxes hold **zero** secrets; all authenticated egress via the Credential-Injection Proxy.
- Sandbox quotas: read-only rootfs, `cpu=2`, `mem=2GiB`, `pids=128`, `timeout=30s`, egress `deny_all`.
- Plaintext API keys never in Postgres, logs, env of workers, or test fixtures.
- Local IPC: UDS `0600` / named pipe; per-boot 256-bit token; **never bind `0.0.0.0`**.
- Dev infra ports bind to `127.0.0.1` only (ADR-0008).

## C4. Autonomy & reversibility

- Default tier **T1**. T2 only for actions in `allowed_t2_actions` with cooldown (300 s/resource) and rate limit. T3 requires signed approval (`ops_responder`/`org_admin`, TTL ≤ 15 min).
- `rollback_handle` persisted to WAL **before** any T1–T3 mutation.
- `causation_depth > 3` → drop (`loop.prevented`).
- Global kill switch drops an org to T0 in < 1 s.

## C5. Cost & margin

- No paid LLM/sandbox call without atomic Redis pre-flight reservation; post-flight reconcile.
- 80 % cap → warning event; 100 % → hard block frontier egress, downgrade to heuristics + local SLM. No overage without `overage_enabled: true`.
- SaaS gross margin target ≥ 75 %. Any feature whose modeled COGS breaks this needs CFO sign-off (GOVERNANCE.md).

## C6. Contracts & code

- Schema-first; v1 additive-only (optional fields with safe defaults). Breaking change ⇒ v2 + dual-read window.
- Never hand-edit generated code.
- No hardcoded model IDs, tenant IDs, secrets, or vendor URLs in source. Packs request **capability profiles** (`code_patch_fast`, `code_debug_deep`, `ops_rca`, `zero_prompt_assist`).
- Every new execution path emits OTel GenAI spans (constants only from `packages/telemetry/src/semconv.ts`) and a structured audit entry. No PII, prompts, paths, or `event_id` in metric labels.
- **Anti-bloat code density (`ADR-0018`):** `<= 300` non-test LOC per source file; `<= 50` LOC and cyclomatic complexity `<= 12` per function; zero single-implementation wrapper interfaces; write hot/security primitives (`edge-redactor`, `audit-chain`, `policy-eval`, `ast-slicer`) **once in Rust** (`ADR-0017`).
- **Local-First zero-Docker invariant (`ADR-0016`):** `uinst` in `local` mode MUST run as a single `< 20 MB` static binary (`< 35 MB` idle RAM) with **zero** Docker, Postgres, Redis, NATS, or external OPA process required on the laptop.

## C7. Delivery

- One ticket (`T<phase>.<n>`) and one domain boundary per PR (schema codegen excepted).
- `./scripts/verify_all.sh` green before "done". Security-touching changes also run `tests/security/`.
- Conventional Commits; DCO sign-off; squash-merge to `main`.
- AI agents **must not** push to remotes, force-push, rewrite published history, or open PRs unless the human owner explicitly instructs it.

## C8. Hard stops (halt & escalate to a human)

1. Any failure in `tests/security/` (`canary_secret_leaked`, `rls_cross_tenant_read`, `prompt_injection_bypass`, `sandbox_escape`).
2. Any schema change that breaks a v1 golden fixture.
3. Any migration that drops data, disables RLS, or weakens `audit_ledger` immutability.
4. Any build/test step that contacts a production tenant or an unallowlisted external domain.
5. Three consecutive failed fix attempts on the same test (loop breaker).
6. Any request to weaken a constraint in this file without an approved RFC.

## C9. Anti-goals (Constitution §1.9)

Never: an unconstrained "god agent" with root shell; train shared models on tenant data; replace Git/Prometheus/CI runners; a chat-first wrapper requiring manual prompts; silently over-bill a tenant.

## C10. Hippocratic Anti-Harm Constraints ("Solve Problems, Never Create a New One" — `docs/research/industry-problems-and-zero-harm-cure.md`)

1. **Immutable Test Guard (`R-DEV-5`):** Runtime patch workers (`dev-shadow-patcher`) MUST NEVER delete, skip, or modify existing test files/assertions to manufacture a green `Pass@1` build unless the user explicitly invokes test-update mode.
2. **Zero Unsolicited PR / Notification Spam:** Never auto-open PRs, push branches, or post bot comments without explicit user action (`[P] Open PR`) or explicit workspace opt-in; discard non-compiling candidate patches silently.
3. **Config-Drift Freeze (`R-OPS-6`):** Block automated `T2` production actions whenever `config_drifted == true` (`autonomy.rego` reason `config_drift_detected`).
4. **Laptop Resource & Battery Respect:** Keep idle RAM `< 35 MB`, idle CPU `< 1%`, local WAL + worktree temp storage hard-capped at `<= 512 MB` (auto-GC), and automatically suspend local SLM inference when unplugged laptop battery `< 20%` or free RAM `< 3 GiB`.
5. **Graceful Budget Degradation:** Hitting 100% spend cap downgrades smoothly to Local-First `T0/T1` diagnostics—never bricking developer or SRE tools mid-incident.
