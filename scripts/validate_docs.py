#!/usr/bin/env python3
"""Repository documentation & internal markdown link verifier."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

REQUIRED_ROOT_DOCS = [
    "master_blueprint_U-Instinctor.md",
    "LICENSE",
    "LICENSING.md",
    "NOTICE",
    "README.md",
    "PROJECT_CONTEXT.md",
    "PLAN.md",
    "SPEC.md",
    "CONSTRAINTS.md",
    "FLOW.md",
    "DECISIONS.md",
    "STATUS.md",
    "AGENTS.md",
    "CLAUDE.md",
    "GEMINI.md",
    "CONTRIBUTING.md",
    "CODE_OF_CONDUCT.md",
    "SECURITY.md",
    "GOVERNANCE.md",
    "CHANGELOG.md",
    "DESIGN.md",
]

LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
FENCE_RE = re.compile(r"```.*?```", re.DOTALL)


def main() -> int:
    errors: list[str] = []

    for req in REQUIRED_ROOT_DOCS:
        p = ROOT / req
        if not p.is_file() or p.stat().st_size < 100:
            errors.append(f"Missing or empty required root file: {req}")

    license_txt = (ROOT / "LICENSE").read_text(encoding="utf-8")
    if "Copyright 2026 Dhruv Pratap Singh" not in license_txt or "Apache License" not in license_txt:
        errors.append("LICENSE must be Apache-2.0 bearing 'Copyright 2026 Dhruv Pratap Singh'")

    adr_files = sorted(p for p in (ROOT / "docs/adr").glob("[0-9][0-9][0-9][0-9]-*.md") if p.name != "0000-template.md")
    if len(adr_files) < 18:
        errors.append(f"Expected >= 18 standalone ADR files in docs/adr/, found {len(adr_files)}")
    decisions_txt = (ROOT / "DECISIONS.md").read_text(encoding="utf-8")
    for adr in adr_files:
        if adr.name not in decisions_txt:
            errors.append(f"Standalone ADR {adr.name} is not indexed in root DECISIONS.md")

    md_files = [p for p in ROOT.rglob("*.md") if ".git" not in p.parts]
    checked_links = 0

    for md in md_files:
        raw = md.read_text(encoding="utf-8")
        stripped = FENCE_RE.sub("", raw)
        for match in LINK_RE.finditer(stripped):
            target = match.group(1).strip()
            if not target or target.startswith(("#", "http://", "https://", "mailto:", "file://", "conversation://")):
                continue
            target_path = target.split("#", 1)[0].split("?", 1)[0].strip()
            if not target_path or "<" in target_path or "{" in target_path:
                continue
            resolved = (md.parent / target_path).resolve()
            checked_links += 1
            if not resolved.exists():
                errors.append(
                    f"Broken link in {md.relative_to(ROOT)} -> '{target}' (resolved {resolved} missing)"
                )

    if errors:
        for e in errors:
            print(f"DOC VALIDATION FAIL: {e}", file=sys.stderr)
        return 1

    print(f"OK: {len(REQUIRED_ROOT_DOCS)} required root docs, {len(md_files)} markdown files, and {checked_links} internal links verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
