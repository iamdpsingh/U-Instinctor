# GOAL.md — Broad North-Star Goal & Autonomous Execution Charter

> **Owner:** Dhruv Pratap Singh (Founder)
> **Command Authority:** CTO & Principal Forward Deployed Engineer + Unified 20+ YOE Specialist Council
> **Execution Engine:** Continuous GAN-Style Generator → Adversarial Evaluator Loop ([`.agents/workflows/autonomous-goal-loop.md`](./.agents/workflows/autonomous-goal-loop.md))

---

## 1. The Broad Goal (One-Sentence North Star)

Build, verify, and ship **`U-Instinctor`** from scratch into an **international-standard, sellable, `>= 75%` gross-margin Local-First → Hybrid VPC → Multi-Tenant Cloud platform**—delivering one fail-closed Rust + TypeScript event spine (**Sense → Instinct Core → Action**) that eliminates developer prompt tax, cuts enterprise AI token spend by `>= 50–60%`, and executes reversible Shadow Fixes and Self-Healing Ops sagas with zero cross-tenant or secret leaks.

---

## 2. Four Binding Outcomes ("What Complete & Sellable Looks Like")

### Outcome A — Technical & Product Excellence (Local-First → Hybrid → Cloud)
1. **Mode 1 (`local` Primary — Open-Core Trust Wedge):** A single `< 20 MB` static Rust `uinst` binary (`< 35 MB` idle RAM, **zero Docker required**) running synchronous `< 5 ms` secret/PII redaction, `< 150 µs` embedded pure-Rust Rego v1 policy checks, encrypted SQLCipher WAL, `moka` lock-free cache, `tree-sitter` `<= 25%` AST slicing, local Ollama/llama.cpp/MLX + BYOK routing, and detached zero-egress Git worktree verification (`Compile@1 >= 95%`, 1-click Undo).
2. **Mode 2 (`hybrid` — Enterprise VPC Gold Standard):** Turnkey Helm/Compose VPC Runner (`infra/hybrid-vpc/`) where raw source code, worktrees, and secrets **never leave the laptop or customer VPC**, syncing only scrubbed CloudEvents metadata, budgets, runbooks, PASETO v4 capabilities, and RFC 8785 JCS audit hashes via NATS JetStream Leafnode / mTLS.
3. **Mode 3 (`cloud` — Multi-Tenant SaaS Regional Cells):** Isolated `us-east | eu-central | ap-south` cells running Fastify 5 + `@uinst/native-core` (`napi-rs` shared Rust core), PG16 `FORCE RLS` + `pgvector` HNSW, Redis 7 hash-tagged Lua spend caps, NATS JetStream R3, OPA 1.0, Firecracker/gVisor sandboxes, Credential-Injection Proxy, Self-Healing Ops `T2/T3` sagas (`< 30s` SLO auto-rollback), and the Next.js 15 **Porsche Cockpit** (`TTI < 1.5s`, WCAG 2.2 AA, `< 1s` Global Kill Switch).

### Outcome B — Anti-Bloat Code Density & International Standards (`ADR-0017`, `ADR-0018`)
- Core platform maintained within **`~11,000` high-density non-test LOC** (`<= 300 LOC/file`, `<= 50 LOC/fn`, zero duplicate Rust/TS security logic, single `< 250 LOC` SDK-free `ProviderPort`).
- Full compliance with **CloudEvents 1.0**, **OTel GenAI 2026**, **RFC 9457**, **RFC 8785 JCS**, **PASETO v4.public**, **OWASP LLM + Agentic Top 10 (2026)**, **ISO/IEC 42001** alignment, **SLSA Build Level 3**, **CycloneDX 1.6 SBOM**, **GDPR / India DPDP Act**, and **WCAG 2.2 AA**.

### Outcome C — Commercial & Unit-Economic Readiness (`ADR-0003`, `ADR-0015`)
- **4 Monetization SKUs Verified in Code:** `Free` (Apache-2.0 local CLI) → `Pro` (\$24/mo Dev Daemon + Router) → `Team` (\$59/seat/mo + Self-Healing Ops) → `Enterprise` (\$1,800+/mo VPC, BYOK/KMS `< 24h` crypto-shredding, SSO/SCIM `<= 60s` revoke, WORM compliance export).
- **Hard `>= 75%` Gross-Margin Floor:** Enforced pre-flight by atomic Lua/SQLite micro-USD budget reservations (`0` micro-USD unapproved overage under 100-way concurrency).
- **Clean IP & Statutory Posture:** Apache-2.0 open-core paths cleanly separable (`T6.4`) from proprietary commercial cloud paths (`LICENSING.md`), backed by statutory board resolutions (`BR-01..04`) and enterprise SLA/DPA exhibits.

### Outcome D — Zero-Optimism Adversarial Verification
- Every single ticket (`T1.1` → `T6.5`) passes an independent **Generator ≠ Evaluator** adversarial check (`security-owasp-auditor` + `qa-sre-verifier` + `make verify`) plus all 5 quantitative AI gates (`Macro-F1 >= 0.92`, `Critical Recall >= 0.98`, `JSON >= 0.995`, `Compile@1 >= 0.95`, `Pass@1 >= 0.70`, `Safe-Action Precision >= 0.995`, `ECE <= 0.03`).

