# System Design — U-Instinctor (v1)

> Owner: System Design Engineer · Reviewers: Principal Engineer, SRE, CISO, CFO (cost envelope).
> Method: requirements → back-of-envelope → high-level design → deep dives → trade-offs (per installed `system-design` / `system-design-primer` references).

## 1. Requirements recap & Local-First / Hybrid / Cloud Doctrine (`ADR-0016`, `ADR-0017`, `ADR-0018`)

- **Functional:** ingest signals (edge + webhooks) → redact → triage → route → act (T0–T3) → audit across three seamless runtime modes:
  1. **Mode 1 (`local` — Primary Standalone):** Single `< 20 MB` static Rust `uinst` binary (`< 35 MB` idle RAM, **zero Docker**) using embedded SQLCipher WAL, `moka` lock-free cache (`< 50 µs`), embedded pure-Rust Rego v1 (`< 150 µs`), OS Keychain, and local Ollama/llama.cpp/MLX + optional BYOK HTTPS.
  2. **Mode 2 (`hybrid` — Edge/Customer VPC + Cloud Control Plane):** Source code, worktrees, and secrets never leave the laptop/VPC; only scrubbed AST slices, budgets, runbooks, PASETO tokens, and hash-chained audit digests sync via NATS JetStream Leafnode / mTLS.
  3. **Mode 3 (`cloud` — Multi-Tenant Regional Cell):** Fastify 5 importing the exact Rust security/AST/Rego/JCS crates natively via **`napi-rs` (`@uinst/native-core`)** (`ADR-0017`), backed by PG16 `FORCE RLS` + `pgvector` HNSW, Redis 7 hash-tagged Lua, NATS JetStream R3, OPA 1.0, and Firecracker/gVisor sandboxes.
- **Non-functional:** edge redaction p95 `< 5 ms` (full edge gate `< 50 ms`); embedded Rego `< 1 ms`; triage p95 `< 150 ms` local / `< 400 ms` cloud flash; router `99.95 %`; rollback `< 30 s`; audit durability `99.9999 %`; strict tenant isolation; regional residency; `>= 75 %` gross margin; anti-bloat density `<= 300 LOC/file` (`PLAN.md` §1.3).

## 2. Back-of-envelope capacity (Year-1 planning target — assumptions, revisit at G2)

| Quantity | Assumption | Result |
| :--- | :--- | :--- |
| Active edge agents | 2,000 Pro + 2,500 Team seats + 500 free active | ~5,000 |
| Raw edge signals | 2,000 / agent / day (saves, commands, diagnostics) | 10 M/day — **never leave the laptop** (Stage-1 local) |
| Published dev/router events | 10 % survive Stage 1 → 200 / agent / day | 1 M/day ≈ 12/s avg, 120/s peak (10×) |
| Ops webhook/metric events | 50 teams × 50 k/day | 2.5 M/day ≈ 30/s avg; **burst design point 1,000/s** (Constitution load test) |
| Stage-2 triage calls | ~15 % of published | ~525 k/day ≈ 6/s |
| Stage-3 frontier calls | ≤ 15 % of Stage-2 after cache (≥ 30 % hit) | ~55 k/day ≈ 0.7/s avg, 10/s peak |
| Audit rows | ~2 per published event × ~1.5 KB | ~7 GB/day → ~2.5 TB/yr ⇒ **monthly partitions + WORM archive** |
| Semantic cache | 768-d float32 ≈ 3 KB/row + HNSW ≈ 2× | 1 M rows ≈ 9 GB per region — fits one PG16 primary |
| Redis | Budget + exact cache + cooldown keys | < 5 GB/region; ~2 k ops/s peak |

**Conclusion:** Year-1 load is modest; the hard problems are **isolation, correctness, and cost**, not throughput. Start with one cell per region; design for horizontal cells, not premature sharding.

## 3. High-level architecture (C4 container view)

