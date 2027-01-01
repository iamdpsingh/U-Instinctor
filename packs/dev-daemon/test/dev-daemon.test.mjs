import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  applyShadowPatch,
  generateShadowPatch,
  STATES,
  undoShadowPatch,
} from "../src/index.mjs";

const ALLOW_POLICY_INPUT = {
  requested_tier: "T1",
  kill_switch_active: false,
  tainted: false,
  event: { causation_depth: 0 },
  policy: {
    autonomy: { max_causation_depth: 3 },
    security: { allowlisted_endpoints: [] },
  },
};

function makeRepo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "uinst-devdaemon-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@uinst.local"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "UInst Test"], { cwd: dir });
  writeFileSync(path.join(dir, "calc.mjs"), "export const sum = (a, b) => a - b;\n");
  writeFileSync(
    path.join(dir, "calc.test.mjs"),
    "import assert from 'node:assert/strict'; import { sum } from './calc.mjs'; assert.equal(sum(4, 6), 10);\n"
  );
  execFileSync("git", ["add", "."], { cwd: dir });
  execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: dir });
  return dir;
}

test("Dev Daemon retries compiler feedback, keeps working tree untouched, applies with WAL handle, and undoes byte-exact", async () => {
  const repo = makeRepo();
  const wtBase = mkdtempSync(path.join(os.tmpdir(), "uinst-dd-wt-"));
  const original = readFileSync(path.join(repo, "calc.mjs"), "utf8");

  try {
    const candidate = await generateShadowPatch({
      repoRoot: repo,
      worktreeBaseDir: wtBase,
      failureContext: "AssertionError: sum(4, 6) returned -2",
      policyInput: ALLOW_POLICY_INPUT,
      verifyCommands: [{ name: "unit", command: process.execPath, args: ["calc.test.mjs"] }],
      proposePatch: ({ attempt }) =>
        attempt === 0
          ? { "calc.mjs": "export const sum = (a, b) => a * b;\n" }
          : { "calc.mjs": "export const sum = (a, b) => a + b;\n" },
    });

    assert.equal(candidate.state, STATES.SHADOW_READY);
    assert.ok(candidate.history.includes(STATES.RETRYING_COMPILER_FEEDBACK));
    // Working tree MUST remain 100% untouched during shadow verification.
    assert.equal(readFileSync(path.join(repo, "calc.mjs"), "utf8"), original);

    let persistedBeforeWrite = false;
    const applied = await applyShadowPatch(candidate, {
      walPersistRollback: (handle) => {
        assert.equal(readFileSync(path.join(repo, "calc.mjs"), "utf8"), original);
        assert.ok(handle.handleId.startsWith("rb-"));
        persistedBeforeWrite = true;
      },
    });
    assert.equal(persistedBeforeWrite, true);
    assert.equal(applied.state, STATES.APPLIED_VERIFIED);
    assert.equal(readFileSync(path.join(repo, "calc.mjs"), "utf8"), "export const sum = (a, b) => a + b;\n");

    const undone = await undoShadowPatch(repo, applied.rollbackHandle);
    assert.equal(undone.state, STATES.ROLLED_BACK);
    assert.equal(readFileSync(path.join(repo, "calc.mjs"), "utf8"), original);
  } finally {
    rmSync(repo, { recursive: true, force: true });
    rmSync(wtBase, { recursive: true, force: true });
  }
});

test("Dev Daemon enforces R-DEV-5 Immutable Test Guard and optimistic-lock conflict rejection", async () => {
  const repo = makeRepo();
  const wtBase = mkdtempSync(path.join(os.tmpdir(), "uinst-dd-guard-"));
  try {
    const blocked = await generateShadowPatch({
      repoRoot: repo,
      worktreeBaseDir: wtBase,
      failureContext: "test failed",
      policyInput: ALLOW_POLICY_INPUT,
      verifyCommands: [{ name: "unit", command: process.execPath, args: ["calc.test.mjs"] }],
      proposePatch: () => ({ "calc.test.mjs": "export {};\n" }),
    });
    assert.equal(blocked.state, STATES.FAILED_FALLBACK_T0);
    assert.match(blocked.reason, /R-DEV-5 Immutable Test Guard/);

    const ready = await generateShadowPatch({
      repoRoot: repo,
      worktreeBaseDir: wtBase,
      failureContext: "sum bug",
      policyInput: ALLOW_POLICY_INPUT,
      verifyCommands: [{ name: "unit", command: process.execPath, args: ["calc.test.mjs"] }],
      proposePatch: () => ({ "calc.mjs": "export const sum = (a, b) => a + b;\n" }),
    });
    assert.equal(ready.state, STATES.SHADOW_READY);

    // Developer edits calc.mjs concurrently -> apply MUST fail optimistic lock.
    writeFileSync(path.join(repo, "calc.mjs"), "export const sum = (a, b) => a + b + 1;\n");
    await assert.rejects(() => applyShadowPatch(ready), /Optimistic lock failed/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
    rmSync(wtBase, { recursive: true, force: true });
  }
});
