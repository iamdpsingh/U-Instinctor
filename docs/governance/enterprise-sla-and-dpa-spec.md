# Enterprise SLA, Data Processing Addendum (DPA) & Security Exhibit Specification

> **Owners:** General Counsel (GC), Chief Privacy Officer (CPO), COO, CISO, Account Executive (AE)
> **Purpose:** Ready-to-attach technical & legal schedules for closing **Team** and **Enterprise (\$1,800+/mo)** agreements without 6-week redline delays *(counsel to review final jurisdictional boilerplate prior to execution)*.

## 1. Production Service Level Agreement (SLA Schedule — COO / SRE)

| Commitment | Team Tier | Enterprise Tier | Remedy / Enforcement |
| :--- | :---: | :---: | :--- |
| **Control Plane & Router Monthly Uptime** | `99.9%` | **`99.95%`** | Service credits (`10%` at `<99.95%`, `25%` at `<99.5%`, `50%` at `<99.0%`) |
| **Local-First Edge Continuity During Cloud Maintenance** | `100%` (Mode 1 fallback) | `100%` (Mode 1 / VPC Runner) | Zero laptop build/CLI interruption (`ADR-0016`) |
| **SEV1 Security / Isolation Incident Response** | `<= 30 min` | **`<= 15 min`** (`24x7`) | Dedicated incident channel + CISO executive bridge |
| **Automated Saga Rollback SLA (on SLO breach)** | `< 30 seconds` | **`< 30 seconds`** | Circuit breaker trips to `T0` automatically |
| **SCIM User Revocation Propagation** | N/A | **`<= 60 seconds`** | Active edge PASETO/mTLS session invalidated |

## 2. Data Processing Addendum (DPA Technical Annex — CPO / GC)

1. **Roles:** Customer is **Data Controller / Fiduciary**; U-Instinctor is **Data Processor**.
2. **Zero Model Training Covenant:** Processor **strictly prohibits** training, fine-tuning, distilling, or sharing semantic caches on Customer Personal Data or Customer Source Code across tenants—both internally and contractually with all upstream LLM subprocessors.
3. **Synchronous Pre-Egress Redaction (Privacy by Design, GDPR Art. 25 / DPDP Act):** Secrets, credentials, high-entropy tokens (`H >= 4.5`), and configurable PII classes are scrubbed locally in Rust memory *prior* to persistence or cloud transmission.
4. **Data Residency & Cross-Border Transfer Lock:** Customer payloads reside exclusively in the Customer's selected `home_region` (`us-east`, `eu-central`, `ap-south`, or `vpc-self-hosted`). Cross-region transfer is cryptographically and network-policy blocked unless enabled in writing by Customer.
5. **Deletion & Crypto-Shredding (`< 24h`):** Upon contract termination or written Controller erasure notice, Processor purges active caches and revokes/destroys per-tenant KMS DEKs within **24 hours**, issuing a signed Certificate of Destruction.
6. **Breach Notification:** Confirmed unauthorized access to Customer Data notified without undue delay and **no later than 24 hours** (supporting Controller's 72h GDPR / 6h CERT-In obligations).

## 3. Technical & Organizational Security Measures (TOMs Exhibit — CISO)

- **Tenant Isolation:** PostgreSQL 16 `FORCE ROW LEVEL SECURITY` (`NOBYPASSRLS`), `{tenant_id}` isolated Redis namespaces, per-tenant AES-256-GCM KMS DEKs (BYOK supported).
- **Execution Isolation:** Firecracker microVMs / gVisor rootless sandboxes with read-only rootfs, `network_egress: deny_all`, and out-of-band Credential-Injection Proxy (zero secrets in worker memory).
- **Auditability:** Tamper-evident RFC 8785 JCS SHA-256 hash-chained `audit_ledger` with WORM export and offline `uinst audit verify` tooling.
