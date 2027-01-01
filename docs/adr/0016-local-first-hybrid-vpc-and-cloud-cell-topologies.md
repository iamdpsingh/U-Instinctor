# ADR-0016: Local-First Primary Architecture with Seamless Hybrid VPC & Cloud Cell Topologies

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Founder, CTO, Principal FDE, System Design Engineer
- **Traces to:** [`../../PLAN.md`](../../PLAN.md) §1.1, [`../../SPEC.md`](../../SPEC.md) `R-MOD-1..3`, `P39`, `P40`, `P44`, `P53`, `P56`

## Context and Problem Statement

If a developer laptop must run Docker containers (PostgreSQL, Redis, NATS, OPA) just to use `uinst` locally, onboarding fails (`> 2 GiB` RAM overhead, broken offline flights, corporate Docker licensing blocks). Conversely, enterprise teams require hybrid VPC deployment (code never leaves their VPC) or managed multi-region SaaS cells.

## Decision Outcome

Architect `U-Instinctor` around **three unified runtime modes** sharing one binary and schema spine:

1. **Mode 1 — `local` (Primary / Default):** Single `< 20 MB` static Rust `uinst` binary (`< 35 MB` idle RAM, **zero Docker**) embedding SQLCipher WAL (`~/.uinst/state.db`), `moka` lock-free cache (`< 50 µs`), SQLite atomic micro-USD spend caps, embedded pure-Rust Rego v1 (`regorus`/WASM, `< 150 µs`), OS Keychain Credential Broker, and local Ollama/llama.cpp/MLX + optional BYOK HTTPS.
2. **Mode 2 — `hybrid` (Edge/VPC + Cloud Control Plane):** Raw source code, Git worktrees, AST slicing, and credentials stay 100% on the laptop or customer VPC; only scrubbed envelopes, budgets, runbooks, PASETO tokens, and hash-chained audit digests sync via NATS JetStream Leafnode / mTLS (buffering offline in WAL outbox with strict `ttl_seconds` expiry).
3. **Mode 3 — `cloud` (Multi-Tenant Regional Cell):** Isolated `us-east | eu-central | ap-south` SaaS cells running Fastify 5 + `@uinst/native-core`, PG16 `FORCE RLS` + `pgvector` HNSW, Redis 7 hash-tagged Lua, NATS JetStream R3, OPA 1.0, Firecracker/gVisor sandboxes, and Credential-Injection Proxy.

## Verification Artifact

- [`../../PLAN.md`](../../PLAN.md) §1.1, [`../../FLOW.md`](../../FLOW.md) §0, [`../../tasks/phase-1.md`](../../tasks/phase-1.md) (`T1.8` offline zero-Docker smoke gate).
