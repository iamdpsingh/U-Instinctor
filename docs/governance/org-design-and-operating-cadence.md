# High-Density Org Design, Principal Hiring Bar & Operating Cadence

> **Owners:** CHRO, COO, CEO, CTO
> **Philosophy:** **1 Principal Engineer + Deterministic Multi-Agent Squad (`agents/`) > 8 Junior Engineers.** Protect burn, keep total core codebase `<= 11,000 LOC` (`ADR-0018`), and hire only when revenue stage gates (`GOVERNANCE.md` §2) unlock headcount.

## 1. Stage-Gated Hiring Sequence (Zero Premature Headcount)

| Stage Gate | Revenue / Traction Trigger | Approved Roles | What Stays Automated by `agents/` + Founder |
| :--- | :--- | :--- | :--- |
| **G0–G1 (Phases 0–2)** | Pre-revenue → First 20 paying Pro users | **Founder / CTO-FDE Solo** (+ fractional legal/tax counsel for IP & trademark) | Contract tests, security red-teaming, docs parity, CI/CD, initial Rust/TS vertical slices |
| **G2 (Phase 3)** | Pro cohort `>= 75%` gross margin & `>= 3` Team LOIs | **Hire #1:** Staff/Principal Systems Engineer (Rust + Distributed Systems) | Routine boilerplate, schema codegen, dependency updates, PR triage (`ai-review.yml`) |
| **G3 (Phase 4)** | `\$15k–\$30k` MRR + live Enterprise VPC pilots | **Hire #2:** Principal FDE / Solutions Architect (owns 14-day Zero-Trust Pilots & technical closes) | Tier-1 docs, standard YAML runbook templates, regression test generation |
| **G4 (Phases 5–6 GA)** | `\$50k+` MRR, multi-region Enterprise expansion | **Hire #3:** Principal AppSec / SRE Lead · **Hire #4:** Founding Account Executive | Automated SOC2/WORM evidence collection, canary drift monitoring |

## 2. Non-Negotiable Hiring Bar (CHRO / CTO Rubric)

- **No Whiteboard LeetCode Theater:** Candidates complete a paid 3-hour work-sample implementing one real vertical-slice ticket (`<= 200 LOC` Rust or TypeScript) judged on fail-closed error handling, tenancy isolation, test rigor, and code conciseness.
- **AI-Native Multiplier:** Every engineer must operate our `AGENTS.md` + `agents/` workflow fluently while remaining 100% accountable for every line of merged code.

## 3. Weekly & Monthly Operating Cadence (COO)

- **Daily (Async / Automated):** Nightly `evals.yml` drift check (`ECE <= 0.03`, `JSON >= 99.5%`) + FinOps gross-margin monitor (`>= 75%` floor).
- **Weekly (30 min):** Ticket board velocity (`STATUS.md`), Shadow Diff accept-rate telemetry (`target >= 40%`), top PQA domain conversion review, and uncertainty-ledger burn-down.
- **Monthly (60 min):** CFO unit-economics & vendor-spend review, CISO access/dependency audit, and stage-gate kill/pivot check.
