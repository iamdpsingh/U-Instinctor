import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  buildCleanEnv,
  DEFAULT_MAX_MEMORY_MB,
  DEFAULT_TIMEOUT_MS,
  detectConfinementStrategy,
  runConfinedCommand,
} from "./confinement.mjs";
import {
  createDetachedWorktree,
  defaultWorktreeRoot,
  gcOrphanWorktrees,
  removeWorktreeWithBackoff,
} from "./worktree.mjs";

export {
  buildCleanEnv,
  createDetachedWorktree,
  DEFAULT_MAX_MEMORY_MB,
  DEFAULT_TIMEOUT_MS,
  defaultWorktreeRoot,
  detectConfinementStrategy,
  gcOrphanWorktrees,
  removeWorktreeWithBackoff,
  runConfinedCommand,
};

function assertInsideRoot(root, relPath) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(resolvedRoot, relPath);
  if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Path escapes detached worktree: ${relPath}`);
  }
  return resolvedTarget;
}

/**
 * Stages a proposed patch exclusively inside an ephemeral detached Git worktree,
 * runs deterministic verification commands under `network_egress=deny_all`,
 * and guarantees cleanup with zero mutations to the developer's active working tree.
 */
export async function runSandboxedVerification({
  repoRoot,
  baseRef = "HEAD",
  patchFiles = {},
  commands = [],
  timeoutMs = DEFAULT_TIMEOUT_MS,
  worktreeBaseDir = defaultWorktreeRoot(),
}) {
  const wt = await createDetachedWorktree(repoRoot, baseRef, worktreeBaseDir);
  const results = [];

  try {
    for (const [relPath, content] of Object.entries(patchFiles)) {
      const target = assertInsideRoot(wt.worktreePath, relPath);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content, "utf8");
    }

    for (const step of commands) {
      const res = await runConfinedCommand({
        command: step.command,
        args: step.args ?? [],
        cwd: wt.worktreePath,
        timeoutMs: step.timeoutMs ?? timeoutMs,
      });
      results.push({ name: step.name ?? step.command, ...res });
      if (res.exitCode !== 0) {
        break;
      }
    }

    const passed = results.length === commands.length && results.every((r) => r.exitCode === 0);
    return {
      passed,
      baseSha: wt.baseSha,
      worktreeId: wt.id,
      strategy: detectConfinementStrategy(),
      results,
    };
  } finally {
    await removeWorktreeWithBackoff(repoRoot, wt.worktreePath);
  }
}
