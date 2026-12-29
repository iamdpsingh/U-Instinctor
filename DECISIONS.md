# DECISIONS.md — Architecture Decision Records (ADR Log)

Format: lightweight MADR. Status ∈ `Proposed | Accepted | Superseded | Deprecated`. New ADRs use [`docs/adr/0000-template.md`](./docs/adr/0000-template.md); append here with the next number. Never rewrite an accepted ADR — supersede it.

| ADR | Title | Status | Date | Deciders |
| :-- | :--- | :--- | :--- | :--- |
| 0001 | Constitution is binding; changes via RFC | Accepted | 2026-12-30 | Founder, CTO |
| 0002 | Locked technology stack | Accepted | 2026-12-30 | CTO, Principal Eng |
| 0003 | Open-core licensing model & repo split before public launch | Accepted | 2026-12-30 | Founder, GC, CRO |
| 0004 | Tenancy 4-tuple + Postgres FORCE RLS as the isolation primitive | Accepted | 2026-12-30 | CTO, CISO |
| 0005 | Rego autonomy policy restructured to deny-precedence single decision | Accepted | 2026-12-30 | Principal Eng, CISO |
| 0006 | Redis budget keys hash-tagged per tenant; Lua hardened | Accepted | 2026-12-30 | Principal Eng, SRE |
| 0007 | Audit ledger: full tenancy tuple, JCS canonicalization, genesis hash, TRUNCATE block | Accepted | 2026-12-30 | CISO, Data Eng |
| 0008 | Dev infra binds 127.0.0.1 and pins image tags | Accepted | 2026-12-30 | AppSec, SRE |
| 0009 | Agent-harness layout: AGENTS.md canonical; `.agents/`, `.antigravity/`, `agents/` | Accepted | 2026-12-30 | CTO, Agentic Architect |
| 0010 | MCP configuration treated as declared intent; enforcement in ToolPort/hooks | Accepted | 2026-12-30 | Agentic Architect, CISO |
| 0011 | Delivery: trunk-based, Conventional Commits, DCO + CLA, squash merge | Accepted | 2026-12-30 | CTO, GC |
| 0012 | Entitlement tokens: PASETO v4.public | Accepted | 2026-12-30 | CISO, Backend |
| 0013 | GitHub Actions hardening baseline | Accepted | 2026-12-30 | AppSec, DevOps |
| 0014 | Merchant of Record selection (Paddle vs Lemon Squeezy) | Proposed | 2026-12-30 | CFO, CRO |
| 0015 | Sequencing: Router + Dev Daemon monetize before Ops pack | Accepted | 2026-12-30 | CEO, CTO, CRO |
| 0016 | Local-First primary topology with seamless Hybrid VPC & Cloud Cell modes | Accepted | 2026-12-30 | Founder, CTO, Principal FDE, System Design |
| 0017 | Zero-duplication Rust native core (`napi-rs` + embedded Rego v1) | Accepted | 2026-12-30 | CTO, Principal Eng, AppSec |
| 0018 | Anti-bloat LOC budgets, SDK-free `ProviderPort` & international standards bar | Accepted | 2026-12-30 | CTO, Principal Eng, QA/SRE |

---

## ADR-0001 — Constitution is binding; changes via RFC
**Context.** Multiple humans and AI agents will build in parallel; drift is the dominant failure mode.
**Decision.** `master_blueprint_U-Instinctor.md` is read-only. Changes require an RFC (`docs/rfcs/NNNN-*.md`) approved by CTO + the owning council lead, then a single PR editing the Constitution and linking the RFC. Defects found during implementation are recorded as ADRs and listed in `docs/blueprint-errata.md`; implementation follows the ADR.
**Consequences.** Slower spec change, near-zero silent drift. Agents halt on spec conflict instead of improvising.

## ADR-0002 — Locked technology stack
**Context.** Constitution §1.3. Competing frameworks multiply maintenance and security surface.
**Decision.** Adopt §1.3 verbatim (see `CONSTRAINTS.md` C1). New runtime dependency *categories* need an ADR; individual libraries need justification in the PR and pass `security.yml` (license + vuln scan).
**Alternatives.** Go edge (rejected: Rust gives smaller static binary + memory safety without GC pauses for the <10 ms redaction path); Python control plane (rejected: duplicated type contracts with VS Code + console).

