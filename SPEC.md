# SPEC.md — U-Instinctor Product & Technical Specification (v1.0)

> Derived from the Constitution. This document turns the blueprint into **testable requirements**. Each requirement has an ID (`R-*`), traces to Problem IDs (`P01–P60`), and lists acceptance criteria. Where SPEC and Constitution differ, the Constitution wins unless an ADR says otherwise.

## 1. Goals & non-goals

**Goals (v1, Phases 1–6 — `GOAL.md` & `PLAN.md`):** one Local-First → Hybrid VPC → Multi-Tenant Cloud event spine; three reflex packs that cure enterprise CI/build toil, Shadow AI leaks, runaway token bills, alert storms, and agent sprawl **without creating net-new friction or noise**; ≥ 75 % gross margin; OWASP LLM + Agentic 2026 coverage; immutable audit.
**Non-goals & Anti-Harm Laws:** see `CONSTRAINTS.md` §C9–§C10 and `docs/research/industry-problems-and-zero-harm-cure.md`.

## 2. Personas & jobs-to-be-done

| Persona | JTBD | Primary surface | Tier |
| :--- | :--- | :--- | :--- |
| Solo developer | "When my build fails, give me a verified fix without copy-pasting stack traces." | CLI, VS Code, HUD | Free/Pro |
| Staff engineer / team lead | "Stop burning tokens and leaking code into random AI tools." | Router policy, console | Team |
| SRE / on-call | "Collapse alert storms into one incident and auto-fix the boring 5xx classes safely." | Ops pack, Slack approvals | Team |
| CTO / VP Eng | "Govern every AI agent, cap spend, prove who changed what." | Console, audit exports | Enterprise |
| Security auditor | "Verify redaction, tenancy isolation, and the audit chain independently." | `uinst audit verify`, exports | Enterprise |

## 3. Functional requirements

### 3.1 Instinct Core (spine)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-CORE-1 | Every signal normalizes to `instinct_event.v1` (CloudEvents-aligned envelope) | P07, P48 | 100 % schema-valid at ingress; invalid → DLQ with reason |
| R-CORE-2 | Idempotent ingestion keyed by `(tenant_id, idempotency_key)` + NATS `Nats-Msg-Id` 24 h dedup | P18 | Duplicate replay produces 0 extra side effects |
| R-CORE-3 | Correlation & causation tracking with `causation_depth ≤ 3` | P38, P42 | Chaos loop test: 0 infinite loops |
| R-CORE-4 | Per-workspace token-bucket ingress (`burst=100`, `20/s`), sheds low severity, never `critical` | P41, LLM06 | 1k ev/s burst: all `critical` preserved |
| R-CORE-5 | Edge SQLite WAL (SQLCipher, `synchronous=FULL`) + transactional outbox | P53 | `SIGKILL` during write: 0 event loss |
| R-CORE-6 | TTL expiry: stale events never execute after reconnect | P53, P59 | Expired events → `EXPIRED` audit outcome |
| R-CORE-7 | Hardened DLQ replay: re-redact + TTL override + OPA dry-run | P59 | Toxic replay suite: 0 executions |

### 3.2 Edge redaction (`crates/edge-redactor`)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-RED-1 | Detect cloud keys, JWT, bearer, PEM, DB URIs, vendor API keys, entropy ≥ 4.5 (len ≥ 20), PII (email, phone, SSN/Aadhaar/PAN, Luhn cards, internal IPs) | P08, P24 | 0/50+ canary secrets leaked; PII recall ≥ 0.98 on fixture set |
| R-RED-2 | Deterministic session-scoped placeholders (`<REDACTED_AWS_KEY_1>`), never re-hydrated in cloud storage | P24 | Placeholder stability test |
| R-RED-3 | Stamp `redaction_state` + SHA-256 `scanner_digest`; downstream drops `unverified/blocked` | LLM02 | Ingress + egress drop tests |
| R-RED-4 | p95 < 50 ms, p99 < 120 ms on 16 KiB payloads | P56 | Criterion benchmark in CI |

