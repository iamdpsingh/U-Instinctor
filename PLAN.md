# PLAN.md — Master End-to-End Engineering, System Design & Commercial Build Plan (Phases 0 → 6)

> **Command Authority:** Chief Technology Officer (CTO) & Principal Forward Deployed Engineer (FDE) + Unified 20+ YOE Specialist Council
> **Architectural Doctrine:** **Local-First Primary → Hybrid VPC Ready → Multi-Tenant Cloud Scalable.** Engine first, Porsche cockpit last. Quality and code density over bloated line counts.

---

## 1. Executive System Design: Why This Stack & Topology Wins Globally

To meet **international enterprise & developer-tooling standards** without bloat, latency, or operational fragility, `U-Instinctor` runs **one unified codebase across three runtime modes** (`local`, `hybrid`, `cloud`), eliminating two fatal industry anti-patterns:

1. *Anti-Pattern Eliminated #1 — "Fake Local" Daemons Requiring Docker on Laptops:* Free/Pro developers and air-gapped engineers must NEVER need Docker, Postgres, Redis, NATS, or an OPA container running locally just to get compile-verified Shadow Fixes and secret-scrubbed routing.
2. *Anti-Pattern Eliminated #2 — Writing Security & Core Logic Twice (Rust + TypeScript Drift):* Re-implementing redaction, Rego evaluation, AST slicing, and JCS SHA-256 hash-chaining separately in Rust and TypeScript doubles lines of code and creates lethal edge-vs-cloud security mismatches.

### 1.1 The Three Deployment Modes (Local-First by Design — `ADR-0016`)

```mermaid
flowchart TB
  subgraph M1["Mode 1: LOCAL-FIRST STANDALONE (Default on Laptop — Zero Docker, Offline-Capable)"]
    L_BIN["Single Static Rust Binary: uinst (< 20 MB, < 35 MB idle RAM)"]
    L_CORE["In-Process Rust Core: edge-redactor + tree-sitter AST + embedded Rego v1 + JCS audit chain"]
    L_DB["Embedded SQLCipher WAL (~/.uinst/state.db) + moka lock-free cache (< 50 us) + OS Keychain"]
    L_INF["Local SLM (Ollama / llama.cpp / MLX) + Optional Direct BYOK HTTPS"]
    L_BIN --> L_CORE --> L_DB --> L_INF
  end

  subgraph M2["Mode 2: HYBRID EDGE + CLOUD / VPC (Enterprise Gold Standard)"]
    H_EDGE["Local / Customer-VPC uinst Runner (Raw source code, worktrees & secrets NEVER leave edge)"]
    H_SYNC["NATS JetStream Leafnode / mTLS Outbox Sync (Scrubbed envelopes, budgets, runbooks, audit hashes only)"]
    H_CP["Regional Control Plane Cell (Multi-provider Pareto Router, SSO/SCIM, T3 Approvals, WORM Audit)"]
    H_EDGE --> H_SYNC --> H_CP
  end

  subgraph M3["Mode 3: MULTI-TENANT CLOUD CELL (Team & Enterprise SaaS — us-east | eu-central | ap-south)"]
    C_GW["Fastify 5 + napi-rs Native Rust Core (Identical <1ms redaction, Rego & JCS audit in Node 22)"]
    C_DATA["PostgreSQL 16 FORCE RLS + pgvector HNSW | Redis 7 Hash-Tagged Lua | NATS JetStream R3"]
    C_SBX["Firecracker microVMs / gVisor Sandboxes (egress: deny_all) + Out-of-Band Credential Proxy"]
    C_GW --> C_DATA
    C_GW --> C_SBX
  end
```

