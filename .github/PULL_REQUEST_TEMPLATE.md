## Summary & Traceability

- **Ticket / ADR / RFC ID:** `T1.x` (or `ADR-XXXX` / `RFC-XXXX`)
- **Problem IDs Addressed (`P01–P60`):** `Pxx`
- **SPEC Requirement IDs (`R-*`):** `R-XXX-n`
- **Single Domain Boundary Modified:** `schemas | crates/<name> | packages/<name> | packs/<name> | apps/<name> | infra | agents | docs`
- **Authoring Mode:** `Human | AI-Assisted (specify agent/model)`

## Pre-Merge Invariant Checklist (`AGENTS.md` / `CONSTRAINTS.md`)

- [ ] **Single Boundary & Karpathy Surgical Scope:** Every changed line traces directly to the ticket; zero unrelated refactors or hand-edited codegen files.
- [ ] **Schema-First & Additive v1:** Any cross-boundary payload update landed in `schemas/` first with passing `tests/contract/test_schemas.py`.
- [ ] **4-Tuple Tenancy:** `(tenant_id, org_id, workspace_id, environment)` enforced on all DB queries (`FORCE RLS`), Redis keys (`t:{<tenant_id>}:...`), NATS subjects, and OTel spans.
- [ ] **Fail-Closed & Reversible:** Errors emit `policy.blocked`; `rollback_handle` persisted to WAL prior to any T1–T3 mutation; zero secrets in worker env/RAM; zero hardcoded vendor model IDs.
- [ ] **Live Docs Updated:** `STATUS.md` ticket state and `CHANGELOG.md` `[Unreleased]` updated in this PR.

## Verification Evidence (`./scripts/verify_all.sh`)

```text
<Paste ./scripts/verify_all.sh summary output here>
```

## Council Risk & Rollback Plan

- **Primary Failure Modes Considered (Security / FinOps `>= 75%` Margin / Latency / Residency):**
- **Rollback Handle / Revert Command:**
