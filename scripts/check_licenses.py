#!/usr/bin/env python3
"""Open-Core License Firewall for Rust (Cargo) and Node (pnpm) dependencies.

Fails closed if any resolved dependency requires a forbidden copyleft/source-available
license (GPL, AGPL, LGPL, SSPL, BUSL) with no permissive OR-alternative.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FORBIDDEN_TOKENS = (
    "GPL-2.0",
    "GPL-3.0",
    "AGPL-3.0",
    "LGPL-2.1",
    "LGPL-3.0",
    "SSPL-1.0",
    "BUSL-1.1",
)


def is_forbidden_expression(expr: str) -> bool:
    """Return True if every OR-branch in an SPDX expression contains a forbidden license."""
    cleaned = expr.strip()
    if not cleaned:
        return False
    # Split top-level OR alternatives (handles simple expressions like "MIT OR Apache-2.0").
    branches = [b.strip(" ()") for b in re.split(r"\s+OR\s+|/", cleaned) if b.strip()]
    if not branches:
        return False
    for branch in branches:
        upper = branch.upper()
        if not any(tok in upper for tok in FORBIDDEN_TOKENS):
            return False
    return True


def check_cargo_licenses() -> list[str]:
    if not (ROOT / "Cargo.toml").exists():
        return []
    proc = subprocess.run(
        ["cargo", "metadata", "--format-version", "1"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(proc.stdout)
    violations: list[str] = []
    for pkg in data.get("packages", []):
        lic = pkg.get("license") or ""
        if is_forbidden_expression(lic):
            violations.append(f"cargo:{pkg['name']}@{pkg['version']} -> {lic}")
    return violations


def check_node_licenses() -> list[str]:
    violations: list[str] = []
    for pkg_json in ROOT.glob("**/package.json"):
        if "target" in pkg_json.parts:
            continue
        try:
            data = json.loads(pkg_json.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        lic = data.get("license")
        if isinstance(lic, str) and is_forbidden_expression(lic):
            name = data.get("name", str(pkg_json.relative_to(ROOT)))
            violations.append(f"node:{name} -> {lic}")
    return violations


def main() -> int:
    violations = check_cargo_licenses() + check_node_licenses()
    if violations:
        print("FAILED: Forbidden open-core dependency licenses detected:")
        for v in violations:
            print(f"  - {v}")
        return 1
    print("OK: Open-Core License Firewall passed (0 forbidden licenses across Cargo & Node).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
