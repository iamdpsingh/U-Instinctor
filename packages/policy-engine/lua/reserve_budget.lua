-- Atomic Pre-Flight Budget Reservation (Redis 7 Lua)
-- Authority: Constitution §5.5 + ADR-0006 (Cluster-safe {tenant_id} hash tag, strict ASCII integer check blocking NaN/Inf, TTL safety)
-- KEYS[1] = t:{<tenant_id>}:budget:ws:<workspace_id>:<YYYY-MM-DD>
-- KEYS[2] = t:{<tenant_id>}:budget:tenant:<YYYY-MM>
-- ARGV[1] = reserve_micro_usd (integer >= 0, 1 USD = 1,000,000 micro_usd)
-- ARGV[2] = ws_daily_cap_micro_usd (integer >= 0)
-- ARGV[3] = tenant_monthly_cap_micro_usd (integer >= 0)
-- ARGV[4] = ws_ttl_seconds (integer > 0, default 172800 = 2d)
-- ARGV[5] = tenant_ttl_seconds (integer > 0, default 3024000 = 35d)

local MAX_MICRO_USD = 1000000000000000 -- 1e15 micro_usd ($1B ceiling, exact IEEE-754 integer precision)

local function parse_uint(raw)
  if type(raw) ~= "string" and type(raw) ~= "number" then
    return nil
  end
  local s = tostring(raw)
  if not string.match(s, "^[0-9]+$") then
    return nil
  end
  local n = tonumber(s, 10)
  if not n or n < 0 or n > MAX_MICRO_USD then
    return nil
  end
  return n
end

local req = parse_uint(ARGV[1])
local ws_cap = parse_uint(ARGV[2])
local tenant_cap = parse_uint(ARGV[3])
local ws_ttl = parse_uint(ARGV[4])
local tenant_ttl = parse_uint(ARGV[5])

if not req or not ws_cap or not tenant_cap or not ws_ttl or not tenant_ttl or ws_ttl <= 0 or tenant_ttl <= 0 then
  return {0, "INVALID_ARGUMENT", 0, 0}
end

local ws_used = parse_uint(redis.call("GET", KEYS[1]) or "0") or 0
local tenant_used = parse_uint(redis.call("GET", KEYS[2]) or "0") or 0

if (ws_used + req) > ws_cap then
  return {0, "WORKSPACE_DAILY_CAP_EXCEEDED", ws_used, ws_cap}
end

if (tenant_used + req) > tenant_cap then
  return {0, "TENANT_MONTHLY_CAP_EXCEEDED", tenant_used, tenant_cap}
end

local new_ws = redis.call("INCRBY", KEYS[1], req)
if redis.call("TTL", KEYS[1]) < 0 then
  redis.call("EXPIRE", KEYS[1], ws_ttl)
end

local new_tenant = redis.call("INCRBY", KEYS[2], req)
if redis.call("TTL", KEYS[2]) < 0 then
  redis.call("EXPIRE", KEYS[2], tenant_ttl)
end

return {1, "RESERVED", new_ws, new_tenant}
