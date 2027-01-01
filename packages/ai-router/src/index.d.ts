export interface ModelCatalogEntry {
  provider: string;
  modelId: string;
  protocol: "openai-compatible" | "anthropic" | "gemini" | "ollama" | "vllm";
  baseUrl: string;
  regions: string[];
  qualityScore: number;
  estCostMicroUsd: number;
  p95LatencyMs: number;
  timeoutMs?: number;
}

export function parseSseEvents(rawText: string): Array<{ event: string; data: string }>;
export function rankParetoCandidates(
  catalog: ModelCatalogEntry[],
  options: Record<string, unknown>
): Array<{ model: ModelCatalogEntry; utility: number }>;

export class HttpProviderPort {
  constructor(options?: { fetchImpl?: typeof fetch; defaultTimeoutMs?: number });
  invoke(entry: ModelCatalogEntry, request: Record<string, unknown>): Promise<Record<string, unknown>>;
}

export class ModelHealthTracker {
  constructor(options?: Record<string, unknown>);
  isAvailable(provider: string, modelId: string): boolean;
  recordSuccess(provider: string, modelId: string, opts?: { jsonValid?: boolean }): void;
  recordFailure(provider: string, modelId: string): void;
  getState(provider: string, modelId: string): Record<string, unknown>;
}

export class MultiProviderAiRouter {
  constructor(options?: Record<string, unknown>);
  route(req: Record<string, unknown>): Promise<Record<string, unknown>>;
}
