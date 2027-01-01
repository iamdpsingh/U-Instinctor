# Frontier Research Agenda & IP Defensibility Map

> **Owners:** Frontier Research Council — Chief AI Scientist, Fellow / Distinguished Engineer, Chief Scientific Officer (CSO), Principal Applied Scientist, SAB / Venture Partner
> **Consulted:** CTO, General Counsel & IP Counsel

## 1. Research Mandate: No Science Projects Without Unit-Economic Payoff

Every R&D bet in U-Instinctor must clear three executive bars:

1. **Measurable SLO or Margin Delta:** Improves `Compile@1`, `Safe-Action Precision`, triage latency (`< 150ms`), or gross margin (`>= 75%`).
2. **Deterministic Verification Wrapper:** Probabilistic inference is always bounded by deterministic verification (compiler, typechecker, OPA Rego, or SLO post-probe).
3. **Clear IP Classification:** Explicitly assigned before implementation to either **Open-Core Trust Surface** (Apache-2.0) or **Proprietary Commercial Moat** (Trade Secret / Patent Candidate).

## 2. Horizon-Staged Frontier Bets

| Horizon | Research Problem | Technical Approach | Target Metric | Kill / Pivot Criterion |
| :--- | :--- | :--- | :--- | :--- |
| **H1 (Phases 1–2, 0–6 mos)** | **Distribution-Free Triage Calibration** (P26, P54) | Post-hoc Temperature Scaling + Split Conformal Prediction sets over Stage-2 SLM logits to guarantee bounded false-dismissal rate on critical faults | `ECE <= 0.03`; Critical Recall `>= 0.98`; Stage-3 deflection `>= 70%` | If conformal set size escalates `> 45%` of benign events to Stage 3, tighten Stage-1 deterministic AST heuristics first |
| **H1 (Phase 2, 3–6 mos)** | **Sub-25% Causal AST Context Slicing** (P47) | `tree-sitter` call/type slice + recent `git blame` fault-localization weighting so small models beat frontier models fed bloated files | Context `<= 25%` raw size; `Pass@1 >= 0.70` | If 1-hop AST misses cross-module dynamic dispatch in `> 15%` of failures, add lightweight LSP diagnostic type-hover fallback |
| **H2 (Phase 3, 6–12 mos)** | **Counterfactual Saga Dry-Run & Causal Alert Collapse** (P01, P18, P42) | Service-dependency graph temporal Hawkes/correlation clustering + OPA/runbook pre-simulation before T2 execution | `>= 80%` alert collapse; `Safe-Action Precision >= 0.995` | If graph inference requires manual service-map maintenance, derive topology passively from OTel `traceparent` spans only |
| **H3 (Phase 4+, 12–24 mos)** | **Distilled Domain-Specialized Edge SLMs** (P44, P46, P56) | Distill verified multi-language compile-passing repair trajectories (from synthetic/public repos only — **never** customer code!) into `1.5B–3B` quantized models | Local `Compile@1 >= 0.85` at `< 80ms` triage / `< 2s` patch on Tier M laptops | Only pursue once cloud token spend exceeds `\$15k/mo` (build-vs-buy ROI gate) |

## 3. IP Strategy: Open-Core vs. Trade Secret / Patent Candidates (CSO + GC)

| Asset | Classification | Rationale |
| :--- | :--- | :--- |
| CloudEvents v1 schemas, `edge-redactor`, `edge-wal`, local `uinst` CLI | **Open-Core (Apache-2.0)** | Eliminates enterprise laptop "black-box daemon" procurement friction (P39) and establishes category schema standard |
| Conformal + Cost-Quality-Latency Pareto Routing Controller with live drift quarantine | **Proprietary Commercial + Provisional Patent Candidate #1** | Core gross-margin engine (`packages/ai-router`); resides server-side in Control Plane |
| Taint-Propagating Nonce Frame + Pre-Persisted Rollback-Gated Saga Executor | **Proprietary Commercial + Provisional Patent Candidate #2** | Differentiated enterprise governance moat for autonomous T2/T3 remediation |
| Golden evaluation suites (`golden_v1`, adversarial injection corpus, calibration weights) | **Strict Trade Secret** | Keep private in commercial repo / encrypted CI artifacts so benchmarks cannot be gamed or cloned |
