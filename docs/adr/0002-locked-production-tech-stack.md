# ADR-0002: Locked Polyglot Production Tech Stack

- **Status:** Accepted (Refined by [`ADR-0016`](./0016-local-first-hybrid-vpc-and-cloud-cell-topologies.md), [`ADR-0017`](./0017-write-once-rust-native-core-via-napi-rs.md), [`ADR-0018`](./0018-anti-bloat-loc-budgets-and-international-standards.md))
- **Date:** 2026-12-30
- **Deciders:** CTO, Principal Architect, System Design Engineer
- **Traces to:** Constitution §1.3, `CONSTRAINTS.md` §C1

## Context and Problem Statement

Unconstrained framework choices across edge CLI, SaaS APIs, databases, vector search, queues, and policy evaluation fragment security reviews and multiply operational toil.

## Decision Drivers

- `< 20 MB` static zero-dependency binary and `< 5 ms` redaction on developer laptops.
- Engine-enforced multi-tenant isolation without separate vector-DB sprawl.
- Rapid SaaS/UI iteration with shared schema-generated types.

## Considered Options

1. **Rust 1.82+ Edge & Native Core + TypeScript 5.7 (Node 22 LTS / Fastify 5 / Drizzle / Zod / Next.js 15) + PostgreSQL 16 (`FORCE RLS` + `pgvector`) + Redis 7 Lua + NATS JetStream + OPA Rego v1 + Firecracker/gVisor.**
2. Go Edge + Python FastAPI Control Plane + Pinecone + Kafka.
3. Electron Desktop App + Express + MongoDB.

## Decision Outcome

Chosen option: **Option 1**. Rust provides GC-free memory safety and tiny static binaries; `pgvector` under Postgres `FORCE RLS` unifies relational and vector tenant isolation in one ACID engine; NATS Leafnodes bridge edge/VPC to cloud seamlessly; `pnpm` + `Turborepo` + `Cargo` provide single-command verification. Adding any new runtime dependency category requires a new ADR.

## Verification Artifact

- [`../../CONSTRAINTS.md`](../../CONSTRAINTS.md) §C1 & [`../../docker-compose.dev.yml`](../../docker-compose.dev.yml).
