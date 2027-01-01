export interface VerificationStep {
  name?: string;
  command: string;
  args?: string[];
  timeoutMs?: number;
}

export interface CommandResult {
  name?: string;
  exitCode: number;
  timedOut: boolean;
  durationMs: number;
  strategy: string;
  stdout: string;
  stderr: string;
}

export interface SandboxVerificationResult {
  passed: boolean;
  baseSha: string;
  worktreeId: string;
  strategy: string;
  results: CommandResult[];
}

export function defaultWorktreeRoot(): string;
export function buildCleanEnv(extraAllowed?: Record<string, string>): Record<string, string>;
export function detectConfinementStrategy(): string;
export function createDetachedWorktree(
  repoRoot: string,
  baseRef?: string,
  worktreeBaseDir?: string
): Promise<{ id: string; worktreePath: string; baseSha: string }>;
export function removeWorktreeWithBackoff(
  repoRoot: string,
  worktreePath: string,
  maxAttempts?: number
): Promise<boolean>;
export function gcOrphanWorktrees(
  repoRoot: string,
  maxAgeMs?: number,
  worktreeBaseDir?: string
): Promise<string[]>;
export function runConfinedCommand(options: {
  command: string;
  args?: string[];
  cwd?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
  extraEnv?: Record<string, string>;
}): Promise<CommandResult>;
export function runSandboxedVerification(options: {
  repoRoot: string;
  baseRef?: string;
  patchFiles?: Record<string, string>;
  commands: VerificationStep[];
  timeoutMs?: number;
  worktreeBaseDir?: string;
}): Promise<SandboxVerificationResult>;
