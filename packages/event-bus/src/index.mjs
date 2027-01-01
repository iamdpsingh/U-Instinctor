import { HardenedDlq } from "./dlq.mjs";

export { HardenedDlq };

const SAFE_SEGMENT = /^[A-Za-z0-9_-]+$/;
export const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_BURST = 100;
export const DEFAULT_RATE_PER_SEC = 20;

export function buildJetStreamSubject(tenantId, pack) {
  if (!SAFE_SEGMENT.test(String(tenantId)) || !SAFE_SEGMENT.test(String(pack))) {
    throw new Error(`Invalid JetStream subject segment (wildcard injection denied): ${tenantId}.${pack}`);
  }
  return `uinst.v1.${tenantId}.${pack}`;
}

/**
 * Subject-isolated NATS JetStream spine with 24h Nats-Msg-Id deduplication and
 * workspace token-bucket shedding (burst=100, 20/s) that preserves `critical` severity.
 */
export class JetStreamEventBus {
  constructor({
    burst = DEFAULT_BURST,
    ratePerSec = DEFAULT_RATE_PER_SEC,
    dedupWindowMs = DEDUP_WINDOW_MS,
    nowFn = () => Date.now(),
  } = {}) {
    this.burst = burst;
    this.ratePerSec = ratePerSec;
    this.dedupWindowMs = dedupWindowMs;
    this.nowFn = nowFn;
    this.seenMsgIds = new Map();
    this.buckets = new Map();
    this.streams = new Map();
    this.dlq = new HardenedDlq({ nowFn });
  }

  _consumeToken(workspaceKey) {
    const now = this.nowFn();
    let b = this.buckets.get(workspaceKey);
    if (!b) {
      b = { tokens: this.burst, lastRefillMs: now };
      this.buckets.set(workspaceKey, b);
    }
    const elapsedSec = Math.max(0, (now - b.lastRefillMs) / 1000);
    b.tokens = Math.min(this.burst, b.tokens + elapsedSec * this.ratePerSec);
    b.lastRefillMs = now;
    if (b.tokens >= 1) {
      b.tokens -= 1;
      return true;
    }
    return false;
  }

  publish({ tenantId, workspaceId, pack, idempotencyKey, severity = "info", payload, ttlSeconds = 300 }) {
    const subject = buildJetStreamSubject(tenantId, pack);
    const now = this.nowFn();

    // 24h Nats-Msg-Id deduplication per tenant stream.
    const dedupKey = `${subject}::${idempotencyKey}`;
    const seenAt = this.seenMsgIds.get(dedupKey);
    if (seenAt !== undefined && now - seenAt < this.dedupWindowMs) {
      return { accepted: true, duplicate: true, subject };
    }

    // Token-bucket ingress shedding; strictly preserve `critical` events.
    const wsKey = `${tenantId}::${workspaceId}`;
    if (severity !== "critical" && !this._consumeToken(wsKey)) {
      return { accepted: false, shed: true, reason: "workspace_rate_limit_shed", subject };
    }

    this.seenMsgIds.set(dedupKey, now);
    if (!this.streams.has(subject)) this.streams.set(subject, []);
    const msg = {
      subject,
      headers: { "Nats-Msg-Id": idempotencyKey },
      severity,
      payload,
      createdAtMs: now,
      ttlSeconds,
    };
    this.streams.get(subject).push(msg);
    return { accepted: true, duplicate: false, subject, seq: this.streams.get(subject).length };
  }

  streamMessages(tenantId, pack) {
    return [...(this.streams.get(buildJetStreamSubject(tenantId, pack)) ?? [])];
  }
}
