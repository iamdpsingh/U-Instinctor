import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RESERVE_LUA = readFileSync(path.join(__dirname, "../lua/reserve_budget.lua"), "utf8");
export const RELEASE_LUA = readFileSync(path.join(__dirname, "../lua/release_budget.lua"), "utf8");
export const RESERVE_SHA = createHash("sha1").update(RESERVE_LUA).digest("hex");
export const RELEASE_SHA = createHash("sha1").update(RELEASE_LUA).digest("hex");

export const MAX_MICRO_USD = 1_000_000_000_000_000;

export function budgetKeys(tenantId, workspaceId, now = new Date()) {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return {
    wsKey: `t:{${tenantId}}:budget:ws:${workspaceId}:${yyyy}-${mm}-${dd}`,
    tenantKey: `t:{${tenantId}}:budget:tenant:${yyyy}-${mm}`,
  };
}

export function cooldownKey(tenantId, resourceId) {
  return `t:{${tenantId}}:cooldown:${resourceId}`;
}

function parseStrictUint(raw) {
  const s = String(raw);
  if (!/^[0-9]+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= 0 && n <= MAX_MICRO_USD ? n : null;
}

/**
 * Atomic single-threaded Redis 7 emulator mirroring `reserve_budget.lua`, `release_budget.lua`,
 * `SET NX EX` cooldown locks, and pub/sub Kill Switch fan-out for hermetic tests.
 */
export class InMemoryRedisAdapter {
  constructor() {
    this.kv = new Map();
    this.expiries = new Map();
    this.channels = new Map();
    this.scripts = new Map();
  }

  _getNum(key) {
    const exp = this.expiries.get(key);
    if (exp && Date.now() >= exp) {
      this.kv.delete(key);
      this.expiries.delete(key);
      return 0;
    }
    return this.kv.get(key) ?? 0;
  }

  async scriptLoad(lua) {
    const sha = createHash("sha1").update(lua).digest("hex");
    this.scripts.set(sha, lua);
    return sha;
  }

  async evalsha(sha, numKeys, ...rest) {
    const keys = rest.slice(0, numKeys);
    const argv = rest.slice(numKeys);
    if (sha === RESERVE_SHA) {
      const [req, wsCap, tCap, wsTtl, tTtl] = argv.map(parseStrictUint);
      if (req === null || wsCap === null || tCap === null || !wsTtl || !tTtl) {
        return [0, "INVALID_ARGUMENT", 0, 0];
      }
      const wsUsed = this._getNum(keys[0]);
      const tUsed = this._getNum(keys[1]);
      if (wsUsed + req > wsCap) return [0, "WORKSPACE_DAILY_CAP_EXCEEDED", wsUsed, wsCap];
      if (tUsed + req > tCap) return [0, "TENANT_MONTHLY_CAP_EXCEEDED", tUsed, tCap];
      const newWs = wsUsed + req;
      const newT = tUsed + req;
      this.kv.set(keys[0], newWs);
      this.kv.set(keys[1], newT);
      if (!this.expiries.has(keys[0])) this.expiries.set(keys[0], Date.now() + wsTtl * 1000);
      if (!this.expiries.has(keys[1])) this.expiries.set(keys[1], Date.now() + tTtl * 1000);
      return [1, "RESERVED", newWs, newT];
    }
    if (sha === RELEASE_SHA) {
      const refund = parseStrictUint(argv[0]);
      if (refund === null) return [0, "INVALID_REFUND_AMOUNT", 0, 0];
      const wsCurr = this._getNum(keys[0]);
      const tCurr = this._getNum(keys[1]);
      if (refund === 0) return [1, "NOOP", wsCurr, tCurr];
      const newWs = wsCurr - Math.min(wsCurr, refund);
      const newT = tCurr - Math.min(tCurr, refund);
      this.kv.set(keys[0], newWs);
      this.kv.set(keys[1], newT);
      return [1, "RELEASED", newWs, newT];
    }
    throw new Error(`NOSCRIPT No matching script for sha ${sha}`);
  }

  async setNxEx(key, value, ttlSec) {
    const exp = this.expiries.get(key);
    if (exp && Date.now() < exp) return false;
    this.kv.set(key, value);
    this.expiries.set(key, Date.now() + ttlSec * 1000);
    return true;
  }

  async hasKey(key) {
    const exp = this.expiries.get(key);
    if (!exp) return this.kv.has(key);
    if (Date.now() >= exp) {
      this.kv.delete(key);
      this.expiries.delete(key);
      return false;
    }
    return true;
  }

  subscribe(channel, fn) {
    if (!this.channels.has(channel)) this.channels.set(channel, new Set());
    this.channels.get(channel).add(fn);
    return () => this.channels.get(channel)?.delete(fn);
  }

  async publish(channel, msg) {
    const subs = this.channels.get(channel) ?? new Set();
    for (const fn of subs) fn(msg);
    return subs.size;
  }
}
