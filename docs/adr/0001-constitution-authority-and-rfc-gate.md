# ADR-0001: Project Constitution Authority & RFC Amendment Gate

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Founder, CTO
- **Traces to:** Constitution Header, §4.4, `CONSTRAINTS.md` §C1/C8

## Context and Problem Statement

Multiple human engineers and autonomous coding agents (Antigravity, Claude Code, Codex, Cursor, Copilot) operate on `U-Instinctor`. Without a single immutable authority, agents improvise competing patterns and silently erode security, tenancy, and margin invariants.

## Decision Drivers

- Zero silent architectural drift across multi-agent and human PRs.
- Auditability of every deviation or defect fix discovered during implementation.

## Considered Options

1. Treat `master_blueprint_U-Instinctor.md` as informal background docs edited freely per PR.
2. Treat `master_blueprint_U-Instinctor.md` as a read-only Constitution; gate amendments via RFCs (`docs/rfcs/`) and record implementation defect corrections via ADRs + `docs/blueprint-errata.md`.

## Decision Outcome

Chosen option: **Option 2**. `master_blueprint_U-Instinctor.md` is read-only unless an RFC (`docs/rfcs/NNNN-*.md`) is signed off by the CTO and owning Council seat (`GOVERNANCE.md` §1). Where code-level defects exist in blueprint snippets (e.g., Rego conflict rules, Redis Cluster hash tags, SQL `TRUNCATE`), corrections are ratified via ADRs (`ADR-0005`–`ADR-0008`) and tracked in [`../blueprint-errata.md`](../blueprint-errata.md).

## Verification Artifact

- `.github/CODEOWNERS` locks `/master_blueprint_U-Instinctor.md`.
- `.agents/workflows/council-gate.md` enforces Council sign-off.
