export type ZeroPromptIntent =
  | "explain_error"
  | "refactor_selection"
  | "draft_sql"
  | "summarize_diff";

export const INTENTS: Record<string, ZeroPromptIntent>;

export function evaluatePrivacyFirewall(input?: {
  appName?: string;
  windowTitle?: string;
  optInCapture?: boolean;
}): { allowed: boolean; reason: string; matchedRule: string | null };

export function captureContextSafely(input?: Record<string, unknown>): {
  captured: boolean;
  degraded: boolean;
  reason: string;
  matchedRule: string | null;
  context: Record<string, unknown> | null;
};

export function classifyZeroPromptIntent(ctx: Record<string, unknown>): {
  intent: ZeroPromptIntent;
  confidence: number;
};

export function buildNonceFencedPrompt(options: {
  systemInstruction: string;
  untrustedPayload: string;
  nonce?: string;
}): { nonce: string; prompt: string };

export function formatSseEvent(event: string, data: unknown): string;

export function buildZeroPromptRequest(input: Record<string, unknown>): Record<string, unknown>;
