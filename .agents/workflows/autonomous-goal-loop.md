# Workflow: Autonomous `/goal` Continuous Execution Loop (GAN Generator-Evaluator Pattern)

> **Integrates Installed Global Skills:** `continuous-agent-loop`, `gan-style-harness`, `karpathy-guidelines`, `agentic-engineering`, `verification-loop`
> **Authority:** [`../../GOAL.md`](../../GOAL.md), [`../../PLAN.md`](../../PLAN.md), [`../../CONSTRAINTS.md`](../../CONSTRAINTS.md)

## Why Generator ≠ Evaluator Is Mandatory

Single agents grading their own code suffer from pathological optimism—rationalizing skipped edge cases or bloated abstractions. In long-running `/goal` sessions, **generation** and **evaluation** MUST run as distinct adversarial phases on every ticket (`T1.1` → `T6.5`).

```mermaid
flowchart TD
  START["Start /goal Session: ./scripts/bootstrap_toolchains.sh --check && make verify"] --> NEXT{"Next Unfinished Ticket in STATUS.md?"}
  NEXT -- None --> DONE["Goal Achieved: Final Full-Suite Audit & Executive Summary"]
  NEXT -- "Ticket T<p>.<n>" --> PLAN["1. Planner (cto-fde-commander): Lock single boundary, Max LOC ceiling & TDD failure cases"]
  PLAN --> GEN["2. Generator (Single Writer): Write failing tests -> minimal surgical code (<= 300 LOC/file)"]
  GEN --> VERIFY["3. Deterministic Gate: Run make verify (./scripts/verify_all.sh)"]
  VERIFY -- Fail --> STRIKE{"Strikes < 3?"}
  VERIFY -- Pass --> EVAL["4. Adversarial Evaluator (security-owasp-auditor + qa-sre-verifier, Read-Only T0)"]
  EVAL -- "VETO / Defect Found" --> STRIKE
  STRIKE -- Yes --> GEN
  STRIKE -- "No (3 Strikes)" --> HALT["Freeze Loop: Record diagnosis in STATUS.md & Escalate to Owner"]
  EVAL -- APPROVE --> COMMIT["5. Update STATUS.md + CHANGELOG.md & Local git commit -s (Never Push)"]
  COMMIT --> NEXT
```

## Step-by-Step Loop Execution Rules

1. **Zero Test Weakening:** The Generator is strictly prohibited from deleting, skipping (`#[ignore]`, `.skip`), or loosening assertions in `tests/` or `scripts/` to turn a red build green.
2. **Adversarial Evaluator Checklist (Run Before Every Ticket Commit):**
   - Does any new/modified file exceed `300` non-test LOC (`ADR-0018`) or duplicate Rust core logic in TypeScript (`ADR-0017`)?
   - Does `uinst` Mode 1 (`local`) still run with **network disabled and Docker stopped** (`ADR-0016`)?
   - Is the tenancy 4-tuple enforced at the engine boundary (`FORCE RLS` / `t:{<tenant_id>}:*` / NATS subject)?
   - Does every error path fail closed (`policy.blocked`) and persist `rollback_handle` to WAL *before* any `T1–T3` mutation?
3. **Context Hygiene Across Long Loops:**
   - After every completed milestone (`M1`, `M2`, `M3`, `M4`, `M5`, `M6`), rely on updated `STATUS.md` + `PROJECT_CONTEXT.md` rather than re-reading completed ticket sources (`/compact` checkpoint).
4. **Git Safety Invariant:** Keep all commits local on the active feature branch (`git commit -s`). Never run `git push` or open remote PRs unless explicitly instructed by the human owner.
