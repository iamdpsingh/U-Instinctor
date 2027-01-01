/**
 * Fail-closed PostgreSQL 16 FORCE RLS transaction wrapper (`T3.1`, ADR-0004).
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

export function assertValidTenancy({ tenantId, orgId }) {
  if (!isValidUuid(tenantId)) {
    throw new Error(`Invalid tenant_id UUID (fail-closed): ${String(tenantId)}`);
  }
  if (!isValidUuid(orgId)) {
    throw new Error(`Invalid org_id UUID (fail-closed): ${String(orgId)}`);
  }
}

/**
 * Executes `fn(tx)` strictly inside a PostgreSQL transaction where `SET LOCAL` pins
 * `app.tenant_id` and `app.org_id` via parameterized `set_config(..., true)`.
 */
export async function withTenantTransaction(pool, tenancy, fn) {
  assertValidTenancy(tenancy);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenancy.tenantId]);
    await client.query("SELECT set_config('app.org_id', $1, true)", [tenancy.orgId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Computes monthly partition identifier (`audit_ledger_YYYY_MM`) matching SQL DDL.
 */
export function formatAuditPartitionName(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `audit_ledger_${y}_${m}`;
}
