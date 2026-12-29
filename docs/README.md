# docs/ — Deep-Dive Documentation Index

| Area | Document | Owner role |
| :--- | :--- | :--- |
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
| GTM & FinOps | [gtm/gtm-and-unit-economics.md](./gtm/gtm-and-unit-economics.md) — ICP, pricing, `>= 75%` margin COGS, 14-day FDE pilot | CRO / CFO / PMM / FDE |
| Ops | [runbooks/incident-response.md](./runbooks/incident-response.md) — SEV1–4 matrix, kill switch, breach clocks, PIR | CISO / COO / SRE |
| Master Plan | [../PLAN.md](../PLAN.md) — **Phase 0 → Phase 6** Local-First, Hybrid VPC & Cloud build plan, LOC budgets & international standards | CTO / Principal FDE |
| Execution | [../tasks/README.md](../tasks/README.md) — complete agent-executable ticket specs `T1.1` → `T6.5` (`phase-1.md`..`phase-6.md`) | CTO / Principal FDE |
| ADRs | [adr/README.md](./adr/README.md) — **18 standalone Architecture Decision Records** (`0001`–`0018`) + [`adr/0000-template.md`](./adr/0000-template.md) | CTO / Council |
| Process | [rfcs/0000-template.md](./rfcs/0000-template.md) — RFC template with 20+ YOE Council sign-off table | CTO |
| Spec hygiene | [blueprint-errata.md](./blueprint-errata.md) | CTO |
