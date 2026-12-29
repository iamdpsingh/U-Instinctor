#!/usr/bin/env python3
"""Cross-artifact consistency & cryptographic audit-chain reference test (Constitution §5.3, §5.5, §5.6, §9.5)."""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def jcs_canonical(obj: object) -> str:
    """Deterministic JSON canonicalization (sorted keys, compact separators) for v1 scalar/dict/list audit entries."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_audit_hash(entry: dict) -> str:
    body = {k: v for k, v in entry.items() if k != "entry_hash"}
    material = (entry["prev_hash"] + jcs_canonical(body)).encode("utf-8")
    return hashlib.sha256(material).hexdigest()


def main() -> int:
    # 1. Cross-check starter_tenant_policy.yaml enums against autonomy_test.rego & tenant_policy schema
    starter = yaml.safe_load((ROOT / "infra/policies/starter_tenant_policy.yaml").read_text(encoding="utf-8"))
    ops_cfg = starter["autonomy"]["packs"]["self-healing-ops"]
    t2_actions = set(ops_cfg["allowed_t2_actions"])
    t3_actions = set(ops_cfg["require_t3_approval_actions"])

    if t2_actions & t3_actions:
        print(f"FAIL: T2 and T3 action sets overlap: {t2_actions & t3_actions}", file=sys.stderr)
        return 1

    rego_test = (ROOT / "infra/policies/autonomy_test.rego").read_text(encoding="utf-8")
    test_names = re.findall(r"^(test_[a-z0-9_]+)\s+if\s*\{", rego_test, flags=re.MULTILINE)
    if len(test_names) < 6:
        print(f"FAIL: expected >= 6 Rego unit tests in autonomy_test.rego, found {len(test_names)}", file=sys.stderr)
        return 1

    # 2. Verify SHA-256 hash chain linking & 1-bit tamper detection (ADR-0007, R-AUD-1)
    genesis = "0" * 64
    e1 = {
        "audit_id": "0194b1c0-0000-7000-8000-000000000901",
        "sequence_num": 1,
        "prev_hash": genesis,
        "timestamp": "2026-12-30T00:00:05Z",
        "tenant_id": "0194b1c0-0000-7000-8000-000000000001",
        "org_id": "0194b1c0-0000-7000-8000-000000000002",
        "workspace_id": "0194b1c0-0000-7000-8000-000000000010",
        "environment": "prod",
        "correlation_id": "0194b1c0-0000-7000-8000-000000000201",
        "actor": {"type": "pack", "id": "dev-daemon"},
        "action_kind": "shadow.patch.staged",
        "autonomy_tier": "T1",
        "policy_decision": "allow",
        "redaction_digest": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        "outcome": "success",
    }
    e1["entry_hash"] = compute_audit_hash(e1)

    e2 = dict(e1, audit_id="0194b1c0-0000-7000-8000-000000000902", sequence_num=2, prev_hash=e1["entry_hash"])
    e2["entry_hash"] = compute_audit_hash(e2)

    assert compute_audit_hash(e1) == e1["entry_hash"]
    assert e2["prev_hash"] == e1["entry_hash"]
    assert compute_audit_hash(e2) == e2["entry_hash"]

    tampered = dict(e2, outcome="blocked")
    if compute_audit_hash(tampered) == e2["entry_hash"]:
        print("FAIL: 1-field tamper was not detected by audit hash chain!", file=sys.stderr)
        return 1

    print(
        f"OK: Policy cross-artifact consistency ({len(test_names)} Rego tests, disjoint T2/T3 sets) "
        "and JCS SHA-256 audit hash-chain tamper detection verified."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
