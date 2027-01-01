# AGENTS.md — Operating Contract for AI Coding Agents

Applies to **every** AI agent working in this repository: Antigravity, Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Windsurf, and any multi-agent system built from `agents/`. Tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules/`, `.github/copilot-instructions.md`, `.windsurfrules`) only point here.

## 0. Load order (context budget)

1. `GOAL.md` & `PROJECT_CONTEXT.md` (always) → 2. `CONSTRAINTS.md` (always) → 3. `PLAN.md` + the ticket in `tasks/phase-*.md` + `STATUS.md` row → 4. only the Constitution sections the ticket cites (line index in `PROJECT_CONTEXT.md` §6) → 5. relevant `.agents/skills/*/SKILL.md` (and `.agents/workflows/autonomous-goal-loop.md` for `/goal` multi-ticket runs).
Do not load the full Constitution or re-read files already in context.

## 1. Prime directives

1. **Constitution authority.** `master_blueprint_U-Instinctor.md` + accepted ADRs are law. On conflict, stop and report; do not improvise.
2. **Think before coding** (Karpathy): state assumptions, surface trade-offs, ask when ambiguous.
3. **Simplicity & anti-bloat density (`ADR-0017`, `ADR-0018`):** minimum code for the ticket (`<= 300` non-test LOC/file, `<= 50` LOC/fn); write shared hot/security primitives (`edge-redactor`, `audit-chain`, `policy-eval`, `ast-slicer`) **once in Rust** and consume via `@uinst/native-core` (`napi-rs`); keep `local` mode zero-Docker (`ADR-0016`).
4. **Surgical changes:** every changed line traces to the ticket. Don't refactor neighbors.
5. **Goal-driven:** convert the ticket into verifiable checks; loop until `./scripts/verify_all.sh` is green.
6. **Fail-closed, reversible, tenant-scoped, schema-first** — see `CONSTRAINTS.md`.

## 2. Pre-edit checklist (Constitution §4.3)

- [ ] Ticket ID (`T<phase>.<n>`), Problem IDs (`P01–P60`), Constitution §, and SPEC `R-*` IDs identified.
- [ ] Does `schemas/` change first? If yes, update fixtures + `tests/contract/` before code.
- [ ] Tenancy 4-tuple propagated on every new endpoint, table, queue subject, cache key, span.
- [ ] Fail-closed path defined; `rollback_handle` persisted before any mutation.
- [ ] Domain boundary: exactly one of `schemas/`, `crates/<x>`, `packages/<x>`, `packs/<x>`, `apps/<x>`, `infra/`, `docs/`, harness.

## 3. Post-edit checklist

- [ ] `./scripts/verify_all.sh` green (paste summary in PR).
- [ ] `tests/security/` run if redaction, auth, RLS, sandbox, prompts, or policies changed.
- [ ] Zero hardcoded secrets, model IDs, tenant IDs, vendor URLs.
- [ ] OTel GenAI spans + audit entry on every new execution path.
- [ ] `STATUS.md` row updated; `CHANGELOG.md` `[Unreleased]` updated; ADR added if a decision was made; Uncertainty Ledger updated if an external assumption was verified or remains unverified.

## 4. Allowed / forbidden actions

| Allowed without asking | Ask first | Never |
| :--- | :--- | :--- |
| Read repo; run `verify_all.sh`, unit/contract tests, linters | Add a dependency; new ADR; touch >1 boundary; modify CI workflows; change `CONSTRAINTS.md` | `git push`, force-push, open/merge PRs, rewrite history **unless the owner explicitly instructs** |
| Create a local branch and Conventional Commits | Run `docker compose`; network calls beyond package registries | Commit secrets, `.env`, real customer data, or credentials in fixtures |
| Edit files within the ticket boundary | Generated-code regeneration across languages | Disable RLS, weaken audit immutability, stub security components |
| Write tests and fixtures (synthetic data only) | Delete files outside the ticket | Interpolate LLM output into shell; bypass `policy.blocked`; contact production tenants |

## 5. Hard stops — halt and escalate

Copy of `CONSTRAINTS.md` §C8: security test failure · v1 fixture break · data-dropping/RLS-weakening migration · unallowlisted network contact · **3 consecutive failed fix attempts on the same test** · requests to weaken constraints without RFC. Report: what you tried, the failing output (truncated), your hypothesis, and the decision you need.

## 6. Commit & PR protocol

- Branch: `<type>/<ticket>-<slug>` (e.g. `feat/T1.3-edge-redactor`).
- Commits: Conventional Commits (`feat(edge-redactor): add entropy scanner`) with `Signed-off-by:` (use `git commit -s`).
- PR body: fill `.github/PULL_REQUEST_TEMPLATE.md` (ticket, P-IDs, boundary, verification output, risk, rollback).
- Self-review with `.agents/skills/pr-flow/SKILL.md` before requesting human review.

## 7. Code standards (summary — details in `.agents/rules/`)

- **Rust:** `#![forbid(unsafe_code)]` unless ADR; `thiserror` for libs, `anyhow` only in binaries; no `unwrap()`/`expect()` outside tests; `cargo clippy -- -D warnings`; `cargo fmt`.
- **TypeScript:** `strict: true`, `noUncheckedIndexedAccess`; Zod at every trust boundary; no `any`; ESLint + Prettier; Vitest.
- **SQL:** migrations forward-only, numbered; every tenant table `ENABLE`+`FORCE RLS` in the same migration.
- **Rego:** `import rego.v1`; every rule covered by `opa test`; `opa fmt` clean.
- **Tests:** synthetic fixtures only; canary secrets use the documented fake formats; deterministic seeds.

## 8. Multi-agent mode

When orchestrated (see `.agents/workflows/multi-agent-delivery.md`): each agent works only within its manifest's `scope.allowed_paths`, communicates via structured handoff (`agents/schema/handoff.schema.json`), and the orchestrator merges at most one boundary per PR. Reviewer agents are read-only. The human owner is the final T3 approver for merges.

## 9. Role personas

For specialist review, adopt a persona from `.agents/roles/` (e.g. `ciso.md`, `system-design-engineer.md`, `aiml-engineer.md`). Personas change *what you check*, never the constraints.
