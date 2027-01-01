/**
 * Table-driven 13-state Shadow Patch lifecycle (Constitution §5.10A) + Immutable Test Guard (R-DEV-5).
 */

export const MAX_COMPILER_RETRIES = 2;

export const STATES = Object.freeze({
  OBSERVED: "OBSERVED",
  REDACTED_SLICED: "REDACTED_SLICED",
  TRIAGED: "TRIAGED",
  POLICY_EVALUATED: "POLICY_EVALUATED",
  PATCH_PROPOSED: "PATCH_PROPOSED",
  SANDBOX_VERIFYING: "SANDBOX_VERIFYING",
  RETRYING_COMPILER_FEEDBACK: "RETRYING_COMPILER_FEEDBACK",
  SHADOW_READY: "SHADOW_READY",
  APPLYING_LOCKED: "APPLYING_LOCKED",
  APPLIED_VERIFIED: "APPLIED_VERIFIED",
  ROLLED_BACK: "ROLLED_BACK",
  DISMISSED: "DISMISSED",
  FAILED_FALLBACK_T0: "FAILED_FALLBACK_T0",
});

export const ALLOWED_TRANSITIONS = Object.freeze({
  OBSERVED: ["REDACTED_SLICED", "FAILED_FALLBACK_T0"],
  REDACTED_SLICED: ["TRIAGED", "FAILED_FALLBACK_T0"],
  TRIAGED: ["POLICY_EVALUATED", "DISMISSED", "FAILED_FALLBACK_T0"],
  POLICY_EVALUATED: ["PATCH_PROPOSED", "FAILED_FALLBACK_T0"],
  PATCH_PROPOSED: ["SANDBOX_VERIFYING", "FAILED_FALLBACK_T0"],
  SANDBOX_VERIFYING: ["SHADOW_READY", "RETRYING_COMPILER_FEEDBACK", "FAILED_FALLBACK_T0"],
  RETRYING_COMPILER_FEEDBACK: ["PATCH_PROPOSED", "FAILED_FALLBACK_T0"],
  SHADOW_READY: ["APPLYING_LOCKED", "DISMISSED"],
  APPLYING_LOCKED: ["APPLIED_VERIFIED", "ROLLED_BACK", "FAILED_FALLBACK_T0"],
  APPLIED_VERIFIED: ["ROLLED_BACK"],
  ROLLED_BACK: [],
  DISMISSED: [],
  FAILED_FALLBACK_T0: [],
});

const IMMUTABLE_TEST_PATTERNS = [
  /(^|\/)tests?\//i,
  /(^|\/)__tests__\//i,
  /\.test\.[^/]+$/i,
  /\.spec\.[^/]+$/i,
  /_test\.[^/]+$/i,
  /(^|\/)test_[^/]+\.py$/i,
];

export function isImmutableTestPath(relPath) {
  const normalized = String(relPath).replace(/\\/g, "/");
  return IMMUTABLE_TEST_PATTERNS.some((re) => re.test(normalized));
}

export function assertNoTestFileMutation(patchFiles) {
  const blocked = Object.keys(patchFiles).filter(isImmutableTestPath);
  if (blocked.length > 0) {
    throw new Error(`R-DEV-5 Immutable Test Guard blocked patch touching test files: ${blocked.join(", ")}`);
  }
}

export class ShadowPatchStateMachine {
  constructor() {
    this.state = STATES.OBSERVED;
    this.history = [STATES.OBSERVED];
    this.retries = 0;
  }

  transition(nextState) {
    const allowed = ALLOWED_TRANSITIONS[this.state] ?? [];
    if (!allowed.includes(nextState)) {
      throw new Error(`Invalid shadow patch transition: ${this.state} -> ${nextState}`);
    }
    if (nextState === STATES.RETRYING_COMPILER_FEEDBACK) {
      this.retries += 1;
      if (this.retries > MAX_COMPILER_RETRIES) {
        throw new Error(`Exceeded MAX_COMPILER_RETRIES (${MAX_COMPILER_RETRIES})`);
      }
    }
    this.state = nextState;
    this.history.push(nextState);
    return this.state;
  }
}
