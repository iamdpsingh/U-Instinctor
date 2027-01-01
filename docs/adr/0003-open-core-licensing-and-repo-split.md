# ADR-0003: Open-Core Apache-2.0 Licensing Boundary & Pre-Public Repo Split

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Founder, General Counsel & IP Counsel, CRO
- **Traces to:** Constitution §1.4, `P39`, [`../../LICENSING.md`](../../LICENSING.md)

## Context and Problem Statement

Enterprise CISOs reject black-box daemons on developer laptops (`P39`), while commercial viability requires proprietary protection over the multi-tenant Control Plane, Pareto multi-provider router, Self-Healing Ops sagas, and Enterprise Console.

## Decision Drivers

- Frictionless developer & CISO trust on the laptop edge (`uinst`).
- Irreversible IP protection over commercial SaaS revenue drivers (`>= 75%` gross margin).
- Clean chain of title for future financing or M&A diligence.

## Considered Options

1. 100% closed-source proprietary binary.
2. 100% permissive open-source across edge and cloud.
3. **Open-Core (`Apache-2.0` edge/schemas + Proprietary Commercial cloud/ops/console) with mandatory repository split before public visibility and DCO + CLA on external contributions.**

## Decision Outcome

Chosen option: **Option 3**. Root [`../../LICENSE`](../../LICENSE) is Apache-2.0 (© 2026 Dhruv Pratap Singh) mapped by [`../../LICENSING.md`](../../LICENSING.md). This monorepo remains **strictly private** during build-out; Ticket `T6.4` executes an automated split into public `u-instinctor` (Apache-2.0) and private `u-instinctor-cloud` (Commercial) prior to any public release. GPL/AGPL/LGPL/SSPL/BUSL dependencies are blocked in CI.

## Verification Artifact

- [`../../LICENSING.md`](../../LICENSING.md), `.github/workflows/security.yml` (`deny-licenses`), `tasks/phase-6.md` (`T6.4`).
