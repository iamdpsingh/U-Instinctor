import { evaluateAutonomy } from "@uinst/native-core";

import {
  budgetKeys,
  cooldownKey,
  InMemoryRedisAdapter,
  RELEASE_LUA,
  RELEASE_SHA,
  RESERVE_LUA,
  RESERVE_SHA,
} from "./budget-client.mjs";

export { budgetKeys, cooldownKey, InMemoryRedisAdapter, RELEASE_SHA, RESERVE_SHA };

const KILL_SWITCH_CHANNEL = "uinst:v1:global:kill_switch";

export class CloudPolicyEngine {
  constructor({
    redis = new InMemoryRedisAdapter(),
    opaUrl = null,
    opaTimeoutMs = 500,
    onBudgetWarning = null,
  } = {}) {
    this.redis = redis;
    this.opaUrl = opaUrl;
    this.opaTimeoutMs = opaTimeoutMs;
    this.onBudgetWarning = onBudgetWarning;
    this.killSwitchActive = false;
    this._warnedKeys = new Set();

    if (typeof this.redis.subscribe === "function") {
      this.redis.subscribe(KILL_SWITCH_CHANNEL, (raw) => {
        try {
          const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
          this.killSwitchActive = Boolean(parsed.active);
        } catch {
          this.killSwitchActive = true; // Fail-closed on corrupt kill-switch payload.
        }
      });
    }
  }

  async _evalLua(sha, source, keys, argv) {
    try {
      return await this.redis.evalsha(sha, keys.length, ...keys, ...argv);
    } catch (err) {
      if (String(err.message).includes("NOSCRIPT") && typeof this.redis.scriptLoad === "function") {
        const loaded = await this.redis.scriptLoad(source);
        return this.redis.evalsha(loaded, keys.length, ...keys, ...argv);
      }
      throw err;
    }
  }

  async reserveBudget({
    tenantId,
    workspaceId,
    reserveMicroUsd,
    wsDailyCapMicroUsd,
    tenantMonthlyCapMicroUsd,
    wsTtlSec = 172_800,
    tenantTtlSec = 3_024_000,
  }) {
    const { wsKey, tenantKey } = budgetKeys(tenantId, workspaceId);
    const [ok, code, wsUsed, tenantUsed] = await this._evalLua(
      RESERVE_SHA,
      RESERVE_LUA,
      [wsKey, tenantKey],
      [reserveMicroUsd, wsDailyCapMicroUsd, tenantMonthlyCapMicroUsd, wsTtlSec, tenantTtlSec]
    );

    if (ok === 1) {
      const wsRatio = wsDailyCapMicroUsd > 0 ? wsUsed / wsDailyCapMicroUsd : 0;
      const tRatio = tenantMonthlyCapMicroUsd > 0 ? tenantUsed / tenantMonthlyCapMicroUsd : 0;
      if ((wsRatio >= 0.8 || tRatio >= 0.8) && !this._warnedKeys.has(wsKey)) {
        this._warnedKeys.add(wsKey);
        this.onBudgetWarning?.({
          event: "budget.warning.80pct",
          tenantId,
          workspaceId,
          wsUsed,
          wsDailyCapMicroUsd,
          tenantUsed,
          tenantMonthlyCapMicroUsd,
        });
      }
    }

    return { allowed: ok === 1, code, wsUsed, tenantUsed };
  }

  async releaseBudget({ tenantId, workspaceId, refundMicroUsd }) {
    const { wsKey, tenantKey } = budgetKeys(tenantId, workspaceId);
    const [ok, code, wsUsed, tenantUsed] = await this._evalLua(
      RELEASE_SHA,
      RELEASE_LUA,
      [wsKey, tenantKey],
      [refundMicroUsd]
    );
    return { released: ok === 1, code, wsUsed, tenantUsed };
  }

  async acquireCooldown(tenantId, resourceId, ttlSec = 300) {
    const key = cooldownKey(tenantId, resourceId);
    return this.redis.setNxEx(key, "1", ttlSec);
  }

  async isCooldownActive(tenantId, resourceId) {
    return this.redis.hasKey(cooldownKey(tenantId, resourceId));
  }

  async setGlobalKillSwitch(active, reason = "operator_triggered") {
    this.killSwitchActive = Boolean(active);
    await this.redis.publish(
      KILL_SWITCH_CHANNEL,
      JSON.stringify({ active: this.killSwitchActive, reason, ts: Date.now() })
    );
    return { killSwitchActive: this.killSwitchActive, reason };
  }

  /**
   * Evaluates autonomy policy via OPA HTTP (when configured) or embedded Rust Rego (`@uinst/native-core`).
   * Strictly fails closed to `policy.blocked` on timeout or transport error.
   */
  async evaluateDecision(policyInput, { tenantId = null, resourceId = null } = {}) {
    const cooldownActive =
      tenantId && resourceId
        ? await this.isCooldownActive(tenantId, resourceId)
        : policyInput.cooldown_active;

    const enriched = {
      ...policyInput,
      kill_switch_active: this.killSwitchActive || Boolean(policyInput.kill_switch_active),
      ...(cooldownActive !== undefined ? { cooldown_active: cooldownActive } : {}),
    };

    if (this.opaUrl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.opaTimeoutMs);
      try {
        const res = await fetch(`${this.opaUrl}/v1/data/uinstinctor/autonomy/decision`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: enriched }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return { allow: false, require_approval: false, reason: "policy.blocked:opa_http_error" };
        }
        const body = await res.json();
        return body?.result ?? { allow: false, require_approval: false, reason: "policy.blocked:empty_opa_result" };
      } catch {
        return { allow: false, require_approval: false, reason: "policy.blocked:opa_timeout_fail_closed" };
      } finally {
        clearTimeout(timer);
      }
    }

    return evaluateAutonomy(enriched);
  }
}
