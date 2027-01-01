/**
 * EWMA Health Scorer, 60s Half-Open Circuit Breaker, and Rolling 50-Call Model Drift Quarantine.
 */

export const CIRCUIT_OPEN_MS = 60_000;
export const DRIFT_WINDOW_SIZE = 50;
export const MIN_JSON_VALIDITY_RATE = 0.99;

export class ModelHealthTracker {
  constructor({
    ewmaAlpha = 0.25,
    failureThreshold = 3,
    openDurationMs = CIRCUIT_OPEN_MS,
    onQuarantine = null,
    nowFn = () => Date.now(),
  } = {}) {
    this.ewmaAlpha = ewmaAlpha;
    this.failureThreshold = failureThreshold;
    this.openDurationMs = openDurationMs;
    this.onQuarantine = onQuarantine;
    this.nowFn = nowFn;
    this.stats = new Map();
  }

  _key(provider, modelId) {
    return `${provider}::${modelId}`;
  }

  _entry(provider, modelId) {
    const key = this._key(provider, modelId);
    if (!this.stats.has(key)) {
      this.stats.set(key, {
        ewmaHealth: 1.0,
        consecutiveFailures: 0,
        circuitState: "closed", // closed | open | half_open
        openedAtMs: 0,
        quarantined: false,
        jsonWindow: [],
      });
    }
    return this.stats.get(key);
  }

  isAvailable(provider, modelId) {
    const s = this._entry(provider, modelId);
    if (s.quarantined) return false;
    if (s.circuitState === "open") {
      if (this.nowFn() - s.openedAtMs >= this.openDurationMs) {
        s.circuitState = "half_open";
        return true;
      }
      return false;
    }
    return true;
  }

  healthScore(provider, modelId) {
    return this._entry(provider, modelId).ewmaHealth;
  }

  recordSuccess(provider, modelId, { jsonValid = true } = {}) {
    const s = this._entry(provider, modelId);
    s.consecutiveFailures = 0;
    s.circuitState = "closed";
    s.ewmaHealth = this.ewmaAlpha * 1.0 + (1 - this.ewmaAlpha) * s.ewmaHealth;

    s.jsonWindow.push(jsonValid ? 1 : 0);
    if (s.jsonWindow.length > DRIFT_WINDOW_SIZE) {
      s.jsonWindow.shift();
    }

    if (s.jsonWindow.length === DRIFT_WINDOW_SIZE) {
      const rate = s.jsonWindow.reduce((a, b) => a + b, 0) / DRIFT_WINDOW_SIZE;
      if (rate < MIN_JSON_VALIDITY_RATE && !s.quarantined) {
        s.quarantined = true;
        this.onQuarantine?.({
          event: "router.model.quarantined",
          provider,
          modelId,
          jsonValidityRate: rate,
          windowSize: DRIFT_WINDOW_SIZE,
        });
      }
    }
  }

  recordFailure(provider, modelId) {
    const s = this._entry(provider, modelId);
    s.consecutiveFailures += 1;
    s.ewmaHealth = (1 - this.ewmaAlpha) * s.ewmaHealth;
    if (s.circuitState === "half_open" || s.consecutiveFailures >= this.failureThreshold) {
      s.circuitState = "open";
      s.openedAtMs = this.nowFn();
    }
  }

  getState(provider, modelId) {
    const s = this._entry(provider, modelId);
    return { ...s, jsonWindowSize: s.jsonWindow.length };
  }
}
