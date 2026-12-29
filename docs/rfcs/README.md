# Requests for Comments (`docs/rfcs/`)

Cross-cutting architectural, constitutional, security, and commercial topology changes require a ratified RFC here before modifying binding specifications (`ADR-0001`, `GOVERNANCE.md` §1).

- **Template for new RFCs:** [`0000-template.md`](./0000-template.md)

## Ratified RFC Index

| RFC | File | Status | Summary |
| :--- | :--- | :---: | :--- |
| `RFC-0001` | [0001-blueprint-v4-errata-and-security-hardening.md](./0001-blueprint-v4-errata-and-security-hardening.md) | **Approved** | Resolves 15 production defects in Constitution v4.0 (OPA conflict errors, Redis `CROSSSLOT`, SQL `TRUNCATE`, loopback binds, missing policy schema) |
| `RFC-0002` | [0002-local-first-napi-core-and-hybrid-cloud-topologies.md](./0002-local-first-napi-core-and-hybrid-cloud-topologies.md) | **Approved** | Ratifies zero-Docker Local-First `uinst` binary, Hybrid VPC Leafnode sync, Cloud cells, `napi-rs` write-once Rust core, and `<= 300 LOC/file` anti-bloat bar |
