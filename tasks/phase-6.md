# Phase 6 Ticket Queue (`T6.1` → `T6.5`) — Multi-Region Cells, 1k/s Load, Pen-Test & Global GA

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **Commercial Unlock:** **Global Multi-Region Enterprise GA & Public Open-Core Launch**
> **Phase 6 Exit Gate:** `1,000 events/sec` burst shedding with `0` dropped `critical` signals, `RPO = 0 / RTO < 60s` regional failover drill (with seamless Mode 1 Local-First continuity on developer laptops), `0` Critical/High findings in external pen-test, and clean Apache-2.0 open-core repository split.

---

## `T6.1` — Multi-Region Cell Infrastructure-as-Code (`infra/terraform/`)

- **Boundary:** `infra/terraform/`
- **Traces:** `R-RES-1`, `P36`, `P44`, `P52`, `docs/architecture/system-design.md` §3
- **Deliverables:**
  1. Modular OpenTofu/Terraform cells for `us-east`, `eu-central`, and `ap-south` provisioning VPC-isolated PG16 (`FORCE RLS` + sync standby), Redis 7, NATS JetStream R3, OPA, KMS vaults, Firecracker host pools, and WORM buckets.
  2. Global metadata-only Tenant Directory routing each `tenant_id` strictly to its immutable `home_region` cell with network/IAM policies blocking cross-region payload replication.
- **Verification:** `terraform fmt -check -recursive infra/terraform && terraform validate`

## `T6.2` — 1,000 Events/Sec Burst, SLO & FinOps Stress Certification (`tests/load/`)

- **Boundary:** `tests/load/`
- **Traces:** `R-CORE-4`, `P22`, `P41`, Constitution §9.3
- **Deliverables:**
  1. Reproducible load suite driving `1,000 events/sec` sustained bursts across multi-tenant workspaces, proving token-bucket shedding preserves 100% of `critical` signals while holding all p95 SLOs (`< 5 ms` edge redact, `< 150 ms` local triage, `< 12 s` Shadow Patch, `< 15 s` T2 Ops).
  2. Concurrent spend-exhaustion benchmark proving 0 micro-USD over-billing across 500 simulated tenants hitting 100% cap simultaneously.
- **Verification:** `pnpm test:load`

## `T6.3` — External Penetration Test, Sandbox Escape Audit & Full-Cell DR GameDay

- **Boundary:** `docs/runbooks/`, `tests/security/`
- **Traces:** `P32`, `P45`, `P53`, `P59`, `GOVERNANCE.md` §2 Gate G4
- **Deliverables:**
  1. Third-party + automated adversarial red-team campaign attempting cross-tenant RLS/cache exfiltration, Firecracker/gVisor/worktree escape, IPC privilege escalation, and indirect prompt-injection RCE (`0` Critical/High findings).
  2. Full regional cell blackout drill verifying: (a) connected `uinst` laptops degrade instantaneously to Mode 1 Local-First T0/T1 with zero developer interruption, and (b) cell DB promotion recovers within `RTO < 60s`, `RPO = 0`.
- **Verification:** Signed GameDay & Pen-Test evidence archived in WORM compliance bundle.

## `T6.4` — Open-Core Public Repository Split, Trademark & CLA Activation (`ADR-0003`)

- **Boundary:** Release governance & repository split tooling (`scripts/verify_open_core_split.py`)
- **Traces:** `P39`, `ADR-0003`, `LICENSING.md`, Constitution §1.4, §9.7
- **Deliverables:**
  1. Automated split verifier exporting only Apache-2.0 paths (`crates/*`, `apps/edge-agent`, `schemas/`, local `dev-daemon`, docs/contracts) to public `u-instinctor`, keeping commercial Control Plane, multi-provider router, Self-Healing Ops, and Console private in `u-instinctor-cloud`.
  2. Counsel sign-off on `U-Instinctor` trademark filings (Nice Classes 9 & 42), DPA/MSA templates, and active GitHub CLA bot.
- **Verification:** `python3 scripts/verify_open_core_split.py` (guarantees zero proprietary files in public tree)

## `T6.5` — Staged Production GA Rollout (`5% → 25% → 100%`) & FDE Enterprise Launch

- **Boundary:** Production release & GTM activation
- **Traces:** `docs/ai/eval-spec.md` §4, `docs/gtm/gtm-and-unit-economics.md` §3
- **Deliverables:**
  1. 24h `5%` canary → `25%` → `100%` GA promotion gated by live non-inferiority comparator (p95 latency, `>= 77%` gross margin, Shadow Diff accept rate `>= 40%`).
  2. Public launch of open-core `uinst` CLI + 14-Day Zero-Trust Enterprise Pilot onboarding pipeline.
- **Verification:** All `GOVERNANCE.md` §2 Gate G4 criteria signed off.
