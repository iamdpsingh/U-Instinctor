#!/usr/bin/env bash
# Compiles canonical Draft 2020-12 JSON Schemas -> crates/core-types & packages/core-contracts
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
export PATH="$HOME/.cargo/bin:$PATH"

python3 scripts/codegen_schemas.py
if command -v rustfmt >/dev/null 2>&1; then
  rustfmt crates/core-types/src/generated.rs
fi