```mermaid
flowchart TB
  subgraph Client["Developer laptop / customer VPC"]
    EA["uinst edge agent (Rust)"]
    VS["VS Code extension (TS)"]
    HUD["Reflex HUD"]
    VS <-- "UDS / named pipe + token" --> EA
    HUD <-- SSE --> EA
  end
  subgraph Cell["Regional cell (us-east | eu-central | ap-south | vpc)"]
    GW["Edge gateway (mTLS, rate limit)"]
    CP["Control plane API (Fastify)"]
    RT["AI router workers"]
    OPS["Ops pack workers"]
    PE["Policy engine + OPA sidecar"]
    CRP["Credential-Injection Proxy"]
    SBX["Sandbox pool (Firecracker/gVisor)"]
    PG[("PostgreSQL 16 + pgvector, FORCE RLS")]
    RD[("Redis 7")]
    NT[("NATS JetStream R3")]
    OBJ[("Object storage + KMS DEKs, WORM")]
  end
  subgraph Global["Global (metadata only)"]
    DIR["Tenant directory: tenant to home region (read-replicated)"]
    BILL["MoR billing (Paddle/LS)"]
    IDP["IdP: OIDC/SAML/SCIM"]
  end
  EA -- "mTLS / NATS leafnode" --> GW --> CP
  CP --> NT
  NT --> RT
  NT --> OPS
  RT --> PE
  OPS --> PE
  PE --> RD
  RT --> RD
  RT --> PG
  OPS --> CRP
  OPS --> SBX
  CP --> PG
  CP --> OBJ
  CP --> DIR
  CP --> IDP
  CP --> BILL
  RT -- "via Credential Proxy" --> LLM["Model providers / regional / local inference"]
```

**Cell-based multi-region:** each tenant is pinned to one cell (immutable home region). Only the tenant directory (tenant → region, no payloads) is global. Blast radius of any cell failure = its tenants only.

## 4. Data stores & consistency (CAP/PACELC)

| Store / data | Consistency choice | On partition | Else (latency vs consistency) | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| Budget counters (Redis Lua) | Linearizable per tenant (single slot via hash tag) | **C** — deny paid calls (fail-closed) | **C** | Over-billing is worse than a skipped LLM call |
| Audit ledger (PG sync commit) | Strong, serial per tenant (`UNIQUE(tenant_id, sequence_num)`) | **C** — queue in outbox, never fork chain | **C** | Hash chain must be linear |
| Outbox → NATS | At-least-once + dedup (`Nats-Msg-Id`) = effectively-once | A (buffer in WAL/outbox) | L | Durability without coupling |
| Exact/semantic cache | Eventual; invalidation keys | **A** — serve miss | **L** | Stale ⇒ miss, never wrong-tenant |
| Edge WAL | Local strong (SQLite `synchronous=FULL`) | A (offline mode, TTL) | L | Laptops go offline |
| Entitlements | Short-lived signed token cache | A with expiry ⇒ downgrade to T0/T1 | L | Fail-closed on expiry |

## 5. Deep dives

### 5.1 Ingestion & backpressure

- Edge: Stage-1 debounce/coalesce + token bucket (`burst=100`, `20/s` per workspace). Cloud gateway enforces the same per workspace plus per-tenant ceilings (HTTP `429` + `Retry-After`).
- NATS JetStream: stream per region, subjects `uinst.v1.<tenant>.<pack>`, `MaxAckPending` bounds consumers; overflow → shed `debug/info` first, never `critical`.
- Work queues: pull consumers with explicit ack, `max_deliver=3`, then tenant DLQ with failure metadata.

### 5.2 Router hot path latency budget (p95, cloud path)

