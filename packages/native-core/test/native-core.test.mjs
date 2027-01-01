import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeBridge } from "../index.mjs";

test("native-core loads compiled Rust napi-rs bridge and returns valid JSON metadata", () => {
  const bridge = loadNativeBridge();
  assert.ok(bridge, "expected compiled uinst-native-bridge dynamic library under target/");
  const parsed = JSON.parse(bridge.nativeCoreInfoJson());
  assert.equal(parsed.crate_name, "uinst-native-bridge");
  assert.ok(parsed.capabilities.includes("bridge_v1"));
});
