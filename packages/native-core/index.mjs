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

export function loadNativeBridge() {
  for (const candidate of CANDIDATE_PATHS) {
    if (existsSync(candidate)) {
      const mod = { exports: {} };
      process.dlopen(mod, candidate);
      return mod.exports;
    }
  }
  return null;
}
