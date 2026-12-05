-- Phase 3 Database Migration: Tenants, Memberships, Number Series, and Chart of Accounts
-- Hard Rule 8: Every table with tenant_id has ENABLE and FORCE row level security and one tenant policy.
-- App role nomo_api is NOSUPERUSER NOBYPARSRLS, with per-table grants.

-- 1. Tenant Table
CREATE TABLE IF NOT EXISTS tenant (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    legal_name TEXT NOT NULL,
    trade_name TEXT,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode VARCHAR(6) NOT NULL,
    registration_type TEXT NOT NULL,
    gstin VARCHAR(15),
    pan VARCHAR(10) NOT NULL,
    financial_year_start DATE NOT NULL,
    books_start_date DATE NOT NULL,
    quotation_number_format VARCHAR(16) NOT NULL,
    invoice_number_format VARCHAR(16) NOT NULL,
    owner_name TEXT NOT NULL,
    owner_designation TEXT NOT NULL,
    setup_completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_tenant_tenant_id ON tenant(tenant_id);
CREATE INDEX IF NOT EXISTS ix_tenant_pan ON tenant(pan);
CREATE INDEX IF NOT EXISTS ix_tenant_gstin ON tenant(gstin);

ALTER TABLE tenant ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON tenant;
CREATE POLICY tenant_isolation ON tenant
    FOR ALL
    TO nomo_api
    USING (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
        OR id IN (
            SELECT tm.tenant_id FROM tenant_membership tm
            WHERE tm.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
        )
    )
    WITH CHECK (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON tenant TO nomo_api;

-- 2. Tenant Membership Table
CREATE TABLE IF NOT EXISTS tenant_membership (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    user_id UUID NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner',
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_tenant_membership_tenant_id ON tenant_membership(tenant_id);
CREATE INDEX IF NOT EXISTS ix_tenant_membership_user_id ON tenant_membership(user_id);

ALTER TABLE tenant_membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_membership FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_membership_isolation ON tenant_membership;
CREATE POLICY tenant_membership_isolation ON tenant_membership
    FOR ALL
    TO nomo_api
    USING (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
        OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    )
    WITH CHECK (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
        OR user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_membership TO nomo_api;

-- 3. Number Series Table
CREATE TABLE IF NOT EXISTS number_series (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    doc_type TEXT NOT NULL,
    format_pattern VARCHAR(16) NOT NULL,
    current_seq INT NOT NULL DEFAULT 0,
    prefix TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_number_series_tenant_id ON number_series(tenant_id);
CREATE INDEX IF NOT EXISTS ix_number_series_doc_type ON number_series(doc_type);

ALTER TABLE number_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE number_series FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS number_series_isolation ON number_series;
CREATE POLICY number_series_isolation ON number_series
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON number_series TO nomo_api;

-- 4. General Ledger Account Table
CREATE TABLE IF NOT EXISTS account (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    account_type TEXT NOT NULL,
    parent_id UUID,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_account_tenant_id ON account(tenant_id);
CREATE INDEX IF NOT EXISTS ix_account_code ON account(code);

ALTER TABLE account ENABLE ROW LEVEL SECURITY;
ALTER TABLE account FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_isolation ON account;
CREATE POLICY account_isolation ON account
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON account TO nomo_api;

-- 5. Account Role Mapping Table
CREATE TABLE IF NOT EXISTS account_role_mapping (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    role TEXT NOT NULL,
    account_id UUID NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_account_role_mapping_tenant_id ON account_role_mapping(tenant_id);
CREATE INDEX IF NOT EXISTS ix_account_role_mapping_role ON account_role_mapping(role);

ALTER TABLE account_role_mapping ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_role_mapping FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_role_mapping_isolation ON account_role_mapping;
CREATE POLICY account_role_mapping_isolation ON account_role_mapping
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON account_role_mapping TO nomo_api;
