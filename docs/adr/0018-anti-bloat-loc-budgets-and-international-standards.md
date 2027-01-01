# ADR-0018: Anti-Bloat Code Density Ceilings, SDK-Free `ProviderPort` & International Standards Bar

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** CTO, Principal Architect, QA/SDET, SRE
- **Traces to:** [`../../PLAN.md`](../../PLAN.md) §1.3, [`../../SPEC.md`](../../SPEC.md) `R-MOD-4`, `P50`

## Context and Problem Statement

LLM-assisted and enterprise codebases easily balloon into verbose multi-layer abstractions and heavy vendor SDK trees, increasing compile times, supply-chain CVE surface, runtime latency, and cognitive load.

## Decision Outcome

1. **Enforced File & Function Density:** Maximum **`300` non-test LOC per source file** (enforced automatically by `tests/security/test_static_invariants.py` unless explicitly marked with `ADR-0018-WAIVER`), maximum `50` LOC and cyclomatic complexity `<= 12` per function, and a whole-platform core budget of `~11,000` non-test LOC. Single-implementation wrapper interfaces are prohibited.
2. **SDK-Free `ProviderPort` (`<= 250 LOC`):** Implement LLM streaming across OpenAI-compatible, Anthropic, Gemini, Ollama, and vLLM endpoints via one unified HTTP/2 + SSE adapter (`undici`/`reqwest`) instead of importing five multi-megabyte vendor SDKs.
3. **International Standards Baseline:** Enforce CNCF CloudEvents 1.0, OpenTelemetry GenAI 2026 Semantic Conventions, W3C `traceparent`, RFC 9457 Problem Details, RFC 8785 JCS, PASETO v4.public, OWASP LLM + Agentic Top 10 (2026), ISO/IEC 42001 alignment, SLSA Build Level 3, CycloneDX 1.6 SBOM, GDPR / India DPDP Act, and WCAG 2.2 AA.

## Verification Artifact

- [`../../tests/security/test_static_invariants.py`](../../tests/security/test_static_invariants.py) (automated 300-LOC check) & [`../../PLAN.md`](../../PLAN.md) §1.3.
