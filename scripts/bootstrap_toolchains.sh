#!/usr/bin/env bash
# Non-destructive toolchain verifier & optional installer for U-Instinctor Phases 1-6
# Usage: ./scripts/bootstrap_toolchains.sh [--check | --install]
set -euo pipefail
export PATH="$HOME/.cargo/bin:$PATH"

MODE="${1:---check}"
MISSING=0

check_bin() {
  local name="$1"
  local hint="$2"
  if command -v "$name" >/dev/null 2>&1; then
    printf "  [OK]      %-10s -> %s (%s)\n" "$name" "$(command -v "$name")" "$("$name" --version 2>/dev/null | head -n 1 || echo 'present')"
  else
    printf "  [MISSING] %-10s -> %s\n" "$name" "$hint"
    MISSING=$((MISSING + 1))
  fi
}

echo "==> U-Instinctor Toolchain Readiness Check"
check_bin "python3" "Required for contract, agent, doc & eval gates"
check_bin "node"    "Required >= v22 LTS for Control Plane, Packs, VS Code & Console"
check_bin "cargo"   "Required (Rust >= 1.82 via rustup) for crates/* & uinst Local-First binary (Phase 1)"
check_bin "pnpm"    "Required (npm i -g pnpm) for Turborepo TS workspaces (Phase 1)"
check_bin "opa"     "Optional locally (runs in CI); brew install opa for local Rego unit tests"
check_bin "docker"  "Optional for Mode 1 Local-First; required only for Phase 3+ local Cloud Cell compose"

if [[ "$MODE" == "--install" ]]; then
  echo "==> Installing missing Phase 1 build toolchains (Rust 1.82+ & pnpm)..."
  if ! command -v pnpm >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
    npm install -g pnpm
  fi
  if ! command -v cargo >/dev/null 2>&1; then
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --default-toolchain stable --component rustfmt,clippy
  fi
  if ! command -v opa >/dev/null 2>&1 && command -v brew >/dev/null 2>&1; then
    brew install opa
  fi
  echo "==> Re-verifying toolchains..."
  exec "$0" --check
fi

if [[ "$MISSING" -gt 0 ]]; then
  echo "ℹ️  Note: Phase 0 verification gates work now; before running Phase 1 (T1.1+), install missing build tools via: ./scripts/bootstrap_toolchains.sh --install"
fi
exit 0
