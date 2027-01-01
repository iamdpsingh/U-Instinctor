---
name: implement-ticket
description: Execute a single U-Instinctor ticket (T<phase>.<n>) end-to-end as a surgical TDD vertical slice within one domain boundary, enforcing tenancy, fail-closed security, and verify_all.sh gates.
---

# Skill: Implement Ticket (`T<phase>.<n>`)

## When to Use

Invoke when picking up or implementing any ticket (`T1.1` → `T6.5`) from [`PLAN.md`](../../../PLAN.md), [`STATUS.md`](../../../STATUS.md), and [`tasks/README.md`](../../../tasks/README.md).

## Procedure

1. **Load Compact Context First:** Read `PROJECT_CONTEXT.md`, `CONSTRAINTS.md`, and the target ticket block in `tasks/phase-*.md`. Verify the ticket's **Max Non-Test LOC** ceiling (`<= 300 LOC/file`, `ADR-0018`) and Local/Hybrid/Cloud mode requirements (`ADR-0016`). Read only the cited Constitution lines (`PROJECT_CONTEXT.md` §6).
2. **Pre-Edit Verification (Surface Assumptions):**
   - Confirm exact Ticket ID, Problem IDs (`P01–P60`), SPEC IDs (`R-*`), and single domain boundary (`schemas/`, `crates/<x>`, `packages/<x>`, `packs/<x>`, `apps/<x>`, `infra/`).
   - If a cross-boundary contract needs changing, stop and run the `schema-change` skill **first**.
3. **Write Failing Tests First (TDD):**
   - Add unit + boundary tests covering: (a) happy path, (b) missing/cross-tenant 4-tuple rejection, (c) fail-closed dependency error (`policy.blocked`), and (d) persisted `rollback_handle` before any T1–T3 mutation.
4. **Surgical Implementation:**
   - Implement the minimum deterministic code satisfying the tests.
   - Enforce `#![forbid(unsafe_code)]` / no `unwrap()` in Rust; `strict: true` / Zod parsing / no `any` in TypeScript; zero hardcoded model IDs or secrets; OTel spans via `semconv.ts` + structured audit emission.
5. **Run Verification Gate:**
   - Execute `./scripts/verify_all.sh` (and `tests/security/` if touching redaction, auth, RLS, Rego, sandbox, or prompts).
   - **3-Strike Rule:** After 3 consecutive failed fix attempts on the same test, halt and escalate.
6. **Close Out Locally:**
   - Update the ticket row in `STATUS.md` and `[Unreleased]` in `CHANGELOG.md`.
   - Run the `pr-flow` skill for local Conventional Commit + self-review. Never push unless instructed by the owner.
