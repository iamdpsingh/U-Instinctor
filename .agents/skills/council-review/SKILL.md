---
name: council-review
description: Convene the 20+ YOE CTO, Principal FDE, and 8-division specialist Council to pressure-test an RFC, ADR, architecture change, security posture, AI model promotion, or GTM/pricing decision.
---

# Skill: Unified 20+ YOE Council Deliberation & Gate

## When to Use

Invoke whenever evaluating an RFC (`docs/rfcs/`), a new ADR (`DECISIONS.md`), a phase exit gate (`GOVERNANCE.md` §2), a high-risk PR, or an ambiguous strategic/architectural trade-off.

## Procedure

1. **Select Relevant Council Seats from `.agents/roles/`:**
   - Always include **Primary Command**: **CTO** (capital, ROI, `>= 75%` margin, kill criteria) + **Principal FDE** (simplest thin vertical slice, InfoSec/field unblocking).
   - Pull domain leads matching the decision surface per `GOVERNANCE.md` §1 RACI:
     - *Capital / GTM / Statutory:* `0a-executive-founder-board.md` (CEO, CFO, CRO, COO, CS, MD, CHRO) + `06-marketing-sales-retention.md`
     - *Cyber / IP / Open-Core / Privacy / Vendors:* `0b-legal-ip-procurement-cyber.md` (CISO, GC, CPO, Strategic Procurement)
     - *R&D / Routing Math / Calibration / Safety:* `01-frontier-research-science.md` + `02-ai-governance-safety-risk.md`
     - *Product / UX / System / Build / SRE:* `03-discovery-and-design.md` + `04-architecture-and-core-build.md` + `05-scale-quality-and-trust.md`
2. **Enforce the 4 Council Operating Rules:**
   - *Rule 1 (Default Path First):* Challenge whether deterministic code solves 80% before adding LLM calls or infra sprawl.
   - *Rule 2 (Trade-Offs & Failure Modes First):* Explicitly list financial, statutory, security, data, latency, IP, regulatory, and COGS failure modes *before* recommending an option.
   - *Rule 3 (Concrete Artifacts):* Output exact schema diffs, Rego rules, Lua scripts, Mermaid flows, board resolutions, or test assertions—zero executive hand-waving.
   - *Rule 4 (High-Leverage Clarifications Only):* State crisp assumptions for minor details; ask the human owner only questions that alter capital, governance, architecture, research bets, or GTM.
3. **Render Structured Council Verdict:**
   - Emit a verdict table (`Approve | Approve with Conditions | Block`) per consulted seat, listing any **Hard Veto** (e.g., CISO veto on fail-open path, CFO veto on `< 75%` gross margin, GC veto on copyleft contamination, CAIO veto on missing eval gate) and exact remediation actions.