| Step | Budget |
| :--- | :--- |
| Gateway auth + schema validate | 5 ms |
| Exact cache lookup (Redis) | 2 ms |
| Stage-2 cloud flash triage | 400 ms (local SLM: 150 ms) |
| Budget reserve (Lua) | 2 ms |
| OPA decision (sidecar, bundle in memory) | 3 ms |
| Semantic cache (HNSW, filtered) | 15 ms |
| Frontier call | model-bound (streamed to HUD) |

Total overhead excluding model ≈ 30 ms — leaves room inside the 150 ms local triage SLO.

### 5.3 Idempotency & exactly-once effects

- `idempotency_key` unique per tenant in `events_outbox`; NATS 24 h dedup; action executors record `(tenant_id, action_idempotency_key)` before side effects; compensations are idempotent too.

### 5.4 Failure topology & resilience

| Failure | Detection | Behavior |
| :--- | :--- | :--- |
| Provider 429/5xx / latency breach | Health score EWMA | Circuit open 60 s, half-open probe, next in fallback chain → local SLM |
| Redis down | Client error | Fail-closed: no paid egress; T0/T1 local only |
| OPA down | Sidecar health | Fail-closed `policy.blocked` |
| PG primary down | Health | Promote replica (RPO ≈ 0 with sync replica, RTO < 60 s); outbox buffers |
| NATS node loss | R3 quorum | Continue with 2/3; edge buffers in WAL |
| Region loss | Cell health | Tenants in that cell degrade to local T0/T1; **no cross-region failover** unless `allow_cross_region_failover: true` |
| Remediation storm | causation depth / cooldown | Drop + escalate to human |

### 5.5 Storage lifecycle

- `audit_ledger` partitioned by month (`created_at`); partitions older than plan retention are **exported to WORM object storage with Merkle root anchoring, then detached** by the owner role via an audited migration (never `DELETE`). (Implementation ticket in Phase 4; DDL in T1.5 is unpartitioned until volume justifies — revisit at 50 GB.)
- Semantic cache TTL purge job (by `expires_at`) using the owner role — the only deletion path.

### 5.6 Security architecture

See `docs/security/threat-model.md`. Key structural choices: engine-enforced RLS; tenant-hash-tagged Redis; credential proxy as the only holder of secrets; sandbox with deny-all egress; policy decisions centralized in OPA.

## 6. Cost envelope (per Pro user / month — planning assumptions)

| Line | Estimate |
| :--- | :--- |
| Frontier + flash tokens after 3-stage gate and cache | \$2.5 – \$3.5 |
| Infra share (PG/Redis/NATS/compute) | \$0.6 – \$1.0 |
| MoR fees (~5 % + fixed) | \$1.2 – \$1.5 |
| **Total COGS** | **\$4.3 – \$6.0** → margin 75–82 % at \$24/mo |

Hard monthly token cap per Pro workspace enforces the ceiling. Details: `docs/gtm/gtm-and-unit-economics.md`.

## 7. Key trade-offs

| Choice | Gain | Cost / risk | Revisit when |
| :--- | :--- | :--- | :--- |
| pgvector over dedicated vector DB | One isolation model (RLS), fewer systems | ANN scale limits ~10s of M rows/cell | > 20 M vectors per cell |
| NATS over Kafka | Leafnodes for edge/VPC, multi-tenant accounts, simple ops | Smaller ecosystem for stream processing | Need for heavy stream joins |
| OPA sidecar | Auditable policy-as-code, versioned bundles | Extra hop, Rego skills | p99 decision > 10 ms |
| Cell-per-region | Residency + blast radius | Duplicate infra cost early | — (core to residency) |
| Rust edge + `napi-rs` shared core | `< 20 MB` static binary, `< 5 ms` redaction, 0 duplicate TS security code | Hiring pool, cross-OS PTY work | — |

## 8. Open questions (escalate to RFC)

1. Local SLM distribution & licensing per hardware tier (model weights licences).
2. Approval channel signing (Slack/Teams interactive messages) — key custody design.
3. Merkle anchoring cadence vs cost for WORM exports.
