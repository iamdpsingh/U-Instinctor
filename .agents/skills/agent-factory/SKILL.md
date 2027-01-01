---
name: agent-factory
description: Design, scaffold, validate, and certify a portable multi-agent manifest inside agents/ so it can be orchestrated cleanly across U-Instinctor and future repositories.
---

# Skill: Portable Multi-Agent Factory (`agents/`)

## When to Use

Invoke when creating a new specialist, council, engineering, or bounded runtime agent in [`agents/`](../../../agents/README.md) for reuse across multi-agent systems and future projects.

## Procedure

1. **Check Necessity & Reuse First:**
   - Inspect `agents/registry.yaml`. Do not create a new agent if an existing agent with a skill or parameter covers the responsibility.
2. **Create Canonical Agent Directory (`agents/<pack>/<agent-id>/`):**
   - `pack` must be one of `council`, `engineering`, or `runtime-workers` (or a new domain pack registered in `registry.yaml`).
   - Required files:
     1. `agent.yaml` — strictly valid against `agents/schema/agent.schema.json` (declares `id`, `version`, `pack`, `role_title`, `experience_bar`, `model_profile`, `autonomy_ceiling`, `scope.allowed_paths`, `scope.denied_paths`, `tools.allowed`, `tools.denied`, `budget`, `io_contract`, `hard_stops`).
     2. `SYSTEM_PROMPT.md` — concise, deterministic system prompt implementing instruction/data separation, explicit anti-goals, output schema rules, and escalation triggers.
     3. `evals.yaml` — minimum 3 golden evaluation cases (`happy_path`, `adversarial_or_injection`, `boundary_or_fail_closed`) with deterministic `must_include` / `must_not_include` / `expected_decision` assertions.
3. **Register & Validate:**
   - Add entry to `agents/registry.yaml`.
   - Run `python3 scripts/validate_agents.py` and `./scripts/verify_all.sh` until 100% schema and eval-definition checks pass.
