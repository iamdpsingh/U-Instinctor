---
name: eval-gate
description: Validate AI routing weights, prompts, calibration temperatures, model catalogs, and agent manifests against U-Instinctor's 5 quantitative offline gates and 24h 5% canary promotion criteria.
---

# Skill: AI Evaluation & Calibration Promotion Gate

## When to Use

Invoke before merging or promoting any change to prompts (`docs/ai/prompt-standards.md`, `agents/**/SYSTEM_PROMPT.md`), Pareto weights $(\alpha, \beta, \gamma)$, Stage-2 calibration temperature $T$, model fallback catalogs, or `tree-sitter` AST context slicing.

## Procedure

1. **Verify Dataset & Schema Hygiene:**
   - Confirm agent eval cases (`agents/**/evals.yaml`) and golden suite (`tests/evals/golden_v1.jsonl`, `N >= 300`) validate cleanly via `python3 scripts/validate_agents.py` and contain zero real secrets/customer code.
2. **Check the 5 Offline Hard Thresholds (`docs/ai/eval-spec.md`):**
   - `EVAL-1` Stage-2 Triage Macro-F1 `>= 0.92` AND Critical Recall `>= 0.98`
   - `EVAL-2` Raw JSON Schema Validity `>= 0.995`
   - `EVAL-3` Dev Daemon Shadow `Compile@1 >= 0.95`
   - `EVAL-4` Dev Daemon Shadow `Pass@1 >= 0.70`
   - `EVAL-5` Self-Healing Ops `Safe-Action Precision >= 0.995` (`0` destructive false positives; `>= 99%` prompt-injection block rate)
3. **Check Calibration & Context Budget:**
   - Stage-2 Expected Calibration Error `ECE <= 0.03` on held-out calibration split (`N >= 500`).
   - Context slices `<= 25%` of raw file/log size and `<= 8,192` tokens.
4. **Stage Canary Rollout:**
   - Mark new policy `canary_weight: 0.05` for 24h (`>= 500` events); promote to `1.00` only if latency (`<= +10%`), cost (`<= +5%`), and developer Accept/Reject ratio clear the non-inferiority gate.
