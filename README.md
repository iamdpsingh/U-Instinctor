# U-Instinctor

> **One event-driven core. Three reflex packs. Local-First → Hybrid VPC → Multi-Tenant Cloud. Zero prompts. Fail-closed by default.**

U-Instinctor is a **Local-First**, hybrid- and cloud-scalable **Sense → Instinct Core (Triage + Router) → Action** platform (`< 20 MB` standalone Rust `uinst` binary with **zero Docker required locally**, scaling seamlessly to Hybrid VPC Leafnodes and Multi-Tenant Cloud Regional Cells) that unifies three products on one governed spine:

| Reflex pack | What it does | Default autonomy |
| :--- | :--- | :--- |
| **Zero-Prompt AI Router & Gateway** | Infers intent from IDE/terminal/clipboard context, slices minimal AST context, routes across heuristics → calibrated local SLM → frontier LLM under hard budgets | T1 (Shadow) |
| **Dev Daemon (Shadow Mode)** | Watches failing commands/diagnostics, generates patches in an isolated Git worktree, surfaces only compile-verified diffs with 1-click Apply/Undo | T1 (Shadow) |
| **Self-Healing Ops Engine** | Ingests webhooks/metrics/logs, matches declarative runbooks, executes allowlisted idempotent T2 actions, gates T3 behind signed human approval with compensating rollback | T2 allowlist / T3 gated |

> [!IMPORTANT]
> The binding source of truth is [`master_blueprint_U-Instinctor.md`](./master_blueprint_U-Instinctor.md) (the **Constitution**). Every other document derives from it. Where this repo corrects a defect in the Constitution, the correction is recorded in [`DECISIONS.md`](./DECISIONS.md) and [`docs/blueprint-errata.md`](./docs/blueprint-errata.md).

## Status

**Phase 0 — Foundation (docs, governance, agent harness, contracts, CI).** No production runtime code yet. See [`STATUS.md`](./STATUS.md) for the live ticket board.

## Read in this order

| # | Document | Purpose |
| :-- | :--- | :--- |
| 1 | [GOAL.md](./GOAL.md) | **North-Star Broad Goal & `/goal` Autonomous Execution Charter** (End-state definition of done across Local, Hybrid & Cloud) |
| 2 | [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) | 5-minute compact context pack (load this first — humans and AI agents) |
| 3 | [PLAN.md](./PLAN.md) | **Master Phase 0 → Phase 6 build plan** (Local-First, Hybrid VPC & Cloud topologies, LOC budgets, international standards) |
| 4 | [SPEC.md](./SPEC.md) | Product + technical specification with acceptance criteria |
| 5 | [CONSTRAINTS.md](./CONSTRAINTS.md) | Non-negotiable invariants, zero-bloat stack, anti-goals, hard stops |
| 6 | [FLOW.md](./FLOW.md) | Local / Hybrid / Cloud flows, state machines, and engineering delivery flow |
| 7 | [DECISIONS.md](./DECISIONS.md) | Architecture Decision Records (`ADR-0001`–`ADR-0018` in [`docs/adr/`](./docs/adr/README.md)) |
| 8 | [STATUS.md](./STATUS.md) | Live Phase 0–6 ticket board (`T1.1`–`T6.5`), risks, uncertainty ledger |
| 9 | [AGENTS.md](./AGENTS.md) | Operating contract for every AI coding agent (Antigravity, Claude, Codex, Cursor, Copilot, Gemini) |
| 10 | [SECURITY.md](./SECURITY.md) | Vulnerability disclosure, trust boundaries, OWASP 2026 mapping |
| 11 | [CONTRIBUTING.md](./CONTRIBUTING.md) | Branching, commits, PR gates, DCO/CLA |
| 12 | [GOVERNANCE.md](./GOVERNANCE.md) | Council RACI, board-level kill criteria, compliance calendar |

Deep dives live in [`docs/`](./docs/README.md): system design, threat model, AI system card, eval spec, GTM & unit economics, runbooks, RFC/ADR templates.

## Repository map

```text
U-Instinctor/
├── master_blueprint_U-Instinctor.md   # Constitution (RFC-gated)
├── *.md                               # Governance & operating docs (this layer)
├── .agents/                           # Antigravity workspace: rules, skills, workflows, council roles
├── .antigravity/                      # Blueprint §4.4/§4.5 agent rules + least-privilege MCP config
├── agents/                            # Portable, schema-validated multi-agent library (reusable across projects)
├── .github/                           # CI, security, docs, agents, evals, PR hygiene workflows + templates
├── schemas/                           # Schema-first contracts (CloudEvents v1, pack payloads, audit, tenant policy)
├── infra/                             # SQL (FORCE RLS), OPA Rego (+tests), starter tenant policy
├── packages/policy-engine/lua/        # Atomic Redis budget reservation scripts
├── tests/contract/                    # Schema golden fixtures + contract tests
├── tasks/                             # Complete agent-executable ticket specs Phases 1-6 (T1.1-T6.5)
├── scripts/                           # verify_all.sh (single CI gate) + validators
└── docs/                              # Architecture, AI, security, governance, GTM, runbooks
```

The full target monorepo layout (Rust crates, TS packages, packs, apps) is defined in Constitution §4.1 and is created ticket-by-ticket — never speculatively.

## Quick start (contributors & agents)

```bash
# 1. Verify the repository gate (docs, agents, schemas, policies; code suites auto-detected)
./scripts/verify_all.sh

# 2. Local infra (Postgres16+pgvector, Redis7, NATS JetStream, OPA) — bound to 127.0.0.1 only
docker compose -f docker-compose.dev.yml up -d

# 3. Pick the next ticket from STATUS.md, then follow .agents/workflows/implement-ticket.md
```

## Licensing

Open-core. Root [`LICENSE`](./LICENSE) is **Apache-2.0, Copyright 2026 Dhruv Pratap Singh**, covering the open-core surface. Commercial modules are governed by [`LICENSING.md`](./LICENSING.md). Read it before contributing or redistributing.

## Author & owner

**Dhruv Pratap Singh** — Founder, U-Instinctor. Security reports: see [SECURITY.md](./SECURITY.md).
