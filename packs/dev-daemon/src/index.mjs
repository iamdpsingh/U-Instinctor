import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { evaluateAutonomy, redactText } from "@uinst/native-core";
import { runSandboxedVerification } from "@uinst/sandbox-runner";

import {
  ALLOWED_TRANSITIONS,
  assertNoTestFileMutation,
  isImmutableTestPath,
  MAX_COMPILER_RETRIES,
  ShadowPatchStateMachine,
  STATES,
} from "./state-machine.mjs";

const execFileAsync = promisify(execFile);

export {
  ALLOWED_TRANSITIONS,
  assertNoTestFileMutation,
  isImmutableTestPath,
  MAX_COMPILER_RETRIES,
  ShadowPatchStateMachine,
  STATES,
};

function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

async function git(repoRoot, args) {
  const { stdout } = await execFileAsync("git", args, {
    cwd: repoRoot,
    env: { PATH: process.env.PATH ?? "", HOME: os.homedir() },
    timeout: 15_000,
  });
  return stdout.trim();
}

function assertInsideRepo(repoRoot, relPath) {
  const resolvedRoot = path.resolve(repoRoot);
  const resolved = path.resolve(resolvedRoot, relPath);
  if (!resolved.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Patch path escapes repository root: ${relPath}`);
  }
  return resolved;
}

async function snapshotBaseFiles(repoRoot, relPaths) {
  const hashes = {};
  const contents = {};
  for (const rel of relPaths) {
    const abs = assertInsideRepo(repoRoot, rel);
    try {
      const buf = await readFile(abs);
      hashes[rel] = sha256Hex(buf);
      contents[rel] = buf.toString("base64");
    } catch {
      hashes[rel] = null;
      contents[rel] = null;
    }
  }
  return { hashes, contents };
}

/**
 * Generates and sandbox-verifies a Shadow Patch with zero active working-tree mutations.
 */
export async function generateShadowPatch({
  repoRoot,
  failureContext,
  proposePatch,
  verifyCommands,
  policyInput,
  worktreeBaseDir,
}) {
  const sm = new ShadowPatchStateMachine();
  const patchId = `sp-${randomBytes(4).toString("hex")}`;
  const redacted = redactText(failureContext);
  sm.transition(STATES.REDACTED_SLICED);
  sm.transition(STATES.TRIAGED);

  const enrichedPolicyInput = {
    kill_switch_active: false,
    requested_tier: "T1",
    rollback_handle_id: `rb-${patchId}`,
    tainted: false,
    ...policyInput,
    event: {
      causation_depth: 0,
      ...(policyInput?.event ?? {}),
      redaction_state: {
        status: redacted.status,
        policy_version: redacted.policy_version,
        redacted_count: redacted.redacted_count,
        scanner_digest: redacted.scanner_digest,
      },
    },
    policy: policyInput?.policy ?? {
      autonomy: { max_causation_depth: 3 },
      security: { allowlisted_endpoints: [] },
    },
  };

  const decision = evaluateAutonomy(enrichedPolicyInput);
  if (!decision.allow) {
    sm.transition(STATES.FAILED_FALLBACK_T0);
    return {
      state: sm.state,
      history: sm.history,
      reason: decision.reason ?? "policy.blocked",
      redactedCount: redacted.redacted_count,
    };
  }
  sm.transition(STATES.POLICY_EVALUATED);

  let lastStderr = redacted.scrubbed;
  let candidateFiles = null;
  let verification = null;

  for (let attempt = 0; attempt <= MAX_COMPILER_RETRIES; attempt += 1) {
    candidateFiles = await proposePatch({ attempt, feedback: lastStderr });
    if (!candidateFiles || Object.keys(candidateFiles).length === 0) {
      sm.transition(STATES.FAILED_FALLBACK_T0);
      return { state: sm.state, history: sm.history, reason: "empty_patch" };
    }
    try {
      assertNoTestFileMutation(candidateFiles);
    } catch (err) {
      sm.transition(STATES.FAILED_FALLBACK_T0);
      return { state: sm.state, history: sm.history, reason: err.message };
    }

    sm.transition(STATES.PATCH_PROPOSED);
    sm.transition(STATES.SANDBOX_VERIFYING);

    verification = await runSandboxedVerification({
      repoRoot,
      patchFiles: candidateFiles,
      commands: verifyCommands,
      worktreeBaseDir,
    });

    if (verification.passed) {
      sm.transition(STATES.SHADOW_READY);
      const { hashes } = await snapshotBaseFiles(repoRoot, Object.keys(candidateFiles));
      return {
        id: patchId,
        state: sm.state,
        history: sm.history,
        repoRoot,
        baseSha: verification.baseSha,
        baseFileHashes: hashes,
        patchFiles: candidateFiles,
        verification,
        redactedCount: redacted.redacted_count,
      };
    }

    const failedStep = verification.results[verification.results.length - 1];
    lastStderr = failedStep ? `${failedStep.stderr}\n${failedStep.stdout}`.trim() : "verification failed";

    if (attempt < MAX_COMPILER_RETRIES) {
      sm.transition(STATES.RETRYING_COMPILER_FEEDBACK);
    } else {
      sm.transition(STATES.FAILED_FALLBACK_T0);
      return {
        state: sm.state,
        history: sm.history,
        reason: "max_compiler_retries_exhausted",
        lastStderr,
      };
    }
  }

  return { state: STATES.FAILED_FALLBACK_T0, history: sm.history, reason: "unexpected_exit" };
}

/**
 * Optimistic-lock Apply gate: verifies HEAD + target SHA-256, persists rollback handle BEFORE writing.
 */
export async function applyShadowPatch(candidate, { walPersistRollback } = {}) {
  if (candidate.state !== STATES.SHADOW_READY) {
    throw new Error(`Cannot apply candidate in state ${candidate.state}`);
  }
  assertNoTestFileMutation(candidate.patchFiles);

  const currentHead = await git(candidate.repoRoot, ["rev-parse", "HEAD"]);
  if (currentHead !== candidate.baseSha) {
    throw new Error(`Optimistic lock failed: HEAD changed (${candidate.baseSha} -> ${currentHead})`);
  }

  const relPaths = Object.keys(candidate.patchFiles);
  const { hashes, contents } = await snapshotBaseFiles(candidate.repoRoot, relPaths);
  for (const rel of relPaths) {
    if (hashes[rel] !== candidate.baseFileHashes[rel]) {
      throw new Error(`Optimistic lock failed: ${rel} was modified since shadow verification`);
    }
  }

  const rollbackHandle = {
    handleId: `rb-${candidate.id}-${Date.now()}`,
    baseSha: currentHead,
    preImageHashes: hashes,
    preImageBase64: contents,
    createdAt: new Date().toISOString(),
  };

  if (typeof walPersistRollback === "function") {
    await walPersistRollback(rollbackHandle);
  }

  for (const [rel, nextContent] of Object.entries(candidate.patchFiles)) {
    const abs = assertInsideRepo(candidate.repoRoot, rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, nextContent, "utf8");
  }

  return {
    state: STATES.APPLIED_VERIFIED,
    rollbackHandle,
  };
}

/**
 * Instant 1-click Undo restoring every touched file byte-exact from the persisted rollback handle.
 */
export async function undoShadowPatch(repoRoot, rollbackHandle) {
  for (const [rel, encoded] of Object.entries(rollbackHandle.preImageBase64)) {
    const abs = assertInsideRepo(repoRoot, rel);
    if (encoded === null) {
      await rm(abs, { force: true });
    } else {
      const buf = Buffer.from(encoded, "base64");
      await writeFile(abs, buf);
      const actualHash = sha256Hex(await readFile(abs));
      if (actualHash !== rollbackHandle.preImageHashes[rel]) {
        throw new Error(`Undo integrity check failed for ${rel}`);
      }
    }
  }
  return { state: STATES.ROLLED_BACK, handleId: rollbackHandle.handleId };
}
