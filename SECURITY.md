# SECURITY.md — Security Policy

## 1. Reporting a vulnerability

- **Do not open public issues** for security problems.
- Email **<dhruvpratapsingh30.official2.o@gmail.com>** with subject `[U-Instinctor SECURITY]`, or use GitHub **Private Vulnerability Reporting** once the repository is hosted.
- Include: affected component/version, reproduction steps, impact, and any proof-of-concept (use synthetic data only).
- **SLAs:** acknowledge ≤ 2 business days · triage + CVSS ≤ 5 business days · fix target: Critical 7 days, High 30 days, Medium 90 days · coordinated disclosure ≤ 90 days.
- Safe harbor: good-faith research that respects this policy, avoids privacy violations and service disruption, and does not access other tenants' data will not be pursued legally.

## 2. Supported versions

Pre-release (Phase 0–1): only `main` receives fixes. From GA: latest minor + previous minor.

## 3. Security architecture summary

| Boundary | Control | Constitution |
| :--- | :--- | :--- |
| Laptop/VPC → anything | Synchronous Rust `edge-redactor` (regex + entropy ≥ 4.5 + PII), fail-closed digest | §6.2 |
| Edge ↔ IDE | UDS `0600` / named pipe, per-boot 256-bit token, no network bind | §5.7 |
| Edge ↔ cloud | mTLS / OIDC device flow; PASETO v4 entitlements ≤ 15 min | §1.7, ADR-0012 |
| Tenant ↔ tenant | Postgres FORCE RLS, tenant-hash-tagged Redis keys, per-tenant KMS DEKs, NATS subject/account isolation | §1.5, ADR-0004/0006 |
| Model ↔ tools | Nonce-fenced untrusted data, taint tracking, OPA tool firewall, JSON-schema output parsing, no shell interpolation | §8.2, ADR-0005 |
| Workers ↔ secrets | Credential-Injection Proxy; zero secrets in worker env/RAM | §4.6 |
| Untrusted code | Firecracker/gVisor or worktree + OS sandbox; RO rootfs; egress deny-all; cpu 2 / 2 GiB / 128 pids / 30 s | §8.1 |
| Actions | Autonomy T0–T3, rollback handle before mutation, cooldown, causation cap, kill switch | §1.9, §8.3 |
| Evidence | Hash-chained, DB-immutable audit (incl. TRUNCATE block), WORM exports | §5.3, ADR-0007 |

Full STRIDE threat model: [`docs/security/threat-model.md`](./docs/security/threat-model.md). OWASP LLM + Agentic 2026 mapping: Constitution §8.4 and [`docs/security/owasp-2026-controls.md`](./docs/security/owasp-2026-controls.md).

## 4. Secure development requirements

- Secrets: never in code, fixtures, logs, or CI output. Local `.env` is git-ignored; `.env.example` holds names only. `gitleaks` runs in pre-commit and CI.
- Dependencies: lockfiles committed; `cargo-deny`/`cargo audit`, `pnpm audit`, OSV + Trivy in CI; license allowlist (LICENSING.md §3).
- Supply chain: GitHub Actions least-privilege; SHA pinning before public release; SBOM (CycloneDX) + build provenance attestation on release.
- Code scanning: CodeQL (JS/TS, Rust when available, Actions).
- Security-critical paths require 2 CODEOWNER approvals.
- Security test suite (`tests/security/`) runs on every PR; any failure is a hard stop.

## 5. Incident response

Runbook: [`docs/runbooks/incident-response.md`](./docs/runbooks/incident-response.md). Severity: SEV1 (cross-tenant exposure, secret leak, RCE) → owner paged immediately, global kill switch to T0, customer notice per contract/law (GDPR 72 h, India CERT-In 6 h for reportable incidents — counsel to confirm).
