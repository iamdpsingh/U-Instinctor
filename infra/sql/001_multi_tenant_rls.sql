-- U-Instinctor Multi-Tenant FORCE RLS & Append-Only Audit DDL
-- Authority: Constitution §5.4 + ADR-0004 + ADR-0007 (Safe UUID RLS helper, search_path hardening, HNSW/B-tree indexes)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Local docker-compose bootstrap role (NOBYPASSRLS enforced).
-- Production environments provision credentials via KMS/Secrets Manager IaC without password literals.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'uinst_app') THEN
    CREATE ROLE uinst_app LOGIN PASSWORD 'dev_only_change_in_prod' NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END $$;

-- Fail-closed session tenant extractor: returns NULL (matching 0 rows) on unset, empty, or malformed UUID strings
CREATE OR REPLACE FUNCTION app_current_tenant_id() RETURNS UUID
LANGUAGE plpgsql STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  raw_val TEXT;
BEGIN
  raw_val := pg_catalog.btrim(pg_catalog.current_setting('app.tenant_id', true));
  IF raw_val IS NULL OR raw_val !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN raw_val::uuid;
END;
$$;

CREATE TABLE IF NOT EXISTS tenants (
  tenant_id UUID PRIMARY KEY,
  org_id UUID NOT NULL,
  home_region TEXT NOT NULL CHECK (home_region IN ('us-east', 'eu-central', 'ap-south', 'vpc-self-hosted')),
  kms_key_arn TEXT,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('free', 'pro', 'team', 'enterprise')),
  monthly_cap_usd NUMERIC(12,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events_outbox (
  event_id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('local', 'dev', 'staging', 'prod')),
  idempotency_key TEXT NOT NULL,
  correlation_id UUID NOT NULL,
  kind TEXT NOT NULL,
  redaction_status TEXT NOT NULL CHECK (redaction_status IN ('verified_clean', 'redacted')),
  envelope_ciphertext BYTEA NOT NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS semantic_cache (
  cache_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('local', 'dev', 'staging', 'prod')),
  kind TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  invalidation_key TEXT NOT NULL,
  embedding_model_id TEXT NOT NULL,
  embedding_dim INT NOT NULL,
  embedding vector(768) NOT NULL,
  response_ciphertext BYTEA NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_ledger (
  audit_id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('local', 'dev', 'staging', 'prod')),
  sequence_num BIGINT NOT NULL CHECK (sequence_num >= 1),
  prev_hash CHAR(64) NOT NULL,
  entry_hash CHAR(64) NOT NULL,
  correlation_id UUID NOT NULL,
  action_kind TEXT NOT NULL,
  autonomy_tier TEXT NOT NULL CHECK (autonomy_tier IN ('T0', 'T1', 'T2', 'T3')),
  policy_decision TEXT NOT NULL CHECK (policy_decision IN ('allow', 'deny', 'require_approval')),
  policy_digest CHAR(64),
  model_id TEXT,
  rollback_handle_id TEXT,
  cost_usd NUMERIC(12,6) NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failed', 'rolled_back', 'blocked', 'expired')),
  payload_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, sequence_num)
);

-- Tenant-leading operational & HNSW vector indexes for < 15ms p95 lookups
CREATE INDEX IF NOT EXISTS idx_outbox_tenant_unpublished
  ON events_outbox (tenant_id, created_at) WHERE published_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_semantic_cache_lookup
  ON semantic_cache (tenant_id, workspace_id, environment, kind, embedding_model_id, invalidation_key, expires_at);

CREATE INDEX IF NOT EXISTS idx_semantic_cache_hnsw
  ON semantic_cache USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_audit_tenant_corr
  ON audit_ledger (tenant_id, correlation_id, sequence_num);

CREATE OR REPLACE FUNCTION prevent_audit_mutation() RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_ledger is append-only; UPDATE, DELETE, and TRUNCATE are strictly prohibited';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_immutable ON audit_ledger;
CREATE TRIGGER trg_audit_immutable
  BEFORE UPDATE OR DELETE ON audit_ledger
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

DROP TRIGGER IF EXISTS trg_audit_no_truncate ON audit_ledger;
CREATE TRIGGER trg_audit_no_truncate
  BEFORE TRUNCATE ON audit_ledger
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_mutation();

-- Hard engine-level tenant isolation (ENABLE + FORCE RLS on ALL tenant tables)
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
ALTER TABLE events_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE events_outbox FORCE ROW LEVEL SECURITY;
ALTER TABLE semantic_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE semantic_cache FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_ledger FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_tenants_isolation ON tenants
  USING (tenant_id = app_current_tenant_id())
  WITH CHECK (tenant_id = app_current_tenant_id());

CREATE POLICY rls_events_outbox_tenant ON events_outbox
  USING (tenant_id = app_current_tenant_id())
  WITH CHECK (tenant_id = app_current_tenant_id());

CREATE POLICY rls_semantic_cache_tenant ON semantic_cache
  USING (tenant_id = app_current_tenant_id())
  WITH CHECK (tenant_id = app_current_tenant_id());

CREATE POLICY rls_audit_ledger_tenant ON audit_ledger
  USING (tenant_id = app_current_tenant_id())
  WITH CHECK (tenant_id = app_current_tenant_id());

REVOKE ALL ON tenants, events_outbox, semantic_cache, audit_ledger FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_current_tenant_id() TO uinst_app;
GRANT SELECT ON tenants TO uinst_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON events_outbox, semantic_cache TO uinst_app;
GRANT SELECT, INSERT ON audit_ledger TO uinst_app;
