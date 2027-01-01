# Phase 5 Ticket Queue (`T5.1` → `T5.6`) — Porsche Enterprise Cockpit, SSO/SCIM, BYOK/KMS & Billing

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **Commercial Unlock:** **Sellable Enterprise Tier (\$1,800+/mo) & Self-Serve Global Checkout**
> **Phase 5 Exit Gate:** SCIM deprovision revokes edge daemon tokens in `<= 60s`, customer KMS key revocation crypto-shreds stored tenant artifacts in `< 24h`, Global Kill Switch drops org to `T0` in `< 1s`, Console `TTI < 1.5s` / `CLS < 0.05` / WCAG 2.2 AA, and signed binaries run cleanly on macOS, Linux, and Windows.

---

## `T5.1` — Enterprise OIDC/SAML SSO, Passkeys, SCIM 2.0 & 5-Role RBAC

- **Boundary:** `apps/control-plane/src/auth/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `R-ID-1`, `R-ID-2`, OWASP `ASI03`, Constitution §1.7
- **Deliverables:**
  1. OIDC / SAML 2.0 Enterprise SSO + WebAuthn/Passkeys + OAuth2 device flow / mTLS client certs for `uinst` edge daemons.
  2. SCIM 2.0 `/scim/v2/Users` & `/scim/v2/Groups` pushing revocation events over NATS/Redis so deprovisioned users lose active edge/cloud tokens within `<= 60s`.
  3. Server-side RBAC middleware enforcing the exact 5-role matrix (`viewer`, `developer`, `ops_responder`, `security_auditor`, `org_admin`).
- **Verification:** `pnpm --filter @uinst/control-plane test:auth`

## `T5.2` — BYOK / Cloud KMS Envelope Encryption & `< 24h` Crypto-Shredding

- **Boundary:** `packages/kms-vault/`
- **Max Non-Test LOC:** `<= 400 LOC`
- **Traces:** `R-RES-1`, `P36`, `P58`, Constitution §1.6
- **Deliverables:**
  1. Envelope encryption adapter supporting AWS KMS, GCP Cloud KMS, and Azure Key Vault customer ARNs (`GenerateDataKey` + `Decrypt` only) wrapping per-object/per-epoch AES-256-GCM DEKs for `events_outbox`, `semantic_cache`, diff artifacts, and WORM exports.
  2. Automated `< 24h` right-to-erasure / offboarding crypto-shred pipeline flushing tenant Redis/pgvector state and destroying/revoking DEK access.
- **Verification:** `pnpm --filter @uinst/kms-vault test` (verifies revoked KMS key renders ciphertext undecryptable immediately)

## `T5.3` — Merchant of Record Global Billing & `>= 75%` Margin Guardrails

- **Boundary:** `apps/control-plane/src/billing/`
- **Max Non-Test LOC:** `<= 400 LOC`
- **Traces:** `R-BIL-1`, `R-BIL-2`, `P22`, `P35`, `ADR-0014`, Constitution §1.4, §1.8
- **Deliverables:**
  1. Signed MoR webhook processor (Paddle default, adapter-isolated) mapping Free / Pro / Team / Enterprise subscriptions & seat counts to PASETO capability entitlements and Redis Lua spend caps.
  2. Daily usage-ledger reconciliation job (`< 1%` drift against provider token receipts) + automated CFO alert if any workspace/cohort trailing gross margin approaches `75%`.
- **Verification:** `pnpm --filter @uinst/control-plane test:billing`

## `T5.4` — Next.js 15 Enterprise Porsche Cockpit (`apps/console-web`)

- **Boundary:** `apps/console-web/`
- **Max Non-Test LOC:** `<= 1,400 LOC`
- **Traces:** `P31`, `P60`, OWASP `ASI09`/`ASI10`, `DESIGN.md`, Constitution §10
- **Deliverables:**
  1. Dark-first (`#0B0D10`) + full light-parity (`#F8F9FA`) Next.js 15 App Router cockpit using Radix UI primitives, `tabular-nums`, and `<= 120 ms` ease-out transitions (`prefers-reduced-motion` compliant).
  2. Five precision views: **Live Reflex Pulse**, **Autonomy Dial (`T0–T3`) + `< 1s` Global Kill Switch**, **FinOps & Margin Cockpit**, **T3 Signed Approval Inbox**, and **TanStack Virtual 100k-Row Audit Replay Timeline**.
  3. Playwright E2E + axe-core WCAG 2.2 AA accessibility + Lighthouse performance gate (`TTI < 1.5s`, `CLS < 0.05`).
- **Verification:** `pnpm --filter @uinst/console-web test && pnpm --filter @uinst/console-web test:e2e`

## `T5.5` — WORM Compliance Export Bundle & Standalone Offline Audit Verifier

- **Boundary:** `packages/audit-ledger/src/worm/`, `apps/edge-agent/src/cmd/audit_verify.rs`
- **Max Non-Test LOC:** `<= 300 LOC`
- **Traces:** `P19`, `P36`, `P49`, Constitution §5.3, §9.7
- **Deliverables:**
  1. 1-click signed compliance bundle exporter writing hash-chained `audit_ledger` slices + Merkle root proofs + OPA policy digests to S3 Object Lock / GCS Bucket Lock (WORM).
  2. Zero-network `uinst audit verify --bundle <path>` command allowing external SOC 2 / GDPR / HIPAA / DPDP auditors to verify cryptographic integrity independently.
- **Verification:** `cargo test -p edge-agent audit_verify && pnpm --filter @uinst/audit-ledger test:worm`

## `T5.6` — Signed Cross-OS Binaries, Package Managers, SBOM & SLSA L3 Release

- **Boundary:** `.github/workflows/release.yml`, `scripts/package_release.sh`
- **Max Non-Test LOC:** `<= 250 LOC`
- **Traces:** `P40`, `ADR-0013`, `ADR-0018`
- **Deliverables:**
  1. Cross-compiled, stripped `< 20 MB` `uinst` binaries: Apple-notarized `universal2` macOS + Homebrew formula, static `musl` Linux (`x86_64`/`aarch64`) + `.deb`/`.rpm`, Authenticode-signed Windows (`x86_64`/`arm64`) + `winget` manifest.
  2. VS Code Marketplace + OpenVSX extension packaging, CycloneDX 1.6 SBOM, and GitHub SLSA Build Level 3 provenance attestations.
- **Verification:** `./scripts/package_release.sh --dry-run`