## ADR-0003 — Open-core licensing model & repo split
**Context.** Constitution §1.4: Apache-2.0 for edge (`apps/edge-agent`, `crates/*`, `schemas/`, local `dev-daemon`); commercial for control plane, multi-provider router features, Ops pack, console.
**Decision.**
1. Root `LICENSE` = Apache-2.0, © 2026 Dhruv Pratap Singh. Path-level license map lives in `LICENSING.md`; commercial directories carry their own `LICENSE` (proprietary) when created.
2. **Before any public push**, split into `u-instinctor` (public, Apache-2.0 open-core) and `u-instinctor-cloud` (private, commercial). Until then this repo stays private.
3. Inbound contributions require DCO sign-off **and** a CLA granting the owner relicensing rights (needed for open-core → commercial dual use).
**Consequences.** GC-owned. Prevents accidental Apache grant over commercial code (irreversible once published).

## ADR-0004 — Tenancy 4-tuple + FORCE RLS
**Decision.** Constitution §1.5 adopted. DB isolation is enforced by the engine (FORCE RLS, `NOBYPASSRLS` app role, `SET LOCAL` per transaction) rather than by application `WHERE` clauses. Unset `app.tenant_id` → `current_setting(..., true)` returns NULL/'' → policy evaluates false or cast error ⇒ **fail-closed** (no rows). Migrations run as a separate owner role; the app role never owns tables.
**Consequences.** Every repository function must run inside a tenancy-scoped transaction helper; lint rule + `tests/security/rls_isolation` enforce it.

## ADR-0005 — Rego autonomy policy: deny-precedence single decision
**Context.** Constitution §5.6 defines `decision` as multiple *complete* rules. When two bodies match with different values (e.g. redaction unverified **and** missing rollback handle), OPA raises `eval_conflict_error: complete rules must not produce multiple outputs`. An error is technically fail-closed but yields no reason code, breaks audit, and makes the policy untestable. It also relies on pre-v1 `in` syntax without imports.
**Decision.** Rewrite `infra/policies/autonomy.rego` with `import rego.v1`: a `deny_reasons` set (any match ⇒ deny, reason = first by fixed priority), then tier-specific allow/require-approval rules guarded by `count(deny_reasons) == 0`, and a `default` fail-closed decision. Ship `autonomy_test.rego` covering every reason and multi-violation conflicts. Semantics of the blueprint are preserved; T2 additionally requires the target in `allowlisted_endpoints` when tainted (as blueprint) and T3 additionally denies when `cooldown_active`.
**Consequences.** Deterministic reason codes in `policy.blocked` and audit entries.

## ADR-0006 — Redis budget keys hash-tagged; Lua hardened
**Context.** §5.5 uses keys `budget:ws:<t>:<w>:<day>` and `budget:tenant:<t>:<month>`: (a) they ignore the mandatory tenant prefix of §1.5; (b) in Redis Cluster the two keys hash to different slots ⇒ `CROSSSLOT` error for a multi-key script; (c) ARGV is not validated (nil arithmetic on bad input); (d) `EXPIRE` only when `used == 0` misses keys created without TTL.
**Decision.** Keys: `t:{<tenant_id>}:budget:ws:<workspace_id>:<YYYY-MM-DD>` and `t:{<tenant_id>}:budget:tenant:<YYYY-MM>` (hash tag `{tenant_id}` co-locates slots). The script validates integers > 0, returns `{0,"INVALID_ARGUMENT"}` on bad input, and sets TTL when `TTL(key) < 0`. Add `release_budget.lua` for post-flight reconciliation (never decrements below 0). General cache prefix becomes `t:{<tenant_id>}:w:<workspace_id>:e:<env>:`.
**Consequences.** Cluster-safe; consistent with tenancy invariant.

## ADR-0007 — Audit ledger hardening
**Context.** §5.3/§5.4 gaps: `audit_ledger` lacks `org_id`/`environment` (violates 4-tuple law §1.5); P49 promises model version + policy digest per AI action but the schema has no field; `canonical_json` and the genesis `prev_hash` are undefined; the immutability trigger covers UPDATE/DELETE but **not TRUNCATE**; `tenants` table has no RLS.
**Decision.**
- Schema v1 **additive optional** fields: `org_id`, `environment`, `model_id`, `policy_digest`, `trace_id` (backward compatible per §4.2.3). `actor` gains `additionalProperties: false`.
- Canonicalization = **RFC 8785 JCS**. Genesis `prev_hash` per tenant = 64 × `"0"`. `sequence_num` starts at 1, gap-free per tenant.
- DDL adds `org_id`, `environment` (NOT NULL), a `BEFORE TRUNCATE` statement trigger, RLS on `tenants`, and `REVOKE ALL ... FROM PUBLIC`.
**Consequences.** Independently verifiable chain; DB-level immutability complete.

