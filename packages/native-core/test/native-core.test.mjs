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
});
