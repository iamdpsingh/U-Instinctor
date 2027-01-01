# GEMINI.md

Canonical agent contract: **[AGENTS.md](./AGENTS.md)**. Load `PROJECT_CONTEXT.md` → `CONSTRAINTS.md` → ticket → targeted Constitution sections.

## Antigravity / Gemini specifics

- Workspace customizations auto-discovered from `.agents/`: `rules/` (always-on), `skills/` (on-demand), `workflows/` (SOPs), `roles/` (council personas).
- Blueprint-mandated agent rules and least-privilege MCP declarations: `.antigravity/rules.md`, `.antigravity/mcp.json` (ADR-0010: declared intent; enforcement is in ToolPort/hooks).
- Use subagents for read-only review fan-out (security, system design, evals) and keep a single writer per boundary.
- Never push or create PRs unless the owner explicitly instructs.
