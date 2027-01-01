# ADR-0011: Trunk-Based Delivery, Conventional Commits, DCO + CLA & Single-Boundary PR Gates

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CTO, General Counsel, QA/SDET
- **Traces to:** Constitution §4.2, [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md), `CONSTRAINTS.md` §C7

## Context and Problem Statement

Multi-boundary mega-PRs hide subtle tenancy/security bugs and cause merge deadlocks when autonomous coding agents work concurrently.

## Decision Outcome

1. Trunk-based `main` with short-lived branches `<type>/<ticket>-<slug>` (`<= 1` ticket and `<= 1` domain boundary per PR, schema codegen excepted).
2. Conventional Commits + Developer Certificate of Origin (`git commit -s`) + CLA acceptance for external open-core contributors (`ADR-0003`).
3. Squash-merge only after `./scripts/verify_all.sh` + CODEOWNER human approval (`2` approvals on security-critical paths). AI agents never push or create remote PRs without explicit owner instruction.

## Verification Artifact

- `.github/workflows/pr-hygiene.yml`, `.github/CODEOWNERS`, [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md).
