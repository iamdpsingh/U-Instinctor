/**
 * RFC 9457 Problem Details formatter & 24h Idempotency-Key replay store (`T3.6`).
 */

export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

export function problemDetails({ status, title, detail, type = "about:blank", instance = "", correlationId = "" }) {
  return {
    type,
    title,
    status,
    detail,
    instance,
    ...(correlationId ? { correlation_id: correlationId } : {}),
  };
}

export class IdempotencyStore {
  constructor({ ttlMs = IDEMPOTENCY_TTL_MS, nowFn = () => Date.now() } = {}) {
    this.ttlMs = ttlMs;
    this.nowFn = nowFn;
    this.entries = new Map();
  }

  get(scopeKey) {
    const entry = this.entries.get(scopeKey);
    if (!entry) return null;
    if (this.nowFn() >= entry.expiresAtMs) {
      this.entries.delete(scopeKey);
      return null;
    }
    return entry.response;
  }

  set(scopeKey, response) {
    this.entries.set(scopeKey, { response, expiresAtMs: this.nowFn() + this.ttlMs });
  }
}
