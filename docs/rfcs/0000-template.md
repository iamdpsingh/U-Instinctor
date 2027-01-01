# RFC-0000: <Concise Imperative Title>

- **RFC ID:** `0000`
- **Status:** `Draft | In Council Review | Approved | Rejected | Superseded`
- **Author(s):** <Name / Role>
- **Created:** `YYYY-MM-DD`
- **Affects Constitution Sections:** `§X.Y`
- **Traces to Problem IDs / SPEC Requirements:** `Pxx`, `R-XXX-n`

## 1. Executive Summary & ROI Justification (CTO / CFO)

State the problem, proposed change, expected impact on unit economics (`>= 75%` gross margin invariant), and why existing mechanisms are insufficient.

## 2. Simplest Vertical Slice & Alternatives Considered (Principal FDE / Karpathy Rule)

- **Proposed Minimal Design:** Deterministic path first; bounded AI only where justified.
- **Alternative A (Do Nothing):**
- **Alternative B:**

## 3. Detailed Technical Design (System Design / Principal Architect / Data Eng)

Include exact JSON Schema diffs (additive v1 vs v2), data-flow / Mermaid diagrams, tenancy 4-tuple propagation, latency budget impact, CAP/PACELC behavior under partition, and `rollback_handle` contract.

## 4. Security, Privacy, Licensing & AI Safety Assessment

- **STRIDE / OWASP 2026 Impact (CISO / AppSec):**
- **Data Residency & Crypto-Shredding (CPO):**
- **Open-Core vs Commercial License Boundary (GC):**
- **Eval & Calibration Gate Impact (CAIO / Safety & Evals):**

## 5. Verification, Rollout & Kill Criteria

- **Contract / Security / Chaos / Eval Tests Added:**
- **Canary Rollout Plan (5% → 100%):**
- **Explicit Kill / Rollback Trigger:**

## 6. Council Sign-Off Table (Per `GOVERNANCE.md` §1)

| Role | Reviewer | Verdict (`Approve / Block / N/A`) | Notes & Conditions |
| :--- | :--- | :---: | :--- |
| **CTO (Accountable)** | | | |
| **Principal FDE** | | | |
| **CISO** | | | |
| **CFO (Margin/Spend)** | | | |
| **GC / CPO (License/Privacy)** | | | |
| **CAIO / Safety & Evals** | | | |
| **System Design Engineer** | | | |
