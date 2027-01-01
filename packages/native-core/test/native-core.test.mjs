import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeBridge } from "../index.mjs";

test("native-core loads compiled Rust napi-rs bridge and returns valid JSON metadata", () => {
  const bridge = loadNativeBridge();
  assert.ok(bridge, "expected compiled uinst-native-bridge dynamic library under target/");
  const parsed = JSON.parse(bridge.nativeCoreInfoJson());
  assert.equal(parsed.crate_name, "uinst-native-bridge");
  assert.ok(parsed.capabilities.includes("edge_redactor_v1"));

  const scrubbed = JSON.parse(
    bridge.redactTextJson("connect postgres://u:s3cr3t@10.1.2.3:5432/prod for dev@acme.io", "2026.12.4", true),
  );
  assert.equal(scrubbed.status, "redacted");
  assert.ok(scrubbed.redacted_count >= 2);
  assert.equal(scrubbed.scrubbed.includes("s3cr3t"), false);
  assert.equal(scrubbed.scrubbed.includes("dev@acme.io"), false);
  assert.equal(scrubbed.scanner_digest.length, 64);

  const e1 = JSON.parse(
    bridge.sealAuditEntryJson(
      JSON.stringify({
        sequence_num: 1,
        prev_hash: "0".repeat(64),
        outcome: "success",
      }),
    ),
  );
  assert.equal(e1.entry_hash.length, 64);
  assert.equal(bridge.verifyAuditChainJson(JSON.stringify([e1])), true);
  assert.equal(bridge.verifyAuditChainJson(JSON.stringify([{ ...e1, outcome: "blocked" }])), false);

  const denied = JSON.parse(
    bridge.evaluateAutonomyJson(
      JSON.stringify({
        requested_tier: "T2",
        action_name: "cache_flush",
        rollback_handle_id: "rb-1",
        cooldown_active: false,
        tainted: false,
        config_drifted: true,
        event: { causation_depth: 1, redaction_state: { status: "verified_clean" } },
        policy: { autonomy: { max_causation_depth: 3, packs: { "self-healing-ops": { allowed_t2_actions: ["cache_flush"] } } } },
      }),
    ),
  );
  assert.equal(denied.allow, false);
  assert.equal(denied.reason, "config_drift_detected");

  const sliced = JSON.parse(
    bridge.sliceCodeContextJson(
      "typescript",
      "interface Cfg { max: number }\nfunction skip() { return 0; }\nfunction run(c: Cfg) { return c.max; }\n",
      3,
      2048,
    ),
  );
  assert.equal(sliced.focal_symbol, "run");
  assert.equal(sliced.slice.includes("interface Cfg"), true);
});
