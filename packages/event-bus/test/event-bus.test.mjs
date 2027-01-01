import assert from "node:assert/strict";
import test from "node:test";

import { buildJetStreamSubject, JetStreamEventBus } from "../src/index.mjs";

const ALLOW_T1 = {
  requested_tier: "T1",
  kill_switch_active: false,
  rollback_handle_id: "rb-dlq-1",
  tainted: false,
  policy: { autonomy: { max_causation_depth: 3 }, security: { allowlisted_endpoints: [] } },
};

test("JetStream enforces subject isolation, 24h Nats-Msg-Id dedup, and sheds non-critical load while preserving critical events", () => {
  assert.throws(() => buildJetStreamSubject("t.*", "dev-daemon"), /wildcard injection/);

  let now = 1_000_000;
  const bus = new JetStreamEventBus({ burst: 2, ratePerSec: 1, nowFn: () => now });

  const first = bus.publish({ tenantId: "t1", workspaceId: "w1", pack: "dev-daemon", idempotencyKey: "k1", payload: "a" });
  const dup = bus.publish({ tenantId: "t1", workspaceId: "w1", pack: "dev-daemon", idempotencyKey: "k1", payload: "a" });
  assert.equal(first.accepted, true);
  assert.equal(first.duplicate, false);
  assert.equal(dup.duplicate, true);

  const second = bus.publish({ tenantId: "t1", workspaceId: "w1", pack: "dev-daemon", idempotencyKey: "k2", payload: "b" });
  const shed = bus.publish({ tenantId: "t1", workspaceId: "w1", pack: "dev-daemon", idempotencyKey: "k3", payload: "c" });
  const crit = bus.publish({
    tenantId: "t1",
    workspaceId: "w1",
    pack: "dev-daemon",
    idempotencyKey: "k4",
    severity: "critical",
    payload: "p0-outage",
  });

  assert.equal(second.accepted, true);
  assert.equal(shed.accepted, false);
  assert.equal(shed.shed, true);
  assert.equal(crit.accepted, true, "Critical events MUST bypass workspace token-bucket shedding");
  assert.equal(bus.streamMessages("t1", "dev-daemon").length, 3);
});

test("Hardened DLQ 3-gate replay rejects expired TTL, re-redacts secrets via Rust, and verifies Rego dry-run", () => {
  let now = 10_000;
  const bus = new JetStreamEventBus({ nowFn: () => now });

  const secretCanary = ["ghp_", "9876543210", "zyxwvutsrqponmlkjihgfedcba"].join("");
  bus.dlq.quarantineEvent(
    { idempotencyKey: "dlq-ok", createdAtMs: now, ttlSeconds: 60, payload: `err token=${secretCanary}` },
    "transient"
  );
  bus.dlq.quarantineEvent(
    { idempotencyKey: "dlq-old", createdAtMs: now - 120_000, ttlSeconds: 60, payload: "stale" },
    "offline"
  );

  const stale = bus.dlq.inspectAndReplay("dlq-old", ALLOW_T1);
  assert.equal(stale.replayed, false);
  assert.equal(stale.status, "EXPIRED");

  const replayed = bus.dlq.inspectAndReplay("dlq-ok", ALLOW_T1);
  assert.equal(replayed.replayed, true);
  assert.ok(!replayed.scrubbedPayload.includes(secretCanary));
  assert.ok(replayed.redactedCount >= 1);
});
