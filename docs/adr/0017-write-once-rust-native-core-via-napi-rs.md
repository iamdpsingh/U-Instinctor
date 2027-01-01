# ADR-0017: Zero-Duplication Native Rust Core Bound to Node.js via `napi-rs`

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CTO, Principal Architect, Application Security Engineer
- **Traces to:** [`../../PLAN.md`](../../PLAN.md) §1.2, [`../../SPEC.md`](../../SPEC.md) `R-MOD-3`

## Context and Problem Statement

Maintaining two separate implementations—one in Rust for `apps/edge-agent` and one in TypeScript for `apps/control-plane`—of security- and latency-critical modules (`edge-redactor`, RFC 8785 JCS `audit-chain`, `tree-sitter` `ast-slicer`, and Rego v1 `policy-eval`) doubles code size and guarantees subtle edge-vs-cloud behavioral drift.

## Decision Outcome

Implement `crates/edge-redactor`, `crates/audit-chain`, `crates/policy-eval` (embedded `regorus`/WASM over `infra/policies/autonomy.rego`), and `crates/ast-slicer` **once in pure `#![forbid(unsafe_code)]` Rust**, link them statically into `uinst`, and expose them natively to Node.js 22 (`apps/control-plane`, `packages/*`) via a thin **`napi-rs` v2 bridge (`crates/native-bridge` → `@uinst/native-core`)**.

### Consequences

- ~50% fewer security-critical lines of code across the monorepo.
- Bit-for-bit identical redaction digests, JCS SHA-256 audit hashes, AST slices, and Rego policy decisions across Local, Hybrid, and Cloud modes at `< 1 ms` latency.

## Verification Artifact

- [`../../tasks/phase-1.md`](../../tasks/phase-1.md) (`T1.1`, `T1.3`–`T1.5`, `T1.7`) & [`../../CONSTRAINTS.md`](../../CONSTRAINTS.md) §C1/C6.
