import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const CANDIDATE_PATHS = [
  resolve(__dirname, "./uinst_native_bridge.node"),
  resolve(__dirname, "../../target/release/libuinst_native_bridge.dylib"),
  resolve(__dirname, "../../target/release/libuinst_native_bridge.so"),
  resolve(__dirname, "../../target/release/uinst_native_bridge.dll"),
  resolve(__dirname, "../../target/debug/libuinst_native_bridge.dylib"),
  resolve(__dirname, "../../target/debug/libuinst_native_bridge.so"),
  resolve(__dirname, "../../target/debug/uinst_native_bridge.dll"),
];

let cachedBridge = undefined;

export function loadNativeBridge() {
  if (cachedBridge !== undefined) {
    return cachedBridge;
  }
  for (const candidate of CANDIDATE_PATHS) {
    if (existsSync(candidate)) {
      const mod = { exports: {} };
      process.dlopen(mod, candidate);
      cachedBridge = mod.exports;
      return cachedBridge;
    }
  }
  cachedBridge = null;
  return null;
}

function requireBridge() {
  const bridge = loadNativeBridge();
  if (!bridge) {
    throw new Error("uinst-native-bridge shared library not built; run `cargo build -p uinst-native-bridge`");
  }
  return bridge;
}

export function redactText(input, policyVersion = "2026.12.4", scrubPii = true) {
  return JSON.parse(requireBridge().redactTextJson(String(input), policyVersion, Boolean(scrubPii)));
}

export function evaluateAutonomy(policyInput) {
  return JSON.parse(requireBridge().evaluateAutonomyJson(JSON.stringify(policyInput)));
}

export function sealAuditEntry(entry) {
  return JSON.parse(requireBridge().sealAuditEntryJson(JSON.stringify(entry)));
}

export function verifyAuditChain(entries) {
  return Boolean(requireBridge().verifyAuditChainJson(JSON.stringify(entries)));
}

export function sliceCodeContext(language, source, focusLine, maxTokens = 8192) {
  return JSON.parse(
    requireBridge().sliceCodeContextJson(String(language), String(source), Number(focusLine), Number(maxTokens))
  );
}
