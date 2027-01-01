# FLOW.md — Local-First, Hybrid & Cloud Runtime Flows + Delivery Flow

## 0. Topology Routing: Local-First (`local`) → Hybrid VPC (`hybrid`) → Cloud (`cloud`)

```mermaid
flowchart TD
  SIG["Incoming Signal (stderr, save, IDE, webhook)"] --> RED["Rust edge-redactor (< 5 ms, sync, fail-closed)"]
  RED --> WAL["Local SQLCipher WAL + moka exact cache (< 50 us)"]
  WAL --> MODE{"Runtime Mode (ADR-0016)"}
  MODE -- "local (Zero Docker / Offline / BYOK)" --> L_POL["Embedded Rust Rego v1 (< 150 us) + SQLite micro-USD budget"]
  L_POL --> L_ACT["Local SLM / BYOK + Detached Worktree Verifier + Local JCS Audit"]
  MODE -- "hybrid (Code stays on Laptop/VPC)" --> H_OUT["NATS Leafnode mTLS Outbox Sync (scrubbed AST slice / metadata only)"]
  H_OUT --> C_CORE["Cloud Regional Cell (Fastify + @uinst/native-core + Redis Lua + PG16 FORCE RLS)"]
  MODE -- "cloud (Signed SaaS Webhooks / Ops)" --> C_CORE
  C_CORE --> C_ACT["Pareto Multi-Provider Router / Firecracker Sandbox / T2-T3 Ops Saga / WORM Audit"]
```

## 1. End-to-end runtime spine

```mermaid
flowchart LR
  subgraph EDGE["Edge (Rust uinst daemon / VPC runner)"]
    OBS["Observers: file watcher, PTY/ConPTY stderr, Git hooks, IDE diagnostics, clipboard (opt-in), webhooks"]
    RED["edge-redactor (sync, fail-closed)"]
    WAL["edge-wal SQLCipher + outbox"]
    G1["Stage 1 deterministic gate"]
  end
  subgraph CORE["Instinct Core (Control Plane, TS)"]
    BUS["NATS JetStream uinst.v1.tenant.pack"]
    G2["Stage 2 calibrated SLM triage"]
    RTR["Pareto router + exact/semantic cache"]
    BUD["Redis Lua budget reserve"]
    POL["OPA autonomy policy"]
  end
  subgraph ACT["Action Layer"]
    SBX["Sandbox: worktree / Firecracker / gVisor"]
    CRED["Credential-Injection Proxy"]
    PACKS["Packs: Dev Daemon, Zero-Prompt, Self-Healing Ops"]
    AUD["Hash-chained audit ledger"]
  end
  OBS --> RED --> WAL --> G1 --> BUS --> G2 --> RTR
  RTR --> BUD --> POL --> PACKS
  PACKS --> SBX
  PACKS --> CRED
  PACKS --> AUD
  POL -- deny --> AUD
```

**Ordering invariants:** redact → persist (WAL) → gate → publish. Budget reservation precedes any paid call. `rollback_handle` persisted before policy evaluation of any mutation. Every terminal state writes an audit entry.

## 2. Request sequence — Dev Daemon happy path

```mermaid
sequenceDiagram
  participant Dev as Developer shell
  participant Edge as uinst edge
  participant CP as Control plane router
  participant LLM as Model provider
  participant WT as Isolated worktree
  participant IDE as VS Code / HUD
  Dev->>Edge: command exits 1 (stderr tail)
  Edge->>Edge: redact + digest, WAL write, Stage-1 dedup
  Edge->>CP: dev.stderr.failed (mTLS, tenancy 4-tuple)
  CP->>CP: Stage-2 triage (calibrated), Redis budget reserve
  CP->>LLM: minimal AST slice (<= 8192 tokens, no secrets)
  LLM-->>CP: JSON patch (schema-validated)
  CP->>Edge: candidate patch (tainted=false, policy ok)
  Edge->>WT: apply + lint + typecheck + targeted tests
  WT-->>Edge: green
  Edge->>IDE: SHADOW_READY (root cause, diff, cost strip)
  IDE->>Edge: Apply
  Edge->>Edge: verify HEAD + file SHA-256, git stash rollback handle
  Edge->>CP: audit entry (hash-chained), budget reconcile
```

## 3. State machines (authoritative: Constitution §5.10)

### 3.1 Dev Daemon Shadow Patch

