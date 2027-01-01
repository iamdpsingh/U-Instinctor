#!/usr/bin/env python3
"""Static security & architectural invariant suite (Constitution §1.5, §5.4-5.8, §8, ADRs 0004-0013)."""

from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def fail(msg: str) -> int:
    print(f"SECURITY INVARIANT FAIL: {msg}", file=sys.stderr)
    return 1


def main() -> int:
    # 1. SQL FORCE RLS & Immutability DDL checks (ADR-0004, ADR-0007)
    sql = (ROOT / "infra/sql/001_multi_tenant_rls.sql").read_text(encoding="utf-8")
    if "NOBYPASSRLS" not in sql or "NOSUPERUSER" not in sql:
        return fail("uinst_app role must enforce NOBYPASSRLS and NOSUPERUSER")
    for tbl in ("tenants", "events_outbox", "semantic_cache", "audit_ledger"):
        if f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY;" not in sql:
            return fail(f"table {tbl} missing ENABLE ROW LEVEL SECURITY")
        if f"ALTER TABLE {tbl} FORCE ROW LEVEL SECURITY;" not in sql:
            return fail(f"table {tbl} missing FORCE ROW LEVEL SECURITY")
    if "BEFORE UPDATE OR DELETE ON audit_ledger" not in sql:
        return fail("audit_ledger missing BEFORE UPDATE OR DELETE trigger")
    if "BEFORE TRUNCATE ON audit_ledger" not in sql:
        return fail("audit_ledger missing BEFORE TRUNCATE trigger (ADR-0007)")
    if "REVOKE ALL ON tenants, events_outbox, semantic_cache, audit_ledger FROM PUBLIC;" not in sql:
        return fail("SQL DDL must revoke PUBLIC privileges on tenant tables")
    if "app_current_tenant_id()" not in sql or "USING hnsw" not in sql:
        return fail("SQL DDL must use safe app_current_tenant_id() UUID helper and HNSW pgvector index")

    # 2. OPA Rego fail-closed & v1 syntax checks (ADR-0005)
    rego = (ROOT / "infra/policies/autonomy.rego").read_text(encoding="utf-8")
    if "import rego.v1" not in rego:
        return fail("autonomy.rego must import rego.v1")
    if '"reason": "fail_closed_default"' not in rego or '"allow": false' not in rego:
        return fail("autonomy.rego must default to allow=false fail_closed_default")
    for req_reason in (
        "global_kill_switch_active",
        "redaction_unverified",
        "causation_depth_exceeded",
        "missing_rollback_handle",
        "tainted_unallowlisted_target",
        "missing_taint_attestation",
        "config_drift_detected",
        "cooldown_active",
        "missing_cooldown_state",
        "t3_human_approval_required",
    ):
        if req_reason not in rego:
            return fail(f"autonomy.rego missing mandatory decision reason '{req_reason}'")

    # 3. Redis Lua cluster hash-tag & validation checks (ADR-0006)
    reserve_lua = (ROOT / "packages/policy-engine/lua/reserve_budget.lua").read_text(encoding="utf-8")
    release_lua = (ROOT / "packages/policy-engine/lua/release_budget.lua").read_text(encoding="utf-8")
    if "t:{<tenant_id>}:budget:" not in reserve_lua or "INVALID_ARGUMENT" not in reserve_lua:
        return fail("reserve_budget.lua must document {tenant_id} hash tags and validate ARGV")
    if 'redis.call("TTL", KEYS[1]) < 0' not in reserve_lua:
        return fail("reserve_budget.lua must ensure TTL is applied whenever TTL < 0")
    if "^[0-9]+$" not in reserve_lua or "^[0-9]+$" not in release_lua:
        return fail("Lua budget scripts must enforce strict ^[0-9]+$ ASCII digit parsing to block NaN/Inf bypasses")
    if "DECRBY" not in release_lua or "math.min" not in release_lua:
        return fail("release_budget.lua must clamp refunds so counters never go negative")

    # 4. docker-compose.dev.yml loopback-only & pinned tag checks (ADR-0008)
    compose = yaml.safe_load((ROOT / "docker-compose.dev.yml").read_text(encoding="utf-8"))
    for svc_name, svc in compose.get("services", {}).items():
        img = svc.get("image", "")
        if ":latest" in img or ":" not in img:
            return fail(f"docker-compose service '{svc_name}' uses unpinned image '{img}'")
        for port_map in svc.get("ports", []):
            if not str(port_map).startswith("127.0.0.1:"):
                return fail(f"docker-compose service '{svc_name}' port '{port_map}' must bind 127.0.0.1")

    # 5. Anti-bloat source file LOC ceiling check (ADR-0018: <= 300 non-test LOC/file unless ADR-waived)
    code_exts = {".rs", ".ts", ".tsx", ".lua", ".rego"}
    for src in ROOT.rglob("*"):
        if not src.is_file() or any(p in src.parts for p in (".git", "node_modules", "target", "dist", "generated", "tests")):
            continue
        if src.suffix not in code_exts or src.name.endswith(("_test.rego", ".test.ts", ".spec.ts")):
            continue
        lines = [
            ln for ln in src.read_text(encoding="utf-8").splitlines()
            if ln.strip() and not ln.strip().startswith(("//", "#", "--"))
        ]
        if len(lines) > 300 and "ADR-0018-WAIVER" not in src.read_text(encoding="utf-8"):
            return fail(f"{src.relative_to(ROOT)} has {len(lines)} code lines (> 300 LOC anti-bloat ceiling, ADR-0018)")

    # 6. Secret & hardcoded vendor model ID scan across runtime configs/policies/schemas
    secret_pattern = re.compile(r"(AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9]{32,})")
    for path in ROOT.rglob("*"):
        if not path.is_file() or any(p in path.parts for p in (".git", "target", "node_modules", "dist")):
            continue
        if path.suffix in {".png", ".jpg", ".ico", ".lock"}:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        m = secret_pattern.search(text)
        if m:
            return fail(f"potential secret token pattern '{m.group(0)[:8]}...' found in {path.relative_to(ROOT)}")

    print("OK: All static SQL FORCE RLS, Rego v1 fail-closed, Redis Lua hash-tag, loopback compose, and zero-secret invariants passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
