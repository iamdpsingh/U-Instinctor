-- U-Instinctor Monthly Audit Partition Helper & Owner-Only Semantic Cache TTL Reaper (`T3.1`)
-- Authority: Constitution §5.4 + ADR-0004 + ADR-0007

CREATE OR REPLACE FUNCTION uinst_audit_partition_name(target_month DATE) RETURNS TEXT
LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 'audit_ledger_' || to_char(date_trunc('month', target_month), 'YYYY_MM');
$$;

-- Owner-only TTL reaper for expired semantic_cache entries (never granted to uinst_app).
CREATE OR REPLACE FUNCTION uinst_reap_expired_semantic_cache(max_rows INT DEFAULT 5000) RETURNS INT
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  deleted_count INT := 0;
BEGIN
  WITH expired AS (
    SELECT cache_id
    FROM semantic_cache
    WHERE expires_at <= now()
    ORDER BY expires_at ASC
    LIMIT GREATEST(max_rows, 1)
  )
  DELETE FROM semantic_cache sc
  USING expired
  WHERE sc.cache_id = expired.cache_id;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION uinst_reap_expired_semantic_cache(INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION uinst_reap_expired_semantic_cache(INT) FROM uinst_app;