## ADR-0008 — Dev infra binds loopback; images pinned
**Context.** §5.8 publishes ports on all interfaces and uses `openpolicyagent/opa:latest` (non-reproducible, supply-chain risk, and `latest` may change Rego syntax defaults).
**Decision.** Publish as `127.0.0.1:<port>:<port>`; pin tags (`pgvector/pgvector:pg16`, `redis:7.4-alpine`, `nats:2.10-alpine`, `openpolicyagent/opa:1.0.0`); add healthchecks. Digest pinning is tracked in STATUS risk #7.

## ADR-0009 — Agent-harness layout
**Decision.**
- `AGENTS.md` = canonical operating contract (tool-agnostic, read by Codex/Antigravity/Cursor/etc.).
- `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/*.mdc`, `.windsurfrules` = thin pointers + tool-specific notes (no duplicated rules ⇒ no drift).
- `.antigravity/rules.md` + `mcp.json` kept per Constitution §4.4/§4.5.
- `.agents/` = Antigravity workspace customizations: `rules/` (always-on standards), `skills/` (progressive-disclosure procedures), `workflows/` (multi-step SOPs), `roles/` (council personas).
- `agents/` = **portable multi-agent library**: each agent is a directory with `agent.yaml` (validated by `agents/schema/agent.schema.json`), `SYSTEM_PROMPT.md`, and `evals.yaml`; `agents/registry.yaml` indexes them. Designed to be copied into future projects unchanged.

## ADR-0010 — MCP config as declared intent
**Context.** §4.5 `permissions` blocks (`allowPaths`, `denyTools`, …) are **not** part of the standard MCP client config format in most clients; the tool names (`git_push_force`, `git_reset_hard`) do not match the reference `mcp-server-git` tool set; the reference Postgres server is read-only and has moved to an archived repo (verify).
**Decision.** Keep `.antigravity/mcp.json` as a declared least-privilege intent with tool names aligned to the reference git server; enforcement is implemented by the internal `ToolPort` + agent hooks + OS permissions, never by trusting client-side JSON. Added to the uncertainty ledger.

## ADR-0011 — Delivery model
**Decision.** Trunk-based development; short-lived branches `<type>/<ticket>-<slug>` (e.g. `feat/T1.3-edge-redactor`); Conventional Commits; PR title = Conventional Commit; squash merge; DCO `Signed-off-by` required; CLA bot before external contributions; CODEOWNERS for security-critical paths; required checks listed in `CONTRIBUTING.md`. AI agents never push or open PRs without explicit owner instruction.

## ADR-0012 — Entitlement tokens: PASETO v4.public
**Context.** §1.4 allows PASETO or JWT.
**Decision.** PASETO v4.public (Ed25519): no algorithm-confusion class of bugs, small verifier on Rust edge. TTL ≤ 15 min, `kid` rotation, offline grace = fail-closed to local T0/T1 BYOK.

## ADR-0013 — GitHub Actions hardening baseline
**Decision.** Top-level `permissions: contents: read`; elevate per job only. No `pull_request_target` job checks out PR head code. Secrets never exposed to fork PRs. Concurrency groups cancel superseded runs. Third-party actions pinned to major tags now, to commit SHAs before first public push (Dependabot `github-actions` ecosystem keeps them current). Harden-runner/egress audit recommended once on GitHub-hosted org.

## ADR-0014 — Merchant of Record (Proposed)
**Options.** Paddle (mature B2B invoicing, broader tax coverage) vs Lemon Squeezy (simpler, creator-oriented). **Decision deferred to Phase 4** pending live sandbox webhook verification and India GST/export-of-services review by counsel. Default leaning: Paddle for Enterprise invoicing.

