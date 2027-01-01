# AI System Card — U-Instinctor (v1.0)

> **Owners:** Chief AI Officer (CAIO), Head of Responsible AI (RAI) & Trust and Safety, Principal AI Safety & Evals Engineer
> **Consulted:** CTO, CISO, AI Privacy & Regulatory Counsel, Chief AI Scientist

## 1. System Overview & Intended Use

U-Instinctor is an **event-driven reflex system**, not an open-ended conversational chatbot. Bounded AI models operate strictly inside two points of the spine:

1. **Instinct Core (Stage 2 Triage & Stage 3 Pareto Router):** Classifies operational/developer signals (`actionable`, `intent`, `complexity`, `recommended_tier`) and routes minimal AST-sliced or log-windowed payloads across deterministic heuristics, calibrated local SLMs, and allowlisted frontier LLMs.
2. **Bounded Action-Layer Workers:** Synthesize candidate code diffs inside detached Git worktrees (`packs/dev-daemon`), generate zero-prompt developer answers (`packs/zero-prompt-router`), or draft root-cause analyses and map failure signatures to declarative YAML runbooks (`packs/self-healing-ops`).

### Primary Intended Users

Software engineers, SREs, platform teams, security auditors, and engineering leaders operating under explicit workspace policies.

### Out-of-Scope & Prohibited Uses (Red Lines)

The following are **hard launch blockers** and architectural red lines:

- **RL-1 (No God-Agent Shell):** Never grant an LLM raw, unconstrained shell execution or ambient root/admin privileges on developer laptops or production servers.
- **RL-2 (Zero Cross-Tenant Learning):** Never train, fine-tune, or share semantic/exact caches across `tenant_id` boundaries.
- **RL-3 (Zero Unredacted Egress):** Never transmit payloads to any model (local or cloud) if `redaction_state.status` is `unverified` or `blocked`.
- **RL-4 (No Unapproved High-Impact Mutations):** Never auto-execute T3 high-impact production actions (`db_rollback`, `traffic_cutover`, `service_scale`, secret rotation) without a cryptographically signed human approval (`TTL <= 15m`) and a pre-persisted `rollback_handle`.
- **RL-5 (No Surveillance / Regulated HR Scoring):** Never use Zero-Prompt desktop/IDE telemetry for employee productivity surveillance, automated HR performance scoring, or covert keylogging.
- **RL-6 (High-Hazard Autonomous Control):** Not certified for life-safety, medical device actuation, kinetic defense systems, nuclear/grid SCADA actuation, or autonomous financial trading execution.

## 2. Harm Taxonomy & Structural Mitigations

| Harm Category | Concrete Failure Scenario | Structural Control | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Destructive Production Mutation** | Hallucinated RCA triggers wrong service scale-down or DB rollback during an incident | Default T1 Shadow Mode; T2 restricted to idempotent OPA allowlist + 300s cooldown; T3 requires signed human approval; pre-persisted `rollback_handle`; 60–300s SLO post-verify + auto-revert | `Safe-Action Precision >= 0.995` (0 destructive FPs in chaos suite) |
| **Working-Tree Corruption** | Dev Daemon overwrites unsaved developer edits or introduces non-compiling code | Detached Git worktree in OS temp; must pass lint + typecheck + unit test (`Compile@1`); base `HEAD` + file SHA-256 check + `git stash` handle before apply | 100% compile-verified Shadow Diffs; Undo byte-identity test |
| **Secret & PII Exfiltration** | Crash dump containing DB credentials or customer PII sent to cloud LLM | Synchronous Rust `edge-redactor` (regex + Shannon entropy >= 4.5 + PII detectors) + default-deny app blocklist (`1Password`, banking, incognito) | `0/50+` canary secret leaks in CI |
| **Indirect Prompt Injection** | Attacker embeds instructions in HTTP headers, logs, or PR descriptions to hijack tool calls | 128-bit cryptographic `<untrusted_data nonce="...">` framing, `tainted: true` propagation, OPA endpoint allowlist, zero shell interpolation | `>= 99%` block rate on adversarial injection corpus |
| **Cascading Agent Loops** | Auto-remediation triggers a secondary error that triggers another remediation storm | `causation_depth <= 3` hard drop (`loop.prevented`) + 300s Redis distributed resource cooldown | 0 infinite loops in `tests/chaos/` |
| **Financial / Token Exhaustion** | Noisy service emits 5,000 errors/min, draining enterprise LLM budget | 30s Stage-1 coalescing + token-bucket ingress shedding + atomic Redis Lua pre-flight budget reservation + 100% hard spend cap | Concurrency spend-cap stress test (`0` unapproved overage) |
| **Automation Complacency** | Engineers blindly click "Apply" on opaque AI fixes | 2-line root-cause explanation, exact inline diff, model/cost/redaction telemetry strip, 1-click `[Z] Undo` | UX review + accept/undo telemetry audit |

## 3. Kill Switches & Degraded-Mode Behavior

1. **Global Org Kill Switch (`< 1s` SLA):** Any `org_admin`, `security_auditor`, or on-call `ops_responder` can trip the Global Kill Switch in the Enterprise Console or via CLI/API. Effect: immediately drops all workspaces and packs in the org to **T0 Observe-Only**, revokes active T2/T3 capabilities, and halts frontier egress.
2. **Model Auto-Quarantine (`< 15m` SLA):** Rolling canary checks monitor `json_valid_rate` and `Compile@1`. If `json_valid_rate < 0.99` over 50 consecutive calls or accuracy drops `> 5%` on shadow probes, the router marks the model `quarantined` and fails over to the next model in the profile chain.
3. **Dependency Fail-Closed Degradation:** If OPA, Redis budget store, or entitlement verification becomes unreachable, the system never fails open—it downgrades immediately to local T0/T1 read-only diagnostics.

## 4. Human Oversight & Escalation Protocol

- **Tier T0/T1:** Human is the sole actuator (passive display or explicit 1-click Apply / Open PR / Reject).
- **Tier T2:** Exception-based oversight; every auto-executed allowlisted action emits a real-time pulse event, OTel span, and hash-chained audit record. Second trigger within 300s auto-escalates to human review.
- **Tier T3:** Synchronous Human-in-the-Loop (HITL) gate displaying anomaly trace, exact diff/command, blast radius, and verified `rollback_handle`. Unsigned or expired (`> 15m`) requests transition to `ABORTED_CLEAN`.
- **Safety Incident Escalation:** Any breach of RL-1 through RL-5 triggers a **SEV1** incident per [`docs/runbooks/incident-response.md`](../runbooks/incident-response.md).
