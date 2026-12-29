# Model Inventory, Capability Profiles & Risk Tiers

> **Owners:** Chief AI Officer (CAIO), AI & ML Engineer, General Counsel (GC), Head of Strategic Procurement
> **Invariant:** Source code NEVER hardcodes vendor model IDs (`CONSTRAINTS.md` §C6). All runtime calls target abstract **Capability Profiles** resolved via signed remote/local catalog config.

## 1. Abstract Capability Profiles

| Profile ID | Primary Use Case | Pareto Weights $(\alpha_Q, \beta_C, \gamma_L)$ | Max Cost / Call (USD) | Latency Ceiling $L_{\max}$ | Fallback Chain Tier Order |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `triage_slm_fast` | Stage 2 noise gate & intent classification | `(0.45, 0.25, 0.30)` | `\$0.0005` | `150ms` (local) / `400ms` (cloud) | Local Quantized SLM → Cloud Flash Primary → Cloud Flash Secondary |
| `code_patch_fast` | Low-complexity lint, import, and type fixes | `(0.55, 0.25, 0.20)` | `\$0.0200` | `4,000ms` | Cloud Fast Code → Cloud Flash Primary → Local SLM |
| `code_debug_deep` | Multi-symbol root-cause & Shadow Patch synthesis | `(0.70, 0.20, 0.10)` | `\$0.1500` | `12,000ms` | Frontier Reasoning Primary → Frontier Reasoning Secondary → Cloud Fast Code |
| `zero_prompt_assist` | Interactive HUD explain, refactor, SQL/diff summary | `(0.50, 0.20, 0.30)` | `\$0.0300` | `2,500ms` (TTFT `< 400ms`) | Cloud Fast Primary → Cloud Fast Secondary → Local SLM |
| `ops_rca` | Incident root-cause & YAML runbook parameter extraction | `(0.65, 0.15, 0.20)` | `\$0.0800` | `6,000ms` | Frontier Fast Primary → Frontier Fast Secondary → Local/VPC SLM |
| `embed_semantic_v1` | Tenant-scoped `pgvector` semantic cache (`dim=768`) | Deterministic | `\$0.0001` | `80ms` | Local ONNX/Rust Embedder or Regional Cloud Embedder (pinned by `embedding_model_id`) |

## 2. Edge Hardware Profile Tiers (`uinst init` Auto-Detection)

Per Constitution §7, local SLMs must never OOM developer machines:

| Hardware Tier | Detection Rule | Local Stage-2 Behavior | Watchdog Fallback |
| :--- | :--- | :--- | :--- |
| **Tier L (Lightweight)** | System RAM `< 12 GiB` OR available RAM `< 3 GiB` | Local SLM **disabled**; Stage 2 routes to allowlisted ultra-low-cost Cloud Flash (or heuristics-only when offline) | N/A |
| **Tier M (Mainstream)** | `12–24 GiB` RAM | Quantized `~3B Q4_K_M` instruct model via local inference runtime (`<= 2.2 GiB` RSS cap) | RSS `> 2.5 GiB` or p95 `> 250ms` auto-downgrades to Tier L |
| **Tier H (High-Compute)** | `>= 32 GiB` RAM with Apple Metal / NVIDIA CUDA / AMD ROCm | Quantized `~7B–8B Q4_K_M` code-instruct model (`<= 5.5 GiB` VRAM/RSS cap) | Thermal/OOM pressure downgrades to Tier M |

## 3. Model Onboarding & Legal/Procurement Gate Checklist

Before adding any local weight file or cloud provider endpoint to the runtime catalog, GC + CISO + CAIO must verify and record:

1. **License Compatibility (Local Weights):** Must carry a permissive commercial license (Apache-2.0, MIT) or an explicitly reviewed open-weight license without viral copyleft, competing-product prohibitions, or Monthly Active User traps. Record exact SPDX/license URL and SHA-256 weight checksum.
2. **Zero-Training & Zero-Retention DPA (Cloud APIs):** Written enterprise API agreement guaranteeing **0-day training use**, **0-day or contractual abuse-log waiver**, SOC2 Type II attestation, and subprocessor disclosure.
3. **Regional Data Residency Pinning:** Endpoint must physically process tokens inside the tenant's `home_region` (`us-east`, `eu-central`, `ap-south`, or `vpc-self-hosted`). Cross-region model endpoints are masked out of $\mathcal{M}(x)$ prior to Pareto scoring.
4. **Structured Output Capability:** Must achieve `>= 0.995` JSON Schema compliance on `tests/evals/` (`EVAL-2`) before entering any active profile chain.
5. **Lock-In Protection:** Every capability profile MUST maintain at least **two independent model families/providers** passing `EVAL-1..5` so any single vendor outage or price hike can be bypassed in `< 60s` via remote catalog update.
