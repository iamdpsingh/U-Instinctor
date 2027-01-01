# CONTRIBUTING.md

Thank you for contributing to U-Instinctor. Humans and AI agents follow the same process; agents additionally follow [AGENTS.md](./AGENTS.md).

## 1. Before you start

1. Read `PROJECT_CONTEXT.md`, `CONSTRAINTS.md`, and the ticket in `tasks/`.
2. Claim the ticket by setting its `STATUS.md` row to 🔵 in your PR.
3. Large or cross-cutting changes need an RFC (`docs/rfcs/0000-template.md`) **before** code.

## 2. Branching (trunk-based, ADR-0011)

- `main` is always releasable and protected.
- Branch name: `<type>/<ticket>-<slug>` — e.g. `feat/T1.3-edge-redactor`, `fix/T1.6-budget-ttl`, `docs/adr-0016-otel`.
- Keep branches < 3 days; rebase on `main`, never merge `main` into your branch.

## 3. Commits

- [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): subject` — types: `feat fix docs refactor test ci chore perf build revert security`.
- Scope = domain boundary (`edge-redactor`, `policy-engine`, `schemas`, `infra`, `agents`, `ci`, `docs`).
- **DCO required:** `git commit -s` adds `Signed-off-by: Name <email>`.
- One logical change per commit; no WIP commits on PR branches at review time.

## 4. Pull requests

- **One ticket, one domain boundary** (schema codegen excepted).
- Title = Conventional Commit. Body = completed `.github/PULL_REQUEST_TEMPLATE.md`.
- Size target: < 400 changed lines excluding generated code and fixtures.
- Must include tests (unit + contract; security tests if touching redaction/auth/RLS/sandbox/prompts/policy).
- Update `STATUS.md`, `CHANGELOG.md`, and ADRs as applicable.

### Required checks (branch protection on `main`)

| Check | Workflow |
| :--- | :--- |
| `verify` (docs, agents, schemas, policies, code suites) | `ci.yml` |
| `secrets`, `deps-and-licenses`, `trivy-fs` | `security.yml` |
| `analyze` | `codeql.yml` |
| `opa-test` | `policy.yml` |
| `validate-agents` | `agents.yml` |
| `markdown`, `links` | `docs.yml` |
| `title`, `traceability` | `pr-hygiene.yml` |

Review: ≥ 1 CODEOWNER approval; **2** for security-critical paths (`crates/edge-redactor`, `packages/policy-engine`, `infra/sql`, `infra/policies`, `.github/workflows`). AI review comments (`ai-review.yml`) are advisory, never a substitute for human approval.

Merge: squash merge only; the squash title is the PR title.

## 5. Development setup

```bash
./scripts/verify_all.sh                              # repository gate
docker compose -f docker-compose.dev.yml up -d       # local infra (loopback only)
pip install pyyaml jsonschema                        # validators (if missing)
```

Toolchains (as tickets land): Rust 1.82+ (`rustup`), Node 22 LTS + `pnpm` (via `corepack enable`), OPA ≥ 1.0.

## 6. Contributor License Agreement

Because U-Instinctor is open-core (ADR-0003), external contributors must accept the CLA (granting the copyright holder, Dhruv Pratap Singh, a perpetual license to relicense contributions) before merge. A CLA bot will be enabled before the repository goes public. Until then, only the owner and invited collaborators contribute.

## 7. Reporting bugs & security issues

- Bugs/features: GitHub issue templates.
- **Security: never open a public issue.** Follow [SECURITY.md](./SECURITY.md).

## 8. Conduct

All participation is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md).
