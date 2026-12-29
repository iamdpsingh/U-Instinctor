# Workflow: Implement Single Ticket (`T<phase>.<n>`)

Follow this deterministic SOP for every ticket in `STATUS.md` / `tasks/phase-1.md`.

1. **Context & Scope Lock (`2 min`):**
   - Read `PROJECT_CONTEXT.md`, `CONSTRAINTS.md`, and the ticket entry in `tasks/phase-1.md`.
   - Create branch `<type>/<ticket>-<slug>` off `main` (e.g. `git checkout -b feat/T1.3-edge-redactor`).
2. **Contract Check (`3 min`):**
   - If any JSON payload, audit field, or policy schema changes, execute `.agents/skills/schema-change/SKILL.md` first and ensure `python3 tests/contract/test_schemas.py` passes.
3. **Red-Green-Refactor Vertical Slice:**
   - Write failing unit/contract/security tests encoding the ticket's acceptance criteria, 4-tuple tenancy enforcement, and fail-closed `policy.blocked` behavior.
   - Write minimal surgical Rust / TypeScript / SQL / Rego code to turn tests green.
4. **Specialist Self-Audit:**
   - Run `.agents/skills/system-design-review/SKILL.md` (if touching infra/DB/queues/caches).
   - Run `.agents/skills/security-review/SKILL.md` (if touching redaction, RLS, Rego, Lua, sandbox, auth, or prompts).
   - Run `.agents/skills/eval-gate/SKILL.md` (if touching router weights, prompts, or agent manifests).
5. **Verification & Local Commit:**
   - Execute `./scripts/verify_all.sh` — must exit `0`.
   - Update `STATUS.md` and `CHANGELOG.md`.
   - Commit with `git commit -s` (Conventional Commit + DCO). **Do not push or open a remote PR unless the owner explicitly instructs.**
