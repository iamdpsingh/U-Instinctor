# PROJECT_CONTEXT.md — Compact Context Pack

> Load this file **instead of** the full 1,000-line Constitution on routine turns. Open specific Constitution sections only when a task needs them (use the section index below).

## 1. One-paragraph thesis
Enterprises suffer alert fatigue (73% had an outage from an ignored alert), AI agent sprawl (94% concerned), and ungoverned AI spend (two-thirds over budget). U-Instinctor replaces three separate products (dev auto-fixer, LLM gateway, self-healing ops) with **one** event spine: every signal → one CloudEvents v1 envelope → synchronous edge redaction → 3-stage noise gate → Pareto model router → OPA-governed action with a persisted rollback handle → hash-chained audit. Monetized open-core: free Rust edge daemon (trust) → Pro (\$19–29/mo) → Team (\$49–79/seat) → Enterprise (\$1.5k+/mo).

## 2. Ten invariants you must never break
1. **Constitution authority** — `master_blueprint_U-Instinctor.md` wins; changes need an RFC (`docs/rfcs/`).
2. **Locked stack** — Rust 1.82+ edge, TS 5.7/Node 22 + Fastify 5/Zod/Drizzle, Next.js 15, PG16 + pgvector, Redis 7, NATS JetStream, OPA, Firecracker/gVisor, pnpm + Turborepo + Cargo.
3. **Schema-first** — contracts in `schemas/` → `tests/contract/` → codegen. Never hand-edit generated code. v1 is additive-only.
4. **Tenancy 4-tuple everywhere** — `tenant_id, org_id, workspace_id, environment` on every row, key, subject, query, span.
5. **Fail-closed** — any error in redaction, policy, budget, auth, or entitlement aborts and emits `policy.blocked`.
6. **Reversibility law** — no T1/T2/T3 mutation without a `rollback_handle` persisted to the WAL *first*.
7. **Zero stubbed security** — never merge no-op redactor, RLS, Rego, budget Lua, credential proxy, or rollback persistence.
8. **No secrets in workers** — credential-injection proxy only; sandbox egress `deny_all`.
9. **No hardcoded model IDs / tenant IDs / secrets** — capability profiles + remote config.
10. **One ticket, one boundary per PR** — run `./scripts/verify_all.sh` before done.

## 3. Autonomy tiers
`T0` observe/advise · `T1` shadow (default; 1-click accept) · `T2` allowlisted idempotent auto-exec with cooldown · `T3` signed human approval (TTL ≤ 15 min).

## 4. Current phase
**Phase 0 (Foundation)** complete on branch `feat/foundation-governance-agents-ci`. **Next: Phase 1 tickets T1.1 → T1.10** (see `STATUS.md`, `tasks/phase-1.md`).

## 5. Where things live
| Need | Go to |
| :--- | :--- |
| Requirements & acceptance | `SPEC.md` |
| Invariants, stack, hard stops | `CONSTRAINTS.md` |
| Runtime & delivery flows | `FLOW.md` |
| Why a choice was made | `DECISIONS.md` |
| Blueprint defects & corrections | `docs/blueprint-errata.md` |
| What to do next | `STATUS.md`, `tasks/phase-1.md` |
| How agents must behave | `AGENTS.md`, `.agents/rules/` |
| Step-by-step procedures | `.agents/skills/*/SKILL.md`, `.agents/workflows/` |
| Council role personas | `.agents/roles/` |
| Reusable agent manifests | `agents/` |
| System design & capacity | `docs/architecture/system-design.md` |
| Threat model | `docs/security/threat-model.md` |
| AI evals & model governance | `docs/ai/` |

## 6. Constitution section index (`master_blueprint_U-Instinctor.md`)
| § | Topic | Approx. lines |
| :-- | :--- | :--- |
| 1.1–1.9 | Market, stack, pricing, tenancy, residency, RBAC, metering, autonomy | 10–111 |
| 2.1–2.3 | 60-problem taxonomy (P01–P60) | 112–190 |
| 2.4 | 10 lethal failure-to-defense playbooks | 191–222 |
| 3 | Routing math, calibration, AST slicing, embeddings, eval gates | 223–274 |
| 4 | Monorepo layout, slicing rules, checklists, agent rules, MCP, credential broker | 275–410 |
| 5.1–5.3 | JSON schemas (envelope, packs, audit) | 411–588 |
| 5.4–5.6 | SQL FORCE RLS, Redis Lua, OPA Rego | 589–779 |
| 5.7–5.10 | IPC, compose, WAL/outbox/DLQ, state machines | 780–850 |
| 6 | Noise gate, redactor, caching, routing, three packs | 851–887 |
| 7 | Cross-OS blockers playbook | 888–898 |
| 8 | Sandboxing, prompt-injection, circuit breakers, OWASP 2026 matrix | 899–932 |
| 9 | Ticket queue, roadmap, SLOs, test matrix, OTel, policy YAML, refs, uncertainty ledger | 933–1065 |
| 10 | Porsche-grade UI/UX & design tokens | 1066–1085 |
