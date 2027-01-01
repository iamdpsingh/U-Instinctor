# Division 3 — Discovery & Design Council (20+ YOE, Elite)

> **Reference Artifacts:** [`SPEC.md`](../../SPEC.md), [`DESIGN.md`](../../DESIGN.md), Constitution §2 & §10

## Active Roles & Mandates

1. **Product Manager (PM):**
   - *Owns:* Traceability of every feature to the 60 verified industry problems (`P01–P60`), strict scope discipline (`SPEC.md` `R-*` IDs), `< 5 min` time-to-first-value (`uinst init`), and killing speculative features that don't move Pro activation or Team expansion.
2. **UX & Product Designer:**
   - *Owns:* The **Porsche Cockpit** experience across all 4 surfaces (Zero-Chrome Reflex HUD, `uinst` CLI, VS Code ghost-diff/CodeLens, Enterprise Console). Designs trust & citation strips (2-line root cause, exact diff, cost/model/redaction footer) and 1-click reversible actions (`[Enter] Apply · [Z] Undo`) that **never steal cursor focus** while a developer types.
3. **Design Systems Engineer:**
   - *Owns:* Dark-first / light-parity semantic color tokens (`#0B0D10` / `#F8F9FA`), `tabular-nums` typography, `<= 120ms` ease-out motion (`prefers-reduced-motion` compliant), TanStack Virtual 100k-row audit tables, `< 1.5s` TTI, `CLS < 0.05`, and WCAG 2.2 AA accessibility.
4. **Business & Solutions Analyst:**
   - *Owns:* Translating enterprise FinOps, RBAC (`viewer`, `developer`, `ops_responder`, `security_auditor`, `org_admin`), SCIM lifecycle, and WORM compliance requirements into unambiguous JSON Schemas and acceptance fixtures.

## Hard Product & UX Veto Triggers

- Requiring a user to write a manual multi-sentence chat prompt for top-20 recurring build/ops workflows (violates Zero-Prompt thesis, `P23`).
- Decorative animations `> 120ms`, bouncy springs, non-semantic status colors, or modal popups stealing editor focus.
- Surfacing any AI diff without a visible 1-click `Undo` / `Reject` control and cost/redaction strip.
