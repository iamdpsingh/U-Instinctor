# ADR-0000: <Short Noun-Phrase Decision Title>

- **Status:** `Proposed | Accepted | Superseded by ADR-XXXX | Deprecated`
- **Date:** `YYYY-MM-DD`
- **Deciders:** <Council Roles / Names>
- **Traces to:** `Constitution §X.Y`, `Pxx`, `R-XXX-n`

## Context and Problem Statement

What architectural, security, operational, legal, or FinOps force requires a binding decision? State exact failure modes if left ambiguous.

## Decision Drivers

- Driver 1 (e.g., strict multi-tenant isolation / fail-closed security)
- Driver 2 (e.g., p95 latency SLO `< 50ms` / gross margin `>= 75%`)
- Driver 3 (e.g., cross-OS developer ergonomics / zero extra DB sprawl)

## Considered Options

1. **Option 1:** <Summary>
2. **Option 2:** <Summary>
3. **Option 3:** <Summary>

## Decision Outcome

Chosen option: **Option X**, because <concrete technical & commercial justification>.

### Positive Consequences

- ...

### Negative Consequences / Trade-Offs & Revisit Triggers

- Trade-off: ...
- Revisit when: <quantitative threshold, e.g., `> 20M vectors/cell` or `p99 > 10ms`>.

## Verification Artifact

Link the exact schema, SQL migration, Rego test, CI workflow, or benchmark proving enforcement.
