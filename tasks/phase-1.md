# Phase 1 Ticket Queue (`T1.1` → `T1.8`) — Local-First Rust Core & Standalone `uinst` Binary

> **Master Plan:** [`../PLAN.md`](../PLAN.md) · **ADRs:** `ADR-0016` (Local-First Zero-Docker), `ADR-0017` (`napi-rs` Write-Once Rust Core), `ADR-0018` (Anti-Bloat LOC Ceilings)
> **Phase 1 Exit Gate:** Standalone `< 20 MB` `uinst` binary runs 100% offline/BYOK with **zero Docker containers**, `< 35 MB` idle RAM, redaction p95 `< 5 ms` (`0/50+` canary leaks), embedded Rego v1 `< 1 ms`, SQLCipher WAL survives `SIGKILL`, and `@uinst/native-core` loads cleanly in Node 22.

---

## `T1.1` — Polyglot Monorepo, `napi-rs` Native Bridge & Anti-Bloat Lint Gate

- **Boundary:** Root workspace (`Cargo.toml`, `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `crates/native-bridge/`)
- **Max Non-Test LOC:** `<= 250 LOC`
- **Traces:** `P09`, `P40`, `ADR-0017`, `ADR-0018`
- **Deliverables:**
  1. Cargo workspace (`edition = "2021"`, `rust-version = "1.82"`, `#![forbid(unsafe_code)]` on pure-Rust crates, LTO + strip release profile for `< 20 MB` binary).
  2. `pnpm` + `Turborepo` workspace (`strict: true`, `noUncheckedIndexedAccess: true`, Node 22 LTS) + `crates/native-bridge` (`napi-rs` v2) exporting `@uinst/native-core` to TypeScript.
  3. Density linter in `scripts/verify_all.sh` failing any source file `> 300 LOC` without an explicit ADR waiver comment.
- **Verification:** `cargo check --workspace && pnpm turbo run build lint test && ./scripts/verify_all.sh`

## `T1.2` — Schema-First Codegen (`schemas/` → Rust `serde` + TypeScript `Zod`)

- **Boundary:** `scripts/codegen_schemas.sh`, `crates/core-types/`, `packages/core-contracts/`
- **Max Non-Test LOC:** `<= 200 LOC` (generator script; generated files marked read-only header)
- **Traces:** `R-CORE-1`, `P07`, `P48`, `P54`
- **Deliverables:**
  1. Deterministic generator compiling the 6 Draft 2020-12 JSON Schemas in `schemas/` into `crates/core-types` and `packages/core-contracts`.
  2. Round-trip property test + `git diff --exit-code` drift check in CI.
- **Verification:** `./scripts/codegen_schemas.sh && git diff --exit-code && cargo test -p core-types && pnpm --filter @uinst/core-contracts test`

## `T1.3` — Sub-5ms Fail-Closed Edge Redactor (`crates/edge-redactor`)

- **Boundary:** `crates/edge-redactor/` (+ `@uinst/native-core` binding)
- **Max Non-Test LOC:** `<= 450 LOC`
- **Traces:** `R-RED-1..4`, `P08`, `P24`, OWASP `LLM02`/`LLM08`
- **Deliverables:**
  1. Single-pass `aho-corasick` prefix pre-filter + compiled regex set (AWS `AKIA*`, GCP service JSON, JWT, Bearer/OAuth, PEM keys, Postgres/Mongo/Redis URIs, GitHub/Stripe/Slack/LLM API keys).
  2. Contextual Shannon entropy detector (`H >= 4.5` bits/char, `len >= 20`) + PII detectors (email, E.164 phone, SSN, India Aadhaar/PAN, Luhn card check, configurable internal IPs).
  3. Deterministic session-scoped placeholders (`<REDACTED_AWS_KEY_1>`), SHA-256 `scanner_digest`, and fail-closed `RedactionState` gate.
  4. Criterion benchmark (`p95 < 5 ms` on 16 KiB) + 50+ canary corpus test (`0` leaks).
- **Verification:** `cargo test -p edge-redactor`

## `T1.4` — RFC 8785 JCS Cryptographic Audit Chain (`crates/audit-chain`)

- **Boundary:** `crates/audit-chain/` (+ `@uinst/native-core` binding)
- **Max Non-Test LOC:** `<= 250 LOC`
- **Traces:** `R-AUD-1`, `P19`, `P49`, `ADR-0007`
- **Deliverables:**
  1. RFC 8785 JSON Canonicalization Scheme (JCS) serializer + `SHA256(prev_hash || JCS(entry \ entry_hash))` linker (`genesis = 64*'0'`).
  2. `verify_chain()` detecting any 1-bit mutation, deleted row, or sequence gap + optional Ed25519 checkpoint signing (`ed25519-dalek`).
- **Verification:** `cargo test -p audit-chain`

## `T1.5` — Embedded Pure-Rust Rego v1 Policy Evaluator (`crates/policy-eval`)

- **Boundary:** `crates/policy-eval/` (+ `@uinst/native-core` binding)
- **Max Non-Test LOC:** `<= 300 LOC`
- **Traces:** `R-POL-1`, `P28`, `P41`, `ADR-0005`, `ADR-0016`, `ADR-0017`
- **Deliverables:**
  1. Embedded Rego v1 engine (`regorus` / OPA WASM) evaluating the exact `infra/policies/autonomy.rego` against `TenantPolicy` YAML in `< 150 µs` in-process (zero OPA container required in Local-First mode!).
  2. Parity test proving 100% identical outputs with `infra/policies/autonomy_test.rego` across all T0–T3, taint, cooldown, kill-switch, and multi-violation cases.
- **Verification:** `cargo test -p policy-eval`

## `T1.6` — Encrypted Local SQLCipher WAL, Lock-Free Cache & Budget Ledger (`crates/edge-wal`)

- **Boundary:** `crates/edge-wal/`
- **Max Non-Test LOC:** `<= 500 LOC`
- **Traces:** `R-CORE-2`, `R-CORE-5`, `R-CORE-6`, `P22`, `P53`
- **Deliverables:**
  1. `rusqlite` + SQLCipher (`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;`) rejecting any event with `redaction_state.status` not in `{"verified_clean", "redacted"}`.
  2. In-process `moka` lock-free exact cache (`< 50 µs`) + local atomic micro-USD daily/monthly spend cap table + mandatory pre-execution `rollback_handle` table.
  3. Transactional outbox table with monotonic sequence checkpointing + `ttl_seconds` expiry (`EXPIRED`) + subprocess `SIGKILL` crash-recovery test.
- **Verification:** `cargo test -p edge-wal`

## `T1.7` — `tree-sitter` Causal AST Context Slicer (`crates/ast-slicer`)

- **Boundary:** `crates/ast-slicer/` (+ `@uinst/native-core` binding)
- **Max Non-Test LOC:** `<= 450 LOC`
- **Traces:** `R-RTR-4`, `P20`, `P47`, Constitution §3.3
- **Deliverables:**
  1. Multi-language `tree-sitter` parser (Rust, TypeScript/JS, Python, Go) extracting the focal function/impl around an error line/cursor + 1-hop imported type definitions & direct callee signatures.
  2. Deterministic token-budget pruner guaranteeing output `<= 25%` of raw file/log bytes and `<= 8,192` tokens (`< 15 ms` p95), plus 200-line stack-frame-deduplicated `stderr` windowing.
- **Verification:** `cargo test -p ast-slicer`

## `T1.8` — Standalone Local-First `uinst` Binary & IPC Daemon (`apps/edge-agent`)

- **Boundary:** `apps/edge-agent/`
- **Max Non-Test LOC:** `<= 600 LOC`
- **Traces:** `P39`, `P40`, `P56`, `ADR-0016`, Constitution §5.7, §7, §10.1
- **Deliverables:**
  1. CLI commands (`uinst init`, `uinst status`, `uinst route`, `uinst shadow list|apply|undo`, `uinst audit verify`, `uinst cache flush`, `--json`) + hardware tier detector (`Tier L/M/H` OOM watchdog) + OS Keychain Credential Broker + `rustls-platform-verifier`.
  2. Local-First 3-stage router connecting Stage-1 deterministic gate → Stage-2 local Ollama/llama.cpp SLM → optional BYOK HTTPS provider.
  3. Local `axum` IPC server over UDS `~/.uinst/run/edge.sock` (`0600`) / Windows Named Pipe with per-boot 256-bit `X-UInst-Token` and SSE `/v1/stream/hud` (never binding `0.0.0.0`).
  4. Offline smoke test verifying full ingest → redact → policy → local route → hash-chained audit with **network unplugged and Docker stopped**.
- **Verification:** `cargo test -p edge-agent && ./scripts/verify_all.sh`
