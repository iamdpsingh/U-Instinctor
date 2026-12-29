#!/usr/bin/env python3
"""Schema-first Draft 2020-12 contract verification suite (Constitution §4.2, §5, §9.3)."""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]


def load_json(rel: str) -> dict:
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def main() -> int:
    schema_paths = sorted((ROOT / "schemas").rglob("*.schema.json")) + sorted(
        (ROOT / "agents" / "schema").rglob("*.schema.json")
    )
    if len(schema_paths) < 9:
        print(f"FAIL: expected >= 9 JSON schemas, found {len(schema_paths)}", file=sys.stderr)
        return 1

    validators: dict[str, Draft202012Validator] = {}
    for sp in schema_paths:
        rel = sp.relative_to(ROOT).as_posix()
        schema = json.loads(sp.read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        if schema.get("$schema") != "https://json-schema.org/draft/2020-12/schema":
            print(f"FAIL: {rel} must declare Draft 2020-12 $schema", file=sys.stderr)
            return 1
        validators[rel] = Draft202012Validator(schema, format_checker=FormatChecker())

    fixtures = load_json("tests/contract/fixtures/golden_v1.json")

    positive_checks = [
        ("schemas/events/instinct_event.v1.schema.json", fixtures["valid_instinct_event"]),
        ("schemas/events/dev_stderr_failed.v1.schema.json", fixtures["valid_instinct_event"]["payload"]),
        ("schemas/events/router_context_captured.v1.schema.json", fixtures["valid_router_context"]),
        ("schemas/events/ops_webhook_anomaly.v1.schema.json", fixtures["valid_ops_webhook_anomaly"]),
        ("schemas/audit/audit_entry.v1.schema.json", fixtures["valid_audit_entry_minimal_blueprint"]),
        ("schemas/audit/audit_entry.v1.schema.json", fixtures["valid_audit_entry_adr0007_extended"]),
    ]

    for schema_rel, instance in positive_checks:
        errs = list(validators[schema_rel].iter_errors(instance))
        if errs:
            print(f"FAIL: valid fixture rejected by {schema_rel}: {errs[0].message}", file=sys.stderr)
            return 1

    # Validate starter_tenant_policy.yaml, starter_model_catalog.yaml, and starter_ops_runbooks.yaml
    yaml_contract_pairs = [
        ("infra/policies/starter_tenant_policy.yaml", "schemas/policies/tenant_policy.v1.schema.json"),
        ("infra/policies/starter_model_catalog.yaml", "schemas/router/model_catalog.v1.schema.json"),
        ("infra/policies/starter_ops_runbooks.yaml", "schemas/runbooks/ops_runbook.v1.schema.json"),
    ]
    for yaml_rel, schema_rel in yaml_contract_pairs:
        doc = yaml.safe_load((ROOT / yaml_rel).read_text(encoding="utf-8"))
        errs = list(validators[schema_rel].iter_errors(doc))
        if errs:
            print(f"FAIL: {yaml_rel} rejected by {schema_rel}: {errs[0].message}", file=sys.stderr)
            return 1

    # Negative tests (must fail closed)
    for case in fixtures["invalid_cases"]:
        schema_rel = case["schema"]
        if "payload" in case:
            inst = case["payload"]
        else:
            inst = copy.deepcopy(fixtures[case["mutate_from"]])
            if "delete_path" in case:
                cur = inst
                for k in case["delete_path"][:-1]:
                    cur = cur[k]
                del cur[case["delete_path"][-1]]
            if "set_path" in case:
                keys, val = case["set_path"]
                cur = inst
                for k in keys[:-1]:
                    cur = cur[k]
                cur[keys[-1]] = val
        errs = list(validators[schema_rel].iter_errors(inst))
        if not errs:
            print(f"FAIL: negative case '{case['name']}' unexpectedly passed {schema_rel}", file=sys.stderr)
            return 1

    print(
        f"OK: {len(schema_paths)} Draft 2020-12 schemas, {len(positive_checks) + 1} positive fixtures, "
        f"and {len(fixtures['invalid_cases'])} negative fail-closed cases verified."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
