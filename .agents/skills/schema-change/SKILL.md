---
name: schema-change
description: Evolve or add cross-boundary JSON Schema Draft 2020-12 contracts in schemas/, validate v1 backward compatibility with golden fixtures, and regenerate TypeScript/Rust bindings.
---

# Skill: Schema-First Contract Evolution

## When to Use

Invoke before modifying any event payload, audit entry, policy config, or cross-service type across Rust (`crates/`, `apps/edge-agent`) and TypeScript (`packages/`, `packs/`, `apps/`).

## Procedure

1. **Check Backward-Compatibility Law (`CONSTRAINTS.md` §C6):**
   - Within `v1`, **only additive, optional properties with safe defaults** are permitted.
   - Renaming, deleting, tightening enums/bounds, or adding new `required` keys is a **breaking change** requiring a new `.v2.schema.json` file, an ADR in `DECISIONS.md`, and a dual-read migration window.
2. **Author JSON Schema Draft 2020-12 in `schemas/`:**
   - Keep `"$schema": "https://json-schema.org/draft/2020-12/schema"` and `"additionalProperties": false` on top-level objects and nested envelopes.
   - Ensure the 4-tuple tenancy (`tenant_id`, `org_id`, `workspace_id`, `environment`) and `redaction_state` invariants remain intact.
3. **Add Golden Fixtures & Contract Assertions:**
   - Add at least one valid fixture and one negative/rejection fixture under `tests/contract/fixtures/`.
   - Verify all pre-existing `v1` golden fixtures pass **unchanged** (zero regression).
4. **Run Contract Test & Codegen:**
   - Run `python3 tests/contract/test_schemas.py`.
   - Once `scripts/codegen_schemas.sh` is active (`T1.2`), regenerate `packages/core-contracts` and Rust structs; never hand-edit generated files.
5. **Run Full Gate:** `./scripts/verify_all.sh`.
