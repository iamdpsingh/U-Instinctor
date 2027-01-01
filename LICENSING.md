# LICENSING.md — Open-Core License Map

**Copyright © 2026 Dhruv Pratap Singh. All rights reserved except as granted below.**

U-Instinctor follows an **open-core** model (Constitution §1.4, ADR-0003).

## 1. Path-to-license map

| Path | License | Notes |
| :--- | :--- | :--- |
| `apps/edge-agent/`, `crates/*`, `schemas/`, `packs/dev-daemon/` (local mode) | **Apache-2.0** (root [`LICENSE`](./LICENSE)) | Inspectable edge daemon — builds enterprise trust (P39) |
| Documentation (`*.md`, `docs/`), `.agents/`, `agents/`, `.github/`, `scripts/`, `tests/contract/` | **Apache-2.0** | Reusable engineering harness |
| `infra/policies/`, `infra/sql/`, `packages/policy-engine/lua/` | **Apache-2.0** | Reference security artifacts |
| `apps/control-plane/`, `apps/console-web/`, `packages/ai-router/` (multi-provider, semantic cache), `packs/self-healing-ops/`, `packs/zero-prompt-router/` (cloud features), `infra/terraform/` | **U-Instinctor Commercial License** (proprietary) | Each directory MUST contain a `LICENSE` file with the commercial notice below when created |

Unless a directory contains its own `LICENSE`, the root Apache-2.0 license applies.

## 2. Commercial notice (place verbatim in commercial directories)

```text
U-Instinctor Commercial License
Copyright (c) 2026 Dhruv Pratap Singh. All rights reserved.

This software and associated files are proprietary and confidential.
No license is granted to use, copy, modify, distribute, sublicense, or
create derivative works except under a separate written agreement with
the copyright holder. Unauthorized use is prohibited.
```

## 3. Rules

1. **Do not publish** this repository while commercial code is present. Split per ADR-0003 first.
2. Contributions require DCO sign-off and acceptance of the Contributor License Agreement (see `CONTRIBUTING.md`).
3. Third-party code must be license-compatible: allowed = Apache-2.0, MIT, BSD-2/3, ISC, MPL-2.0 (file-level), Unicode, Zlib. **Forbidden without GC approval:** GPL/AGPL/LGPL, SSPL, BUSL, Commons Clause, "non-commercial" licenses. Enforced by `security.yml` (license scan).
4. Model weights and datasets carry their own licenses; record them in `docs/ai/model-inventory.md` before use.
5. Trademarks: "U-Instinctor" name and logo are not licensed under Apache-2.0 (Apache-2.0 §6). Clearance pending (STATUS uncertainty ledger).
