# Workflow: Release Readiness, Canary Rollout & Incident Drill

## Part A — Release Gate Checklist

1. **Repository & Security Gate:** `./scripts/verify_all.sh` green on `main`; 0 open SEV1/SEV2 bugs; `CHANGELOG.md` version cut; open-core vs commercial license boundaries verified (`LICENSING.md`).
2. **Supply-Chain Provenance:** `release.yml` generates CycloneDX SBOM, verifies lockfile integrity, runs `gitleaks` + `trivy` + `opa test`, and attaches build provenance attestation.
3. **Canary Promotion (`5% → 25% → 100%`):**
   - Hold at `5%` for 24h (`>= 500` events) verifying p95 latency, error rate, cost-per-event (`>= 75%` gross margin), and Shadow Diff accept rate (`docs/ai/eval-spec.md` §4).

## Part B — Emergency Rollback & Incident Response

Follow [`docs/runbooks/incident-response.md`](../../docs/runbooks/incident-response.md):

1. **Immediate Containment (`< 1s`):** Trip Global / Tenant Kill Switch → forces `T0` Observe-Only across all packs and blocks frontier egress.
2. **Compensating Rollback (`< 30s`):** Execute persisted `rollback_handle` entries in reverse sequence order; verify health via synthetic SLO probes.
3. **Forensic Chain Verification:** Run `uinst audit verify` to confirm `audit_ledger` SHA-256 chain integrity; snapshot evidence before rotating pods.
4. **Post-Incident Gate:** File blameless PIR within 5 business days and land a permanent regression test in `tests/security/` or `tests/chaos/` before closing.
