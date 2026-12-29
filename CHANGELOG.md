# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added
- Project constitution (`master_blueprint_U-Instinctor.md`) and Apache-2.0 license (© 2026 Dhruv Pratap Singh) with open-core license map.
- Governance and operating docs: README, PROJECT_CONTEXT, SPEC, CONSTRAINTS, FLOW, DECISIONS (ADR-0001…0015), STATUS, SECURITY, CONTRIBUTING, GOVERNANCE, CODE_OF_CONDUCT (human + AI agent conduct), DESIGN.
- AI agent harness: AGENTS.md (canonical), CLAUDE.md, GEMINI.md, Cursor/Copilot/Windsurf pointers, `.agents/` (rules, skills, workflows, council roles), `.antigravity/` (rules + MCP intent).
- Portable multi-agent library `agents/` with JSON Schemas, registry, engineering and runtime agent manifests, prompts, golden evals.
- Schema-first contracts: CloudEvents v1 envelope, three pack payloads, audit entry v1 (additive fields per ADR-0007), tenant policy v1; golden fixtures and contract tests.
- Infra: FORCE RLS DDL (hardened), OPA autonomy policy (deny-precedence) with tests, Redis budget reserve/release Lua, starter tenant policy, loopback-only dev compose.
- CI/CD: ci, security, codeql, docs, agents, policy, evals, pr-hygiene, ai-review, release workflows; Dependabot; CODEOWNERS; PR/issue templates.
- Docs: system design & capacity model, API guidelines, STRIDE threat model, OWASP 2026 control map, AI system card, eval spec, model inventory, prompt standards, GTM & unit economics, incident runbook, RFC/ADR templates, blueprint errata, Phase-1 ticket specs.
