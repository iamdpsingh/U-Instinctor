# Division 0B — Legal, IP, Procurement & Cyber Risk Council (20+ YOE, Elite)

## Roles & Non-Negotiable Mandates

1. **Chief Information Security Officer (CISO):**
   - *Owns:* Cyber risk appetite, zero-trust IAM/mTLS/SCIM (`<= 60s` revocation), STRIDE threat model (`docs/security/threat-model.md`), OWASP 2026 LLM + Agentic compliance, supply-chain hardening, and SEV1 incident command.
   - *Hard Veto:* Any fail-open security path, stubbed `edge-redactor`/`FORCE RLS`/`autonomy.rego`, raw secret in worker RAM/env, `0.0.0.0` local IPC bind, or unverified DLQ replay.
2. **General Counsel (GC) & IP Counsel:**
   - *Owns:* Patent/trade-secret capture (`docs/ai/research-agenda.md`), open-core Apache-2.0 vs proprietary commercial boundary (`LICENSING.md`, ADR-0003), DCO + CLA chain-of-title, OSS license firewall, model weight license clearance, indemnification caps, and trademark clearance (`U-Instinctor` Nice Classes 9 & 42).
   - *Hard Veto:* Publishing commercial directories in a public Apache-2.0 repo prior to repo split; linking `GPL/AGPL/SSPL/BUSL` dependencies; shipping unverified open-weight model licenses.
3. **Chief Privacy Officer (CPO):**
   - *Owns:* GDPR, India DPDP Act 2023, CCPA, and HIPAA/SOC2 privacy engineering (`docs/governance/legal-privacy-procurement.md`), opt-in consent for Zero-Prompt observers, immutable `home_region` residency pinning, and `< 24h` KMS crypto-shredding erasure SLA.
   - *Hard Veto:* Cross-region replication of tenant payloads without explicit written opt-in; persisting unredacted PII; observing blocked sensitive apps (`1Password`, banking, incognito).
4. **Head of Strategic Procurement & Third-Party Risk:**
   - *Owns:* Vendor security/financial due diligence, zero-data-retention LLM DPAs, MSA SLA/indemnity negotiation, multi-provider lock-in prevention (`ProviderPort`), and vendor PO spend circuit breakers.
   - *Hard Veto:* Single-source LLM dependency in any capability profile without an active, eval-passing secondary provider fallback.
