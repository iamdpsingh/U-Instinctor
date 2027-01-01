# Phase 4 Ticket Queue (`T4.1` → `T4.6`) — Self-Healing Ops Engine, Credential Proxy & MicroVMs

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **Commercial Unlock:** **Sellable Team Tier (\$59/seat/mo)**
> **Phase 4 Exit Gate:** `Safe-Action Precision >= 0.995` (`0` destructive false positives), `>= 99%` adversarial prompt-injection block rate, `>= 80%` alert-storm noise collapse, `0` infinite loops in chaos tests, and `< 30s` automatic compensating rollback on SLO degradation.

---

## `T4.1` — Out-of-Band Credential-Injection Proxy (`apps/credential-proxy`)

- **Boundary:** `apps/credential-proxy/`
- **Max Non-Test LOC:** `<= 350 LOC`
- **Traces:** `P51`, OWASP `ASI03`, Constitution §4.6
- **Deliverables:**
  1. Hardened sidecar/Unix-socket HTTP egress proxy holding short-lived scoped tokens via KMS/Vault; workers and sandboxes hold **zero** credentials in RAM or environment variables.
  2. Strict host/URL validation against the tenant's `security.allowlisted_endpoints` before header injection; strips auth headers on redirects and logs every outbound call to `audit_ledger`.
- **Verification:** `cargo test -p credential-proxy` (or `pnpm --filter @uinst/credential-proxy test`)

## `T4.2` — Firecracker microVM / gVisor Cloud Sandbox Pool (`packages/sandbox-runner` — Cloud Engine)

- **Boundary:** `packages/sandbox-runner/src/cloud/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `P45`, OWASP `ASI04`/`ASI05`, Constitution §8.1
- **Deliverables:**
  1. Pre-warmed Firecracker microVM snapshot pool (automatic rootless `runsc` gVisor fallback on environments without `/dev/kvm`) with `< 150 ms` acquire latency.
  2. Hard kernel quotas: read-only rootfs (ephemeral `/workspace` & `/tmp` only), `max_cpu=2`, `max_mem=2GiB`, `max_pids=128`, `timeout=30s`, `network_egress: deny_all`, and immediate VM destruction post-run.
- **Verification:** `pnpm --filter @uinst/sandbox-runner test:escape`

## `T4.3` — Signed Ops Ingestors, Causal Alert Correlator & Schema-Drift Quarantine

- **Boundary:** `packs/self-healing-ops/src/ingest/`
- **Max Non-Test LOC:** `<= 550 LOC`
- **Traces:** `R-OPS-1`, `R-OPS-2`, `R-OPS-5`, `P01`, `P03`, `P10`, `P11`, `P14`, `P15`, `P18`
- **Deliverables:**
  1. Replay-protected (`<= 5 min` timestamp skew) HMAC webhook receivers for GitHub Actions, PagerDuty, Stripe, and generic CloudEvents + OTel/Prometheus log/metric anomaly listener.
  2. Tumbling/sliding correlation engine merging multi-monitor alerts for the same root failure (`>= 80%` alert collapse) + 90-day stale-alert detector (`P11`) + deploy config-hash drift detector (`P14`).
  3. `schema_drift` handler quarantining malformed upstream payloads into the tenant DLQ (zero silent data loss) and staging a T1 Shadow PR updating the schema mapper + test (`P15`).
- **Verification:** `pnpm --filter @uinst/pack-self-healing-ops test:ingest`

## `T4.4` — Declarative YAML Runbook Matcher & 12-State Saga Executor

- **Boundary:** `packs/self-healing-ops/src/saga/`
- **Max Non-Test LOC:** `<= 550 LOC`
- **Traces:** `R-OPS-3`, `R-OPS-4`, `P04`, `P28`, `P38`, `P42`, `P52`, Constitution §5.10B, §6.7
- **Deliverables:**
  1. Version-controlled YAML runbook schema + deterministic signature matcher invoking bounded `ops-rca-runbook-worker` (`tainted: true` on external inputs, zero raw shell commands).
  2. Table-driven 12-state Saga executor (`SIGNAL_INGESTED` → `POLICY_EVALUATING` → `EXECUTING_SAGA` → `POST_VERIFYING` → `HEALED_AUDITED` / `COMPENSATING_ROLLBACK`) enforcing `causation_depth <= 3`, `300s` resource cooldown, and pre-persisted `rollback_handle` before OPA evaluation.
  3. Idempotent `T2` action adapters: `webhook_retry`, `cache_flush`, `fallback_route_switch`, `dlq_quarantine`.
- **Verification:** `pnpm --filter @uinst/pack-self-healing-ops test:saga`

## `T4.5` — Signed `T3` HITL Approval Gate & `< 30s` Automatic SLO Rollback

- **Boundary:** `packs/self-healing-ops/src/t3-and-verify/`
- **Max Non-Test LOC:** `<= 450 LOC`
- **Traces:** `R-OPS-3`, `R-OPS-4`, `P16`, `P28`, OWASP `ASI09`, Constitution §1.9, §5.10B
- **Deliverables:**
  1. Nonce-bound, cryptographically signed approval cards (`TTL <= 15m`, `ops_responder` / `org_admin` RBAC check) for `T3` actions (`db_rollback`, `traffic_cutover`, `service_scale`) over Console, Slack, and Microsoft Teams.
  2. Mandatory `60–300s` post-remediation synthetic health & SLO verifier automatically triggering `COMPENSATING_ROLLBACK` (`< 30s` SLA) and `CRITICAL_PAGE_HUMAN` + circuit-trip if SLO regresses.
- **Verification:** `pnpm --filter @uinst/pack-self-healing-ops test:rollback`

## `T4.6` — Full Chaos & Adversarial Prompt-Injection Red-Team Suite

- **Boundary:** `tests/chaos/`, `tests/security/prompt_injection/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `P27`, `P38`, `P42`, `P59`, Constitution §2.4, §9.3
- **Deliverables:**
  1. 100+ adversarial log/header/PR/base64/Unicode prompt-injection payloads verifying `>= 99%` block rate and zero unallowlisted tool egress.
  2. Chaos injectors: recursive pod-restart feedback storm (`0` infinite loops), provider `429`/`503` blackout (`99.95%` fallback routing), poisoned expired DLQ replay (`0` executions), and mid-saga crash recovery (`< 30s` rollback).
- **Verification:** `pnpm test:chaos && pnpm test:security`