### 3.3 Zero-Prompt AI Router (`packages/ai-router`, `packs/zero-prompt-router`)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-RTR-1 | 3-stage noise gate (deterministic → calibrated SLM → frontier) filters ≥ 85 % noise before paid tokens | P22, P26 | Replay corpus noise-filter rate ≥ 0.85 |
| R-RTR-2 | Pareto selection `argmax[αQ − βC/B − γL/Lmax]` over feasible models (latency, cost, residency hard constraints) | P26, P46 | Unit tests with fixed fixtures; residency violation impossible |
| R-RTR-3 | Stage-2 temperature-scaled calibration, ECE ≤ 0.03; escalation band 0.15–0.80 | P54 | Calibration report on N ≥ 500 labeled events |
| R-RTR-4 | AST slicing: ≤ 25 % raw size and ≤ 8,192 tokens | P47 | Slicer property tests |
| R-RTR-5 | Exact cache (Redis, tenant-prefixed) + semantic cache (pgvector, FORCE RLS, cosine ≥ 0.94 + exact kind/lang/invalidation_key); disabled for T3 | P29, P32, P33 | Cross-tenant cache test: 0 hits; stale-after-commit: 0 |
| R-RTR-6 | Health-scored fallback chains; circuit-break 60 s with half-open probes | P25 | Provider 429/503 chaos: availability ≥ 99.95 % |
| R-RTR-7 | Capability profiles only; model catalog from remote config | P43 | Grep gate: 0 vendor model IDs in source |
| R-RTR-8 | Drift: `json_valid_rate < 0.99` over 50 calls → quarantine model | P37 | Simulated drift → auto-demote < 15 min |

### 3.4 Policy, budgets & autonomy (`packages/policy-engine`)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-POL-1 | OPA Rego T0–T3 evaluator with deny-precedence, fail-closed default (ADR-0005) | P28, ASI02 | `opa test` 100 % pass incl. conflict cases |
| R-POL-2 | Atomic Redis Lua pre-flight reservation + post-flight reconcile (ADR-0006) | P22, LLM06 | Concurrency test: never exceeds cap by > 0 |
| R-POL-3 | 80 % warn / 100 % hard-block + downgrade | P22 | Cap stress test |
| R-POL-4 | 300 s per-resource cooldown lock | P38 | Second trigger escalates instead of executing |
| R-POL-5 | Global kill switch → org T0 in < 1 s | ASI10 | Timed integration test |

### 3.5 Dev Daemon (Shadow Mode)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-DEV-1 | Observers: debounced watcher (.gitignore/.uinstignore), PTY/ConPTY stderr, Git hooks, VS Code diagnostics | P02, P05 | Cross-OS fixtures (macOS, Linux, Windows) |
| R-DEV-2 | Patches generated only in detached worktree in OS temp; ≤ 30 s, ≤ 2 GiB, no egress | P30, P55 | Working tree byte-identical during generation |
| R-DEV-3 | Only lint+typecheck+targeted-tests-green patches reach `SHADOW_READY` | P30, LLM07 | Compile@1 ≥ 0.95, Pass@1 ≥ 0.70 |
| R-DEV-4 | Apply verifies HEAD + file SHA-256, takes `git stash` rollback handle; 1-click Undo | P16, P60 | Undo restores exact pre-apply bytes |
| R-DEV-5 | **Immutable Test Guard & Resource Cap:** Patcher cannot modify/weaken existing test files to pass `Pass@1`; local WAL+worktree disk `<= 512 MB`; local SLM pauses below `20%` unplugged battery | P05, P30, P50 | Mutation of `*.test.*` in patch rejected; battery/disk guard unit tests |

### 3.6 Self-Healing Ops

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-OPS-1 | Signed webhook ingestors (GitHub, PagerDuty, Stripe, custom) + OTel/Prometheus listeners | P03, P07 | Invalid signature → reject + audit |
| R-OPS-2 | Dedup/correlation collapses N alerts → 1 incident saga | P01, P18 | ≥ 80 % noise reduction on replay corpus |
| R-OPS-3 | YAML runbooks; T2 allowlist (`webhook_retry`, `cache_flush`, `fallback_route_switch`, `dlq_quarantine`); T3 (`db_rollback`, `traffic_cutover`, `service_scale`) need signed approval | P04, P28 | Safe-Action Precision ≥ 0.995 |
| R-OPS-4 | Saga with compensating rollback; 60–300 s SLO post-verify | P16, P42 | Rollback < 30 s in chaos test |
| R-OPS-5 | Schema-drift quarantine to tenant DLQ + T1 Shadow PR | P15 | 0 silent corruption |
| R-OPS-6 | **Config-Drift Freeze:** Automated `T2` execution is blocked (`config_drift_detected`) whenever live target config hash differs from declared revision | P14, P28 | `autonomy_test.rego` drift denial test |

### 3.7 Audit, identity, billing, residency

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-AUD-1 | Hash-chained audit (`entry_hash = SHA256(prev_hash ‖ JCS(entry \ entry_hash))`, genesis = 64×`0`) (ADR-0007) | P19, P49 | 1-bit tamper detected by `verifyChain()` |
| R-AUD-2 | DB-level append-only (UPDATE/DELETE/TRUNCATE blocked) | P19 | Mutation attempts raise |
| R-ID-1 | OIDC/SAML SSO, SCIM 2.0, WebAuthn; revocation ≤ 60 s to edge | ASI03 | Deprovision test |
| R-ID-2 | RBAC matrix per Constitution §1.7 | — | Policy unit tests per role × action |
| R-BIL-1 | Metered dimensions per §1.8 into a unified usage ledger, < 1 % reconciliation drift | P35 | Reconciliation job test |
| R-BIL-2 | Entitlements via PASETO v4.public, TTL ≤ 15 min; offline failure → local T0/T1 BYOK | — | Expired-token test |
| R-RES-1 | Immutable home region; BYOK/KMS envelope encryption; crypto-shredding | P36, P44, P58 | Key-revoke → artifacts unreadable |

