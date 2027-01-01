import { evaluateAutonomy, redactText } from "@uinst/native-core";

/**
 * Hardened DLQ quarantine & 3-gate replay inspector (`T3.4`, Constitution §5.9):
 *   Gate 1: Fresh `@uinst/native-core` redaction scan
 *   Gate 2: Explicit TTL freshness check (expired rows marked EXPIRED, never replayed)
 *   Gate 3: Fresh `@uinst/native-core` Rego dry-run (`allow === true`)
 */
export class HardenedDlq {
  constructor({ nowFn = () => Date.now() } = {}) {
    this.nowFn = nowFn;
    this.quarantine = new Map();
  }

  quarantineEvent(event, reason) {
    const id = event.idempotencyKey;
    const record = {
      ...event,
      dlqReason: reason,
      status: "QUARANTINED",
      quarantinedAtMs: this.nowFn(),
    };
    this.quarantine.set(id, record);
    return record;
  }

  inspectAndReplay(idempotencyKey, policyInput) {
    const record = this.quarantine.get(idempotencyKey);
    if (!record) {
      return { replayed: false, status: "NOT_FOUND", reason: "dlq_record_missing" };
    }

    // Gate 2 (TTL): reject expired offline/DLQ events immediately so stale actions never fire.
    const expiresAtMs = record.createdAtMs + record.ttlSeconds * 1000;
    if (this.nowFn() > expiresAtMs) {
      record.status = "EXPIRED";
      return { replayed: false, status: "EXPIRED", reason: "ttl_expired_stale_event" };
    }

    // Gate 1: Fresh native Rust redaction pass.
    const payloadStr = typeof record.payload === "string" ? record.payload : JSON.stringify(record.payload);
    const redacted = redactText(payloadStr);

    // Gate 3: Fresh native Rust Rego autonomy dry-run.
    const decision = evaluateAutonomy({
      ...policyInput,
      event: {
        causation_depth: record.causationDepth ?? 0,
        ...(policyInput?.event ?? {}),
        redaction_state: {
          status: redacted.status,
          policy_version: redacted.policy_version,
          redacted_count: redacted.redacted_count,
          scanner_digest: redacted.scanner_digest,
        },
      },
    });

    if (!decision.allow) {
      record.status = "BLOCKED";
      return { replayed: false, status: "BLOCKED", reason: decision.reason };
    }

    record.status = "REPLAYED";
    return {
      replayed: true,
      status: "REPLAYED",
      scrubbedPayload: redacted.scrubbed,
      redactedCount: redacted.redacted_count,
    };
  }
}
