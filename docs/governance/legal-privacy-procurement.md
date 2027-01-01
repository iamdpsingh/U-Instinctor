# Legal, Privacy, Statutory Governance & Third-Party Risk Framework

> **Owners:** General Counsel (GC) & IP Counsel, Chief Privacy Officer (CPO), Company Secretary (CS), Head of Strategic Procurement & Third-Party Risk
> **Consulted:** MD, CFO, CISO, AI Privacy & Regulatory Counsel

## 1. Data Classification & Privacy Engineering Mandate (CPO)

U-Instinctor translates statutory privacy regimes (**GDPR**, **India DPDP Act 2023**, **CCPA/CPRA**, **SOC2 Type II**, and **HIPAA BAA** readiness for Enterprise VPC) directly into hard technical constraints:

| Data Class | Examples | Storage & Residency Rule | Retention & Erasure |
| :--- | :--- | :--- | :--- |
| **D1 — Prohibited Raw Secrets & Regulated Credentials** | IAM keys, DB passwords, JWTs, PEM keys, payment card PANs, password-manager windows | **Never persisted or transmitted.** Scrubbed synchronously in Rust RAM by `edge-redactor` (`< 10ms`) | 0 ms (never written to disk) |
| **D2 — Tenant Operational & Code Context Slices** | Scrubbed `stderr_tail`, AST code slice, diff hunks, scrubbed webhook sample | Encrypted with per-tenant KMS DEK (`AES-256-GCM`); pinned to immutable `home_region` | Ephemeral cache (`15m–24h` TTL); crypto-shredded `< 24h` on erasure/offboarding |
| **D3 — Immutable Compliance Audit Metadata** | Hash-chained `audit_ledger` (IDs, timestamps, hashes, policy decision, cost, actor ID — zero raw code/PII) | Regional PG16 (`FORCE RLS`) + WORM archive | Plan-configured (`90d` Team; `1–7 yr` Enterprise); detached only after verified WORM export |
| **D4 — Commercial & Billing Records** | Org legal name, billing email, tax/GST/VAT ID, aggregated usage counters | Global billing ledger + MoR | Statutory tax retention (typically 7–8 years per jurisdiction) |

### Privacy-by-Design Controls

- **Explicit Consent & Minimized Collection:** Desktop active-window and clipboard observers in `packs/zero-prompt-router` are **opt-in** and enforce a hard local deny-list (`1Password`, `Bitwarden`, `Keychain Access`, incognito windows, banking/HR domains).
- **Zero Cross-Border Leakage:** Control-plane routing rejects any target endpoint or model provider outside the tenant's pinned `home_region` unless `allow_cross_region_failover: true` is explicitly executed in writing by `org_admin`.

## 2. Intellectual Property & Open-Core Hygiene (GC & IP Counsel)

1. **Chain of Title:** All founder, employee, contractor, and AI-assisted commits require explicit IP assignment (employees/contractors) or DCO + CLA (external open-core contributors) vesting clean title in the copyright owner (**Dhruv Pratap Singh** / operating corporate entity upon incorporation).
2. **Customer Code Ownership:** Customer source code, runbooks, and generated Shadow Patches belong **100% to the customer**. U-Instinctor claims zero IP rights over customer outputs and contractually commits never to train shared models on tenant data.
3. **Open-Source Dependency Firewall:** Enforced automatically in CI (`security.yml`). Only permissive licenses (`Apache-2.0`, `MIT`, `BSD-2/3-Clause`, `ISC`, `MPL-2.0` unmodified file-level, `Unicode-3.0`, `Zlib`) may link into commercial or open-core binaries. `AGPL/GPL/SSPL/BUSL` dependencies fail the build immediately.
4. **Pre-GA Legal Blockers (Tracked in `STATUS.md` Uncertainty Ledger):**
   - Official trademark clearance & filing for `U-Instinctor` in Nice Classes 9 (downloadable edge software) and 42 (SaaS/AI platform) across USPTO, IP India, and EUIPO.
   - Execution of repository split (`u-instinctor` public Apache-2.0 vs `u-instinctor-cloud` private commercial) per ADR-0003 *prior* to flipping any repo visibility to public.

## 3. Strategic Procurement & Third-Party LLM Vendor Lock-In Policy

No external LLM API, cloud sandbox provider, or Merchant of Record enters production without clearing Procurement's 5-point gate:

1. **Zero-Lock-In Architecture:** Must integrate solely behind `ProviderPort` / `ToolPort` adapters with an active, eval-certified secondary vendor in the fallback chain.
2. **Commercial Terms:** Enterprise API tier with **zero training on customer prompts/outputs**, clear per-1M token ceiling, rate-limit SLA, and IP indemnification pass-through where commercially available.
3. **Security & Residency:** Current SOC2 Type II / ISO 27001 report, regional endpoint pinning matching our cells (`us-east`, `eu-central`, `ap-south`), and TLS 1.3+ egress.
4. **Financial Circuit Breaker:** Automated spend alert at 70% of monthly vendor PO and hard API key / Lua budget cutoff before unbudgeted overages accrue.
5. **Exit Drill:** Annual chaos test disabling Primary Provider #1 for 24h to prove zero-code business continuity.

## 4. Corporate Secretary (CS) Statutory Record Checklist

Maintain in corporate minute book upon entity incorporation:

- Certificate of Incorporation, Charter/MoA/AoA, and Founder IP Assignment Deed.
- Board Resolution Register (using template in [`GOVERNANCE.md`](../../GOVERNANCE.md) §4) for: (a) Open-Core Apache-2.0 boundary approval, (b) KMS/Security Policy adoption, (c) Enterprise MSA & DPA standard form approval, (d) Annual budget & cloud vendor commitments.
- Statutory compliance calendar (ROC annual filings, tax/GST/VAT reconciliation via MoR statements, director disclosures, and statutory audit readiness).
