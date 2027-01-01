# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added

- **Phase 2 Complete (`T2.1–T2.6` — Milestone M2 / Sellable Local Pro Tier):** Cross-OS terminal/file/Git observer crate (`crates/edge-observers`), detached Git worktree & OS-native zero-egress sandbox runner (`packages/sandbox-runner`), 13-state Dev Daemon Shadow Patch engine with `R-DEV-5` Immutable Test Guard & byte-exact Undo (`packs/dev-daemon`), Zero-Prompt Context Slicer & privacy firewall (`packs/zero-prompt-router`), VS Code extension + Zero-Chrome Porsche Reflex HUD (`apps/vscode-extension`), and 300-case stratified `golden_v1.jsonl` + 500-case NLL temperature-scaling calibration (`ECE = 0.0113 <= 0.03`) verifying `EVAL-1..5`.
- **Phase 1 Complete (`T1.1–T1.8` — Milestone M1 / Tag `v0.1.0-m1`):** Zero-Docker Local-First **`12 MB`** `uinst` static Rust binary (`apps/edge-agent`), shared `napi-rs` `@uinst/native-core` bridge (`crates/native-bridge`), schema-first Rust/TS codegen (`crates/core-types`, `packages/core-contracts`), 55-canary `crates/edge-redactor`, RFC 8785 JCS `crates/audit-chain`, embedded pure-Rust Rego v1 `crates/policy-eval`, AEAD-encrypted `crates/edge-wal` + `moka` cache, and 4-language `tree-sitter` `crates/ast-slicer`.
- Master end-to-end 6-phase build plan (`PLAN.md`) and full ticket specs (`tasks/README.md`, `tasks/phase-1.md` through `tasks/phase-6.md`, `T1.1`–`T6.5`) covering Local-First standalone (zero-Docker `< 20 MB` `uinst`), Hybrid VPC Leafnode sync, and Multi-Tenant Cloud Regional Cells (`ADR-0016`), shared `napi-rs` Rust core + embedded Rego v1 (`ADR-0017`), and anti-bloat `<= 300 LOC/file` density & international standards (`ADR-0018`).
- Project constitution (`master_blueprint_U-Instinctor.md`) and Apache-2.0 license (© 2026 Dhruv Pratap Singh) with open-core license map.
- Governance and operating docs: README, PROJECT_CONTEXT, SPEC, CONSTRAINTS, FLOW, DECISIONS (ADR-0001…0015), STATUS, SECURITY, CONTRIBUTING, GOVERNANCE, CODE_OF_CONDUCT (human + AI agent conduct), DESIGN.
- AI agent harness: AGENTS.md (canonical), CLAUDE.md, GEMINI.md, Cursor/Copilot/Windsurf pointers, `.agents/` (rules, skills, workflows, council roles), `.antigravity/` (rules + MCP intent).
- Portable multi-agent library `agents/` with JSON Schemas, registry, engineering and runtime agent manifests, prompts, golden evals.
- Schema-first contracts: CloudEvents v1 envelope, three pack payloads, audit entry v1 (additive fields per ADR-0007), tenant policy v1; golden fixtures and contract tests.
- Infra: FORCE RLS DDL (hardened), OPA autonomy policy (deny-precedence) with tests, Redis budget reserve/release Lua, starter tenant policy, loopback-only dev compose.
- CI/CD: ci, security, codeql, docs, agents, policy, evals, pr-hygiene, ai-review, release workflows; Dependabot; CODEOWNERS; PR/issue templates.
- Docs: system design & capacity model, API guidelines, STRIDE threat model, OWASP 2026 control map, AI system card, eval spec, model inventory, prompt standards, GTM & unit economics, incident runbook, RFC/ADR templates, blueprint errata, Phase-1 ticket specs.
