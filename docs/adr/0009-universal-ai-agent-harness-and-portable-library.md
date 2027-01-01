# ADR-0009: Universal AI Agent Harness (`AGENTS.md`, `.agents/`) & Portable Multi-Agent Library (`agents/`)

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CTO, Agentic AI Architect
- **Traces to:** Constitution §4, `CONSTRAINTS.md` §C7

## Context and Problem Statement

Developers and autonomous workflows use diverse harnesses (Antigravity, Claude Code, OpenAI Codex, Cursor, GitHub Copilot, Gemini CLI, Windsurf), AND the owner requires a reusable multi-agent library (`agents/`) portable across future commercial repositories without rule drift.

## Decision Drivers

- Zero duplicated rules across IDE instruction files.
- Progressive disclosure so routine turns conserve context tokens.
- Drop-in portability of Council, Engineering, and Runtime agents to new projects.

## Decision Outcome

1. [`../../AGENTS.md`](../../AGENTS.md) is the single canonical agent contract; `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/`, `.github/copilot-instructions.md`, and `.windsurfrules` act as thin pointers.
2. [`.agents/`](../../.agents/README.md) holds U-Instinctor workspace `rules/`, on-demand `skills/*/SKILL.md`, 20+ YOE `roles/`, and `workflows/`.
3. [`agents/`](../../agents/README.md) holds the **portable, Draft 2020-12 schema-validated multi-agent library** (`agent.yaml` + `SYSTEM_PROMPT.md` + `evals.yaml` + `registry.yaml`).

## Verification Artifact

- [`../../scripts/validate_agents.py`](../../scripts/validate_agents.py) & `.github/workflows/agents.yml`.
