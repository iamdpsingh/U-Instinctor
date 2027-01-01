# ADR-0006: Redis Cluster Hash-Tagged Atomic Budget Reservation & Post-Flight Release Lua

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** System Design Engineer, CFO, SRE
- **Traces to:** Constitution §1.8, §5.5, Errata `E4`–`E5`, `P22`, OWASP `LLM06`

## Context and Problem Statement

Constitution §5.5 used keys `budget:ws:<tenant_id>:<workspace_id>:<day>` and `budget:tenant:<tenant_id>:<month>`. In Redis Cluster, those two keys hash to different CRC16 slots, causing multi-key `EVAL` calls to fail with `CROSSSLOT Keys in request don't hash to the same slot`. Furthermore, `ARGV` lacked integer/negative validation, `EXPIRE` only ran when `ws_used == 0`, and no post-flight refund script existed.

## Decision Drivers

- Protect `>= 75%` SaaS gross margin with zero race-condition overruns under 100-way concurrency.
- Seamless scaling from single-node Redis 7 to multi-shard Redis Cluster.

## Considered Options

1. Two separate non-atomic Redis round-trips from Node.js.
2. **Co-locate all per-tenant keys in one Redis Cluster slot via `{<tenant_id>}` hash tags (`t:{<tenant_id>}:budget:ws:...` and `t:{<tenant_id>}:budget:tenant:...`), harden `reserve_budget.lua` with strict integer & `TTL < 0` checks, and add `release_budget.lua` clamped at `0`.**

## Decision Outcome

Chosen option: **Option 2**. General cache keys likewise adopt `t:{<tenant_id>}:w:<workspace_id>:e:<env>:*`.

## Verification Artifact

- [`../../packages/policy-engine/lua/reserve_budget.lua`](../../packages/policy-engine/lua/reserve_budget.lua) & [`../../packages/policy-engine/lua/release_budget.lua`](../../packages/policy-engine/lua/release_budget.lua).
