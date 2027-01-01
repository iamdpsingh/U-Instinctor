# ADR-0013: GitHub Actions CI/CD Supply-Chain Hardening Baseline

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Application Security Engineer, DevOps/SRE
- **Traces to:** [`../../SECURITY.md`](../../SECURITY.md) §4, OWASP `ASI04`

## Context and Problem Statement

CI/CD pipelines are prime targets for repository takeover and secret exfiltration—particularly `pull_request_target` workflows that check out untrusted PR code with write tokens.

## Decision Outcome

1. Every workflow in `.github/workflows/*.yml` MUST declare explicit top-level `permissions: contents: read`, elevating permissions strictly per job where required.
2. Any workflow triggered by `pull_request_target` (`pr-hygiene.yml`) is **strictly forbidden** from invoking `actions/checkout` on PR code (enforced automatically by `scripts/validate_agents.py`).
3. Release tags generate CycloneDX SBOMs and SLSA Build Level 3 provenance attestations (`release.yml`), with Dependabot maintaining action updates.

## Verification Artifact

- [`../../scripts/validate_agents.py`](../../scripts/validate_agents.py), `.github/workflows/*.yml`, `.github/dependabot.yml`.
