# RFC-0002: Local-First Standalone Spine, Write-Once Rust `napi-rs` Core & Hybrid/Cloud Topologies

- **RFC ID:** `0002`
- **Status:** `Approved`
- **Author(s):** Founder, CTO, Principal FDE, System Design Engineer
- **Created:** `2026-12-30`
- **Affects Constitution Sections:** `§1.3, §4.1, §5.8–§5.9, §9.1–§9.2`
- **Traces to Problem IDs / SPEC Requirements:** `P39`, `P40`, `P44`, `P50`, `P53`, `P56`, `R-MOD-1..4`

## 1. Executive Summary & ROI Justification

To make `U-Instinctor` adoptable in `< 5 minutes` on any developer laptop AND deployable in regulated air-gapped VPCs or multi-region SaaS clouds without code bloat, `uinst` must operate **Local-First with zero Docker dependencies** while sharing **one single Rust implementation** of security/performance primitives with the TypeScript Cloud Control Plane.

## 2. Simplest Vertical Slice & Alternatives Considered

- **Proposed Design ([`../../PLAN.md`](../../PLAN.md)):**
  1. Three runtime modes (`local`, `hybrid`, `cloud`) on one schema & binary spine ([`ADR-0016`](../adr/0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md)).
  2. Shared pure-Rust core (`edge-redactor`, `audit-chain`, `policy-eval` Rego v1 `regorus`/WASM, `ast-slicer`) statically linked into `uinst` AND bound to Node 22 via `napi-rs` (`@uinst/native-core`) ([`ADR-0017`](../adr/0017-write-once-rust-native-core-via-napi-rs.md)).
  3. Hard `<= 300 LOC/file` anti-bloat density gate & `< 250 LOC` SDK-free `ProviderPort` ([`ADR-0018`](../adr/0018-anti-bloat-loc-budgets-and-international-standards.md)).
- **Alternative A (Require local Docker Compose for `uinst`):** Rejected — kills developer PLG adoption and OOMs 8–16 GB laptops.
- **Alternative B (Rewrite entire Cloud Control Plane + Next.js/SSO/MoR SaaS in Rust):** Rejected — slows Phase 3/5 SSO/SCIM/Console velocity by 3x without improving LLM network-bound latency.

## 3. Detailed Technical Design

See [`../../PLAN.md`](../../PLAN.md) §1–§3 and [`../../FLOW.md`](../../FLOW.md) §0. Total core non-test codebase budgeted at `~11,000 LOC` across Phases 1–6 (`T1.1` → `T6.5`).

## 4. Security, Privacy, Licensing & AI Safety Assessment

- **Security:** Eliminates Rust-vs-TS parser/redactor differential vulnerabilities; local Rego v1 runs in `< 150 µs` in-process.
- **Privacy:** In `local` and `hybrid` modes, raw repositories, worktrees, and OS Keychain secrets never leave the developer machine or customer VPC.
- **Licensing:** Shared Rust crates remain clean Apache-2.0 (`LICENSING.md`), reinforcing enterprise laptop trust.

## 5. Verification, Rollout & Kill Criteria

- Automated `<= 300 LOC/file` CI gate live in `tests/security/test_static_invariants.py`.
- Ticket `T1.8` enforces offline zero-Docker smoke gate; Ticket `T6.3` enforces regional-blackout degradation to Mode 1 Local-First.

## 6. Council Sign-Off Table

| Role | Reviewer | Verdict | Notes & Conditions |
| :--- | :--- | :---: | :--- |
| **CTO (Accountable)** | `cto-fde-commander` | `Approve` | Cuts duplicate security code by ~50% |
| **Principal FDE** | `cto-fde-commander` | `Approve` | Zero-Docker `< 20 MB` CLI clears enterprise laptops |
| **CISO** | `legal-privacy-ciso-guardian` | `Approve` | Bit-identical Rust redaction/Rego across edge & cloud |
| **CFO (Margin/Spend)** | `executive-board-governor` | `Approve` | Local Mode 1 costs \$0 hosted infra on Free tier |
| **GC / CPO** | `legal-privacy-ciso-guardian` | `Approve` | Hybrid mode satisfies sovereign data localization (`P44`) |
| **CAIO / Safety & Evals** | `frontier-ai-chief-scientist` | `Approve` | Embedded Rego prevents offline policy bypass |
| **System Design Engineer** | `system-data-architect` | `Approve` | Clean CP/AP boundary across WAL outbox & NATS Leafnode |
