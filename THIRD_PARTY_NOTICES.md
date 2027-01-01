# Third-Party Notices & Attributions

U-Instinctor incorporates or adapts standards and specifications under permissive terms:

1. **Contributor Covenant Code of Conduct v2.1** (`CODE_OF_CONDUCT.md` Part A)
   - Source: <https://www.contributor-covenant.org/version/2/1/code_of_conduct/>
   - License: Creative Commons Attribution 4.0 International (CC BY 4.0).
2. **CNCF CloudEvents v1.0 Specification Alignment** (`schemas/events/instinct_event.v1.schema.json`)
   - Source: <https://cloudevents.io/> — Apache License 2.0.
3. **OpenTelemetry GenAI Semantic Conventions** (referenced in `SPEC.md` & `docs/architecture/`)
   - Source: <https://github.com/open-telemetry/semantic-conventions-genai> — Apache License 2.0.

All runtime dependencies added in Phases 1–6 are audited automatically in `.github/workflows/security.yml` against the permissive license allowlist in [`LICENSING.md`](./LICENSING.md) §3 (`Apache-2.0`, `MIT`, `BSD-2/3-Clause`, `ISC`, `MPL-2.0` unmodified file-level, `Unicode-3.0`, `Zlib`), and machine-readable CycloneDX 1.6 SBOMs are emitted on every tagged release (`.github/workflows/release.yml`).