### 3.8 Deployment topologies: Local-First, Hybrid VPC & Cloud (`ADR-0016`, `ADR-0017`, `ADR-0018`)

| ID | Requirement | Traces | Acceptance |
| :--- | :--- | :--- | :--- |
| R-MOD-1 | **Mode 1 (`local` — Primary):** Single `< 20 MB` static `uinst` binary (`< 35 MB` idle RAM) operates 100% standalone offline/BYOK using embedded SQLCipher WAL, `moka` cache, embedded Rego v1 (`< 1 ms`), and OS Keychain with **zero Docker containers** | P39, P40, P53, P56 | Full local loop passes with network unplugged and Docker stopped |
| R-MOD-2 | **Mode 2 (`hybrid` — Edge/VPC + Cloud):** Raw source code, worktrees, and secrets remain strictly inside laptop/customer VPC; only scrubbed envelopes, budgets, runbooks, and hash-chained audit digests sync via NATS Leafnode/mTLS | P24, P39, P44 | Packet capture test confirms 0 raw source files or credentials cross Leafnode |
| R-MOD-3 | **Mode 3 (`cloud` — Regional SaaS Cell):** Multi-tenant Fastify 5 + `@uinst/native-core` (`napi-rs`) guarantees bit-for-bit parity with edge redaction, Rego decisions, AST slicing, and JCS audit hashes | P21, P32, P49 | Rust-vs-Node parity test vector suite 100% identical |
| R-MOD-4 | **Anti-Bloat Density:** `<= 300 LOC/file`, `<= 50 LOC/fn`, unified SDK-free `ProviderPort <= 250 LOC`, total core platform `<= 11,000` non-test LOC | P50 | CI density check passes on every PR |

## 4. Non-functional requirements (SLOs — Constitution §9.3)

| Metric | Target |
| :--- | :--- |
| Edge redaction (`crates/edge-redactor`) | p95 < 5 ms (full edge gate < 50 ms, p99 < 120 ms) |
| Embedded Rego v1 policy evaluation | p95 < 1 ms in-process (`< 5 ms` sidecar) |
| SLM triage | p95 < 150 ms local / < 400 ms cloud flash |
| Router availability | 99.95 % |
| Dev Shadow Patch end-to-end | p95 < 12 s |
| Ops T2 remediation | p95 < 15 s |
| Automated rollback | < 30 s |
| Audit durability | 99.9999 % |
| Time-to-first-value | < 5 min (`uinst init` → first Shadow Diff) |
| Edge binary & footprint | < 20 MB static binary, < 35 MB idle RAM, 0 Docker deps in `local` mode |
| Console | TTI < 1.5 s, CLS < 0.05, WCAG 2.2 AA |

## 5. Interfaces

- **Event contracts:** `schemas/events/*.v1.schema.json`, `schemas/audit/audit_entry.v1.schema.json`, `schemas/policies/tenant_policy.v1.schema.json`.
- **Local IPC (edge ↔ VS Code):** UDS/named pipe, `X-UInst-Token`; `POST /v1/events/ingest`, `GET /v1/shadow/pending`, `POST /v1/shadow/:id/{apply,reject,undo}`, `GET /v1/stream/hud` (SSE).
- **CLI:** `uinst init | status | shadow list|apply|undo | audit verify | cache flush`.
- **Control plane (Phase 3 `T3.6`):** `POST /v1/ingest`, `POST /v1/route`, `GET /v1/entitlements`, `POST /v1/kill-switch`, `GET /healthz`, `GET /readyz`. REST conventions: `docs/architecture/api-guidelines.md`.

## 6. Evaluation gates (Constitution §3.5)

Triage Macro-F1 ≥ 0.92 (critical recall ≥ 0.98) · JSON validity ≥ 0.995 · Compile@1 ≥ 0.95 · Pass@1 ≥ 0.70 · Safe-Action Precision ≥ 0.995. Canary 5 % for 24 h before 100 %. Details: `docs/ai/eval-spec.md`.

## 7. Release phases & exit gates

See [`PLAN.md`](./PLAN.md), [`STATUS.md`](./STATUS.md), and [`tasks/README.md`](./tasks/README.md) (Phases 0 → 6, tickets `T1.1` → `T6.5`). A phase cannot start until the prior exit gate is evidenced in CI artifacts and signed off per `GOVERNANCE.md`.