| Dimension | Mode 1: `local` (Primary) | Mode 2: `hybrid` (Edge + Cloud/VPC) | Mode 3: `cloud` (SaaS Regional Cell) |
| :--- | :--- | :--- | :--- |
| **Target Tier** | Free (Apache-2.0) & Pro Offline/BYOK | Pro Hosted, Team, Enterprise VPC | Team & Enterprise Hosted Ops / Console |
| **External Deps on Laptop** | **Zero** (1 static binary `< 20 MB`) | **Zero** (1 static binary + TLS egress) | Browser / Webhook / CI integration |
| **Policy Engine** | Embedded Rust Rego v1 (`regorus`/WASM, `< 150 µs`) | Local pre-check + Cloud OPA bundle sync | OPA 1.0 + embedded Rego WASM (`< 1 ms`) |
| **State, Cache & Budgets** | SQLCipher WAL + `moka` RAM cache + SQLite atomic budget | Local WAL outbox → Cloud Redis Lua + PG16 `FORCE RLS` | Redis 7 hash-tagged Lua + PG16 `FORCE RLS` (`pgvector`) |
| **Code & Secret Custody** | 100% on laptop + OS Keychain | Raw repo & secrets stay on edge; scrubbed AST slices only | KMS BYOK envelope DEKs + Credential-Injection Proxy |
| **Offline Behavior** | Full local SLM + heuristics + worktree patches | Queues in WAL outbox; auto-downgrades to T0/T1 on token expiry | Regional cell isolation; edge clients degrade cleanly to Mode 1 |

---

### 1.2 High-Velocity, Zero-Bloat Tech Stack (`ADR-0002`, `ADR-0017`, `ADR-0018`)

Every technology is chosen for **sub-millisecond execution, memory safety, shared type/security contracts, and minimum lines of code**:

| Subsystem | Final Production Choice | Why It Maximizes Speed & Minimizes Code Lines |
| :--- | :--- | :--- |
| **Shared Native Core (`crates/*`)** | **Rust 1.82+** (`tokio`, `aho-corasick`, `regex`, `tree-sitter`, `regorus` Rego v1, `rusqlite`+SQLCipher, `moka`, `ed25519-dalek`, `rustls-platform-verifier`) | Compiled once into the `< 20 MB` `uinst` binary **AND** exposed directly to Node.js via **`napi-rs`** (`@uinst/native-core`) — **50% less code**, zero Rust/TS drift, `< 1 ms` execution everywhere. |
| **Edge CLI & Local IPC (`apps/edge-agent`)** | **Rust 1.82+** (`clap`, `axum` over UDS `0600` / Windows Named Pipe, `notify`, `portable-pty`/ConPTY) | Instant `< 15 ms` cold start, `< 35 MB` idle RAM, native cross-OS PTY & corporate MITM CA support. |
| **Cloud Control Plane & Packs** | **TypeScript 5.7+ on Node.js 22 LTS** (`Fastify 5`, `Zod`, `Drizzle ORM`, `@uinst/native-core`) | Fastest SaaS/SSO/SCIM/Billing/Webhook velocity; shares exact Zod contracts with VS Code & Next.js Console; offloads CPU-heavy crypto/redaction/AST/Rego to Rust via `napi-rs`. |
| **Model Provider Adapter (`ProviderPort`)** | **Single Unified HTTP/2 + SSE Streaming Adapter (`undici` / `reqwest`)** | `< 250 LOC` total covering OpenAI-compatible, Anthropic, Gemini, Ollama, and vLLM endpoints—eliminates 5 bloated vendor SDKs and 80 MB of `node_modules`. |
| **Cloud Data, Cache & Messaging** | **PostgreSQL 16 (`FORCE RLS` + `pgvector` HNSW)** + **Redis 7 Lua** + **NATS JetStream (Leafnodes)** | Engine-enforced tenant isolation without separate vector DB sprawl; `< 1 ms` atomic budget locks; effortless edge-to-cloud sync. |
| **Sandboxing** | **Local:** Detached Git worktree + macOS Seatbelt / Linux Landlock+seccomp / Windows Job Object · **Cloud:** **Firecracker microVMs** (gVisor fallback) | Kernel-enforced `egress: deny_all`, RO rootfs, zero working-tree corruption. |
| **Cockpit Surfaces** | **VS Code Extension API (TS)** + **Next.js 15 App Router** (`Tailwind v4`, `Radix UI`, `TanStack Virtual`) | Sub-1.5s TTI, virtualized 100k-row audit timeline, WCAG 2.2 AA Porsche dark-first cockpit. |

---

### 1.3 Anti-Bloat Code Density & International Standards Mandate (`ADR-0018`)

