# docs/ — Deep-Dive Documentation Index

| Area | Document | Owner role |
| :--- | :--- | :--- |
| Broad Goal & Research | [../GOAL.md](../GOAL.md) & [research/industry-problems-and-zero-harm-cure.md](./research/industry-problems-and-zero-harm-cure.md) — 2025–2026 enterprise crisis evidence & 10 "Do No Harm" guarantees | Founder / CTO / FDE / PM |
| Architecture | [architecture/system-design.md](./architecture/system-design.md) — C4, capacity model, CAP/PACELC, failure topology | System Design Engineer |
| Architecture | [architecture/data-engineering-and-lineage.md](./architecture/data-engineering-and-lineage.md) — WAL/outbox/NATS/RLS lineage, crypto-shredding, pgvector migration | Data Engineer |
| Architecture | [architecture/api-guidelines.md](./architecture/api-guidelines.md) — REST/IPC conventions, errors, pagination, versioning | Principal Engineer |
| Security | [security/threat-model.md](./security/threat-model.md) — STRIDE per trust boundary | CISO / AppSec |
| Security | [security/owasp-2026-controls.md](./security/owasp-2026-controls.md) — control → test traceability | AppSec |
| AI | [ai/ai-system-card.md](./ai/ai-system-card.md) — intended use, harms, red lines, kill switch | CAIO / RAI |
| AI | [ai/eval-spec.md](./ai/eval-spec.md) — golden sets, metrics, gates, canary | Safety & Evals |
| AI | [ai/model-inventory.md](./ai/model-inventory.md) — capability profiles, risk tiers | AI/ML Engineer |
| AI | [ai/prompt-standards.md](./ai/prompt-standards.md) — prompt structure, injection framing, output contracts | Agentic Architect |
| AI Research | [ai/research-agenda.md](./ai/research-agenda.md) — H1–H3 frontier R&D bets, IP & patent defensibility | Chief AI Scientist / CSO |
| Legal & Privacy | [governance/legal-privacy-procurement.md](./governance/legal-privacy-procurement.md) — DPDP/GDPR/SOC2, open-core IP, vendor lock-in, statutory CS records | GC / CPO / CS / Procurement |
| Statutory Board | [governance/board-resolutions-and-statutory-register.md](./governance/board-resolutions-and-statutory-register.md) — Founder IP assignment, open-core split & margin board resolutions (`BR-01..04`) | CS / MD / CFO |
| Enterprise Legal | [governance/enterprise-sla-and-dpa-spec.md](./governance/enterprise-sla-and-dpa-spec.md) — `99.95%` SLA, zero-training DPA, `< 24h` crypto-shredding & TOMs exhibit | GC / CPO / COO / CISO |
| Org & Hiring | [governance/org-design-and-operating-cadence.md](./governance/org-design-and-operating-cadence.md) — stage-gated Principal hiring bar & AI-native operating cadence | CHRO / COO / CEO |
| GTM & FinOps | [gtm/gtm-and-unit-economics.md](./gtm/gtm-and-unit-economics.md) — ICP, pricing, `>= 75%` margin COGS, 14-day FDE pilot | CRO / CFO / PMM / FDE |
| Ops Runbooks | [runbooks/README.md](./runbooks/README.md) — incident response, DR & 3-gate DLQ replay, Local/Hybrid/Cloud deployment, PIR template | CISO / COO / SRE / FDE |
| Master Plan | [../PLAN.md](../PLAN.md) — **Phase 0 → Phase 6** Local-First, Hybrid VPC & Cloud build plan, LOC budgets & international standards | CTO / Principal FDE |
| Execution | [../tasks/README.md](../tasks/README.md) — complete agent-executable ticket specs `T1.1` → `T6.5` (`phase-1.md`..`phase-6.md`) | CTO / Principal FDE |
| ADRs | [adr/README.md](./adr/README.md) — **18 standalone Architecture Decision Records** (`0001`–`0018`) + [`adr/0000-template.md`](./adr/0000-template.md) | CTO / Council |
| RFCs | [rfcs/README.md](./rfcs/README.md) — **Ratified Council RFCs** (`RFC-0001`, `RFC-0002`) + [`rfcs/0000-template.md`](./rfcs/0000-template.md) | CTO / Council |
| Spec hygiene | [blueprint-errata.md](./blueprint-errata.md) | CTO |
