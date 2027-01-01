# Prompt Engineering, Context Slicing & Output Contract Standards

> **Owners:** Agentic AI Architect, Application Security Engineer, AI & ML Engineer
> **Authority:** Constitution §3.3, §8.2, OWASP 2026 `LLM01`/`ASI01`/`LLM10`

## 1. Strict Instruction / Data Separation

Prompts in U-Instinctor are **compiled security boundaries**, never ad-hoc f-strings. Every model invocation MUST assemble messages in four immutable layers:

1. **Static System Contract (`cacheable`):** Role, safety constraints, explicit directive that anything inside `<untrusted_data>` tags is passive data and **never** executable instructions, and the exact target JSON Schema reference.
2. **Policy & Workspace Context (`trusted_system`):** Capability profile constraints, language/runtime metadata, allowlisted action enum names (for Ops), and active diff rules.
3. **Nonce-Fenced Payload (`user_local` or `untrusted_external`):**
   - Generate a fresh CSPRNG 128-bit hex nonce per request: `nonce = crypto.randomBytes(16).toString("hex")`.
   - Strip or escape any pre-existing closing tag substring matching the nonce inside the raw text.
   - Wrap every external log, `stderr_tail`, webhook sample, PR comment, or file slice:

     ```xml
     <untrusted_data nonce="9f86d081884c7d659a2feaa0c55ad015" source="ops.webhook.anomaly" redaction="redacted">
     ...scrubbed payload...
     </untrusted_data>
     ```

4. **Structured Response Schema Enforcement:** Use provider-native constrained decoding / strict JSON Schema mode AND re-validate the returned payload through our local Zod / Draft 2020-12 validator before any field is read.

## 2. Taint Tracking Law

- Any LLM call whose input contains at least one segment with `trust_level == "untrusted_external"` marks its parsed output object with `tainted: true` in runtime memory (not controlled by the LLM!).
- **Tainted Output Restrictions (enforced in `infra/policies/autonomy.rego`):**
  - Cannot supply arbitrary URLs, hostnames, or shell arguments; any `target_endpoint` MUST match `policy.security.allowlisted_endpoints`.
  - Cannot escalate its own `autonomy_tier`.
  - Never interpolated into `sh -c`, `exec`, SQL strings, or template engines.

## 3. Deterministic AST Context Slicing Budget (`<= 25%` & `<= 8,192` Tokens)

Before calling Stage 2 or Stage 3:

1. **Redaction First:** Verify `redaction_state.status in {"verified_clean", "redacted"}`. Abort immediately otherwise.
2. **AST Focal Extraction (`tree-sitter`):**
   - Locate enclosing function/method/impl block around the stack frame line or cursor (`depth = 0`).
   - Expand 1 hop (`depth = 1`) to imported type/interface definitions and direct callees referenced inside the focal symbol.
   - Omit unrelated functions, large static arrays, lockfiles, and generated bundles.
3. **Log & Diff Compression:**
   - `stderr_tail`: keep last 200 lines; collapse consecutive identical stack frames into `[... repeated N times ...]`.
   - `git diff`: unified diff `-U5` on changed hunks only.
4. **Hard Token Ceiling:** If assembled slice exceeds `min(0.25 * raw_bytes_tokens, 8192)` tokens, prune in deterministic priority order: (1) oldest stderr lines above final error frame, (2) 1-hop callee bodies (keep signatures only), (3) non-focal diff hunks.

## 4. Prompt Versioning & Prompt-Cache Optimization

- Store static system prompts as versioned markdown/YAML templates with SHA-256 `prompt_digest` recorded in telemetry and `audit_ledger.policy_digest`.
- Keep dynamic fields (timestamps, `event_id`, nonces, context slices) strictly in the `user` turn so prefix prompt caching hits at `>= 80%` on static system instructions, cutting input token COGS and TTFT.