```mermaid
stateDiagram-v2
  [*] --> OBSERVED
  OBSERVED --> REDACTED: debounce + heuristic pass
  REDACTED --> BLOCKED_AUDIT: redaction blocked/unverified
  REDACTED --> DIAGNOSING: SLM confirms fault
  DIAGNOSING --> DISMISSED: cap hit or noise
  DIAGNOSING --> SANDBOX_VERIFYING: candidate patch
  SANDBOX_VERIFYING --> DIAGNOSING: fail and retries < 2
  SANDBOX_VERIFYING --> FAILED_FALLBACK_T0: retries exhausted
  SANDBOX_VERIFYING --> SHADOW_READY: all checks pass
  SHADOW_READY --> DISCARDED_CLEANUP: reject / TTL / HEAD moved
  SHADOW_READY --> APPLYING: Apply
  SHADOW_READY --> PR_DRAFTED: Open PR
  APPLYING --> CONFLICT_ESCALATED: conflict
  APPLYING --> APPLIED_VERIFIED: clean apply
  APPLIED_VERIFIED --> ROLLED_BACK: Undo
```

### 3.2 Self-Healing Ops Saga

```mermaid
stateDiagram-v2
  [*] --> SIGNAL_INGESTED
  SIGNAL_INGESTED --> REDACTED_AND_SCORED: dedup window done
  REDACTED_AND_SCORED --> DLQ_BLOCKED: unverified or circuit open
  REDACTED_AND_SCORED --> INCIDENT_ADVISED_T0: no runbook, T0 ceiling
  REDACTED_AND_SCORED --> POLICY_EVALUATING: plan + rollback handle persisted
  POLICY_EVALUATING --> BLOCKED_AUDIT: OPA deny
  POLICY_EVALUATING --> AWAITING_HUMAN_APPROVAL: T3
  POLICY_EVALUATING --> EXECUTING_SAGA: T2 allowlisted
  AWAITING_HUMAN_APPROVAL --> ABORTED_CLEAN: denied / TTL
  AWAITING_HUMAN_APPROVAL --> EXECUTING_SAGA: signed approval
  EXECUTING_SAGA --> COMPENSATING_ROLLBACK: step error
  EXECUTING_SAGA --> POST_VERIFYING: steps complete
  POST_VERIFYING --> HEALED_AUDITED: SLO healthy
  POST_VERIFYING --> COMPENSATING_ROLLBACK: SLO degraded
  COMPENSATING_ROLLBACK --> CRITICAL_PAGE_HUMAN: rollback failed
```

## 4. Policy decision flow (ADR-0005)

```mermaid
flowchart TD
  IN["input: event, requested_tier, rollback_handle_id, tainted, target, action, cooldown, policy"] --> D{"any deny reason?"}
  D -- yes --> DENY["allow=false, reason=highest-priority deny"]
  D -- no --> T{"tier"}
  T -- T0 --> A0["allow"]
  T -- T1 --> A1["allow (shadow)"]
  T -- T2 --> C2{"action in allowed_t2_actions?"}
  C2 -- yes --> A2["allow"]
  C2 -- no --> F["fail_closed_default"]
  T -- T3 --> C3{"action in require_t3_approval_actions?"}
  C3 -- yes --> R3["require_approval"]
  C3 -- no --> F
```

Deny reasons (priority order): `redaction_unverified` → `causation_depth_exceeded` → `missing_rollback_handle` → `tainted_unallowlisted_target` → `cooldown_active`.

## 5. Engineering delivery flow (humans + AI agents)

```mermaid
flowchart LR
  A["Pick ticket from STATUS.md"] --> B["Pre-edit checklist (AGENTS.md)"]
  B --> C{"Contract change?"}
  C -- yes --> S["schemas/ first + fixtures + contract test"]
  C -- no --> I
  S --> I["Implement thin vertical slice (TDD)"]
  I --> V["./scripts/verify_all.sh + tests/security if touched"]
  V -- red --> I
  V -- green --> R["Self-review via .agents/skills/pr-flow"]
  R --> P["Local branch + Conventional Commits (no push unless owner says)"]
  P --> CI["CI: ci, security, codeql, policy, agents, docs, pr-hygiene, ai-review"]
  CI --> H["Human CODEOWNER review"]
  H --> M["Squash merge to main"]
  M --> U["Update STATUS.md + CHANGELOG.md"]
```

Multi-agent orchestration of this flow (planner → implementer → reviewers → release) is defined in [`.agents/workflows/multi-agent-delivery.md`](./.agents/workflows/multi-agent-delivery.md) using agents from [`agents/registry.yaml`](./agents/registry.yaml).