1. **Strict Module LOC Ceilings (Target Core Platform `<= 11,000` Non-Test LOC):**
   - No single source file `> 300 LOC`; no function `> 50 LOC` or cyclomatic complexity `> 12`.
   - If a ticket takes 400 lines when 80 lines of table-driven Rust/TypeScript solves it cleanly, **PR review blocks it**.
   - Zero speculative interfaces (`AbstractFactoryManagerImpl` is banned): an interface/trait (`ProviderPort`, `ToolPort`, `StoragePort`) exists **only** when there are `>= 2` concrete implementations (e.g., Local SQLite vs Cloud Postgres).
2. **International Compliance & Engineering Standards Baked In From Day 1:**
   - **Events & Telemetry:** CNCF CloudEvents 1.0 · OpenTelemetry GenAI 2026 Semantic Conventions · W3C Trace Context (`traceparent`).
   - **APIs & Crypto:** RFC 9457 Problem Details · RFC 8785 JSON Canonicalization Scheme (JCS) · PASETO v4.public (Ed25519) · AES-256-GCM KMS Envelope Encryption · TLS 1.3 / mTLS.
   - **AI & Cyber Security:** OWASP Top 10 for LLM Apps (2026) + Agentic Apps (2026) · ISO/IEC 42001 AI Management alignment · NIST AI RMF · SLSA Build Level 3 Provenance · CycloneDX 1.6 SBOM.
   - **Privacy & Accessibility:** GDPR (Art. 17/25/32) · India DPDP Act 2023 · SOC 2 Type II WORM Audit Controls · WCAG 2.2 Level AA.

---

## 2. Complete Phase-by-Phase Build Roadmap (Phases 0 → 6)

```mermaid
flowchart LR
  P0["Phase 0: Constitution, Council, Schemas & CI (DONE)"] --> P1["Phase 1: Local-First Rust Core & uinst Binary (Zero Docker)"]
  P1 --> P2["Phase 2: Dev Daemon Shadow Mode + VS Code/HUD (SELLABLE PRO)"]
  P2 --> P3["Phase 3: Hybrid Leafnode Sync + Cloud Control Plane & Pareto Router"]
  P3 --> P4["Phase 4: Self-Healing Ops Engine + MicroVM Sandboxes (SELLABLE TEAM)"]
  P4 --> P5["Phase 5: Porsche Console, SSO/SCIM, BYOK/KMS, Billing & WORM (ENTERPRISE)"]
  P5 --> P6["Phase 6: Multi-Region Cells, 1k/s Load, Pen-Test, Repo Split & GA"]
```

### Phase Summary, Commercial Unlocks & HardLOC / Latency Budgets

| Phase | Name & Commercial Unlock | Modes Enabled | Tickets | Target Non-Test LOC | Hard Exit Gate |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Phase 0** | **Foundation, 20+ YOE Council, Contracts & CI** *(Done)* | Repo & CI Spine | `T0.1–T0.6` | Config/Schemas | `./scripts/verify_all.sh` 100% green *(Verified)* |
| **Phase 1** | **Local-First Rust Core & Standalone `uinst` Binary** *(Open-Core Trust Engine)* | **`local`** (100% offline/BYOK, 0 Docker) | [`T1.1–T1.8`](./tasks/phase-1.md) | `~2,650 LOC` | `< 20 MB` binary, `< 35 MB` RAM, redaction p95 `< 5 ms`, Rego `< 1 ms`, 0/50+ canary leaks, WAL survives `SIGKILL` |
| **Phase 2** | **Dev Daemon (Shadow Mode), Zero-Prompt HUD & Evals** *(Sellable **Pro \$24/mo**)* | **`local`** + BYOK/Pro Router | [`T2.1–T2.6`](./tasks/phase-2.md) | `~2,400 LOC` | `Compile@1 >= 95%`, `Pass@1 >= 70%`, `ECE <= 0.03`, 0 working-tree mutations during synth, 1-click Undo byte-exact |
| **Phase 3** | **Hybrid Sync & Multi-Tenant Cloud Control Plane** *(Hosted Pro & Hybrid Backbone)* | **`local` + `hybrid` + `cloud`** | [`T3.1–T3.7`](./tasks/phase-3.md) | `~2,600 LOC` | 0 cross-tenant RLS reads, 0 micro-USD cap overrun under 100-way race, `99.95%` router failover, seamless offline→online WAL sync |
| **Phase 4** | **Self-Healing Ops Engine, Credential Proxy & MicroVMs** *(Sellable **Team \$59/seat**)* | **`hybrid` + `cloud`** | [`T4.1–T4.6`](./tasks/phase-4.md) | `~2,400 LOC` | `Safe-Action Precision >= 0.995`, `>= 99%` prompt-injection block, `>= 80%` alert collapse, `< 30s` auto-rollback on SLO drop |
| **Phase 5** | **Porsche Cockpit, SSO/SCIM, BYOK/KMS, MoR Billing & WORM** *(Sellable **Enterprise \$1.8k+/mo**)* | **`local` + `hybrid` + `cloud`** | [`T5.1–T5.6`](./tasks/phase-5.md) | `~2,600 LOC` | SCIM revoke `<= 60s`, KMS crypto-shred `< 24h`, `< 1s` Kill Switch, Console `TTI < 1.5s`, WCAG 2.2 AA, notarized macOS/Linux/Win binaries |
| **Phase 6** | **Multi-Region Cells, 1k ev/s Load, Pen-Test & GA Split** *(Global Scale)* | Global Multi-Cell + VPC | [`T6.1–T6.5`](./tasks/phase-6.md) | IaC + Suites | `1,000 ev/s` burst (`0` lost criticals), RPO=0/RTO<60s DR drill, clean external pen-test, public Apache-2.0 repo split |

