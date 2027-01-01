# STATUS.md — Live Project Status & 6-Phase Execution Board

_Last updated: 2027-01-01 · Owner: Dhruv Pratap Singh · Branch: `feat/phase-3-hybrid-cloud-control-plane`_

> **Master Build Plan:** [`PLAN.md`](./PLAN.md) · **Ticket Specs:** [`tasks/README.md`](./tasks/README.md) (`T1.1` → `T6.5`)
> Agents: update this file in the **same PR** as the ticket you complete. Keep entries factual: what is merged, what is verified, by which command.

## Phase 0 — Constitutional Foundation, 20+ YOE Council, Schemas & CI ✅

| Deliverable | State | Evidence |
| :--- | :---: | :--- |
| Constitution imported verbatim + Apache-2.0 License | ✅ | `master_blueprint_U-Instinctor.md`, `LICENSE`, `LICENSING.md` |
| Master 6-Phase Local-First / Hybrid / Cloud Plan + ADRs `0001–0018` | ✅ | `PLAN.md`, `DECISIONS.md`, `tasks/phase-1.md`..`phase-6.md` |
| Governance, Architecture, AI, Security, Legal & GTM docs | ✅ | Root `*.md` + `docs/**` (`scripts/validate_docs.py`) |
| Universal AI harness (`AGENTS.md`, `.agents/`, `.antigravity/`, Cursor/Copilot/Windsurf) | ✅ | `scripts/validate_agents.py` |
| Portable multi-agent library (`agents/` — 13 schema-validated agents + evals) | ✅ | `scripts/validate_agents.py` |
| Schema-first contracts (6 product schemas + 3 agent schemas) & golden fixtures | ✅ | `python3 tests/contract/test_schemas.py` |
| Hardened SQL `FORCE RLS`, OPA Rego v1 + tests, Redis Lua, loopback compose | ✅ | `tests/security/test_static_invariants.py`, `test_policy_and_budget_logic.py` |
| 10 least-privilege GitHub Actions workflows | ✅ | `.github/workflows/*.yml` |

---

## Master 6-Phase Build Queue (`PLAN.md`)

### Phase 1 — Local-First Rust Core & Standalone `uinst` Binary ([`tasks/phase-1.md`](./tasks/phase-1.md))

*Target: `< 20 MB` static binary, `< 35 MB` RAM, zero Docker locally, shared `@uinst/native-core` (`napi-rs`), `~2,650 LOC`._

| Ticket | Scope | Max LOC | State |
| :--- | :--- | :---: | :---: |
| `T1.1` | Cargo + pnpm/Turbo workspace, `napi-rs` bridge, 300-LOC density linter | `250` | ✅ done (`make verify` + FFI test green) |
| `T1.2` | Schema codegen (`schemas/` → Rust `serde` + TS `Zod`) | `200` | ✅ done (`core-types` + `core-contracts` round-trip green) |
| `T1.3` | `crates/edge-redactor` (`aho-corasick` + regex + entropy + PII, `< 5 ms` p95) | `450` | ✅ done (55/55 canaries + Node FFI green) |
| `T1.4` | `crates/audit-chain` (RFC 8785 JCS + SHA-256 + Ed25519 receipts) | `250` | ✅ done (tamper-detection + Merkle + Node FFI green) |
| `T1.5` | `crates/policy-eval` (embedded pure-Rust Rego v1 `< 150 µs`) | `300` | ✅ done (`regorus` + OPA parity + Node FFI green) |
| `T1.6` | `crates/edge-wal` (SQLCipher WAL + `moka` cache + local budget + rollback table) | `500` | ✅ done (AEAD SQLite WAL + immutable audit + moka green) |
| `T1.7` | `crates/ast-slicer` (`tree-sitter` focal + 1-hop slicer `<= 25%` / `8,192` tok) | `450` | ✅ done (Rust/TS/Py/Go + `<= 25%` budget + Node FFI green) |
| `T1.8` | `apps/edge-agent` (`uinst` CLI, OS Keychain, local SLM/BYOK router, UDS/Pipe IPC) | `600` | ✅ done (zero-Docker offline CLI E2E + `< 20 MB` release build green) |

### Phase 2 — Dev Daemon (Shadow Mode), Zero-Prompt HUD & Evals ([`tasks/phase-2.md`](./tasks/phase-2.md)) — _Unlocks Pro (\$24/mo)_

| Ticket | Scope | Max LOC | State |
| :--- | :--- | :---: | :---: |
| `T2.1` | `crates/edge-observers` (PTY/ConPTY `stderr`, `.gitignore` watcher, Git hooks) | `550` | ✅ done (`494 LOC`, `3/3` tests + clippy green) |
| `T2.2` | `packages/sandbox-runner` local detached worktree + OS `egress: deny_all` | `500` | ✅ done (`474 LOC`, Seatbelt/netns + `3/3` tests green) |
| `T2.3` | `packs/dev-daemon` 13-state Shadow Patch lifecycle + 1-click Apply/Undo | `450` | ✅ done (`377 LOC`, `R-DEV-5` + Rego + Undo green) |
| `T2.4` | `packs/zero-prompt-router` opt-in context slicer & blocked-app firewall | `400` | ✅ done (`242 LOC`, privacy firewall + nonce-fencing green) |
| `T2.5` | `apps/vscode-extension` + Zero-Chrome Porsche Reflex HUD (`Cmd/Ctrl+Shift+U`) | `600` | ✅ done (`378 LOC`, UDS IPC + `preserveFocus` HUD green) |
| `T2.6` | `tests/evals/` 300-case golden suite + `ECE <= 0.03` temperature calibration | `400` | ✅ done (`356 LOC`, `ECE=0.0113`, `EVAL-1..5` all green) |

