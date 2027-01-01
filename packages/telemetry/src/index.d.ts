export const GEN_AI_ATTRS: Record<string, string>;
export const UINST_ATTRS: Record<string, string>;
export const ALLOWED_PROMETHEUS_LABELS: Set<string>;
export function buildGenAiSpanAttributes(input: Record<string, unknown>): Record<string, unknown>;

export class CardinalityGuardedMetrics {
  constructor(options?: { maxSeriesPerMetric?: number });
  inc(metricName: string, labels?: Record<string, string>, delta?: number): void;
  toPrometheusText(): string;
}
