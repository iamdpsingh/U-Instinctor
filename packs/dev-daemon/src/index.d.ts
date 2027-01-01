export type ShadowPatchState =
  | "OBSERVED"
  | "REDACTED_SLICED"
  | "TRIAGED"
  | "POLICY_EVALUATED"
  | "PATCH_PROPOSED"
  | "SANDBOX_VERIFYING"
  | "RETRYING_COMPILER_FEEDBACK"
  | "SHADOW_READY"
  | "APPLYING_LOCKED"
  | "APPLIED_VERIFIED"
  | "ROLLED_BACK"
  | "DISMISSED"
  | "FAILED_FALLBACK_T0";

export const MAX_COMPILER_RETRIES: number;
export const STATES: Record<ShadowPatchState, ShadowPatchState>;
export const ALLOWED_TRANSITIONS: Record<ShadowPatchState, ShadowPatchState[]>;

export function isImmutableTestPath(relPath: string): boolean;
export function assertNoTestFileMutation(patchFiles: Record<string, string>): void;

export interface RollbackHandle {
  handleId: string;
  baseSha: string;
  preImageHashes: Record<string, string | null>;
  preImageBase64: Record<string, string | null>;
  createdAt: string;
}

export function generateShadowPatch(options: {
  repoRoot: string;
  failureContext: string;
  proposePatch: (ctx: { attempt: number; feedback: string }) => Promise<Record<string, string>> | Record<string, string>;
  verifyCommands: Array<{ name?: string; command: string; args?: string[]; timeoutMs?: number }>;
  policyInput: Record<string, unknown>;
  worktreeBaseDir?: string;
}): Promise<Record<string, unknown>>;

export function applyShadowPatch(
  candidate: Record<string, unknown>,
  options?: { walPersistRollback?: (handle: RollbackHandle) => Promise<void> | void }
): Promise<{ state: "APPLIED_VERIFIED"; rollbackHandle: RollbackHandle }>;

export function undoShadowPatch(
  repoRoot: string,
  rollbackHandle: RollbackHandle
): Promise<{ state: "ROLLED_BACK"; handleId: string }>;