---

## 3. Broad Goal Milestone Tracker (Phases 0 → 6)

| Milestone | Scope (`PLAN.md`) | Commercial Unlock | Verification Gate | Status |
| :--- | :--- | :--- | :--- | :---: |
| **M0 — Constitutional Foundation** | Governance, 18 ADRs, 2 RFCs, 11 Schemas, 13 Agents, 10 CI Workflows | Zero-drift autonomous repo | `make verify` (`7/7` stages green) | ✅ Done |
| **M1 — Local-First Rust Engine** | [`tasks/phase-1.md`](./tasks/phase-1.md) (`T1.1–T1.8`) | Standalone zero-Docker `< 20 MB` `uinst` | Offline smoke + `0/50+` canary leaks + `< 5 ms` p95 | ⬜ Next |
| **M2 — Dev Daemon & HUD** | [`tasks/phase-2.md`](./tasks/phase-2.md) (`T2.1–T2.6`) | **Sellable Pro (\$24/mo)** | `Compile@1 >= 95%`, byte-exact Undo, `ECE <= 0.03` | ⬜ Queued |
| **M3 — Hybrid & Cloud Spine** | [`tasks/phase-3.md`](./tasks/phase-3.md) (`T3.1–T3.7`) | Hosted Router + Hybrid VPC Runner | `0` RLS leaks, `0` cap overrun, `99.95%` failover | ⬜ Queued |
| **M4 — Self-Healing Ops** | [`tasks/phase-4.md`](./tasks/phase-4.md) (`T4.1–T4.6`) | **Sellable Team (\$59/seat/mo)** | `Safe-Action >= 99.5%`, `>= 99%` injection block, `< 30s` rollback | ⬜ Queued |
| **M5 — Enterprise & Porsche Cockpit** | [`tasks/phase-5.md`](./tasks/phase-5.md) (`T5.1–T5.6`) | **Sellable Enterprise (\$1,800+/mo)** | SCIM `<= 60s`, KMS shred `< 24h`, `< 1s` Kill Switch, WCAG AA | ⬜ Queued |
| **M6 — Global Multi-Region GA** | [`tasks/phase-6.md`](./tasks/phase-6.md) (`T6.1–T6.5`) | Global GA & Public Open-Core Split | `1,000 ev/s` burst, `RPO=0/RTO<60s` DR, pen-test & split clean | ⬜ Queued |

---

## 4. Autonomous `/goal` Execution Protocol (How Long-Running Sessions Operate)

When executing autonomously (including via Antigravity `/goal` mode), agents MUST follow [`.agents/workflows/autonomous-goal-loop.md`](./.agents/workflows/autonomous-goal-loop.md):

1. **Pre-Flight Check:** Run `./scripts/bootstrap_toolchains.sh --check` and `make verify` to confirm baseline health.
2. **Strict Sequential Ticket Loop (`T1.1` → `T6.5`):**
   - Pick the next uncompleted ticket from [`STATUS.md`](./STATUS.md).
   - **Generate (Single Writer):** Write failing TDD tests first, then minimal surgical code (`<= 300 LOC/file`) within the ticket's single domain boundary.
   - **Adversarial Evaluate (Separate Read-Only Role):** Switch to `security-owasp-auditor` + `qa-sre-verifier` (`autonomy_ceiling: T0`). Never self-praise; actively try to break tenancy, redaction, rollback, offline local mode, and LOC limits; execute `make verify`.
   - **Commit Atomically Locally:** Once `make verify` exits `0` and adversarial review is `APPROVE`, update `STATUS.md` + `CHANGELOG.md` and create a DCO-signed Conventional Commit (`git commit -s`). **Never push or open remote PRs unless the owner explicitly instructs.**
3. **3-Strike Loop Breaker & Escalation:** If a ticket fails `make verify` 3 consecutive times on the same root cause, freeze the loop, write a diagnostic note in `STATUS.md`, and escalate cleanly to the owner rather than churning tokens or weakening tests.

### Ready-to-Use `/goal` Invocations
- **Phase 1 Local-First Engine Sprint:**
  `/goal Execute Phase 1 (T1.1 through T1.8) in PLAN.md and tasks/phase-1.md following GOAL.md and .agents/workflows/autonomous-goal-loop.md. Keep every file <= 300 LOC, verify make verify passes after each ticket, update STATUS.md, and commit locally with git commit -s without pushing.`
- **Sellable Pro Product Sprint (Phases 1 + 2):**
  `/goal Execute Milestones M1 and M2 (T1.1 through T2.6) per GOAL.md to deliver the standalone Local-First uinst binary, Dev Daemon Shadow Mode, VS Code/HUD cockpit, and golden eval harness. Enforce GAN generator-evaluator checks and local signed commits per ticket.`
