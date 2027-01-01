import assert from "node:assert/strict";
import test from "node:test";

import { CloudPolicyEngine, InMemoryRedisAdapter } from "../src/index.mjs";

const BASE_INPUT = {
  requested_tier: "T2",
  action_name: "restart_pod",
  tainted: false,
  config_drifted: false,
  rollback_handle_id: "rb-ops-01",
  event: { causation_depth: 0, redaction_state: { status: "verified_clean" } },
  policy: {
    autonomy: {
      max_causation_depth: 3,
      packs: { "self-healing-ops": { allowed_t2_actions: ["restart_pod"], require_t3_approval_actions: [] } },
    },
    security: { allowlisted_endpoints: [] },
  },
};

test("100-worker budget concurrency race has 0 micro-USD overruns, emits 80% warning, and reconciles refunds", async () => {
  const warnings = [];
  const redis = new InMemoryRedisAdapter();
  const engine = new CloudPolicyEngine({ redis, onBudgetWarning: (w) => warnings.push(w) });

  const results = await Promise.all(
    Array.from({ length: 100 }, () =>
      engine.reserveBudget({
        tenantId: "t-race",
        workspaceId: "ws-1",
        reserveMicroUsd: 1_000_000, // $1.00
        wsDailyCapMicroUsd: 25_000_000, // $25.00
        tenantMonthlyCapMicroUsd: 100_000_000,
      })
    )
  );

  const succeeded = results.filter((r) => r.allowed);
  const blocked = results.filter((r) => !r.allowed);
  assert.equal(succeeded.length, 25);
  assert.equal(blocked.length, 75);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].event, "budget.warning.80pct");

  const rel = await engine.releaseBudget({ tenantId: "t-race", workspaceId: "ws-1", refundMicroUsd: 5_000_000 });
  assert.equal(rel.released, true);
  assert.equal(rel.wsUsed, 20_000_000);
});

test("Global Kill Switch propagates < 1s across nodes, cooldown lock blocks duplicate T2, and OPA timeout fails closed", async () => {
  const sharedBus = new InMemoryRedisAdapter();
  const nodeA = new CloudPolicyEngine({ redis: sharedBus });
  const nodeB = new CloudPolicyEngine({ redis: sharedBus });

  // Cooldown lock prevents duplicate T2 on same resource.
  assert.equal(await nodeA.acquireCooldown("t-1", "pod/api-0", 300), true);
  assert.equal(await nodeB.acquireCooldown("t-1", "pod/api-0", 300), false);
  const blockedCooldown = await nodeB.evaluateDecision(BASE_INPUT, { tenantId: "t-1", resourceId: "pod/api-0" });
  assert.equal(blockedCooldown.allow, false);
  assert.equal(blockedCooldown.reason, "cooldown_active");

  // Kill Switch propagates instantaneously (< 1s) from nodeA to nodeB.
  const t0 = Date.now();
  await nodeA.setGlobalKillSwitch(true, "emergency_drill");
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(nodeB.killSwitchActive, true);
  const blockedKs = await nodeB.evaluateDecision(BASE_INPUT, { tenantId: "t-1", resourceId: "pod/other" });
  assert.equal(blockedKs.allow, false);
  assert.equal(blockedKs.reason, "global_kill_switch_active");

  // OPA unreachable/timeout MUST fail closed.
  const unreachableOpa = new CloudPolicyEngine({ opaUrl: "http://127.0.0.1:1", opaTimeoutMs: 100 });
  const failClosed = await unreachableOpa.evaluateDecision(BASE_INPUT);
  assert.equal(failClosed.allow, false);
  assert.match(failClosed.reason, /^policy\.blocked/);
});
