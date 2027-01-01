# GOVERNANCE.md — Council, Decision Rights, Kill Criteria & Compliance Calendar

## 1. Decision rights (RACI)

R = Responsible · A = Accountable · C = Consulted · I = Informed

| Decision | Founder/CEO | CTO | Principal FDE | CFO | CISO | GC/IP | CAIO/RAI | CRO/PMM | CS |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Constitution change (RFC) | C | **A** | C | I | C | C | C | I | I |
| Stack/dependency category (ADR) | I | **A** | C | I | C | C (license) | I | I | — |
| Security-critical merge | I | C | I | — | **A** | I | C | — | — |
| Model/prompt promotion to stable | I | C | I | C (cost) | C | I | **A** | I | — |
| Pricing & packaging | **A** | C | C | R | — | C | — | R | — |
| Data residency / DPA terms | C | C | — | — | C | **A** | C | I | I |
| Phase gate sign-off | **A** | R | R | C | C | I | C | C | I |
| Open-source release / repo split | **A** | R | — | — | C | R | — | C | I |
| Board resolutions & statutory filings | **A** | I | — | C | — | C | — | — | R |

> Solo-founder reality: until hires land, Dhruv Pratap Singh holds all "A" roles. AI role agents (`.agents/roles/`) provide the "C" perspectives and must be run for every A-level decision; their outputs are recorded in the PR/RFC.

## 2. Stage-gate funding & kill criteria (CTO/CFO)

| Gate | Evidence required (`PLAN.md` Phases 1–6) | Kill / pivot trigger |
| :--- | :--- | :--- |
| G0 → Phase 1 | 10 problem interviews (devs + SREs) confirming P02/P22/P23 pain; trademark search clear | < 5/10 confirm willingness to pay ≥ \$19/mo → re-scope to Router-only |
| G1 → Phase 2 | Phase 1 exit gate green (`< 20 MB` zero-Docker `uinst` binary, `< 5 ms` redaction, 0 canary leaks) | Embedded Rego/redaction misses `< 50 ms` gate after 2 sprints → strip heavy parsers |
| G2 → Phase 3 | Phase 2 exit gate green (`Compile@1 >= 95%`); ≥ 20 paying Pro users; Shadow accept-rate ≥ 40 %; gross margin ≥ 75 % | Accept-rate < 25 % after 8 weeks → pause Cloud/Ops expansion, fix Dev Daemon quality |
| G3 → Phase 4 | Phase 3 Hybrid + Cloud Control Plane green (0 RLS leaks, `99.95%` failover); ≥ 3 team LOIs for Self-Healing Ops | Any cross-tenant RLS or spend-cap overrun → freeze Phase 4 until resolved |
| G4 → Phase 5–6 GA | Phase 4–6 exit gates green (`Safe-Action >= 99.5%`, `< 30s` rollback, pen-test clean, 1k ev/s load, repo split `T6.4`) | Gross margin < 65 % at scale → re-price or remove frontier defaults |

Monthly: burn vs runway (target ≥ 18 months), CAC payback (< 12 months Team), NDR (target ≥ 120 % Team/Enterprise).

## 3. Compliance & statutory calendar (CS/GC — counsel to confirm for jurisdiction)

| Cadence | Item |
| :--- | :--- |
| On incorporation | Founder IP assignment to company; trademark filings (Nice 9 & 42); domain registration |
| Monthly | Dependency/licence review; access review of repo admins and secrets |
| Quarterly | Board meeting minutes; risk register review (STATUS.md top risks); DR drill |
| Annually | Statutory filings (e.g. ROC annual return & financial statements in India); privacy policy & DPA review; pen-test; SOC2 surveillance |
| Per release | SBOM + provenance archived; CHANGELOG; security advisory review |
| Per incident | Post-incident review within 5 business days; regulator/customer notices per SECURITY.md |

## 4. Board resolution template (key hires, IP, OSS release)

```text
RESOLVED THAT the Board approves <action> as described in <RFC/ADR id>,
with budget not exceeding <amount>, subject to <conditions/kill criteria>,
and authorises <officer> to execute necessary documents.
Recorded: <date>, Quorum: <n>, Votes: For <n> / Against <n> / Abstain <n>.
```

## 5. AI governance

- Model inventory and risk tiers: `docs/ai/model-inventory.md`. RAI harm taxonomy, red lines, and launch blocks: `docs/ai/ai-system-card.md`.
- No model/prompt/routing change ships without the eval gates in `docs/ai/eval-spec.md`.
- Red lines (launch blockers): training shared models on tenant data; any unredacted egress; any T3 action without signed approval; any cross-tenant retrieval.
