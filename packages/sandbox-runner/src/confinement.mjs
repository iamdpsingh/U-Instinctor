import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EGRESS_GUARD_PATH = path.join(__dirname, "egress-guard.cjs");

export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_MEMORY_MB = 2048;

const ALLOWED_ENV_KEYS = new Set([
  "PATH",
  "HOME",
  "TMPDIR",
  "TEMP",
  "TMP",
  "LANG",
  "LC_ALL",
  "TERM",
  "CARGO_HOME",
  "RUSTUP_HOME",
  "SystemRoot",
  "ComSpec",
]);

/**
 * Builds a minimal, secret-free environment (allowlist only) for sandboxed commands.
 */
export function buildCleanEnv(extraAllowed = {}) {
  const clean = {
    NODE_ENV: "test",
    UINST_SANDBOX_EGRESS: "deny_all",
    HTTP_PROXY: "http://127.0.0.1:0",
    HTTPS_PROXY: "http://127.0.0.1:0",
    ALL_PROXY: "http://127.0.0.1:0",
    NO_PROXY: "",
    NODE_OPTIONS: `--require="${EGRESS_GUARD_PATH}"`,
  };
  for (const key of ALLOWED_ENV_KEYS) {
    if (typeof process.env[key] === "string") {
      clean[key] = process.env[key];
    }
  }
  for (const [k, v] of Object.entries(extraAllowed)) {
    if (typeof v === "string") {
      clean[k] = v;
    }
  }
  return clean;
}

const SEATBELT_DENY_NETWORK_PROFILE =
  "(version 1)(allow default)(deny network*)";

function canRunCommand(bin, args) {
  try {
    execFileSync(bin, args, { stdio: "ignore", timeout: 2_000 });
    return true;
  } catch {
    return false;
  }
}

let cachedStrategy = null;

/**
 * Detects the strongest OS-native zero-egress confinement available on this host.
 */
export function detectConfinementStrategy() {
  if (cachedStrategy) {
    return cachedStrategy;
  }
  if (process.platform === "darwin" && existsSync("/usr/bin/sandbox-exec")) {
    if (canRunCommand("/usr/bin/sandbox-exec", ["-p", SEATBELT_DENY_NETWORK_PROFILE, "/usr/bin/true"])) {
      cachedStrategy = "macos-seatbelt";
      return cachedStrategy;
    }
  }
  if (process.platform === "linux") {
    if (canRunCommand("unshare", ["-r", "-n", "/bin/true"])) {
      cachedStrategy = "linux-userns-netns";
      return cachedStrategy;
    }
  }
  cachedStrategy = process.platform === "win32" ? "windows-job-egress-guard" : "egress-guard-fallback";
  return cachedStrategy;
}

function wrapCommand(command, args, strategy) {
  if (strategy === "macos-seatbelt") {
    return {
      bin: "/usr/bin/sandbox-exec",
      args: ["-p", SEATBELT_DENY_NETWORK_PROFILE, command, ...args],
    };
  }
  if (strategy === "linux-userns-netns") {
    return {
      bin: "unshare",
      args: ["-r", "-n", "--", command, ...args],
    };
  }
  return { bin: command, args };
}

/**
 * Executes a command inside OS zero-egress confinement with hard timeout and bounded output.
 */
export function runConfinedCommand({
  command,
  args = [],
  cwd,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxOutputBytes = 65_536,
  extraEnv = {},
}) {
  const strategy = detectConfinementStrategy();
  const wrapped = wrapCommand(command, args, strategy);
  const env = buildCleanEnv(extraEnv);
  const startedAt = Date.now();

  return new Promise((resolve) => {
    const child = spawn(wrapped.bin, wrapped.args, {
      cwd: cwd ?? os.tmpdir(),
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const appendBounded = (buf, chunk) => {
      if (buf.length >= maxOutputBytes) {
        return buf;
      }
      return (buf + chunk.toString("utf8")).slice(0, maxOutputBytes);
    };

    child.stdout.on("data", (d) => {
      stdout = appendBounded(stdout, d);
    });
    child.stderr.on("data", (d) => {
      stderr = appendBounded(stderr, d);
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        exitCode: 127,
        timedOut,
        durationMs: Date.now() - startedAt,
        strategy,
        stdout,
        stderr: `${stderr}\n${err.message}`.trim(),
      });
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        exitCode: timedOut ? 124 : (code ?? 1),
        timedOut,
        durationMs: Date.now() - startedAt,
        strategy,
        stdout,
        stderr,
      });
    });
  });
}