### Phase 3 — Hybrid Sync & Multi-Tenant Cloud Control Plane ([`tasks/phase-3.md`](./tasks/phase-3.md)) — _Unlocks Hybrid + Hosted Cloud_

| Ticket | Scope | Max LOC | State |
| :--- | :--- | :---: | :---: |
| `T3.1` | PG16 `FORCE RLS` Drizzle store + live cross-tenant SQL/`pgvector` attack suite | `450` | ✅ done (`349 LOC`, `0` cross-tenant reads + append-only triggers green) |
| `T3.2` | Cloud `packages/policy-engine` (hash-tagged Redis Lua + `< 1s` Kill Switch) | `350` | ✅ done (`329 LOC`, 100-worker race `0` overrun + OPA `8/8` green) |
| `T3.3` | Cloud `packages/ai-router` (SDK-free `ProviderPort <= 250 LOC` + Pareto + `pgvector`) | `650` | ✅ done (`472 LOC`, `ProviderPort 160 LOC`, failover + drift quarantine green) |
| `T3.4` | NATS JetStream spine + Rust `edge-sync` Leafnode outbox relay + hardened DLQ | `500` | ✅ done (`344 LOC`, TLS 1.3/mTLS, expired-TTL & 3-gate DLQ green) |
| `T3.5` | `packages/telemetry` (OTel GenAI 2026 `semconv`) + WORM Merkle audit writer | `400` | ✅ done (`221 LOC`, cardinality guard + Rust JCS Merkle anchor green) |
| `T3.6` | `apps/control-plane` API + Ed25519 PASETO v4 (`TTL <= 15m`) + usage ledger | `650` | ✅ done (`397 LOC`, RFC 9457, 24h idempotency & Kill Switch API green) |
| `T3.7` | `infra/hybrid-vpc/` Helm + Compose customer-VPC / air-gapped runner bundle | `300` | ✅ done (`196 LOC`, `readOnlyRootFilesystem`, default-deny NetworkPolicy green) |

### Phase 4 — Self-Healing Ops Engine, Credential Proxy & MicroVMs ([`tasks/phase-4.md`](./tasks/phase-4.md)) — _Unlocks Team (\$59/seat)_

`T4.1` Credential-Injection Proxy · `T4.2` Firecracker/gVisor pool · `T4.3` Signed webhook/OTel ingestors + alert collapse + schema-drift DLQ · `T4.4` YAML runbooks + 12-state T2 Saga · `T4.5` Signed T3 HITL gate + `< 30s` SLO auto-rollback · `T4.6` 100+ injection & loop-storm chaos certification. (All ⬜ todo)

### Phase 5 — Porsche Console, SSO/SCIM, BYOK/KMS, MoR Billing & WORM ([`tasks/phase-5.md`](./tasks/phase-5.md)) — _Unlocks Enterprise (\$1.8k+/mo)_

`T5.1` OIDC/SAML/Passkeys/SCIM (`<= 60s` revoke)/RBAC · `T5.2` BYOK/KMS DEK `< 24h` crypto-shredding · `T5.3` MoR billing & `>= 75%` margin alerts · `T5.4` Next.js 15 Porsche Cockpit (`TTI < 1.5s`, WCAG 2.2 AA) · `T5.5` WORM bundle + offline `uinst audit verify` · `T5.6` Notarized cross-OS binaries + SBOM/SLSA L3. (All ⬜ todo)

### Phase 6 — Multi-Region Cells, 1k/s Load, Pen-Test & Public Split ([`tasks/phase-6.md`](./tasks/phase-6.md)) — _Global GA_

`T6.1` Multi-region Terraform (`us-east`, `eu-central`, `ap-south`) · `T6.2` `1,000 ev/s` burst & spend-cap stress · `T6.3` External pen-test & full-cell blackout DR drill · `T6.4` Public Apache-2.0 repo split + CLA/trademark · `T6.5` `5% → 25% → 100%` GA rollout. (All ⬜ todo)

---

## Top Risks & Uncertainty Ledger

Tracked per `GOVERNANCE.md` §2 and Constitution §9.7:

1. **Commercial Sequencing (`ADR-0015`):** Ship & sell Phases 1–2 (Local-First CLI + Pro Dev Daemon/Router) before building Phase 4 Ops sagas.
2. **Open-Core Split (`ADR-0003`):** Keep repo private until `T6.4` split verifier separates Apache-2.0 edge from commercial cloud paths.
3. **Live Verifications Pending Before GA:** Remote provider model/pricing catalog (`T3.3`), OTel GenAI `Development` semconv pin (`T3.5`), MCP `ToolPort` pin (`ADR-0010`), Firecracker/OS sandbox escape benchmarks (`T2.2`/`T4.2`), Paddle MoR tax sandbox (`T5.3`), counsel WORM & `U-Instinctor` Nice 9/42 trademark clearance (`T6.4`).

See [CHANGELOG.md](./CHANGELOG.md).
