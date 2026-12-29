# Architecture Decision Records (`docs/adr/`)

All binding architectural, security, legal/licensing, FinOps, and delivery decisions for **U-Instinctor** live here as individual MADR files (`NNNN-<slug>.md`) and are indexed in root [`../../DECISIONS.md`](../../DECISIONS.md).

- **Template for new ADRs:** [`0000-template.md`](./0000-template.md)
- **Immutability rule:** Accepted ADRs are never silently rewritten; changes require a new ADR marking the prior record `Superseded by ADR-XXXX`.

## Active ADR Catalog

| ID | File | Status | Primary Council Owners |
| :--- | :--- | :---: | :--- |
| `ADR-0001` | [0001-constitution-authority-and-rfc-gate.md](./0001-constitution-authority-and-rfc-gate.md) | Accepted | Founder, CTO |
| `ADR-0002` | [0002-locked-production-tech-stack.md](./0002-locked-production-tech-stack.md) | Accepted | CTO, Principal Architect |
| `ADR-0003` | [0003-open-core-licensing-and-repo-split.md](./0003-open-core-licensing-and-repo-split.md) | Accepted | Founder, GC & IP Counsel, CRO |
| `ADR-0004` | [0004-tenancy-four-tuple-and-postgres-force-rls.md](./0004-tenancy-four-tuple-and-postgres-force-rls.md) | Accepted | CTO, CISO, Data Engineer |
| `ADR-0005` | [0005-rego-v1-deny-precedence-autonomy-policy.md](./0005-rego-v1-deny-precedence-autonomy-policy.md) | Accepted | Principal Architect, CISO |
| `ADR-0006` | [0006-redis-cluster-hash-tagged-budget-lua.md](./0006-redis-cluster-hash-tagged-budget-lua.md) | Accepted | System Design, CFO, SRE |
| `ADR-0007` | [0007-immutable-jcs-hash-chained-audit-ledger.md](./0007-immutable-jcs-hash-chained-audit-ledger.md) | Accepted | CISO, Data Engineer |
| `ADR-0008` | [0008-loopback-dev-infra-and-pinned-images.md](./0008-loopback-dev-infra-and-pinned-images.md) | Accepted | AppSec, SRE |
| `ADR-0009` | [0009-universal-ai-agent-harness-and-portable-library.md](./0009-universal-ai-agent-harness-and-portable-library.md) | Accepted | CTO, Agentic AI Architect |
| `ADR-0010` | [0010-mcp-declared-intent-vs-toolport-enforcement.md](./0010-mcp-declared-intent-vs-toolport-enforcement.md) | Accepted | Agentic AI Architect, CISO |
| `ADR-0011` | [0011-trunk-based-delivery-dco-cla-and-branch-gates.md](./0011-trunk-based-delivery-dco-cla-and-branch-gates.md) | Accepted | CTO, GC, QA/SDET |
| `ADR-0012` | [0012-paseto-v4-public-entitlement-tokens.md](./0012-paseto-v4-public-entitlement-tokens.md) | Accepted | CISO, Backend Lead |
| `ADR-0013` | [0013-github-actions-supply-chain-hardening.md](./0013-github-actions-supply-chain-hardening.md) | Accepted | AppSec, DevOps/SRE |
| `ADR-0014` | [0014-merchant-of-record-global-billing.md](./0014-merchant-of-record-global-billing.md) | Proposed | CFO, CRO, GC |
| `ADR-0015` | [0015-commercial-wedge-sequencing-pro-before-ops.md](./0015-commercial-wedge-sequencing-pro-before-ops.md) | Accepted | CEO, CTO, CRO, Principal FDE |
| `ADR-0016` | [0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md](./0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md) | Accepted | Founder, CTO, Principal FDE, System Design |
| `ADR-0017` | [0017-write-once-rust-native-core-via-napi-rs.md](./0017-write-once-rust-native-core-via-napi-rs.md) | Accepted | CTO, Principal Architect, AppSec |
| `ADR-0018` | [0018-anti-bloat-loc-budgets-and-international-standards.md](./0018-anti-bloat-loc-budgets-and-international-standards.md) | Accepted | CTO, Principal Architect, QA/SRE |
