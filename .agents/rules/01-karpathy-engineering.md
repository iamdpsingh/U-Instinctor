# Rule 01 — Karpathy & Agentic Engineering Discipline

Derived from the installed `karpathy-guidelines` and `agentic-engineering` skills. Mandatory for every coding session.

## 1. Think Before Coding

- State assumptions explicitly before editing files. If requirements conflict between ticket and Constitution, **halt and ask**—never pick silently.
- Lead with the **simplest deterministic path first**; invoke bounded AI only where deterministic heuristics or AST rules cannot solve the problem.

## 2. Simplicity First & Anti-Bloat Code Density (`ADR-0017`, `ADR-0018`)

- Write the minimum code required to satisfy the active ticket (`T<phase>.<n>`).
- **Hard Density Ceilings:** `<= 300` non-test LOC per source file; `<= 50` LOC and cyclomatic complexity `<= 12` per function. If 200 lines can be written clearly in 60 lines of table-driven Rust or TypeScript without losing fail-closed safety, write 60 lines.
- **Write Once in Rust (`napi-rs`):** Never re-implement `edge-redactor`, `audit-chain`, `policy-eval`, or `ast-slicer` in TypeScript—consume `@uinst/native-core` so edge and cloud execute the exact same native code.
- **Zero Speculative Wrapper Classes:** Interfaces/traits (`ProviderPort`, `ToolPort`, `StoragePort`) are permitted *only* when `>= 2` concrete implementations exist (e.g. Local SQLite vs Cloud Postgres). Use the unified `< 250 LOC` HTTP/2+SSE `ProviderPort` instead of importing 5 heavy vendor LLM SDKs.

## 3. Surgical Changes & 15-Minute Atomic Units

- Scope every PR to **one ticket and one domain boundary**.
- Decompose implementation into independently verifiable 15-minute units, each with a single dominant risk and an explicit pass/fail command.
- Do not reformat, rename, or "clean up" unrelated neighboring files. Remove only dead imports/helpers caused by your own diff.

## 4. Goal-Driven Execution & Tool Result Verification

- Express every task as a failing test or contract check first → implement → verify `./scripts/verify_all.sh` passes.
- When interpreting tool/RPC/MCP results, check three boundaries in order: (1) transport error envelope, (2) documented operation status, (3) payload schema validation—never assume an outer HTTP 200 means a domain operation succeeded.
- **3-Strike Loop Breaker:** If 3 consecutive fix attempts fail on the same test, stop immediately and escalate with root-cause observations.
