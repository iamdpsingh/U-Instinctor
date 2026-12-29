# Workflow: Multi-Agent Delivery Pipeline

Orchestrates the portable specialist agents in [`agents/`](../../agents/README.md) across staged phases with strict single-writer isolation and read-only adversarial review.

```mermaid
flowchart LR
  CMD["1. cto-fde-commander (Scope & Slice)"] --> ARCH["2. system-data-architect (Contracts & RLS/CAP)"]
  ARCH --> IMPL["3a. principal-polyglot-implementer OR 3b. aiml-agentic-engineer (Single Writer)"]
  IMPL --> SEC["4a. security-owasp-auditor (Read-Only Veto)"]
  IMPL --> QA["4b. qa-sre-verifier (Read-Only Gate)"]
  SEC --> GATE{"All Gates Green?"}
  QA --> GATE
  GATE -- No (<= 3 strikes) --> IMPL
  GATE -- "No (> 3 strikes)" --> ESC["Halt & Escalate to Human Owner"]
  GATE -- Yes --> COMMIT["5. Local Signed Commit on Feature Branch (Human T3 Merge)"]
```

## Stage Protocol & Handoff Contract (`agents/schema/handoff.schema.json`)

1. **Stage 1 — Command & Decomposition (`agents/council/cto-fde-commander`):**
   - Validates ticket ROI, confirms single domain boundary, emits bounded `handoff` JSON specifying `ticket_id`, `problem_ids`, `allowed_paths`, and exact `verification_commands`.
2. **Stage 2 — Contract & Architecture Check (`agents/engineering/system-data-architect`):**
   - Verifies JSON Schemas (`schemas/`), 4-tuple tenancy, `FORCE RLS`, hash-tagged Redis keys, latency budget, and `rollback_handle` design.
3. **Stage 3 — Single-Writer Implementation (`principal-polyglot-implementer` or `aiml-agentic-engineer` or `ux-cockpit-designer`):**
   - **Rule:** Never run two writing agents on overlapping paths simultaneously. Use isolated worktrees if building two independent tickets in parallel.
   - Implements tests first, then surgical code within `allowed_paths`.
4. **Stage 4 — Parallel Read-Only Verification (`security-owasp-auditor` + `qa-sre-verifier`):**
   - Both run with `autonomy_ceiling: T0` (read-only + test execution).
   - Execute `./scripts/verify_all.sh` and audit OWASP 2026 / STRIDE / SLO invariants. Any `BLOCK` verdict returns structured findings to Stage 3 (max 3 iterations before hard escalation).
5. **Stage 5 — Council Gate & Local PR Branch (`cto-fde-commander`):**
   - Updates `STATUS.md` & `CHANGELOG.md`, commits with `git commit -s`, and generates the PR review summary for human sign-off.