---

## 3. Detailed Phase-by-Phase Execution Blueprint

### Phase 1 — Local-First Rust Core & Standalone `uinst` Binary ([`tasks/phase-1.md`](./tasks/phase-1.md))

*Objective: Build the high-speed Rust core once, expose it to Node via `napi-rs`, and ship a zero-Docker `uinst` binary that already delivers local secret redaction, Rego policy enforcement, SQLCipher WAL durability, AST slicing, and local/BYOK routing.*

- **`T1.1` Polyglot Workspace + `napi-rs` Bridge + Anti-Bloat Linters:** Root `Cargo.toml` (`#![forbid(unsafe_code)]`, `clippy::pedantic`, LTO release profile), `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, and `crates/native-bridge` (`napi-rs` binding into `@uinst/native-core`) + file-length/complexity CI check.
- **`T1.2` Schema-First Codegen (`schemas/` → Rust + TS/Zod):** `scripts/codegen_schemas.sh` generating `packages/core-contracts` and `crates/core-types` from the 6 Draft 2020-12 schemas with zero-diff CI enforcement.
- **`T1.3` `crates/edge-redactor` (`<= 450 LOC`):** Single-pass `aho-corasick` prefix automaton + compiled regexes + contextual Shannon entropy (`H >= 4.5`, `len >= 20`) + PII scrubbers (email, E.164 phone, SSN, Aadhaar/PAN, Luhn PANs, RFC1918 IPs) + session-scoped `<REDACTED_*>` placeholders + SHA-256 `scanner_digest`.
- **`T1.4` `crates/audit-chain` (`<= 250 LOC`):** RFC 8785 JCS canonicalizer, SHA-256 hash-chain builder/verifier (`genesis = 64*'0'`), and Ed25519 receipt verification.
- **`T1.5` `crates/policy-eval` (`<= 300 LOC`):** Embedded pure-Rust Rego v1 evaluator (`regorus` / OPA WASM) loading `infra/policies/autonomy.rego` + `starter_tenant_policy.yaml` in `< 150 µs` with zero container dependency.
- **`T1.6` `crates/edge-wal` (`<= 500 LOC`):** SQLCipher WAL (`synchronous=FULL`), `moka` lock-free exact cache (`< 50 µs`), local SQLite atomic micro-USD budget reservation, mandatory `rollback_handle` ledger, and transactional outbox with offline `ttl_seconds` expiry.
- **`T1.7` `crates/ast-slicer` (`<= 450 LOC`):** `tree-sitter` (Rust, TypeScript/JS, Python, Go) focal enclosing symbol + 1-hop imported type/callee extractor + 200-line stack-deduplicated `stderr` window (`<= 25%` raw bytes, `<= 8,192` tokens).
- **`T1.8` `apps/edge-agent` (`uinst` CLI & Local Daemon, `<= 600 LOC`):** `uinst init | status | route | audit verify | cache flush`, hardware tier detector (`Tier L <12GB`, `Tier M 12–24GB`, `Tier H 32GB+`), OS Keychain Credential Broker, Stage 1–2–3 local Ollama/llama.cpp + BYOK HTTP/2 streaming client, UDS `0600` / Named Pipe IPC server (`X-UInst-Token`), and `rustls-platform-verifier` corporate proxy support.

### Phase 2 — Dev Daemon (Shadow Mode), Zero-Prompt HUD & Eval Harness ([`tasks/phase-2.md`](./tasks/phase-2.md))

*Objective: Turn the Local-First engine into an addictive, sellable **Pro (\$24/mo)** developer product that catches terminal/IDE failures passively and hands back only compile-and-test-verified diffs.*

- **`T2.1` `crates/edge-observers` (`<= 550 LOC`):** Shell `preexec`/`precmd` + `portable-pty` / Windows ConPTY `stderr` capture, `.gitignore`/`.uinstignore` debounced watcher (auto-delegating to VS Code/`watchman` above 25k files), and Git hook bridge.
- **`T2.2` `packages/sandbox-runner` — Local Worktree & OS Sandbox (`<= 500 LOC`):** Detached Git worktrees in OS temp (`%LOCALAPPDATA%\uinst\wt\` / `$TMPDIR/uinst-wt`) with OS-level `egress: deny_all` (macOS Seatbelt, Linux Landlock/seccomp, Windows Job Object), `30s` / `2GiB` cap, and startup orphan worktree GC.
- **`T2.3` `packs/dev-daemon` (`<= 450 LOC`):** Table-driven 13-state Shadow Patch lifecycle (`OBSERVED` → `REDACTED` → `DIAGNOSING` → `SANDBOX_VERIFYING` [max 2 compiler-feedback retries] → `SHADOW_READY` → `APPLYING` [verifies `HEAD` + file SHA-256 + saves `git stash` rollback handle] → `APPLIED_VERIFIED` / `ROLLED_BACK`).
- **`T2.4` `packs/zero-prompt-router` (`<= 400 LOC`):** Opt-in IDE selection / diagnostics / clipboard observer with hard local app blocklist (`1Password`, `Bitwarden`, `Keychain`, incognito, banking), intent inference, and SSE HUD streaming.
- **`T2.5` `apps/vscode-extension` + Zero-Chrome Reflex HUD (`<= 600 LOC`):** Non-focus-stealing status pulse, ghost-diff preview, `Cmd/Ctrl+Shift+U` HUD (`2-line Root Cause` → `Diff` → `[Enter] Apply · [P] Open PR · [Esc] Dismiss · [Z] Undo` → `Model · Latency · Cache · Cost · Redacted` trust strip).
- **`T2.6` Golden Eval & Calibration Suite (`tests/evals/`, `<= 400 LOC`):** 300 stratified cases (`golden_v1.jsonl`), 500-event temperature-scaling fitter (`ECE <= 0.03`), and automated `EVAL-1..5` CI gate.

### Phase 3 — Hybrid Sync & Multi-Tenant Cloud Control Plane ([`tasks/phase-3.md`](./tasks/phase-3.md))

*Objective: Connect Local-First edge daemons to a multi-tenant Cloud/VPC Control Plane without ever sacrificing local autonomy or tenant isolation.*

- **`T3.1` PostgreSQL 16 `FORCE RLS` Data Layer & Attack Suite (`<= 450 LOC`):** Drizzle ORM tenancy-transaction helper (`SET LOCAL app.tenant_id / org_id` under `NOBYPASSRLS`), monthly `audit_ledger` partition manager, and live cross-tenant SQL + `pgvector` attack tests (`0` cross-tenant rows).
- **`T3.2` Cloud `packages/policy-engine` (`<= 350 LOC`):** Hash-tagged Redis 7 Lua `reserve_budget.lua` & `release_budget.lua` (`EVALSHA`), `300s` distributed resource cooldown locks, `< 1s` Global Kill Switch pub/sub, and OPA sidecar + `@uinst/native-core` Rego fallback (100-worker concurrency cap test).
- **`T3.3` Cloud `packages/ai-router` (`<= 650 LOC`):** `< 250 LOC` unified HTTP/2 SSE `ProviderPort`, Cost-Quality-Latency Pareto solver enforcing `home_region` residency + latency + budget constraints, 60s half-open provider circuit breakers, 50-call rolling JSON-validity drift quarantine, Redis exact cache + `FORCE RLS` `pgvector` semantic cache (`cosine >= 0.94`, exact `invalidation_key`, disabled on T3).
- **`T3.4` NATS JetStream Multi-Tenant Spine & Hybrid Leafnode Sync (`<= 500 LOC`):** Edge WAL outbox ↔ `uinst.v1.<tenant>.<pack>` (24h `Nats-Msg-Id` dedup), monotonic checkpoints, reconnect TTL expiry (`EXPIRED`), and 3-step hardened DLQ replay (re-redact + TTL check + Rego dry-run).
- **`T3.5` `packages/telemetry` & `packages/audit-ledger` (`<= 400 LOC`):** Centralized OTel GenAI 2026 `semconv.ts`, cardinality-safe Prometheus metrics, and periodic Merkle-root WORM anchoring.
- **`T3.6` `apps/control-plane` Fastify 5 API (`<= 650 LOC`):** mTLS / OIDC device auth, PASETO v4.public (`TTL <= 15m`) capability tokens (offline expiry cleanly downgrades edge to Mode 1 Local T0/T1), `Idempotency-Key` enforcement, RFC 9457 errors, and unified usage ledger.
- **`T3.7` Hybrid VPC / Self-Hosted Helm & Compose Bundle:** 1-command customer-VPC runner deployment (code & sandboxes stay inside customer VPC; control-plane sync optional or air-gapped).

### Phase 4 — Self-Healing Ops Engine, Credential Proxy & MicroVMs ([`tasks/phase-4.md`](./tasks/phase-4.md))

*Objective: Launch the high-ACV **Team (\$59/seat/mo)** differentiation—safe, bounded, reversible production remediation.*

- **`T4.1` Credential-Injection Proxy (`<= 350 LOC`):** Out-of-band egress proxy injecting short-lived scoped tokens only to tenant `allowlisted_endpoints`; workers hold **zero** secrets in env or RAM.
- **`T4.2` Cloud Firecracker / gVisor Sandbox Pool (`<= 500 LOC`):** Pre-warmed `< 150ms` microVM/gVisor pool (`RO rootfs`, `cpu=2`, `mem=2GiB`, `pids=128`, `timeout=30s`, `egress: deny_all`).
- **`T4.3` Signed Ops Ingestors & Causal Alert Correlator (`<= 550 LOC`):** Replay-protected HMAC webhooks (GitHub, PagerDuty, Stripe, generic) + OTel metric/log anomaly listener; collapses alert bursts `>= 80%` into 1 Saga; quarantines `schema_drift` payloads to tenant DLQ and opens a T1 Shadow adapter PR.
- **`T4.4` Declarative YAML Runbook Engine & 12-State Saga Executor (`<= 550 LOC`):** Table-driven Saga machine (Constitution §5.10B) enforcing `causation_depth <= 3`, pre-persisted `rollback_handle`, and allowlisted idempotent `T2` actions (`webhook_retry`, `cache_flush`, `fallback_route_switch`, `dlq_quarantine`).
- **`T4.5` Signed `T3` HITL Approval Gate & `< 30s` Auto-Rollback (`<= 450 LOC`):** Ed25519/HMAC-signed Slack/Teams/Console approval cards (`TTL <= 15m`) for `db_rollback`, `traffic_cutover`, `service_scale` + `60–300s` synthetic SLO post-verification + automatic compensating rollback on SLO breach.
- **`T4.6` Chaos & Adversarial Security Certification (`tests/chaos/`, `tests/security/`):** 100+ log/PR/header prompt-injection attacks (`>= 99%` block), feedback-loop storm injection (`0` infinite loops), and `< 30s` failed-saga rollback chaos tests.

### Phase 5 — Porsche Enterprise Cockpit, Identity, BYOK/KMS & Billing ([`tasks/phase-5.md`](./tasks/phase-5.md))

*Objective: Unlock **Enterprise (\$1,800+/mo)** deals and global self-serve checkout with Porsche-grade UX and statutory compliance.*

- **`T5.1` Enterprise SSO, Passkeys, SCIM 2.0 & RBAC (`<= 500 LOC`):** SAML 2.0 / OIDC SSO, WebAuthn, SCIM `/Users` & `/Groups` (`<= 60s` edge revocation), and 5-role RBAC matrix (`viewer`, `developer`, `ops_responder`, `security_auditor`, `org_admin`).
- **`T5.2` BYOK / Cloud KMS Envelope Encryption & `< 24h` Crypto-Shredding (`<= 400 LOC`):** Customer-managed AWS/GCP/Azure KMS KEK → per-tenant AES-256-GCM DEKs; key revocation renders all stored blobs unreadable immediately.
- **`T5.3` Merchant of Record Billing & Margin Guardrails (`<= 400 LOC`):** Paddle MoR subscription/seat sync, `< 1%` usage-ledger reconciliation, automated `77%+` gross-margin cohort alerting.
- **`T5.4` `apps/console-web` Next.js 15 Porsche Cockpit (`<= 1,400 LOC`):** Live Reflex Pulse, Tactile Autonomy Dial (`T0–T3`) + `< 1s` Global Kill Switch, FinOps & Margin Cockpit, T3 Approval Inbox, TanStack Virtual 100k-row Audit Replay Timeline (`TTI < 1.5s`, `CLS < 0.05`, WCAG 2.2 AA).
- **`T5.5` WORM Compliance Export & Offline Verifier (`<= 300 LOC`):** S3 Object Lock / GCS Bucket Lock export bundle + standalone `uinst audit verify --bundle` for external SOC 2 / GDPR / DPDP auditors.
- **`T5.6` Cross-OS Signed Packaging & Marketplace Release:** Notarized macOS `universal2` + Homebrew, Linux static `musl` + `.deb`/`.rpm`, Windows Authenticode + `winget`, VS Code Marketplace & OpenVSX, CycloneDX 1.6 SBOM + SLSA L3 attestations.

### Phase 6 — Multi-Region Cells, Load Certification, Pen-Test & GA ([`tasks/phase-6.md`](./tasks/phase-6.md))

*Objective: Prove global operational resilience, execute the open-core repo split, and scale commercial revenue.*

- **`T6.1` Multi-Region Terraform Cells (`infra/terraform/`):** Reproducible `us-east`, `eu-central`, `ap-south` isolated cells + read-replicated global tenant-to-region routing table (zero cross-region payload replication).
- **`T6.2` 1,000 Events/Sec Burst & FinOps Load Certification (`tests/load/`):** Sustained burst shedding preserving 100% of `critical` events, p95 SLO verification (`< 5 ms` edge redact, `< 150 ms` local triage), and budget cap stress test.
- **`T6.3` External Pen-Test, Sandbox Escape Audit & Full-Cell DR Drill:** Simulate complete regional cloud outage → prove 100% of developer laptops seamlessly continue in Mode 1 Local-First T0/T1 with zero data loss and clean resync on recovery (`RPO = 0`, `RTO < 60s`).
- **`T6.4` Open-Core Repository Split & Trademark/CLA Gate (`ADR-0003`):** Publish Apache-2.0 open-core edge (`u-instinctor`) separately from commercial SaaS (`u-instinctor-cloud`) with automated contract-parity CI.
- **`T6.5` Staged Production GA (`5% → 25% → 100%`) & 14-Day Enterprise FDE Pilot Launch.**

---

## 4. Non-Negotiable Quality Gates Preventing Execution Failures ("Zero Fuck-Ups Protocol")

1. **Gate 1 — Write Once in Rust for Hot/Security Primitives:** Never duplicate redaction, Rego evaluation, AST slicing, or audit hash-chaining across languages.
2. **Gate 2 — Local Mode Never Regresses on Cloud Features:** Every PR must pass `uinst` standalone smoke tests with **network disabled and Docker stopped**.
3. **Gate 3 — LOC & Complexity Budget in CI:** PRs exceeding file (`300 LOC`) or function (`50 LOC`) density thresholds without an explicit ADR waiver fail CI review.
4. **Gate 4 — Single-Boundary Vertical Slices:** One ticket (`T<phase>.<n>`), one boundary, TDD first, `./scripts/verify_all.sh` green before moving to the next ticket.
