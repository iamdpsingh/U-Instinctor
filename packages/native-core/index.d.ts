export interface NativeCoreInfo {
  crate_name: string;
  version: string;
  capabilities: string[];
}

export interface RedactionOutput {
  scrubbed: string;
  status: "verified_clean" | "redacted" | "blocked";
  policy_version: string;
  redacted_count: number;
  scanner_digest: string;
}

export function loadNativeBridge(): {
  nativeCoreInfoJson: () => string;
  redactTextJson: (input: string, policyVersion: string, scrubPii: boolean) => string;
  sealAuditEntryJson: (entryJson: string) => string;
  verifyAuditChainJson: (entriesJson: string) => boolean;
  evaluateAutonomyJson: (inputJson: string) => string;
  sliceCodeContextJson: (language: string, source: string, focusLine: number, maxTokens: number) => string;
} | null;
