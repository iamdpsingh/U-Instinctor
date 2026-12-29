# Rule 01 — Karpathy & Agentic Engineering Discipline

Derived from the installed `karpathy-guidelines` and `agentic-engineering` skills. Mandatory for every coding session.

## 1. Think Before Coding
- State assumptions explicitly before editing files. If requirements conflict between ticket and Constitution, **halt and ask**—never pick silently.
- Lead with the **simplest deterministic path first**; invoke bounded AI only where deterministic heuristics or AST rules cannot solve the problem.

## 2. Simplicity First
- Write the minimum code required to satisfy the active ticket (`T<phase>.<n>`).
- Zero speculative abstractions, zero "just-in-case" plugin layers, zero unrequested configuration knobs.
- If 200 lines can be written clearly in 60 lines without losing fail-closed safety, write 60 lines.

## 3. Surgical Changes & 15-Minute Atomic Units
- Scope every PR to **one ticket and one domain boundary**.
- Decompose implementation into independently verifiable 15-minute units, each with a single dominant risk and an explicit pass/fail command.
- Do not reformat, rename, or "clean up" unrelated neighboring files. Remove only dead imports/helpers caused by your own diff.

## 4. Goal-Driven Execution & Tool Result Verification
- Express every task as a failing test or contract check first → implement → verify `./scripts/verify_all.sh` passes.
- When interpreting tool/RPC/MCP results, check three boundaries in order: (1) transport error envelope, (2) documented operation status, (3) payload schema validation—never assume an outer HTTP 200 means a domain operation succeeded.
- **3-Strike Loop Breaker:** If 3 consecutive fix attempts fail on the same test, stop immediately and escalate with root-cause observations.
