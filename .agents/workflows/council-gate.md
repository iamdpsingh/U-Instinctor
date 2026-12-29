# Workflow: Unified 20+ YOE Council Gate (RFCs, ADRs, Pricing & Phase Exits)

Use this workflow whenever a decision carries architectural, financial, legal/IP, security, AI safety, or GTM lock-in (`GOVERNANCE.md` §1–§2).

1. **Frame the Decision Artifact:**
   - Draft an ADR (`docs/adr/0000-template.md`) for technical/stack choices or an RFC (`docs/rfcs/0000-template.md`) for Constitution/cross-cutting changes.
2. **Convene Parallel Council Seats (`agents/council/*` + `.agents/roles/*`):**
   - **CTO + Principal FDE (`cto-fde-commander`):** Unit economics (`>= 75%` margin), build-vs-buy, vertical-slice simplicity, field/InfoSec unblocking, kill criteria.
   - **Executive & Board (`executive-board-governor`):** Runway, tier packaging discipline, SLA operability, statutory board resolution needs.
   - **Legal, Privacy & CISO (`legal-privacy-ciso-guardian`):** STRIDE/OWASP 2026, fail-closed posture, Apache-2.0 vs commercial IP boundary, DPDP/GDPR residency & `< 24h` crypto-shredding, vendor lock-in.
   - **Frontier Science & AI Safety (`frontier-ai-chief-scientist`):** Routing math, `ECE <= 0.03` calibration, `EVAL-1..5` gates, harm red lines (`RL-1..6`).
   - **GTM & Revenue (`gtm-revenue-architect`):** ICP wedge, 14-day Zero-Trust Pilot proof, PQA expansion, NDR impact.
3. **Synthesize Structured Verdict (`agents/schema/council_verdict.schema.json`):**
   - Any **Hard Veto** from CISO (security/isolation), CFO (`< 75%` gross margin), GC (IP/license contamination), or CAIO (red-line breach / unverified evals) **blocks approval** until resolved by concrete design changes.
4. **Record Permanently:**
   - Commit the signed-off ADR in `DECISIONS.md` (or RFC in `docs/rfcs/`) alongside the enforcing test/policy artifact.
