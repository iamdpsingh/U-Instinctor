import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  gcOrphanWorktrees,
  runConfinedCommand,
  runSandboxedVerification,
} from "../src/index.mjs";

function makeTempRepo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "uinst-sandbox-repo-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@uinst.local"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "UInst Test"], { cwd: dir });
  writeFileSync(path.join(dir, "math.mjs"), "export const add = (a, b) => a - b;\n");
  writeFileSync(
    path.join(dir, "math.test.mjs"),
    "import assert from 'node:assert/strict'; import { add } from './math.mjs'; assert.equal(add(2, 3), 5);\n"
  );
  execFileSync("git", ["add", "."], { cwd: dir });
  execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: dir });
  return dir;
}

test("sandbox verifies shadow patch in detached worktree without mutating active working tree", async () => {
  const repo = makeTempRepo();
  const wtBase = mkdtempSync(path.join(os.tmpdir(), "uinst-wt-base-"));
  const originalBytes = readFileSync(path.join(repo, "math.mjs"), "utf8");

  try {
    const res = await runSandboxedVerification({
      repoRoot: repo,
      worktreeBaseDir: wtBase,
      patchFiles: { "math.mjs": "export const add = (a, b) => a + b;\n" },
      commands: [{ name: "unit", command: process.execPath, args: ["math.test.mjs"] }],
    });

    assert.equal(res.passed, true, JSON.stringify(res));
    assert.equal(readFileSync(path.join(repo, "math.mjs"), "utf8"), originalBytes);
  } finally {
    rmSync(repo, { recursive: true, force: true });
    rmSync(wtBase, { recursive: true, force: true });
  }
});

test("sandbox denies outbound network egress and strips secret environment variables", async () => {
  process.env.OPENAI_API_KEY = "sk-test-must-not-leak-into-sandbox";
  process.env.AWS_SECRET_ACCESS_KEY = "aws-secret-must-not-leak";

  const envCheck = await runConfinedCommand({
    command: process.execPath,
    args: [
      "-e",
      "if (process.env.OPENAI_API_KEY || process.env.AWS_SECRET_ACCESS_KEY) process.exit(42); console.log('clean');",
    ],
  });
  assert.equal(envCheck.exitCode, 0, envCheck.stderr);
  assert.equal(envCheck.stdout.trim(), "clean");

  const netCheck = await runConfinedCommand({
    command: process.execPath,
    args: [
      "-e",
      "import('node:http').then(h => { h.get('http://1.1.1.1', () => process.exit(0)).on('error', () => process.exit(7)); }).catch(() => process.exit(7));",
    ],
    timeoutMs: 5_000,
  });
  assert.notEqual(netCheck.exitCode, 0, "Outbound network call must fail closed inside sandbox");
});

test("sandbox enforces command timeout and orphan worktree GC cleans stale directories", async () => {
  const timeoutRes = await runConfinedCommand({
    command: process.execPath,
    args: ["-e", "setTimeout(() => {}, 10000)"],
    timeoutMs: 250,
  });
  assert.equal(timeoutRes.timedOut, true);
  assert.equal(timeoutRes.exitCode, 124);

  const repo = makeTempRepo();
  const wtBase = mkdtempSync(path.join(os.tmpdir(), "uinst-wt-gc-"));
  const stale = path.join(wtBase, "wt-stale-orphan");
  mkdirSync(stale, { recursive: true });
  try {
    const removed = await gcOrphanWorktrees(repo, 0, wtBase);
    assert.equal(removed.length, 1);
  } finally {
    rmSync(repo, { recursive: true, force: true });
    rmSync(wtBase, { recursive: true, force: true });
  }
});
