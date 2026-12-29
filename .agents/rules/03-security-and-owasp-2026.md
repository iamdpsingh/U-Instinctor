# Rule 03 — Security, Sandboxing & OWASP 2026 Compliance

Derived from installed `security-review` skill, Constitution §8, and `docs/security/threat-model.md`.

1. **Synchronous Edge Redaction First:** No payload enters WAL, NATS, Redis, `pgvector`, logs, or any LLM unless `redaction_state.status` is `verified_clean` or `redacted` with a valid SHA-256 `scanner_digest`.
2. **Prompt-Injection Defense (OWASP LLM01/ASI01):** Wrap all `untrusted_external` content in per-request 128-bit cryptographic `<untrusted_data nonce="...">` tags. Propagate `tainted: true` in runtime memory on derived outputs. Tainted outputs are blocked by OPA from invoking non-allowlisted endpoints.
3. **Zero Shell Interpolation (OWASP LLM10/ASI05):** Never pass model outputs into `sh -c`, `Command::new("sh")`, `child_process.exec`, or raw SQL strings. Parse strictly with Zod / JSON Schema and invoke typed `ToolPort` adapters with argument arrays.
4. **Credential-Broker Law (OWASP ASI03):** Workers and sandboxes hold **zero** API keys or cloud credentials in env vars or RAM. All authenticated external calls route through the Credential-Injection Proxy.
5. **Sandbox Isolation:** Untrusted builds and Shadow Patch checks run inside Firecracker/gVisor (cloud) or detached OS-temp Git worktree + OS sandbox (edge) with read-only rootfs, `cpu=2`, `mem=2GiB`, `pids=128`, `timeout=30s`, and `network_egress: deny_all`.
6. **Reversibility Law:** Persist a verified `rollback_handle` to WAL before evaluating or executing any T1, T2, or T3 mutation.
