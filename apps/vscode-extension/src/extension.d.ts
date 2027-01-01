export interface TelemetrySummary {
  model?: string;
  latencyMs?: number;
  cache?: string;
  estCostUsd?: number;
  redactedCount?: number;
}

export function renderPorscheReflexHud(options?: {
  rootCauseLines?: string[];
  diffLines?: string[];
  pulseState?: "observing" | "shadow_ready" | "circuit_tripped";
  telemetry?: TelemetrySummary;
  cspNonce?: string;
}): string;

export class UInstIpcClient {
  constructor(options?: { socketPath?: string; tokenPath?: string; token?: string | null; timeoutMs?: number });
  health(): Promise<{ statusCode?: number; data: unknown }>;
  route(eventPayload: Record<string, unknown>): Promise<{ statusCode?: number; data: unknown }>;
}

export function activate(
  context: { subscriptions: unknown[] },
  options: { vscodeApi: Record<string, unknown>; ipcClient?: UInstIpcClient; handlers?: Record<string, unknown> }
): Record<string, unknown>;

export function deactivate(): void;
