# STATUS.md — Live Project Status

_Last updated: 2026-12-30 · Owner: Dhruv Pratap Singh · Branch: `feat/foundation-governance-agents-ci`_

> Agents: update this file in the **same PR** as the ticket you complete. Keep entries factual: what is merged, what is verified, by which command.

## Current phase: Phase 0 — Foundation ✅ (pending owner review)

| Deliverable | State | Evidence |
| :--- | :--- | :--- |
| Constitution imported verbatim | ✅ | `master_blueprint_U-Instinctor.md` |
| Governance & operating docs (README, SPEC, CONSTRAINTS, FLOW, DECISIONS, SECURITY, CONTRIBUTING, GOVERNANCE, CoC, LICENSING) | ✅ | root `*.md` |
| AI agent harness (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/`, `.antigravity/`, Cursor/Copilot/Windsurf pointers) | ✅ | `scripts/validate_agents.py` |
| Portable multi-agent library (`agents/`) with JSON Schema + golden evals | ✅ | `scripts/validate_agents.py` |
| Schema-first contracts (envelope, 3 packs, audit, tenant policy) + golden fixtures | ✅ | `python3 tests/contract/test_schemas.py` |
| Infra artifacts (FORCE RLS SQL, Rego + tests, budget Lua, starter policy, dev compose) | ✅ authored · ⏳ runtime-verified in T1.5/T1.6 | `opa test` runs in CI (`policy.yml`) |
| CI/CD: ci, security, codeql, docs, agents, policy, evals, pr-hygiene, ai-review, release | ✅ authored · ⏳ first remote run | `.github/workflows/` |

## Phase 1 queue — Core Spine + Zero-Prompt Router MVP

| Ticket | Scope | State | Notes |
| :--- | :--- | :--- | :--- |
| T1.1 | Cargo + pnpm/Turbo workspace, compose, `verify_all.sh` | 🟡 partial | Compose + gate done; Cargo/pnpm manifests pending |
| T1.2 | Schemas + TS/Rust codegen | 🟡 partial | Schemas + fixtures done; `scripts/codegen_schemas.sh` + `packages/core-contracts` pending |
| T1.3 | `crates/edge-redactor` | ⬜ todo | Spec: SPEC R-RED-* |
| T1.4 | `crates/edge-wal` | ⬜ todo | |
| T1.5 | FORCE RLS SQL + cross-tenant attack tests | 🟡 partial | DDL authored (ADR-0007); `tests/security/rls_isolation.test.ts` pending |
| T1.6 | Policy engine (OPA + Redis Lua) | 🟡 partial | Rego + `opa test` + Lua authored; TS client + concurrency tests pending |
| T1.7 | `packages/ai-router` | ⬜ todo | |
| T1.8 | Audit ledger + OTel semconv | ⬜ todo | |
| T1.9 | `apps/edge-agent` (`uinst`) | ⬜ todo | |
| T1.10 | `apps/control-plane` | ⬜ todo | |

Legend: ⬜ todo · 🟡 partial · 🔵 in review · ✅ done (verified) · ⛔ blocked

## Phase exit gates
| Phase | Gate | State |
| :--- | :--- | :--- |
| 1 | 100 % contract tests, 0 canary leaks, p95 triage < 150 ms, hard caps enforced | ⬜ |
| 2 | 100 % compile-verified Shadow Diffs, clean Undo, 0 working-tree corruption | ⬜ |
| 3 | Rollback < 30 s, loop breaker verified, ≥ 99 % injection block | ⬜ |
| 4 | 0 cross-tenant leakage (pen-test), DR/DLQ drill, SLOs under load | ⬜ |

## Top risks (owner: CTO unless noted)
| # | Risk | Likelihood | Impact | Mitigation | Owner |
| :-- | :--- | :--- | :--- | :--- | :--- |
| 1 | Scope: three products in one = slow time-to-revenue | High | High | Ship Router + Dev Daemon Pro first; Ops pack gated to Team (land→expand) | CEO/CTO |
| 2 | Open-core and commercial code in one public repo | Med | High | Split repos before public release (ADR-0003) | GC |
| 3 | Rego/Lua/SQL defects copied from blueprint | Med | High | Corrected + tested (ADR-0005/6/7) | Principal Eng |
| 4 | Provider model/pricing churn | High | Med | Capability profiles + remote catalog + drift quarantine | AI/ML |
| 5 | Trademark "U-Instinctor" uncleared | Med | High | USPTO/IP India/EUIPO search before launch | GC |
| 6 | Cross-OS PTY/ConPTY effort underestimated | High | Med | Phase 2 spike with kill criteria in `GOVERNANCE.md` | FDE |
| 7 | GitHub Actions pinned by tag, not SHA | Med | Med | Pin to SHAs at first remote push; Dependabot keeps fresh | AppSec |

## Uncertainty ledger status (Constitution §9.7 + additions)
| Item | State |
| :--- | :--- |
| Provider model IDs & pricing | ⏳ unverified — remote config only |
| OTel GenAI semconv (Development stability) | ⏳ unverified — centralize in `semconv.ts` |
| MCP / A2A specs; MCP server tool names & `permissions` keys (ADR-0010) | ⏳ unverified |
| Firecracker / gVisor / OS sandbox APIs | ⏳ unverified |
| Paddle vs Lemon Squeezy (ADR-0014 open) | ⏳ unverified |
| Compliance export schemas (SOC2, GDPR, HIPAA, DPDP) | ⏳ needs counsel |
| Trademark & domain clearance | ⏳ needs counsel |
| OPA image tag & Rego v1 compatibility in CI | ⏳ verify on first CI run |

## Changelog pointer
See [CHANGELOG.md](./CHANGELOG.md).
