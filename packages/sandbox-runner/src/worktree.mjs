import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function defaultWorktreeRoot() {
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, "uinst", "wt");
  }
  return path.join(os.tmpdir(), "uinst-wt");
}

async function git(repoRoot, args) {
  const { stdout } = await execFileAsync("git", args, {
    cwd: repoRoot,
    env: { PATH: process.env.PATH ?? "", HOME: os.homedir() },
    timeout: 15_000,
  });
  return stdout.trim();
}

/**
 * Creates a detached Git worktree in OS temp (excluded from IDE indexers).
 */
export async function createDetachedWorktree(
  repoRoot,
  baseRef = "HEAD",
  worktreeBaseDir = defaultWorktreeRoot()
) {
  await mkdir(worktreeBaseDir, { recursive: true, mode: 0o700 });
  const baseSha = await git(repoRoot, ["rev-parse", baseRef]);
  const id = `wt-${Date.now()}-${randomBytes(4).toString("hex")}`;
  const worktreePath = path.join(worktreeBaseDir, id);

  await git(repoRoot, ["worktree", "add", "--detach", worktreePath, baseSha]);
  return { id, worktreePath, baseSha };
}

/**
 * Removes a detached Git worktree with exponential backoff and prunes metadata.
 */
export async function removeWorktreeWithBackoff(repoRoot, worktreePath, maxAttempts = 4) {
  let lastErr = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      await git(repoRoot, ["worktree", "remove", "--force", worktreePath]);
      await git(repoRoot, ["worktree", "prune"]);
      return true;
    } catch (err) {
      lastErr = err;
      await rm(worktreePath, { recursive: true, force: true }).catch(() => {});
      const delayMs = 50 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  await git(repoRoot, ["worktree", "prune"]).catch(() => {});
  if (lastErr) {
    try {
      await stat(worktreePath);
      throw lastErr;
    } catch {
      return true;
    }
  }
  return true;
}

/**
 * Daemon-boot garbage collector removing orphan detached worktrees older than `maxAgeMs`.
 */
export async function gcOrphanWorktrees(
  repoRoot,
  maxAgeMs = 3_600_000,
  worktreeBaseDir = defaultWorktreeRoot()
) {
  const removed = [];
  let entries = [];
  try {
    entries = await readdir(worktreeBaseDir, { withFileTypes: true });
  } catch {
    return removed;
  }

  const now = Date.now();
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith("wt-")) {
      continue;
    }
    const fullPath = path.join(worktreeBaseDir, entry.name);
    const info = await stat(fullPath).catch(() => null);
    if (!info) {
      continue;
    }
    if (maxAgeMs === 0 || now - info.mtimeMs >= maxAgeMs) {
      await removeWorktreeWithBackoff(repoRoot, fullPath);
      removed.push(fullPath);
    }
  }
  return removed;
}
