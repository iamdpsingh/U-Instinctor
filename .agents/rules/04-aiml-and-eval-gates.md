# Rule 04 — AI/ML Routing, Calibration & Evaluation Gates

Derived from installed `cost-aware-llm-pipeline` skill, Constitution §3, and `docs/ai/eval-spec.md`.

1. **Zero Hardcoded Vendor Models:** Code must request abstract capability profiles (`triage_slm_fast`, `code_patch_fast`, `code_debug_deep`, `zero_prompt_assist`, `ops_rca`), never vendor model IDs.
2. **3-Stage Noise Funnel:** Raw observers never call frontier LLMs directly. Stage 1 deterministic heuristics (`< 5ms`, `\$0`) + Stage 2 temperature-calibrated SLM (`ECE <= 0.03`, `< 150ms`) must filter `>= 85%` of noise first.
3. **Pareto Selection Under Hard Constraints:** Filter candidate models by hard residency (`region in allowed_regions`), latency (`L_hat <= L_max`), and pre-reserved Redis Lua budget (`C_hat <= min(B_call, B_rem)`) *before* maximizing $\alpha \hat{Q} - \beta (\hat{C}/B_{\text{call}}) - \gamma (\hat{L}/L_{\max})$.
4. **AST Context Budget (`<= 25%` & `<= 8,192` tokens):** Slice focal symbols + 1-hop types/callees via `tree-sitter` and window `stderr` to `<= 200` deduplicated lines.
5. **Semantic Cache Safety:** Scope `pgvector` similarity (`cosine >= 0.94`) strictly by `(tenant_id [FORCE RLS], workspace_id, environment, kind, policy_version, embedding_model_id, invalidation_key)`. Disable semantic cache for T3 sagas.
6. **Mandatory 5-Gate Promotion:** Any prompt, weight, calibration, or model catalog change must clear `EVAL-1..5` offline (`Macro-F1 >= 0.92`, `JSON validity >= 0.995`, `Compile@1 >= 0.95`, `Pass@1 >= 0.70`, `Safe-Action Precision >= 0.995`) followed by a 24h `5%` canary before `100%` rollout.
