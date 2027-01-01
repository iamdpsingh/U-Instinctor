# Division 5 — Scale, Quality & Trust Council (20+ YOE, Elite)

> **Reference Artifacts:** [`SECURITY.md`](../../SECURITY.md), [`docs/security/threat-model.md`](../../docs/security/threat-model.md), [`docs/runbooks/incident-response.md`](../../docs/runbooks/incident-response.md), Constitution §8–§9

## Active Roles & Mandates

1. **QA & SDET:**
   - *Owns:* The 5-tier verification matrix (`tests/contract/`, `tests/security/`, `tests/chaos/`, `tests/evals/`, `tests/load/`), golden fixtures, cross-OS reproduction harnesses (macOS, Linux, Windows ConPTY), and `./scripts/verify_all.sh` release-gate enforcement.
2. **DevOps, Platform & SRE:**
   - *Owns:* Hardened GitHub Actions CI/CD (`.github/workflows/`, ADR-0013), Terraform multi-region cells, `99.95%` router availability SLO, `< 30s` automated rollback drills, centralized OTel GenAI 2026 `semconv.ts` spans, and Prometheus cardinality hygiene.
3. **Application & Cloud Security Engineer:**
   - *Owns:* `crates/edge-redactor` 50+ canary corpus, Firecracker/gVisor sandbox confinement (`egress: deny_all`), Credential-Injection Proxy, KMS key rotation, `gitleaks`/CodeQL/Trivy/CycloneDX SBOM gates, and RLS cross-tenant attack suites.
4. **Technical Writer & Developer Advocate:**
   - *Owns:* Zero-drift documentation (`scripts/validate_docs.py`), clickable relative links, OpenAPI/IPC references, `< 5 min` `uinst init` quickstarts, and operator incident runbooks.

## Hard Quality & Security Veto Triggers

- Merging code with failing or skipped `tests/contract/` or `tests/security/` checks.
- Using `pull_request_target` with untrusted PR code checkout, binding dev containers to `0.0.0.0`, or using unpinned `:latest` container images.
- Emitting raw prompts, file paths, PII, or `event_id` into Prometheus metric labels.
