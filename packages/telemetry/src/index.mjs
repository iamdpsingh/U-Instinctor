import { ALLOWED_PROMETHEUS_LABELS, buildGenAiSpanAttributes, GEN_AI_ATTRS, UINST_ATTRS } from "./semconv.mjs";

export { ALLOWED_PROMETHEUS_LABELS, buildGenAiSpanAttributes, GEN_AI_ATTRS, UINST_ATTRS };

/**
 * Cardinality-guarded Prometheus counter/histogram registry preventing label explosions (`T3.5`).
 */
export class CardinalityGuardedMetrics {
  constructor({ maxSeriesPerMetric = 500 } = {}) {
    this.maxSeriesPerMetric = maxSeriesPerMetric;
    this.counters = new Map();
  }

  _validateLabels(labels) {
    const entries = Object.entries(labels).sort(([a], [b]) => a.localeCompare(b));
    for (const [k, v] of entries) {
      if (!ALLOWED_PROMETHEUS_LABELS.has(k)) {
        throw new Error(`High-cardinality or unapproved Prometheus label rejected: '${k}'`);
      }
      if (String(v).length > 64) {
        throw new Error(`Prometheus label value for '${k}' exceeds 64-char cardinality guard`);
      }
    }
    return entries.map(([k, v]) => `${k}="${String(v).replace(/"/g, '\\"')}"`).join(",");
  }

  inc(metricName, labels = {}, delta = 1) {
    const labelStr = this._validateLabels(labels);
    if (!this.counters.has(metricName)) {
      this.counters.set(metricName, new Map());
    }
    const series = this.counters.get(metricName);
    if (!series.has(labelStr) && series.size >= this.maxSeriesPerMetric) {
      throw new Error(`Cardinality limit (${this.maxSeriesPerMetric}) exceeded for metric '${metricName}'`);
    }
    series.set(labelStr, (series.get(labelStr) ?? 0) + delta);
  }

  toPrometheusText() {
    const lines = [];
    for (const [name, series] of this.counters.entries()) {
      lines.push(`# TYPE ${name} counter`);
      for (const [labelStr, val] of series.entries()) {
        lines.push(labelStr ? `${name}{${labelStr}} ${val}` : `${name} ${val}`);
      }
    }
    return `${lines.join("\n")}\n`;
  }
}