## ADR-0015 — Commercial sequencing
**Context.** Building all three packs before revenue is the largest capital risk (STATUS risk #1).
**Decision.** Phase 1–2 target a sellable **Pro** SKU (Router + Dev Daemon) with paid design partners by end of Phase 2. Ops pack (Phase 4 in the expanded 6-phase `PLAN.md`) starts once Hybrid/Cloud spine (Phase 3) is green and design-partner teams validate demand. See kill criteria in `GOVERNANCE.md`.

## ADR-0016 — Local-First primary topology with seamless Hybrid VPC & Cloud Cell modes
**Context.** Requiring Docker (Postgres + Redis + NATS + OPA) on a developer laptop breaks local-first adoption, burns 2+ GiB RAM, and fails offline. Conversely, enterprises demand hybrid VPC execution (raw code/secrets stay on edge/VPC) or managed regional SaaS cells (`us-east`, `eu-central`, `ap-south`).
**Decision.** Support three first-class runtime modes over one binary and schema contract (`PLAN.md` §1.1):
1. **`local` (Primary / Default):** Single static Rust `uinst` binary (`< 20 MB`, `< 35 MB` idle RAM, **zero Docker**) embedding SQLCipher WAL (`~/.uinst/state.db`), `moka` lock-free cache (`< 50 µs`), SQLite atomic micro-USD budgets, embedded pure-Rust Rego v1 (`regorus`/WASM, `< 150 µs`), OS Keychain credential broker, and local Ollama/llama.cpp/MLX + optional BYOK HTTPS.
2. **`hybrid` (Edge/VPC + Cloud Control Plane):** Code, detached worktrees, AST slicing, and raw secrets never leave the laptop or customer VPC; only scrubbed envelopes, runbooks, PASETO capabilities, budgets, and hash-chained audit digests sync via NATS JetStream Leafnode / mTLS (buffering offline in WAL outbox with strict `ttl_seconds` expiry).
3. **`cloud` (Multi-Tenant Regional Cell):** Fastify 5 + `@uinst/native-core`, PostgreSQL 16 (`FORCE RLS` + `pgvector` HNSW), Redis 7 hash-tagged Lua, NATS JetStream R3, OPA 1.0, Firecracker/gVisor sandboxes, and out-of-band Credential-Injection Proxy.
**Consequences.** Zero-friction developer install (`< 5 min` TTFV), 100% offline resilience, and instant CISO approval for hybrid/VPC deployments.

## ADR-0017 — Zero-duplication Rust native core (`napi-rs` + embedded Rego v1)
**Context.** Implementing `edge-redactor`, RFC 8785 JCS SHA-256 `audit-chain`, `tree-sitter` `ast-slicer`, and Rego policy evaluation separately in Rust (for edge) and TypeScript (for cloud control plane) doubles code volume and invites subtle security divergences.
**Decision.** Implement `edge-redactor`, `audit-chain`, `policy-eval` (using `regorus` / OPA WASM over `infra/policies/autonomy.rego`), and `ast-slicer` **once in Rust crates** and expose them directly to Node.js 22 (`apps/control-plane`, `packages/*`) via **`napi-rs` (`@uinst/native-core`)**. Cloud OPA sidecars remain supported for dynamic enterprise bundle distribution, using the identical `autonomy.rego` source.
**Consequences.** ~50% reduction in security-critical LOC, bit-for-bit parity across Local/Hybrid/Cloud, and sub-millisecond redaction/hashing/policy latency inside Node.js.

## ADR-0018 — Anti-bloat LOC budgets, SDK-free `ProviderPort` & international standards bar
**Context.** AI-generated and enterprise codebases frequently bloat into 100k+ lines of wrapper classes and heavy vendor SDKs, degrading latency, supply-chain security, and maintainability.
**Decision.**
1. Enforce strict density ceilings (`PLAN.md` §1.3): `<= 300 LOC` per source file, `<= 50 LOC` and cyclomatic complexity `<= 12` per function, and `~11,000` non-test LOC target across the entire platform. Ban single-implementation wrapper interfaces.
2. Implement `ProviderPort` as a single unified HTTP/2 + SSE streaming adapter (`<= 250 LOC`) covering OpenAI-compatible, Anthropic, Gemini, Ollama, and vLLM APIs rather than importing five heavy vendor SDKs.
3. Enforce international standards from Day 1: CloudEvents 1.0, OTel GenAI 2026, RFC 9457, RFC 8785 JCS, PASETO v4.public, OWASP LLM/Agentic 2026, ISO/IEC 42001 alignment, SLSA Build Level 3, CycloneDX 1.6 SBOM, and WCAG 2.2 AA.
**Consequences.** Faster builds, minimal supply-chain attack surface, and auditable code any principal engineer can read in an afternoon.
