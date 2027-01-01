# Phase 2 Ticket Queue (`T2.1` → `T2.6`) — Dev Daemon (Shadow Mode), Zero-Prompt HUD & Evals

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **Commercial Unlock:** **Sellable Pro Tier (\$24/mo)**
> **Phase 2 Exit Gate:** `Compile@1 >= 0.95`, `Pass@1 >= 0.70`, Stage-2 calibration `ECE <= 0.03`, `0` working-tree byte mutations during patch generation, `< 5 min` `uinst init` time-to-first-value, and byte-exact 1-click `[Z] Undo`.

---

## `T2.1` — Cross-OS Terminal, File & Git Observers (`crates/edge-observers`)

- **Boundary:** `crates/edge-observers/`
- **Max Non-Test LOC:** `<= 550 LOC`
- **Traces:** `R-DEV-1`, `P02`, `P05`, `P12`, Constitution §6.5, §7
- **Deliverables:**
  1. Linux/macOS `zsh`/`bash` `preexec`/`precmd` + `portable-pty` tee and Windows **ConPTY** + PowerShell hook normalizing non-zero exits into `dev.stderr.failed`.
  2. Debounced (`500 ms`) file watcher honoring `.gitignore` + `.uinstignore` prior to watch registration (auto-switching to IDE/`watchman` delegation when repo `> 25,000` files).
  3. Git hooks (`pre-commit`, `post-checkout`, `post-merge`) emitting `HEAD` SHA cache-invalidation signals (`P33`).
- **Verification:** `cargo test -p edge-observers`

## `T2.2` — Detached Worktree & OS-Sandboxed Verifier (`packages/sandbox-runner` — Local Engine)

- **Boundary:** `packages/sandbox-runner/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `R-DEV-2`, `R-DEV-3`, `P06`, `P09`, `P30`, `P45`, `P55`, Constitution §7, §8.1
- **Deliverables:**
  1. Ephemeral detached Git worktree manager staging in OS temp (`$TMPDIR/uinst-wt` / `%LOCALAPPDATA%\uinst\wt\`) excluded from IDE indexers, with exponential-backoff removal + daemon-boot orphan GC.
  2. OS-native zero-egress confinement (`network_egress: deny_all`, `timeout=30s`, `mem=2GiB`): macOS Seatbelt (`sandbox-exec` profile), Linux userns + Landlock/seccomp, Windows restricted Job Object.
  3. Deterministic `lint + typecheck + targeted unit test` runner with zero secret env vars.
- **Verification:** `pnpm --filter @uinst/sandbox-runner test` (verifies outbound network call fails closed inside worktree)

## `T2.3` — Dev Daemon 13-State Shadow Patch Engine (`packs/dev-daemon`)

- **Boundary:** `packs/dev-daemon/`
- **Max Non-Test LOC:** `<= 450 LOC`
- **Traces:** `R-DEV-3`, `R-DEV-4`, `P16`, `P30`, `P50`, `P55`, `P60`, Constitution §5.10A
- **Deliverables:**
  1. Table-driven 13-state machine (`OBSERVED` → `SHADOW_READY` → `APPLIED_VERIFIED` / `ROLLED_BACK`) with max 2 compiler-error feedback retries before clean `FAILED_FALLBACK_T0`.
  2. Optimistic-lock Apply gate: verifies current `git rev-parse HEAD` and target file SHA-256 match worktree base, persists `git stash` `rollback_handle` to WAL *before* modifying files, and supports instant 1-click Undo + Draft PR branch creation.
- **Verification:** `pnpm --filter @uinst/pack-dev-daemon test` (proves active working tree is byte-untouched until Apply and restored byte-exact on Undo)

## `T2.4` — Zero-Prompt Context Slicer & Intent Pipeline (`packs/zero-prompt-router`)

- **Boundary:** `packs/zero-prompt-router/`
- **Max Non-Test LOC:** `<= 400 LOC`
- **Traces:** `P20`, `P23`, `P24`, Constitution §6.6, §7
- **Deliverables:**
  1. Opt-in active-window / IDE selection / clipboard / diagnostics capture with graceful macOS Accessibility degradation (zero crash or nag loops).
  2. Hard default-deny filter blocking `1Password`, `Bitwarden`, `Keychain Access`, incognito windows, banking, and HR/medical titles before redaction.
  3. Nonce-fenced `<untrusted_data>` prompt builder + intent classifier (`explain_error`, `refactor_selection`, `draft_sql`, `summarize_diff`) streaming over IPC SSE.
- **Verification:** `pnpm --filter @uinst/pack-zero-prompt test`

## `T2.5` — VS Code Extension & Zero-Chrome Porsche Reflex HUD (`apps/vscode-extension`)

- **Boundary:** `apps/vscode-extension/`
- **Max Non-Test LOC:** `<= 600 LOC`
- **Traces:** `P40`, `P60`, `DESIGN.md`, Constitution §5.7, §10
- **Deliverables:**
  1. UDS / Named-Pipe IPC client (`X-UInst-Token`), status-bar semantic pulse (Emerald/Amber/Crimson), CodeLens, and ghost-diff preview that **never steals cursor focus while typing**.
  2. `Cmd/Ctrl+Shift+U` Zero-Chrome HUD (`<= 120 ms` ease-out, `tabular-nums`, WCAG 2.2 AA): 2-line Root Cause → Inline Diff → `[Enter] Apply · [P] Open PR · [Esc] Dismiss · [Z] Undo` → `Model · Latency · Cache · Est. Cost · Redacted Count`.
- **Verification:** `pnpm --filter uinst-vscode test`

## `T2.6` — Golden Evaluation Suite v1 & Temperature Calibration (`tests/evals/`)

- **Boundary:** `tests/evals/`
- **Max Non-Test LOC:** `<= 400 LOC` (+ `golden_v1.jsonl` & `calibration_v1.jsonl` fixtures)
- **Traces:** `R-RTR-3`, `P37`, `P54`, `docs/ai/eval-spec.md`, Constitution §3.2, §3.5
- **Deliverables:**
  1. 300-case stratified golden dataset + 500-case temperature-scaling NLL calibration fitter enforcing `ECE <= 0.03`.
  2. Automated `run_evals.py` harness verifying all 5 hard promotion thresholds (`Macro-F1 >= 0.92` / `Critical Recall >= 0.98`, `JSON >= 0.995`, `Compile@1 >= 0.95`, `Pass@1 >= 0.70`, `Safe-Action Precision >= 0.995`).
- **Verification:** `python3 tests/evals/run_evals.py`
