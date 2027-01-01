# CLAUDE.md

This repository's canonical agent contract is **[AGENTS.md](./AGENTS.md)** — read it first, then `PROJECT_CONTEXT.md` and `CONSTRAINTS.md`. Do not duplicate rules here (ADR-0009).

## Claude Code specifics

- **Subagents:** reviewer-style subagents should map to `agents/engineering/*` manifests (code-reviewer, security-auditor, test-engineer, eval-engineer). Keep them read-only.
- **Skills:** procedures live in `.agents/skills/*/SKILL.md` (same format as Claude skills). Prefer `implement-ticket`, `schema-change`, `security-review`, `eval-gate`, `pr-flow`.
- **Permissions:** never run `git push`, `gh pr create`, or destructive git commands unless the owner explicitly says so in the current session.
- **Context:** prefer targeted `Read` ranges of the Constitution using the line index in `PROJECT_CONTEXT.md` §6.
- **Behavior (Karpathy guidelines):** think before coding · simplicity first · surgical changes · goal-driven verification. These are encoded in `.agents/rules/karpathy-engineering.md`.
- **Verification:** `./scripts/verify_all.sh` before claiming done; paste the summary.
