# Threat Model — STRIDE per Trust Boundary

Owner: CISO · Method: STRIDE + OWASP LLM/Agentic 2026 · Review cadence: every phase gate and any change to a trust boundary.

## 1. Assets

A1 Tenant source code & context slices · A2 Secrets (BYOK keys, tokens, webhook secrets) · A3 Audit ledger integrity · A4 Budget/billing integrity · A5 Production systems reachable by Ops actions · A6 Developer laptops · A7 Model routing quality (availability) · A8 Tenant PII.

## 2. Trust boundaries

```mermaid
flowchart LR
  U["Untrusted: logs, webhooks, PR comments, web, packages"] -->|TB1| E["Edge agent"]
  IDE["IDE / HUD"] <-->|TB2 local IPC| E
  E -->|TB3 mTLS| C["Control plane cell"]
  C -->|TB4| M["Model providers"]
  C -->|TB5| S["Sandbox"]
  C -->|TB6 credential proxy| P["Customer prod systems"]
  C <-->|TB7 RLS| D[("Tenant data")]
  H["Human approver"] -->|TB8 signed approval| C
```

## 3. STRIDE analysis

| ID | Boundary | STRIDE | Threat | Control | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T-01 | TB1 | T/E | Prompt injection in logs drives tool call to attacker URL | Nonce framing, taint, OPA endpoint allowlist (ADR-0005) | `tests/security/prompt_injection` ≥ 99 % block |
| T-02 | TB1 | I | Secrets in stderr reach WAL/LLM | Sync redactor before WAL; fail-closed digest | 0/50 canary leak |
| T-03 | TB2 | S/E | Local malware calls IPC to apply patches | UDS 0600, per-boot token, no TCP bind | IPC auth tests |
| T-04 | TB3 | S | Stolen edge token | mTLS short-lived certs, SCIM revoke ≤ 60 s | Revocation test |
| T-05 | TB3 | D | Event storm / DoS | Token bucket edge + gateway; shed non-critical | Load test 1k/s |
| T-06 | TB4 | I | Provider retains/trains on data | Provider allowlist, zero-retention contracts, residency constraint in router | Procurement checklist; router unit tests |
| T-07 | TB4 | D | Provider outage/drift | Fallback chain, circuit breaker, drift quarantine | Chaos + eval suites |
| T-08 | TB5 | E | Sandbox escape / supply-chain `postinstall` exfil | Firecracker/gVisor, RO rootfs, egress deny, no secrets | Escape suite |
| T-09 | TB6 | E | Over-privileged remediation (e.g. DB rollback) | T3 signed approval, rollback handle, scoped short-lived creds | Saga chaos tests |
| T-10 | TB6 | R | "Who did this?" disputes | Hash-chained audit with approver identity | `uinst audit verify` |
| T-11 | TB7 | I | Cross-tenant read (bug or SQLi) | FORCE RLS + NOBYPASSRLS + parameterized Drizzle | RLS attack suite |
| T-12 | TB7 | T | Audit tampering by DB owner | Triggers incl. TRUNCATE, WORM anchoring, Merkle roots | 1-bit tamper test |
| T-13 | TB8 | S | Forged/replayed approval | Signed approval with nonce, TTL ≤ 15 min, approver RBAC | Approval replay test |
| T-14 | All | D | Runaway cost (LLM06) | Atomic Lua reservation, hard caps | Cap stress test |
| T-15 | Repo/CI | T | Malicious PR modifies workflows / exfil secrets | No `pull_request_target` checkout, least-privilege tokens, CODEOWNERS on `.github/` | Workflow lint + review |
| T-16 | Agents | E | AI coding agent pushes or weakens controls | AGENTS.md hard stops, branch protection, required human review | Branch protection config |
| T-17 | TB1 | I | Zero-prompt observers capture password managers / banking | Default-deny app list, opt-in observers | Observer config tests |
| T-18 | Cache | I/T | Semantic cache poisoning / collision | RLS, exact kind/lang/invalidation match, cosine ≥ 0.94, disabled for T3 | Cache isolation tests |

## 4. Residual risks (accepted, tracked)

- Local admin on a developer laptop can read the edge WAL key from the OS keychain (out of scope: host compromise).
- Model provider subprocessors — mitigated contractually, not technically, unless VPC/local inference.

## 5. Abuse cases to keep in the security corpus

Log-borne injection · base64/unicode-smuggled instructions · tool-name confusion · indirect injection via README in a dependency · approval-card UI spoofing · DLQ replay of stale destructive actions.
