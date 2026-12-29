-- Post-Flight Unused Budget Release / Reconciliation (Redis 7 Lua)
-- Authority: Constitution §1.8 + ADR-0006 (Strict ASCII digit guard blocking "inf"/"nan" counter-wipe attacks)
-- KEYS[1] = t:{<tenant_id>}:budget:ws:<workspace_id>:<YYYY-MM-DD>
-- KEYS[2] = t:{<tenant_id>}:budget:tenant:<YYYY-MM>
-- ARGV[1] = refund_micro_usd (integer >= 0: reserved_micro_usd - actual_micro_usd)

local MAX_MICRO_USD = 1000000000000000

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

local refund = parse_uint(ARGV[1])
if not refund then
  return {0, "INVALID_REFUND_AMOUNT", 0, 0}
end

local ws_curr = parse_uint(redis.call("GET", KEYS[1]) or "0") or 0
local tenant_curr = parse_uint(redis.call("GET", KEYS[2]) or "0") or 0

if refund == 0 then
  return {1, "NOOP", ws_curr, tenant_curr}
end

local ws_dec = math.min(ws_curr, refund)
local tenant_dec = math.min(tenant_curr, refund)

local new_ws = ws_curr
if ws_dec > 0 then
  new_ws = redis.call("DECRBY", KEYS[1], ws_dec)
end

local new_tenant = tenant_curr
if tenant_dec > 0 then
  new_tenant = redis.call("DECRBY", KEYS[2], tenant_dec)
end

return {1, "RELEASED", new_ws, new_tenant}
