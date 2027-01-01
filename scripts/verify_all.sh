#!/usr/bin/env bash
# Single-command deterministic verification gate (Constitution §4.1, §4.3, §9.1)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
export PATH="$HOME/.cargo/bin:$PATH"

echo "==> [1/7] Governance docs & internal markdown link integrity"
python3 scripts/validate_docs.py

echo "==> [2/7] Portable multi-agent manifests, workspace skills/roles & GitHub workflow security"
python3 scripts/validate_agents.py

echo "==> [3/7] Schema-first Draft 2020-12 contracts, golden fixtures & codegen parity"
python3 tests/contract/test_schemas.py
if [[ -x "scripts/codegen_schemas.sh" ]]; then
  ./scripts/codegen_schemas.sh
fi

echo "==> [4/7] Static & cross-artifact security invariants (SQL FORCE RLS, OPA Rego v1, Redis Lua hash-tags, 300-LOC gate, audit chain)"
python3 tests/security/test_static_invariants.py
python3 tests/security/test_policy_and_budget_logic.py

echo "==> [5/7] Offline AI golden dataset, adversarial block & ECE <= 0.03 calibration gate"
python3 tests/evals/run_evals.py

echo "==> [6/7] OPA Rego policy unit tests"
if command -v opa >/dev/null 2>&1; then
  opa check --strict infra/policies/autonomy.rego infra/policies/autonomy_test.rego
  opa test -v --ignore='*.yaml' infra/policies/
else
  echo "    (opa binary not installed locally; static Rego invariants verified above — full 'opa test' runs in .github/workflows/policy.yml)"
fi

echo "==> [7/7] Polyglot runtime workspaces (auto-enabled as Phase 1 tickets T1.1-T1.8 land)"
if [[ -f "Cargo.toml" ]]; then
  cargo fmt --all -- --check
  cargo clippy --workspace --all-targets -- -D warnings
  cargo build --workspace
  cargo test --workspace
else
  echo "    (Cargo.toml pending T1.1 — skipped)"
fi

if [[ -f "package.json" ]]; then
  pnpm run lint
  pnpm run typecheck
  pnpm run test
else
  echo "    (package.json pending T1.1 — skipped)"
fi

echo "✅ U-Instinctor verify_all.sh gate PASSED."
