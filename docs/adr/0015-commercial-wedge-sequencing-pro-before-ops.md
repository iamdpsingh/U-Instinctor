# ADR-0015: Commercial Wedge Sequencing — Monetize Local/Pro Dev Daemon & Router Before Ops Sagas

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CEO, CTO, CRO, Principal FDE
- **Traces to:** [`../../PLAN.md`](../../PLAN.md) §2, [`../../GOVERNANCE.md`](../../GOVERNANCE.md) §2, [`../gtm/gtm-and-unit-economics.md`](../gtm/gtm-and-unit-economics.md)

## Context and Problem Statement

Pitching and building three enterprise categories simultaneously (IDE auto-fixer + AI gateway + production AIOps self-healer) confuses buyers across three separate budget owners and delays first revenue.

## Decision Outcome

Execute a strict **Land-Then-Expand Build & GTM Sequence**:

1. **Phases 1–2 (Land Wedge):** Ship the zero-Docker Local-First `uinst` open-core CLI + Dev Daemon Shadow Mode + Zero-Prompt Router (`Free` → `Pro` \$24/mo). Prove `Compile@1 >= 95%`, `>= 40%` Shadow Diff accept rate, and `>= 75%` gross margin on paying Pro users (`Gate G2`).
2. **Phases 3–4 (Team Expansion Wedge):** Ship Hybrid/Cloud Control Plane and Self-Healing Ops (`Team` \$59/seat/mo) once `>= 3` design-partner engineering teams commit (`Gate G3`).
3. **Phases 5–6 (Enterprise Scale):** Ship SSO/SCIM, BYOK/KMS, WORM exports, Next.js 15 Porsche Cockpit, and Multi-Region Cells (`Enterprise` \$1,800+/mo).

## Verification Artifact

- [`../../PLAN.md`](../../PLAN.md) §2 & [`../../GOVERNANCE.md`](../../GOVERNANCE.md) §2 Kill Criteria.
