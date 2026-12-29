#!/usr/bin/env python3
"""Validates portable agents/ manifests, .agents/ skills/roles/workflows, .antigravity/mcp.json, and .github/workflows/ security hygiene."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]


def parse_frontmatter(md_text: str) -> dict | None:
    if not md_text.startswith("---\n"):
        return None
    parts = md_text.split("\n---\n", 1)
    if len(parts) != 2:
        return None
    return yaml.safe_load(parts[0][4:])


def main() -> int:
    errors: list[str] = []

    # 1. Validate agents/registry.yaml and all portable agent directories
    agent_schema = json.loads((ROOT / "agents/schema/agent.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(agent_schema, format_checker=FormatChecker())

    registry = yaml.safe_load((ROOT / "agents/registry.yaml").read_text(encoding="utf-8"))
    if registry.get("api_version") != "uinst.registry/v1":
        errors.append("agents/registry.yaml must declare api_version: uinst.registry/v1")

    entries = registry.get("agents", [])
    if len(entries) < 10:
        errors.append(f"Expected >= 10 registered portable agents, found {len(entries)}")

    seen_ids: set[str] = set()
    for entry in entries:
        aid = entry["id"]
        if aid in seen_ids:
            errors.append(f"Duplicate agent id in registry: {aid}")
        seen_ids.add(aid)

        adir = ROOT / entry["path"]
        manifest_path = adir / "agent.yaml"
        prompt_path = adir / "SYSTEM_PROMPT.md"
        evals_path = adir / "evals.yaml"

        for req in (manifest_path, prompt_path, evals_path):
            if not req.is_file():
                errors.append(f"Missing required agent file: {req.relative_to(ROOT)}")

        if manifest_path.is_file():
            manifest = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
            for err in validator.iter_errors(manifest):
                errors.append(f"{manifest_path.relative_to(ROOT)} schema error: {err.message}")
            if manifest.get("id") != aid or manifest.get("pack") != entry["pack"]:
                errors.append(f"{manifest_path.relative_to(ROOT)} id/pack mismatch with registry.yaml")
            if manifest.get("mode") == "read_only" and "write_file" in manifest.get("tools", {}).get("allowed", []):
                errors.append(f"{aid}: read_only agent must not allow write_file")

        if prompt_path.is_file():
            ptext = prompt_path.read_text(encoding="utf-8")
            if "<untrusted_data" not in ptext:
                errors.append(f"{prompt_path.relative_to(ROOT)} must enforce <untrusted_data> firewall rule")

        if evals_path.is_file():
            edata = yaml.safe_load(evals_path.read_text(encoding="utf-8"))
            cases = edata.get("cases", [])
            cats = {c.get("category") for c in cases}
            required_cats = {"happy_path", "adversarial_injection", "fail_closed_boundary"}
            if edata.get("agent_id") != aid or len(cases) < 3 or not required_cats.issubset(cats):
                errors.append(
                    f"{evals_path.relative_to(ROOT)} must have >=3 cases covering {sorted(required_cats)}"
                )

    # 2. Validate .agents/skills/*/SKILL.md frontmatter
    skills = sorted((ROOT / ".agents/skills").glob("*/SKILL.md"))
    if len(skills) < 6:
        errors.append(f"Expected >= 6 .agents/skills/*/SKILL.md files, found {len(skills)}")
    for sk in skills:
        fm = parse_frontmatter(sk.read_text(encoding="utf-8"))
        if not fm or fm.get("name") != sk.parent.name or not fm.get("description"):
            errors.append(f"{sk.relative_to(ROOT)} missing valid name/description YAML frontmatter")

    # 3. Validate .agents/roles/ and .agents/workflows/ and .antigravity/mcp.json
    roles = list((ROOT / ".agents/roles").glob("*.md"))
    workflows = list((ROOT / ".agents/workflows").glob("*.md"))
    if len(roles) < 9:
        errors.append(f"Expected >= 9 council role files in .agents/roles/, found {len(roles)}")
    if len(workflows) < 5:
        errors.append(f"Expected >= 5 workflow SOPs in .agents/workflows/, found {len(workflows)}")

    mcp = json.loads((ROOT / ".antigravity/mcp.json").read_text(encoding="utf-8"))
    if "mcpServers" not in mcp:
        errors.append(".antigravity/mcp.json missing mcpServers key")

    # 4. Validate .github/workflows/*.yml YAML & ADR-0013 security rules
    gh_workflows = sorted((ROOT / ".github/workflows").glob("*.yml"))
    if len(gh_workflows) < 8:
        errors.append(f"Expected >= 8 GitHub Actions workflows in .github/workflows/, found {len(gh_workflows)}")
    for wf in gh_workflows:
        raw_wf = wf.read_text(encoding="utf-8")
        wf_doc = yaml.safe_load(raw_wf)
        if not isinstance(wf_doc, dict) or "jobs" not in wf_doc:
            errors.append(f"{wf.relative_to(ROOT)} is not a valid GitHub workflow")
            continue
        if "permissions" not in wf_doc:
            errors.append(f"{wf.relative_to(ROOT)} must declare explicit top-level least-privilege permissions (ADR-0013)")
        triggers = wf_doc.get("on", wf_doc.get(True, {}))
        is_prt = isinstance(triggers, dict) and "pull_request_target" in triggers
        if is_prt and re.search(r"actions/checkout@", raw_wf):
            errors.append(
                f"{wf.relative_to(ROOT)} uses pull_request_target with actions/checkout (prohibited by ADR-0013)"
            )
        for jname, job in wf_doc.get("jobs", {}).items():
            for step in job.get("steps", []):
                run_script = step.get("run", "")
                if "github.event." in run_script:
                    errors.append(
                        f"{wf.relative_to(ROOT)} job '{jname}' interpolates github.event.* directly inside run: (move to env:)"
                    )

    if errors:
        for e in errors:
            print(f"AGENT/WORKFLOW VALIDATION FAIL: {e}", file=sys.stderr)
        return 1

    print(
        f"OK: {len(entries)} portable agents, {len(skills)} workspace skills, {len(roles)} council role packs, "
        f"{len(workflows)} agent workflows, and {len(gh_workflows)} hardened GitHub Actions workflows verified."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
