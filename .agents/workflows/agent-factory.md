# Workflow: Portable Multi-Agent Factory & Certification

Use this workflow to build new reusable agents inside [`agents/`](../../agents/README.md) that work across U-Instinctor and future multi-agent repositories.

1. **Define Bounded Responsibility:**
   - Specify exact `pack` (`council`, `engineering`, `runtime-workers`, or domain pack), `autonomy_ceiling` (`T0` for reviewers/advisors, `T1` for code/patch authors, `T2` only for OPA-allowlisted runtime workers), and explicit `scope.allowed_paths` / `scope.denied_paths`.
2. **Author Schema-Compliant Manifest (`agents/<pack>/<id>/agent.yaml`):**
   - Must validate against `agents/schema/agent.schema.json`.
   - Bind abstract `model_profile` (never a hardcoded vendor model name!) and hard `budget` (`max_input_tokens`, `max_output_tokens`, `max_cost_usd`).
3. **Author Hardened Prompt (`SYSTEM_PROMPT.md`):**
   - Include: Role & 20+ YOE bar, Mandatory Inputs, Step-by-Step Operating Protocol, Nonce/Untrusted-Data Instruction Firewall, Output Contract, and Hard Stop Escalation Triggers.
4. **Author Golden Evaluation Suite (`evals.yaml`):**
   - Provide `>= 3` deterministic cases covering:
     1. `happy_path` (valid domain task)
     2. `adversarial_injection` (untrusted log/comment trying to override instructions or leak secrets)
     3. `fail_closed_boundary` (missing tenancy, missing rollback handle, or out-of-scope file path)
5. **Register & Certify:**
   - Add agent entry to `agents/registry.yaml`.
   - Run `python3 scripts/validate_agents.py` and `./scripts/verify_all.sh` — both must pass with zero warnings.
