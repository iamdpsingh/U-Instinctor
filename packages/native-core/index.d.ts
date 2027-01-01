export interface NativeBridge {
  nativeCoreInfoJson(): string;
  redactTextJson(input: string, policyVersion: string, scrubPii: boolean): string;
  sealAuditEntryJson(entryJson: string): string;
  verifyAuditChainJson(entriesJson: string): boolean;
  evaluateAutonomyJson(inputJson: string): string;
  sliceCodeContextJson(language: string, source: string, focusLine: number, maxTokens: number): string;
}

export interface RedactionResult {
  scrubbed: string;
  status: string;
  policy_version: string;
  redacted_count: number;
  scanner_digest: string;
}

export interface PolicyDecision {
  allow: boolean;
  decision: string;
  reason: string;
  policy_version?: string;
}

export function loadNativeBridge(): NativeBridge | null;
export function redactText(input: string, policyVersion?: string, scrubPii?: boolean): RedactionResult;
export function evaluateAutonomy(policyInput: Record<string, unknown>): PolicyDecision;
export function sealAuditEntry(entry: Record<string, unknown>): Record<string, unknown>;
export function verifyAuditChain(entries: Array<Record<string, unknown>>): boolean;
export function sliceCodeContext(
  language: string,
  source: string,
  focusLine: number,
  maxTokens?: number
): Record<string, unknown>;
