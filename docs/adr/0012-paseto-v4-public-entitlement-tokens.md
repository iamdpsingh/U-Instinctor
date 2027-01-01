# ADR-0012: PASETO `v4.public` (Ed25519) Capability Entitlement Tokens

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CISO, Principal Backend Engineer
- **Traces to:** Constitution §1.4, Erratum `E13`, `R-BIL-2`

## Context and Problem Statement

Constitution §1.4 left capability tokens open as "PASETO/JWT". Standard JWT/JOSE suffers historical `alg: none` and RSA/HMAC confusion vulnerabilities and drags larger parsing dependencies into the Rust edge binary.

## Decision Outcome

Standardize exclusively on **PASETO `v4.public`** (asymmetric Ed25519 via `ed25519-dalek` in Rust) with `TTL <= 15 minutes` and `kid` key-rotation footer. When offline or expired, the edge daemon fails closed to Mode 1 Local `T0/T1` BYOK (`ADR-0016`) and halts paid hosted cloud routing and `T2/T3` ops mutations.

## Verification Artifact

- [`../../tasks/phase-3.md`](../../tasks/phase-3.md) (`T3.6`) & [`../../SPEC.md`](../../SPEC.md) `R-BIL-2`.
