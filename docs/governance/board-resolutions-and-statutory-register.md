# Statutory Board Resolutions, IP Chain-of-Title & Compliance Register

> **Owners:** Company Secretary (CS), Managing Director (MD), General Counsel (GC), CFO
> **Authority:** [`../../GOVERNANCE.md`](../../GOVERNANCE.md) §3–§4, [`../adr/0003-open-core-licensing-and-repo-split.md`](../adr/0003-open-core-licensing-and-repo-split.md)

Upon corporate entity formation (and maintained in the statutory minute book), the following four foundational resolutions govern `U-Instinctor` commercial operations:

---

## Resolution BR-01: Founder Intellectual Property Assignment & Chain of Title
>
> **RESOLVED THAT** the Company hereby accepts and ratifies the irrevocable, worldwide assignment of all right, title, copyright, patentable inventions, trade secrets, schemas, source code, evaluation suites, and unregistered/pending trademark rights in **`U-Instinctor`** created prior to incorporation by Founder **Dhruv Pratap Singh** into the Company, and authorises the Managing Director and Company Secretary to execute the confirmatory IP Assignment Deed and update statutory asset registers.

## Resolution BR-02: Open-Core Apache-2.0 Boundary & Commercial Repository Segregation (`ADR-0003`)
>
> **RESOLVED THAT** the Board approves the Open-Core dual-boundary licensing architecture defined in `LICENSING.md`, whereby the local edge daemon (`apps/edge-agent`, `crates/*`, `schemas/`) is licensed under **Apache License 2.0** to establish enterprise security transparency, while the multi-tenant Control Plane, Pareto multi-provider router, Self-Healing Ops Engine, and Enterprise Console remain **Proprietary Commercial IP**; **PROVIDED THAT** no repository containing proprietary commercial directories shall be made publicly accessible prior to passing the automated repository split verification (`T6.4`) and enabling mandatory external Contributor License Agreements (CLA + DCO).

## Resolution BR-03: Adoption of Zero-Trust Security, Data Residency & Crypto-Shredding Charter
>
> **RESOLVED THAT** the Board adopts `SECURITY.md`, `docs/security/threat-model.md`, and `docs/governance/legal-privacy-procurement.md` as binding corporate security and privacy policy, mandating immutable regional tenant pinning (`us-east`, `eu-central`, `ap-south`, or customer VPC), customer-managed KMS envelope encryption (`< 24h` crypto-shredding erasure SLA), and `< 1s` Global Kill Switch capability across all production deployments.

## Resolution BR-04: Stage-Gate Capital Allocation & `>= 75%` Gross-Margin Floor (`GOVERNANCE.md` §2)
>
> **RESOLVED THAT** engineering and cloud vendor expenditure shall be released strictly across stage gates `G0` through `G4`, enforcing a hard **`75%` blended SaaS gross-margin floor** via pre-flight atomic spend caps (`ADR-0006`) and requiring joint CFO + CTO written authorization before onboarding any external LLM or infrastructure vendor exceeding budgeted monthly commit thresholds.

---

## Statutory & Fiduciary Filing Calendar (CS / CFO Checklist)

- **Incorporation + 30 Days:** Execute Founder IP Assignment Deed, Director disclosures, bank/MoR KYC, and Nice Class 9 & 42 trademark applications (`U-Instinctor`).
- **Monthly:** Reconcile MoR (Paddle) global VAT/GST statements against internal usage ledger (`< 1%` drift); audit GitHub/cloud IAM admin access & secret rotation.
- **Quarterly:** Convene formal Board meeting; record minutes & updated Top Risk Register (`STATUS.md`); run regional DR & Kill-Switch GameDay.
- **Annually:** File statutory annual returns & audited financial statements (e.g., MCA/ROC AOC-4 & MGT-7 in India / Delaware franchise & tax filings as applicable); renew SOC 2 Type II / ISO 27001 / pen-test attestations.
