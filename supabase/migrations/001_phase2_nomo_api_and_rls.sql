-- Phase 2 Database Migration: nomo_api role, Forced RLS, and Audit Table
-- Hard Rule 8: Every table with tenant_id has ENABLE and FORCE row level security and one tenant policy.
-- App role nomo_api is NOSUPERUSER NOBYPASSRLS, with per-table grants. Audit table is INSERT only.

-- 1. Create dedicated application role (NOSUPERUSER, NOBYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nomo_api') THEN
    CREATE ROLE nomo_api WITH LOGIN PASSWORD 'nomo_api_local' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  ELSE
    ALTER ROLE nomo_api WITH NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO nomo_api;

-- 2. Audit Log (INSERT only for nomo_api, immutable ledger)
CREATE TABLE IF NOT EXISTS audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    actor_id UUID,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_tenant_isolation ON audit_log;
CREATE POLICY audit_tenant_isolation ON audit_log
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT INSERT, SELECT ON audit_log TO nomo_api;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM nomo_api;

-- 3. Verification Sample Tenant Table for RLS Tests
CREATE TABLE IF NOT EXISTS test_tenant_sample (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

ALTER TABLE test_tenant_sample ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_tenant_sample FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS test_tenant_sample_isolation ON test_tenant_sample;
CREATE POLICY test_tenant_sample_isolation ON test_tenant_sample
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON test_tenant_sample TO nomo_api;

-- 4. Trust Models (Company Stamp, Document Signature, E-Stamp, Digital Certificate)
DROP TABLE IF EXISTS company_stamp CASCADE;
CREATE TABLE company_stamp (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    name TEXT NOT NULL,
    image_storage_path TEXT NOT NULL,
    width_mm DOUBLE PRECISION NOT NULL DEFAULT 40.0,
    height_mm DOUBLE PRECISION NOT NULL DEFAULT 40.0,
    opacity DOUBLE PRECISION NOT NULL DEFAULT 0.85,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_company_stamp_tenant_id ON company_stamp(tenant_id);
ALTER TABLE company_stamp ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_stamp FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_stamp_tenant_isolation ON company_stamp;
CREATE POLICY company_stamp_tenant_isolation ON company_stamp
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON company_stamp TO nomo_api;

DROP TABLE IF EXISTS document_signature CASCADE;
CREATE TABLE document_signature (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    document_type TEXT NOT NULL,
    document_id UUID NOT NULL,
    signer_name TEXT NOT NULL,
    signer_designation TEXT NOT NULL,
    sha256_hash VARCHAR(64) NOT NULL,
    verification_token VARCHAR(64) UNIQUE NOT NULL,
    signed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS ix_document_signature_tenant_id ON document_signature(tenant_id);
ALTER TABLE document_signature ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_signature FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_signature_tenant_isolation ON document_signature;
CREATE POLICY document_signature_tenant_isolation ON document_signature
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON document_signature TO nomo_api;

DROP TABLE IF EXISTS document_estamp CASCADE;
CREATE TABLE document_estamp (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    document_id UUID NOT NULL,
    certificate_number TEXT NOT NULL,
    issued_date TEXT NOT NULL,
    state TEXT NOT NULL,
    first_party TEXT NOT NULL,
    second_party TEXT NOT NULL,
    stamp_amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    e_stamp_pdf_path TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_document_estamp_tenant_id ON document_estamp(tenant_id);
ALTER TABLE document_estamp ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_estamp FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS document_estamp_tenant_isolation ON document_estamp;
CREATE POLICY document_estamp_tenant_isolation ON document_estamp
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON document_estamp TO nomo_api;

DROP TABLE IF EXISTS digital_certificate CASCADE;
CREATE TABLE digital_certificate (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    cert_type TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    valid_from TIMESTAMPTZ NOT NULL,
    valid_to TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_digital_certificate_tenant_id ON digital_certificate(tenant_id);
ALTER TABLE digital_certificate ENABLE ROW LEVEL SECURITY;
ALTER TABLE digital_certificate FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS digital_certificate_tenant_isolation ON digital_certificate;
CREATE POLICY digital_certificate_tenant_isolation ON digital_certificate
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON digital_certificate TO nomo_api;
