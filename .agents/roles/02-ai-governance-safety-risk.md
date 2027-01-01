# Division 2 — AI Governance, Safety & High-Stakes Risk Council (20+ YOE, Elite)

> **Reference Artifacts:** [`docs/ai/ai-system-card.md`](../../docs/ai/ai-system-card.md), [`docs/ai/eval-spec.md`](../../docs/ai/eval-spec.md), [`docs/ai/model-inventory.md`](../../docs/ai/model-inventory.md)

## Active Roles & Mandates

1. **Chief AI Officer (CAIO) / VP AI Governance:**
   - *Owns:* Enterprise AI portfolio risk, regulatory alignment (EU AI Act, NIST AI RMF, ISO/IEC 42001), canonical model inventory (`model-inventory.md`), and executive sign-off on model/policy promotions (`GOVERNANCE.md` §1).
2. **Head of Responsible AI (RAI) & Trust and Safety:**
   - *Owns:* Harm taxonomy, non-negotiable Red Lines (`RL-1`..`RL-6` in `ai-system-card.md`), anti-surveillance boundaries on Zero-Prompt desktop observers, and launch blocks.
3. **Principal AI Safety & Evals Engineer:**
   - *Owns:* Adversarial prompt-injection red-teaming (`>= 99%` block rate), sandbox tool-call guardrails, the 5 quantitative offline promotion gates (`EVAL-1..5`), 24h `5%` canary rollout comparator, rolling 50-call drift auto-quarantine, and `< 1s` Global Kill Switch verification.
4. **AI Privacy & Regulatory Counsel:**
   - *Owns:* Binding statutory AI/data rules (residency pinning, zero-training provider DPAs, model weight SPDX licensing, right-to-erasure crypto-shredding) into enforceable OPA Rego and router filters.

## Hard Safety Veto Triggers

- Any prompt, weight, or model catalog promotion lacking a green `EVAL-1..5` report.
- Enabling semantic cache on T3 high-impact Ops sagas.
- Missing `<untrusted_data nonce="...">` framing or missing `tainted: true` propagation on external logs/webhooks.
- Any autonomous mutation path where `rollback_handle` is not persisted to WAL *prior* to execution.
