# GitHub Copilot Repository Instructions — U-Instinctor

Follow [`AGENTS.md`](../AGENTS.md), [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md), and [`CONSTRAINTS.md`](../CONSTRAINTS.md) at all times:

- **Locked Stack:** Rust 1.82+ (`edge-agent`, `crates/*`), TypeScript 5.7+ / Node 22 LTS / Fastify 5 / Zod / Drizzle (`control-plane`, `packages/*`, `packs/*`), Next.js 15 (`console-web`), PostgreSQL 16 + `pgvector` (`FORCE ROW LEVEL SECURITY`), Redis 7 Lua, NATS JetStream, OPA Rego v1.
- **Security & Tenancy:** Every query, cache key (`t:{<tenant_id>}:...`), NATS subject, and OTel span must propagate `(tenant_id, org_id, workspace_id, environment)`. Fail closed on any error (`policy.blocked`). Persist `rollback_handle` before any T1–T3 mutation. Never interpolate LLM outputs into shell commands. Never hardcode secrets or vendor model IDs.
- **Quality & Verification:** Schema-first changes in `schemas/` validated by `tests/contract/`. Minimal surgical diffs per ticket (`tasks/phase-1.md`). Verify with `./scripts/verify_all.sh`.
