# ADR-0008: Loopback-Only Local Dev Infrastructure & Pinned Container Tags

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Application Security Engineer, DevOps/SRE
- **Traces to:** Constitution §5.8, Errata `E10`, `E15`

## Context and Problem Statement

Constitution §5.8 published Postgres (`5432`), Redis (`6379`), NATS (`4222`/`8222`), and OPA (`8181`) on `0.0.0.0` (exposing local dev services with default passwords to untrusted Wi-Fi/LAN networks) and used mutable `openpolicyagent/opa:latest`.

## Decision Drivers

- Zero LAN exposure on developer machines when testing Phase 3+ cloud components locally.
- Reproducible OPA Rego v1 behavior across laptops and CI.

## Decision Outcome

Bind every port in `docker-compose.dev.yml` strictly to `127.0.0.1:<port>:<port>`, pin `openpolicyagent/opa:1.0.0` and `redis:7.4-alpine`, add container healthchecks, and enforce static CI verification rejecting `:latest` or non-loopback binds.

## Verification Artifact

- [`../../docker-compose.dev.yml`](../../docker-compose.dev.yml) & [`../../tests/security/test_static_invariants.py`](../../tests/security/test_static_invariants.py).
