-- ==============================================================================
-- Migration 006: Comprehensive Enterprise ERP Unified Schema
-- Covers All 42 ERP Functional Domains (Finance, Commercial, Logistics, HR, Operations)
--
-- Compliance with Architecture & Enterprise Standards:
-- 1. Hard Rule 8: Every table with tenant_id has ENABLE and FORCE row level security.
-- 2. Hard Rule 8: Exactly one tenant policy for app role `nomo_api`.
-- 3. Hard Rule 9: All monetary amounts are NUMERIC(14, 2) or NUMERIC(14, 4).
-- 4. Idempotency: All DDL uses CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
-- 5. Role Grants: Explicit SELECT, INSERT, UPDATE, DELETE grants to `nomo_api`.
-- ==============================================================================

-- Ensure nomo_api role exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'nomo_api') THEN
    CREATE ROLE nomo_api WITH LOGIN PASSWORD 'nomo_api_local' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO nomo_api;

-- ==============================================================================
-- 1. CORE TENANT & MULTI-BRANCH ORGANIZATION
-- ==============================================================================

-- Enhance root tenant table with full enterprise statutory & configuration fields
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS cin VARCHAR(21);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS tin VARCHAR(11);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS tan VARCHAR(10);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS msme_registration VARCHAR(32);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS iec_code VARCHAR(10);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS composite_scheme BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS website VARCHAR(255);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS bank_name VARCHAR(128);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS bank_acc_no VARCHAR(34);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS bank_ifsc VARCHAR(11);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(128);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS upi_id VARCHAR(64);
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS e_invoice_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS e_way_bill_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tenant ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Multi-Branch / Locations
CREATE TABLE IF NOT EXISTS tenant_branch (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    branch_code VARCHAR(16) NOT NULL,
    branch_name VARCHAR(128) NOT NULL,
    gstin VARCHAR(15),
    address_line1 TEXT NOT NULL,
    address_line2 TEXT,
    city VARCHAR(64) NOT NULL,
    state VARCHAR(64) NOT NULL,
    state_code VARCHAR(2) NOT NULL,
    pincode VARCHAR(6) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(255),
    is_head_office BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_tenant_branch_tenant_id ON tenant_branch(tenant_id);
CREATE INDEX IF NOT EXISTS ix_tenant_branch_code ON tenant_branch(branch_code);
ALTER TABLE tenant_branch ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_branch FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_branch_isolation ON tenant_branch;
CREATE POLICY tenant_branch_isolation ON tenant_branch FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_branch TO nomo_api;

-- Cost Centers / Profit Centers
CREATE TABLE IF NOT EXISTS cost_center (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    code VARCHAR(32) NOT NULL,
    name VARCHAR(128) NOT NULL,
    parent_id UUID,
    is_group BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_cost_center_tenant_id ON cost_center(tenant_id);
ALTER TABLE cost_center ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_center FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cost_center_isolation ON cost_center;
CREATE POLICY cost_center_isolation ON cost_center FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON cost_center TO nomo_api;

-- Fiscal Year Management
CREATE TABLE IF NOT EXISTS fiscal_year (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    name VARCHAR(32) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS ix_fiscal_year_tenant_id ON fiscal_year(tenant_id);
ALTER TABLE fiscal_year ENABLE ROW LEVEL SECURITY;
ALTER TABLE fiscal_year FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fiscal_year_isolation ON fiscal_year;
CREATE POLICY fiscal_year_isolation ON fiscal_year FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON fiscal_year TO nomo_api;

-- ==============================================================================
-- 2. CHART OF ACCOUNTS, BANKING & CHEQUE RECORDS
-- ==============================================================================

-- Enhance Chart of Accounts
ALTER TABLE account ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE account ADD COLUMN IF NOT EXISTS current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE account ADD COLUMN IF NOT EXISTS dr_cr VARCHAR(2) NOT NULL DEFAULT 'DR';
ALTER TABLE account ADD COLUMN IF NOT EXISTS is_group BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE account ADD COLUMN IF NOT EXISTS is_reconciliation BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE account ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'INR';

-- Bank Account Profiles
CREATE TABLE IF NOT EXISTS bank_account (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    account_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    bank_name VARCHAR(128) NOT NULL,
    account_number VARCHAR(34) NOT NULL,
    ifsc_code VARCHAR(11) NOT NULL,
    branch_name VARCHAR(128),
    account_type VARCHAR(32) NOT NULL DEFAULT 'CURRENT',
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    upi_id VARCHAR(64),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_bank_account_tenant_id ON bank_account(tenant_id);
ALTER TABLE bank_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_account FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bank_account_isolation ON bank_account;
CREATE POLICY bank_account_isolation ON bank_account FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON bank_account TO nomo_api;

-- Cheque Register (Inward & Outward, PDCs, Clearing, Bouncing)
CREATE TABLE IF NOT EXISTS cheque_record (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    bank_account_id UUID,
    party_id UUID,
    voucher_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    cheque_number VARCHAR(16) NOT NULL,
    cheque_date DATE NOT NULL,
    clearance_date DATE,
    amount NUMERIC(14, 2) NOT NULL,
    cheque_type VARCHAR(16) NOT NULL DEFAULT 'OUTWARD',
    status VARCHAR(16) NOT NULL DEFAULT 'ISSUED',
    payee_name VARCHAR(255),
    drawer_bank VARCHAR(128),
    utr_no VARCHAR(32),
    remarks TEXT
);
CREATE INDEX IF NOT EXISTS ix_cheque_record_tenant_id ON cheque_record(tenant_id);
CREATE INDEX IF NOT EXISTS ix_cheque_record_number ON cheque_record(cheque_number);
CREATE INDEX IF NOT EXISTS ix_cheque_record_status ON cheque_record(status);
ALTER TABLE cheque_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE cheque_record FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cheque_record_isolation ON cheque_record;
CREATE POLICY cheque_record_isolation ON cheque_record FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON cheque_record TO nomo_api;

-- Bank Reconciliation Entry
CREATE TABLE IF NOT EXISTS bank_reconciliation_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    bank_account_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    statement_date DATE NOT NULL,
    statement_balance NUMERIC(14, 2) NOT NULL,
    book_balance NUMERIC(14, 2) NOT NULL,
    difference NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    reconciled_at TIMESTAMPTZ,
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_bank_reconciliation_tenant_id ON bank_reconciliation_entry(tenant_id);
ALTER TABLE bank_reconciliation_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_reconciliation_entry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bank_reconciliation_isolation ON bank_reconciliation_entry;
CREATE POLICY bank_reconciliation_isolation ON bank_reconciliation_entry FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON bank_reconciliation_entry TO nomo_api;

-- ==============================================================================
-- 3. ENHANCED PARTIES (CUSTOMERS, VENDORS, TRANSPORTERS)
-- ==============================================================================

ALTER TABLE party ADD COLUMN IF NOT EXISTS contact_person VARCHAR(128);
ALTER TABLE party ADD COLUMN IF NOT EXISTS mobile VARCHAR(20);
ALTER TABLE party ADD COLUMN IF NOT EXISTS website VARCHAR(255);
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_address_line1 TEXT;
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_address_line2 TEXT;
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_city VARCHAR(64);
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_state VARCHAR(64);
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_state_code VARCHAR(2);
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_pincode VARCHAR(6);
ALTER TABLE party ADD COLUMN IF NOT EXISTS billing_country VARCHAR(64) DEFAULT 'India';
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_address_line1 TEXT;
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_address_line2 TEXT;
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_city VARCHAR(64);
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_state VARCHAR(64);
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_state_code VARCHAR(2);
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_pincode VARCHAR(6);
ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_country VARCHAR(64) DEFAULT 'India';
ALTER TABLE party ADD COLUMN IF NOT EXISTS gst_treatment VARCHAR(32) DEFAULT 'REGULAR';
ALTER TABLE party ADD COLUMN IF NOT EXISTS msme_type VARCHAR(16) DEFAULT 'NONE';
ALTER TABLE party ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE party ADD COLUMN IF NOT EXISTS current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE party ADD COLUMN IF NOT EXISTS dr_cr VARCHAR(2) NOT NULL DEFAULT 'DR';
ALTER TABLE party ADD COLUMN IF NOT EXISTS tds_applicable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE party ADD COLUMN IF NOT EXISTS tds_section VARCHAR(16);
ALTER TABLE party ADD COLUMN IF NOT EXISTS tcs_applicable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_name VARCHAR(128);
ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_acc_no VARCHAR(34);
ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_ifsc VARCHAR(11);
ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(128);
ALTER TABLE party ADD COLUMN IF NOT EXISTS upi_id VARCHAR(64);
ALTER TABLE party ADD COLUMN IF NOT EXISTS notes TEXT;

-- ==============================================================================
-- 4. INVENTORY, WAREHOUSES, BATCHES & SERIALS
-- ==============================================================================

-- Item Categories & Classification
CREATE TABLE IF NOT EXISTS item_category (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    code VARCHAR(32) NOT NULL,
    name VARCHAR(128) NOT NULL,
    parent_id UUID,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_item_category_tenant_id ON item_category(tenant_id);
ALTER TABLE item_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_category FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS item_category_isolation ON item_category;
CREATE POLICY item_category_isolation ON item_category FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON item_category TO nomo_api;

-- Units of Measure (UOM)
CREATE TABLE IF NOT EXISTS unit_of_measure (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    uom_code VARCHAR(16) NOT NULL,
    uom_name VARCHAR(64) NOT NULL,
    symbol VARCHAR(8),
    decimal_places INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_unit_of_measure_tenant_id ON unit_of_measure(tenant_id);
ALTER TABLE unit_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_of_measure FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS unit_of_measure_isolation ON unit_of_measure;
CREATE POLICY unit_of_measure_isolation ON unit_of_measure FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON unit_of_measure TO nomo_api;

-- Warehouses / Storage Locations
CREATE TABLE IF NOT EXISTS warehouse (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    code VARCHAR(16) NOT NULL,
    name VARCHAR(128) NOT NULL,
    warehouse_type VARCHAR(32) NOT NULL DEFAULT 'STORAGE',
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(64),
    state VARCHAR(64),
    pincode VARCHAR(6),
    manager_name VARCHAR(128),
    phone VARCHAR(20),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_warehouse_tenant_id ON warehouse(tenant_id);
ALTER TABLE warehouse ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS warehouse_isolation ON warehouse;
CREATE POLICY warehouse_isolation ON warehouse FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON warehouse TO nomo_api;

-- Enhance Item Master with exhaustive enterprise fields
ALTER TABLE item ADD COLUMN IF NOT EXISTS item_id VARCHAR(32);
ALTER TABLE item ADD COLUMN IF NOT EXISTS barcode VARCHAR(64);
ALTER TABLE item ADD COLUMN IF NOT EXISTS brand VARCHAR(64);
ALTER TABLE item ADD COLUMN IF NOT EXISTS model_number VARCHAR(64);
ALTER TABLE item ADD COLUMN IF NOT EXISTS is_service BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE item ADD COLUMN IF NOT EXISTS mrp NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE item ADD COLUMN IF NOT EXISTS min_selling_price NUMERIC(14, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE item ADD COLUMN IF NOT EXISTS cess_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE item ADD COLUMN IF NOT EXISTS rcm_applicable BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE item ADD COLUMN IF NOT EXISTS reorder_level NUMERIC(14, 4) NOT NULL DEFAULT 0.0000;
ALTER TABLE item ADD COLUMN IF NOT EXISTS track_batch BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE item ADD COLUMN IF NOT EXISTS track_serial BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE item ADD COLUMN IF NOT EXISTS track_expiry BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE item ADD COLUMN IF NOT EXISTS default_warehouse_id UUID;
ALTER TABLE item ADD COLUMN IF NOT EXISTS picture_url TEXT;
ALTER TABLE item ADD COLUMN IF NOT EXISTS description_line_1 TEXT;
ALTER TABLE item ADD COLUMN IF NOT EXISTS description_line_2 TEXT;
ALTER TABLE item ADD COLUMN IF NOT EXISTS description_line_3 TEXT;
ALTER TABLE item ADD COLUMN IF NOT EXISTS description_line_4 TEXT;
ALTER TABLE item ADD COLUMN IF NOT EXISTS extra_description_lines JSONB DEFAULT '[]'::jsonb;
ALTER TABLE item ADD COLUMN IF NOT EXISTS warranty_months INT DEFAULT 0;

-- Warehouse-Specific Item Stock Balances
CREATE TABLE IF NOT EXISTS item_warehouse_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    item_id UUID NOT NULL,
    warehouse_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    current_stock NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    reserved_stock NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    valuation_rate NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);
CREATE INDEX IF NOT EXISTS ix_item_warehouse_stock_tenant_id ON item_warehouse_stock(tenant_id);
CREATE INDEX IF NOT EXISTS ix_item_warehouse_stock_item ON item_warehouse_stock(item_id);
CREATE INDEX IF NOT EXISTS ix_item_warehouse_stock_wh ON item_warehouse_stock(warehouse_id);
ALTER TABLE item_warehouse_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_warehouse_stock FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS item_warehouse_stock_isolation ON item_warehouse_stock;
CREATE POLICY item_warehouse_stock_isolation ON item_warehouse_stock FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON item_warehouse_stock TO nomo_api;

-- Item Batches (Pharmaceutical / FMCG batch tracking)
CREATE TABLE IF NOT EXISTS item_batch (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    item_id UUID NOT NULL,
    warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    batch_number VARCHAR(64) NOT NULL,
    mfg_date DATE,
    expiry_date DATE,
    quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    remaining_qty NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    mrp NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    purchase_rate NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_item_batch_tenant_id ON item_batch(tenant_id);
CREATE INDEX IF NOT EXISTS ix_item_batch_item_id ON item_batch(item_id);
CREATE INDEX IF NOT EXISTS ix_item_batch_number ON item_batch(batch_number);
ALTER TABLE item_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_batch FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS item_batch_isolation ON item_batch;
CREATE POLICY item_batch_isolation ON item_batch FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON item_batch TO nomo_api;

-- Serial Number Tracking
CREATE TABLE IF NOT EXISTS item_serial (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    item_id UUID NOT NULL,
    warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    serial_number VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'IN_STOCK',
    warranty_expiry DATE
);
CREATE INDEX IF NOT EXISTS ix_item_serial_tenant_id ON item_serial(tenant_id);
CREATE INDEX IF NOT EXISTS ix_item_serial_item_id ON item_serial(item_id);
CREATE INDEX IF NOT EXISTS ix_item_serial_number ON item_serial(serial_number);
ALTER TABLE item_serial ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_serial FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS item_serial_isolation ON item_serial;
CREATE POLICY item_serial_isolation ON item_serial FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON item_serial TO nomo_api;

-- Multi-Type Stock Entry Header (Transfers, Issues, Adjustments)
CREATE TABLE IF NOT EXISTS stock_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    entry_number VARCHAR(32) NOT NULL,
    entry_type VARCHAR(32) NOT NULL DEFAULT 'TRANSFER',
    entry_date DATE NOT NULL,
    from_warehouse_id UUID,
    to_warehouse_id UUID,
    reference_type VARCHAR(32),
    reference_id UUID,
    total_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    total_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(16) NOT NULL DEFAULT 'SUBMITTED',
    remarks TEXT,
    created_by UUID,
    approved_by UUID
);
CREATE INDEX IF NOT EXISTS ix_stock_entry_tenant_id ON stock_entry(tenant_id);
CREATE INDEX IF NOT EXISTS ix_stock_entry_number ON stock_entry(entry_number);
ALTER TABLE stock_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_entry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stock_entry_isolation ON stock_entry;
CREATE POLICY stock_entry_isolation ON stock_entry FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON stock_entry TO nomo_api;

-- Stock Entry Item Detail
CREATE TABLE IF NOT EXISTS stock_entry_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    stock_entry_id UUID NOT NULL,
    item_id UUID NOT NULL,
    from_warehouse_id UUID,
    to_warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    batch_number VARCHAR(64),
    serial_number VARCHAR(64),
    quantity NUMERIC(14, 4) NOT NULL,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    rate NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);
CREATE INDEX IF NOT EXISTS ix_stock_entry_item_tenant_id ON stock_entry_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_stock_entry_item_entry ON stock_entry_item(stock_entry_id);
ALTER TABLE stock_entry_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_entry_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stock_entry_item_isolation ON stock_entry_item;
CREATE POLICY stock_entry_item_isolation ON stock_entry_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON stock_entry_item TO nomo_api;

-- ==============================================================================
-- 5. SALES PIPELINE: ORDERS, DELIVERY CHALLANS & CREDIT NOTES
-- ==============================================================================

-- Sales Order Header
CREATE TABLE IF NOT EXISTS sales_order (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    quotation_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    order_number VARCHAR(24) NOT NULL,
    order_date DATE NOT NULL,
    expected_delivery_date DATE,
    customer_po_number VARCHAR(64),
    customer_po_date DATE,
    place_of_supply VARCHAR(64) NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    cess_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    advance_paid NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'NOT_DELIVERED',
    billing_status VARCHAR(20) NOT NULL DEFAULT 'NOT_BILLED',
    payment_terms TEXT,
    notes TEXT,
    terms_and_conditions TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_sales_order_tenant_id ON sales_order(tenant_id);
CREATE INDEX IF NOT EXISTS ix_sales_order_number ON sales_order(order_number);
CREATE INDEX IF NOT EXISTS ix_sales_order_party ON sales_order(party_id);
ALTER TABLE sales_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sales_order_isolation ON sales_order;
CREATE POLICY sales_order_isolation ON sales_order FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON sales_order TO nomo_api;

-- Sales Order Line Items
CREATE TABLE IF NOT EXISTS sales_order_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    sales_order_id UUID NOT NULL,
    item_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    description TEXT NOT NULL,
    hsn_sac VARCHAR(16) NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    delivered_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    billed_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_sales_order_item_tenant_id ON sales_order_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_sales_order_item_order ON sales_order_item(sales_order_id);
ALTER TABLE sales_order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sales_order_item_isolation ON sales_order_item;
CREATE POLICY sales_order_item_isolation ON sales_order_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON sales_order_item TO nomo_api;

-- Delivery Notes / Dispatch Challans
CREATE TABLE IF NOT EXISTS delivery_note (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    sales_order_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    challan_number VARCHAR(24) NOT NULL,
    challan_date DATE NOT NULL,
    transporter_name VARCHAR(128),
    vehicle_number VARCHAR(32),
    lr_rr_number VARCHAR(64),
    lr_rr_date DATE,
    eway_bill_number VARCHAR(16),
    dispatch_from TEXT,
    ship_to TEXT,
    total_packages INT DEFAULT 1,
    total_weight NUMERIC(10, 3),
    status VARCHAR(20) NOT NULL DEFAULT 'DISPATCHED',
    notes TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_delivery_note_tenant_id ON delivery_note(tenant_id);
CREATE INDEX IF NOT EXISTS ix_delivery_note_number ON delivery_note(challan_number);
ALTER TABLE delivery_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_note FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS delivery_note_isolation ON delivery_note;
CREATE POLICY delivery_note_isolation ON delivery_note FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON delivery_note TO nomo_api;

-- Delivery Note Items
CREATE TABLE IF NOT EXISTS delivery_note_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    delivery_note_id UUID NOT NULL,
    sales_order_item_id UUID,
    item_id UUID NOT NULL,
    warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    batch_number VARCHAR(64),
    serial_number VARCHAR(64),
    quantity NUMERIC(14, 4) NOT NULL,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS'
);
CREATE INDEX IF NOT EXISTS ix_delivery_note_item_tenant_id ON delivery_note_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_delivery_note_item_note ON delivery_note_item(delivery_note_id);
ALTER TABLE delivery_note_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_note_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS delivery_note_item_isolation ON delivery_note_item;
CREATE POLICY delivery_note_item_isolation ON delivery_note_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON delivery_note_item TO nomo_api;

-- Credit Notes (Sales Returns & Price Revisions)
CREATE TABLE IF NOT EXISTS credit_note (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    invoice_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    note_number VARCHAR(24) NOT NULL,
    note_date DATE NOT NULL,
    reason VARCHAR(32) NOT NULL DEFAULT 'SALES_RETURN',
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    cess_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED',
    notes TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_credit_note_tenant_id ON credit_note(tenant_id);
CREATE INDEX IF NOT EXISTS ix_credit_note_number ON credit_note(note_number);
ALTER TABLE credit_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_note FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS credit_note_isolation ON credit_note;
CREATE POLICY credit_note_isolation ON credit_note FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON credit_note TO nomo_api;

-- Credit Note Items
CREATE TABLE IF NOT EXISTS credit_note_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    credit_note_id UUID NOT NULL,
    item_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    description TEXT NOT NULL,
    hsn_sac VARCHAR(16) NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_credit_note_item_tenant_id ON credit_note_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_credit_note_item_note ON credit_note_item(credit_note_id);
ALTER TABLE credit_note_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_note_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS credit_note_item_isolation ON credit_note_item;
CREATE POLICY credit_note_item_isolation ON credit_note_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON credit_note_item TO nomo_api;

-- Enhance Sales Invoice with E-Invoicing & E-Way Bill fields
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS irn VARCHAR(64);
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS ack_no VARCHAR(32);
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS ack_date TIMESTAMPTZ;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS signed_invoice_qr TEXT;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS eway_bill_no VARCHAR(16);
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS eway_bill_date TIMESTAMPTZ;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS is_reverse_charge BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS is_export BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS billing_address TEXT;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS shipping_address TEXT;
ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00;

-- ==============================================================================
-- 6. PURCHASES: RFQS, ORDERS, GRN (GOODS RECEIPT) & DEBIT NOTES
-- ==============================================================================

-- Supplier Quotations / RFQ Comparisons
CREATE TABLE IF NOT EXISTS supplier_quotation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quote_number VARCHAR(32) NOT NULL,
    quote_date DATE NOT NULL,
    valid_until DATE,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'RECEIVED',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_supplier_quotation_tenant_id ON supplier_quotation(tenant_id);
ALTER TABLE supplier_quotation ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_quotation FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS supplier_quotation_isolation ON supplier_quotation;
CREATE POLICY supplier_quotation_isolation ON supplier_quotation FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON supplier_quotation TO nomo_api;

-- Purchase Orders (PO)
CREATE TABLE IF NOT EXISTS purchase_order (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    supplier_quotation_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    po_number VARCHAR(24) NOT NULL,
    po_date DATE NOT NULL,
    expected_delivery_date DATE,
    place_of_supply VARCHAR(64) NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ISSUED',
    payment_terms TEXT,
    notes TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_purchase_order_tenant_id ON purchase_order(tenant_id);
CREATE INDEX IF NOT EXISTS ix_purchase_order_number ON purchase_order(po_number);
ALTER TABLE purchase_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS purchase_order_isolation ON purchase_order;
CREATE POLICY purchase_order_isolation ON purchase_order FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_order TO nomo_api;

-- Purchase Order Items
CREATE TABLE IF NOT EXISTS purchase_order_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    purchase_order_id UUID NOT NULL,
    item_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    description TEXT NOT NULL,
    hsn_sac VARCHAR(16) NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    received_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    billed_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_purchase_order_item_tenant_id ON purchase_order_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_purchase_order_item_po ON purchase_order_item(purchase_order_id);
ALTER TABLE purchase_order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS purchase_order_item_isolation ON purchase_order_item;
CREATE POLICY purchase_order_item_isolation ON purchase_order_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_order_item TO nomo_api;

-- Goods Receipt Notes (GRN / MRN)
CREATE TABLE IF NOT EXISTS goods_receipt_note (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    purchase_order_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    grn_number VARCHAR(24) NOT NULL,
    grn_date DATE NOT NULL,
    supplier_challan_number VARCHAR(64),
    supplier_invoice_number VARCHAR(64),
    transporter_name VARCHAR(128),
    vehicle_number VARCHAR(32),
    warehouse_id UUID,
    status VARCHAR(20) NOT NULL DEFAULT 'ACCEPTED',
    inspection_status VARCHAR(20) NOT NULL DEFAULT 'PASSED',
    notes TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_goods_receipt_note_tenant_id ON goods_receipt_note(tenant_id);
CREATE INDEX IF NOT EXISTS ix_goods_receipt_note_number ON goods_receipt_note(grn_number);
ALTER TABLE goods_receipt_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE goods_receipt_note FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS goods_receipt_note_isolation ON goods_receipt_note;
CREATE POLICY goods_receipt_note_isolation ON goods_receipt_note FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON goods_receipt_note TO nomo_api;

-- Goods Receipt Note Items
CREATE TABLE IF NOT EXISTS goods_receipt_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    grn_id UUID NOT NULL,
    po_item_id UUID,
    item_id UUID NOT NULL,
    warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quantity_received NUMERIC(14, 4) NOT NULL,
    quantity_accepted NUMERIC(14, 4) NOT NULL,
    quantity_rejected NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    batch_number VARCHAR(64),
    serial_number VARCHAR(64),
    rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS ix_goods_receipt_item_tenant_id ON goods_receipt_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_goods_receipt_item_grn ON goods_receipt_item(grn_id);
ALTER TABLE goods_receipt_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE goods_receipt_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS goods_receipt_item_isolation ON goods_receipt_item;
CREATE POLICY goods_receipt_item_isolation ON goods_receipt_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON goods_receipt_item TO nomo_api;

-- Debit Notes (Purchase Returns / Vendor Rate Differences)
CREATE TABLE IF NOT EXISTS debit_note (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    bill_id UUID,
    party_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    note_number VARCHAR(24) NOT NULL,
    note_date DATE NOT NULL,
    reason VARCHAR(32) NOT NULL DEFAULT 'PURCHASE_RETURN',
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED',
    notes TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_debit_note_tenant_id ON debit_note(tenant_id);
CREATE INDEX IF NOT EXISTS ix_debit_note_number ON debit_note(note_number);
ALTER TABLE debit_note ENABLE ROW LEVEL SECURITY;
ALTER TABLE debit_note FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS debit_note_isolation ON debit_note;
CREATE POLICY debit_note_isolation ON debit_note FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON debit_note TO nomo_api;

-- Debit Note Items
CREATE TABLE IF NOT EXISTS debit_note_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    debit_note_id UUID NOT NULL,
    item_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    description TEXT NOT NULL,
    hsn_sac VARCHAR(16) NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_debit_note_item_tenant_id ON debit_note_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_debit_note_item_note ON debit_note_item(debit_note_id);
ALTER TABLE debit_note_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE debit_note_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS debit_note_item_isolation ON debit_note_item;
CREATE POLICY debit_note_item_isolation ON debit_note_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON debit_note_item TO nomo_api;

-- ==============================================================================
-- 7. PAYMENTS, RECEIPTS & MULTI-INVOICE RECONCILIATION
-- ==============================================================================

-- Payment Voucher Header (Cash, Bank, Cheque, UPI, Contra)
CREATE TABLE IF NOT EXISTS payment_voucher (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    voucher_number VARCHAR(24) NOT NULL,
    voucher_date DATE NOT NULL,
    voucher_type VARCHAR(16) NOT NULL DEFAULT 'PAYMENT',
    mode_of_payment VARCHAR(32) NOT NULL DEFAULT 'BANK_TRANSFER',
    party_type VARCHAR(16) NOT NULL DEFAULT 'VENDOR',
    party_id UUID,
    paid_from_account_id UUID NOT NULL,
    paid_to_account_id UUID NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    bank_charges NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    reference_number VARCHAR(64),
    reference_date DATE,
    clearance_date DATE,
    cheque_number VARCHAR(16),
    status VARCHAR(16) NOT NULL DEFAULT 'POSTED',
    narration TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_payment_voucher_tenant_id ON payment_voucher(tenant_id);
CREATE INDEX IF NOT EXISTS ix_payment_voucher_number ON payment_voucher(voucher_number);
ALTER TABLE payment_voucher ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_voucher FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payment_voucher_isolation ON payment_voucher;
CREATE POLICY payment_voucher_isolation ON payment_voucher FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON payment_voucher TO nomo_api;

-- Payment Allocation to Specific Invoices/Bills
CREATE TABLE IF NOT EXISTS payment_allocation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    payment_voucher_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    document_type VARCHAR(32) NOT NULL,
    document_id UUID NOT NULL,
    document_number VARCHAR(32) NOT NULL,
    allocated_amount NUMERIC(14, 2) NOT NULL,
    outstanding_before NUMERIC(14, 2) NOT NULL,
    outstanding_after NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_payment_allocation_tenant_id ON payment_allocation(tenant_id);
CREATE INDEX IF NOT EXISTS ix_payment_allocation_voucher ON payment_allocation(payment_voucher_id);
CREATE INDEX IF NOT EXISTS ix_payment_allocation_doc ON payment_allocation(document_id);
ALTER TABLE payment_allocation ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_allocation FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payment_allocation_isolation ON payment_allocation;
CREATE POLICY payment_allocation_isolation ON payment_allocation FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON payment_allocation TO nomo_api;

-- ==============================================================================
-- 8. HUMAN RESOURCES, ATTENDANCE & PAYROLL
-- ==============================================================================

-- Employee Master Record
CREATE TABLE IF NOT EXISTS employee (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    employee_code VARCHAR(24) NOT NULL,
    first_name VARCHAR(64) NOT NULL,
    last_name VARCHAR(64) NOT NULL,
    gender VARCHAR(16) NOT NULL DEFAULT 'MALE',
    date_of_birth DATE,
    date_of_joining DATE NOT NULL,
    date_of_relieving DATE,
    designation VARCHAR(64) NOT NULL,
    department VARCHAR(64) NOT NULL,
    email VARCHAR(255),
    mobile VARCHAR(20),
    emergency_contact VARCHAR(20),
    blood_group VARCHAR(8),
    pan_number VARCHAR(10),
    aadhaar_number VARCHAR(12),
    uan_number VARCHAR(12),
    pf_number VARCHAR(32),
    esi_number VARCHAR(32),
    bank_name VARCHAR(128),
    bank_account_number VARCHAR(34),
    bank_ifsc_code VARCHAR(11),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ctc NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    basic_salary NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    hra NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    special_allowance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    pf_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    esi_applicable BOOLEAN NOT NULL DEFAULT FALSE,
    pt_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    tds_applicable BOOLEAN NOT NULL DEFAULT FALSE,
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(64),
    state VARCHAR(64),
    pincode VARCHAR(6)
);
CREATE INDEX IF NOT EXISTS ix_employee_tenant_id ON employee(tenant_id);
CREATE INDEX IF NOT EXISTS ix_employee_code ON employee(employee_code);
CREATE INDEX IF NOT EXISTS ix_employee_department ON employee(department);
ALTER TABLE employee ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS employee_isolation ON employee;
CREATE POLICY employee_isolation ON employee FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON employee TO nomo_api;

-- Daily Attendance Register
CREATE TABLE IF NOT EXISTS attendance_record (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    employee_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    attendance_date DATE NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PRESENT',
    check_in TIMESTAMPTZ,
    check_out TIMESTAMPTZ,
    total_hours NUMERIC(4, 2) DEFAULT 8.00,
    overtime_hours NUMERIC(4, 2) DEFAULT 0.00,
    late_minutes INT DEFAULT 0,
    remarks TEXT
);
CREATE INDEX IF NOT EXISTS ix_attendance_record_tenant_id ON attendance_record(tenant_id);
CREATE INDEX IF NOT EXISTS ix_attendance_record_emp ON attendance_record(employee_id);
CREATE INDEX IF NOT EXISTS ix_attendance_record_date ON attendance_record(attendance_date);
ALTER TABLE attendance_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_record FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS attendance_record_isolation ON attendance_record;
CREATE POLICY attendance_record_isolation ON attendance_record FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON attendance_record TO nomo_api;

-- Leave Management Applications
CREATE TABLE IF NOT EXISTS leave_application (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    employee_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    leave_type VARCHAR(16) NOT NULL DEFAULT 'CASUAL',
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    total_days NUMERIC(4, 1) NOT NULL DEFAULT 1.0,
    reason TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS ix_leave_application_tenant_id ON leave_application(tenant_id);
CREATE INDEX IF NOT EXISTS ix_leave_application_emp ON leave_application(employee_id);
ALTER TABLE leave_application ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_application FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_application_isolation ON leave_application;
CREATE POLICY leave_application_isolation ON leave_application FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON leave_application TO nomo_api;

-- Monthly Payroll Execution Run
CREATE TABLE IF NOT EXISTS payroll_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    month INT NOT NULL,
    year INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_gross_pay NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_deductions NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_net_pay NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    payment_date DATE,
    payment_voucher_id UUID,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_payroll_entry_tenant_id ON payroll_entry(tenant_id);
ALTER TABLE payroll_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_entry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_entry_isolation ON payroll_entry;
CREATE POLICY payroll_entry_isolation ON payroll_entry FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON payroll_entry TO nomo_api;

-- Individual Employee Monthly Payslip
CREATE TABLE IF NOT EXISTS payslip (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    payroll_entry_id UUID NOT NULL,
    employee_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    month INT NOT NULL,
    year INT NOT NULL,
    working_days NUMERIC(4, 1) NOT NULL DEFAULT 30.0,
    present_days NUMERIC(4, 1) NOT NULL DEFAULT 30.0,
    leave_days NUMERIC(4, 1) NOT NULL DEFAULT 0.0,
    absent_days NUMERIC(4, 1) NOT NULL DEFAULT 0.0,
    basic NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    hra NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    allowances NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    gross_pay NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    pf_employee NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    pf_employer NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    esi_employee NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    esi_employer NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    professional_tax NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tds NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    other_deductions NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_deductions NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    net_pay NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(16) NOT NULL DEFAULT 'GENERATED',
    payment_reference VARCHAR(64)
);
CREATE INDEX IF NOT EXISTS ix_payslip_tenant_id ON payslip(tenant_id);
CREATE INDEX IF NOT EXISTS ix_payslip_payroll_entry ON payslip(payroll_entry_id);
CREATE INDEX IF NOT EXISTS ix_payslip_employee ON payslip(employee_id);
ALTER TABLE payslip ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslip FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payslip_isolation ON payslip;
CREATE POLICY payslip_isolation ON payslip FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON payslip TO nomo_api;

-- ==============================================================================
-- 9. FIXED ASSETS & DEPRECIATION
-- ==============================================================================

-- Asset Categories & Depreciation Profiles
CREATE TABLE IF NOT EXISTS asset_category (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    name VARCHAR(128) NOT NULL,
    depreciation_method VARCHAR(32) NOT NULL DEFAULT 'STRAIGHT_LINE',
    depreciation_rate NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
    asset_account_id UUID,
    depreciation_expense_account_id UUID,
    accumulated_depreciation_account_id UUID,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_asset_category_tenant_id ON asset_category(tenant_id);
ALTER TABLE asset_category ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_category FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS asset_category_isolation ON asset_category;
CREATE POLICY asset_category_isolation ON asset_category FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON asset_category TO nomo_api;

-- Fixed Asset Register
CREATE TABLE IF NOT EXISTS fixed_asset (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    category_id UUID NOT NULL,
    purchase_bill_id UUID,
    custodian_employee_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    asset_code VARCHAR(32) NOT NULL,
    name VARCHAR(128) NOT NULL,
    purchase_date DATE NOT NULL,
    purchase_cost NUMERIC(14, 2) NOT NULL,
    salvage_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    useful_life_months INT NOT NULL DEFAULT 60,
    location VARCHAR(128),
    serial_number VARCHAR(64),
    status VARCHAR(24) NOT NULL DEFAULT 'IN_SERVICE'
);
CREATE INDEX IF NOT EXISTS ix_fixed_asset_tenant_id ON fixed_asset(tenant_id);
CREATE INDEX IF NOT EXISTS ix_fixed_asset_code ON fixed_asset(asset_code);
ALTER TABLE fixed_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixed_asset FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fixed_asset_isolation ON fixed_asset;
CREATE POLICY fixed_asset_isolation ON fixed_asset FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON fixed_asset TO nomo_api;

-- Asset Depreciation Ledger Entry
CREATE TABLE IF NOT EXISTS asset_depreciation_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    fixed_asset_id UUID NOT NULL,
    voucher_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    depreciation_amount NUMERIC(14, 2) NOT NULL,
    accumulated_depreciation NUMERIC(14, 2) NOT NULL,
    book_value_after NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_asset_depreciation_tenant_id ON asset_depreciation_entry(tenant_id);
CREATE INDEX IF NOT EXISTS ix_asset_depreciation_asset ON asset_depreciation_entry(fixed_asset_id);
ALTER TABLE asset_depreciation_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_depreciation_entry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS asset_depreciation_isolation ON asset_depreciation_entry;
CREATE POLICY asset_depreciation_isolation ON asset_depreciation_entry FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON asset_depreciation_entry TO nomo_api;

-- ==============================================================================
-- 10. MANUFACTURING: BILL OF MATERIALS (BOM), WORK ORDERS & JOBS
-- ==============================================================================

-- Bill of Materials Header (BOM)
CREATE TABLE IF NOT EXISTS bill_of_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    item_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    bom_code VARCHAR(32) NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL DEFAULT 1.0000,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT TRUE,
    total_cost NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);
CREATE INDEX IF NOT EXISTS ix_bom_tenant_id ON bill_of_materials(tenant_id);
CREATE INDEX IF NOT EXISTS ix_bom_code ON bill_of_materials(bom_code);
CREATE INDEX IF NOT EXISTS ix_bom_item ON bill_of_materials(item_id);
ALTER TABLE bill_of_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_of_materials FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bom_isolation ON bill_of_materials;
CREATE POLICY bom_isolation ON bill_of_materials FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON bill_of_materials TO nomo_api;

-- BOM Components / Raw Material Ingredients
CREATE TABLE IF NOT EXISTS bom_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    bom_id UUID NOT NULL,
    item_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quantity NUMERIC(14, 4) NOT NULL,
    unit VARCHAR(16) NOT NULL DEFAULT 'NOS',
    scrap_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    rate NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);
CREATE INDEX IF NOT EXISTS ix_bom_item_tenant_id ON bom_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_bom_item_bom ON bom_item(bom_id);
ALTER TABLE bom_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE bom_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bom_item_isolation ON bom_item;
CREATE POLICY bom_item_isolation ON bom_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON bom_item TO nomo_api;

-- Manufacturing Work Order
CREATE TABLE IF NOT EXISTS work_order (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    branch_id UUID,
    bom_id UUID NOT NULL,
    item_id UUID NOT NULL,
    warehouse_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    order_number VARCHAR(24) NOT NULL,
    order_date DATE NOT NULL,
    planned_quantity NUMERIC(14, 4) NOT NULL,
    produced_quantity NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    start_date DATE,
    completion_date DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNED',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_work_order_tenant_id ON work_order(tenant_id);
CREATE INDEX IF NOT EXISTS ix_work_order_number ON work_order(order_number);
ALTER TABLE work_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_order FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS work_order_isolation ON work_order;
CREATE POLICY work_order_isolation ON work_order FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON work_order TO nomo_api;

-- Shopfloor Job Card
CREATE TABLE IF NOT EXISTS job_card (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    work_order_id UUID NOT NULL,
    assigned_employee_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    job_number VARCHAR(24) NOT NULL,
    operation_name VARCHAR(64) NOT NULL,
    workstation VARCHAR(64),
    planned_hours NUMERIC(6, 2) NOT NULL DEFAULT 1.00,
    actual_hours NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
);
CREATE INDEX IF NOT EXISTS ix_job_card_tenant_id ON job_card(tenant_id);
CREATE INDEX IF NOT EXISTS ix_job_card_wo ON job_card(work_order_id);
ALTER TABLE job_card ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_card FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_card_isolation ON job_card;
CREATE POLICY job_card_isolation ON job_card FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON job_card TO nomo_api;

-- ==============================================================================
-- 11. CRM: LEADS & PIPELINE OPPORTUNITIES
-- ==============================================================================

-- CRM Leads
CREATE TABLE IF NOT EXISTS crm_lead (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    assigned_to_user_id UUID,
    converted_party_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    lead_code VARCHAR(24) NOT NULL,
    name VARCHAR(128) NOT NULL,
    company_name VARCHAR(128),
    email VARCHAR(255),
    phone VARCHAR(20),
    source VARCHAR(32) NOT NULL DEFAULT 'WEBSITE',
    status VARCHAR(24) NOT NULL DEFAULT 'NEW',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_lead_tenant_id ON crm_lead(tenant_id);
CREATE INDEX IF NOT EXISTS ix_crm_lead_code ON crm_lead(lead_code);
ALTER TABLE crm_lead ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_lead FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_lead_isolation ON crm_lead;
CREATE POLICY crm_lead_isolation ON crm_lead FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON crm_lead TO nomo_api;

-- CRM Opportunities / Deals
CREATE TABLE IF NOT EXISTS crm_opportunity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    lead_id UUID,
    party_id UUID,
    assigned_to_user_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    title VARCHAR(128) NOT NULL,
    stage VARCHAR(32) NOT NULL DEFAULT 'PROSPECTING',
    expected_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    probability_percent NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
    close_date DATE,
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_opportunity_tenant_id ON crm_opportunity(tenant_id);
ALTER TABLE crm_opportunity ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_opportunity FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS crm_opportunity_isolation ON crm_opportunity;
CREATE POLICY crm_opportunity_isolation ON crm_opportunity FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON crm_opportunity TO nomo_api;

-- ==============================================================================
-- 12. TENDERS, GEM & E-PROCUREMENT
-- ==============================================================================

-- Public & Corporate Tenders / GeM Bids
CREATE TABLE IF NOT EXISTS tender (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    tender_ref_no VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    organization_name VARCHAR(128) NOT NULL,
    department VARCHAR(128),
    tender_type VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    category VARCHAR(32) NOT NULL DEFAULT 'GOODS',
    tender_fee NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    emd_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    emd_exemption BOOLEAN NOT NULL DEFAULT FALSE,
    bid_submission_start TIMESTAMPTZ,
    bid_submission_end TIMESTAMPTZ,
    opening_date TIMESTAMPTZ,
    tender_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    gem_bid_id VARCHAR(64),
    tender_url TEXT,
    created_by UUID
);
CREATE INDEX IF NOT EXISTS ix_tender_tenant_id ON tender(tenant_id);
CREATE INDEX IF NOT EXISTS ix_tender_ref ON tender(tender_ref_no);
ALTER TABLE tender ENABLE ROW LEVEL SECURITY;
ALTER TABLE tender FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tender_isolation ON tender;
CREATE POLICY tender_isolation ON tender FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON tender TO nomo_api;

-- Tender Documentation & Compliance Attachments
CREATE TABLE IF NOT EXISTS tender_document (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    tender_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    document_type VARCHAR(64) NOT NULL,
    title VARCHAR(128) NOT NULL,
    file_url TEXT NOT NULL,
    file_size BIGINT DEFAULT 0,
    is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'ATTACHED'
);
CREATE INDEX IF NOT EXISTS ix_tender_document_tenant_id ON tender_document(tenant_id);
CREATE INDEX IF NOT EXISTS ix_tender_document_tender ON tender_document(tender_id);
ALTER TABLE tender_document ENABLE ROW LEVEL SECURITY;
ALTER TABLE tender_document FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tender_document_isolation ON tender_document;
CREATE POLICY tender_document_isolation ON tender_document FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON tender_document TO nomo_api;

-- ==============================================================================
-- 13. RMA (RETURN MERCHANDISE AUTHORIZATION) & REPAIRS
-- ==============================================================================

-- RMA Cases
CREATE TABLE IF NOT EXISTS rma_case (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    party_id UUID NOT NULL,
    invoice_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    rma_number VARCHAR(24) NOT NULL,
    request_date DATE NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'REQUESTED',
    action_taken VARCHAR(20) NOT NULL DEFAULT 'REPLACE',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_rma_case_tenant_id ON rma_case(tenant_id);
CREATE INDEX IF NOT EXISTS ix_rma_case_number ON rma_case(rma_number);
ALTER TABLE rma_case ENABLE ROW LEVEL SECURITY;
ALTER TABLE rma_case FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rma_case_isolation ON rma_case;
CREATE POLICY rma_case_isolation ON rma_case FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON rma_case TO nomo_api;

-- RMA Case Items
CREATE TABLE IF NOT EXISTS rma_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    rma_id UUID NOT NULL,
    item_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quantity NUMERIC(14, 4) NOT NULL DEFAULT 1.0000,
    serial_number VARCHAR(64),
    condition VARCHAR(64),
    remarks TEXT
);
CREATE INDEX IF NOT EXISTS ix_rma_item_tenant_id ON rma_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_rma_item_case ON rma_item(rma_id);
ALTER TABLE rma_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE rma_item FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rma_item_isolation ON rma_item;
CREATE POLICY rma_item_isolation ON rma_item FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON rma_item TO nomo_api;

-- ==============================================================================
-- 14. STATUTORY, GST RETURNS, E-WAY BILL & E-INVOICING
-- ==============================================================================

-- E-Way Bills
CREATE TABLE IF NOT EXISTS eway_bill (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    invoice_id UUID,
    delivery_note_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    ewb_number VARCHAR(16) NOT NULL,
    ewb_date TIMESTAMPTZ NOT NULL,
    valid_upto TIMESTAMPTZ NOT NULL,
    doc_type VARCHAR(8) NOT NULL DEFAULT 'INV',
    doc_number VARCHAR(32) NOT NULL,
    doc_date DATE NOT NULL,
    party_name VARCHAR(128) NOT NULL,
    party_gstin VARCHAR(15),
    from_pincode VARCHAR(6) NOT NULL,
    to_pincode VARCHAR(6) NOT NULL,
    distance_km INT NOT NULL DEFAULT 0,
    transporter_id VARCHAR(15),
    transporter_name VARCHAR(128),
    transport_mode VARCHAR(16) NOT NULL DEFAULT 'ROAD',
    vehicle_number VARCHAR(32),
    vehicle_type VARCHAR(16) NOT NULL DEFAULT 'REGULAR',
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    cancel_reason TEXT
);
CREATE INDEX IF NOT EXISTS ix_eway_bill_tenant_id ON eway_bill(tenant_id);
CREATE INDEX IF NOT EXISTS ix_eway_bill_number ON eway_bill(ewb_number);
ALTER TABLE eway_bill ENABLE ROW LEVEL SECURITY;
ALTER TABLE eway_bill FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eway_bill_isolation ON eway_bill;
CREATE POLICY eway_bill_isolation ON eway_bill FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON eway_bill TO nomo_api;

-- E-Invoice Real-Time IRN Register
CREATE TABLE IF NOT EXISTS einvoice_record (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    invoice_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    irn VARCHAR(64) NOT NULL,
    ack_no VARCHAR(32) NOT NULL,
    ack_date TIMESTAMPTZ NOT NULL,
    signed_invoice TEXT NOT NULL,
    signed_qr_code TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'GENERATED',
    cancel_date TIMESTAMPTZ,
    cancel_reason TEXT,
    error_message TEXT
);
CREATE INDEX IF NOT EXISTS ix_einvoice_record_tenant_id ON einvoice_record(tenant_id);
CREATE INDEX IF NOT EXISTS ix_einvoice_record_irn ON einvoice_record(irn);
ALTER TABLE einvoice_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE einvoice_record FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS einvoice_record_isolation ON einvoice_record;
CREATE POLICY einvoice_record_isolation ON einvoice_record FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON einvoice_record TO nomo_api;

-- GST Return Filings (GSTR-1, GSTR-3B, GSTR-9)
CREATE TABLE IF NOT EXISTS gst_return_filing (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    return_type VARCHAR(16) NOT NULL,
    financial_year VARCHAR(9) NOT NULL,
    tax_period VARCHAR(8) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'NOT_FILED',
    arn VARCHAR(32),
    filing_date TIMESTAMPTZ,
    total_taxable_value NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_igst NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_cgst NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_sgst NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_cess NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    raw_payload JSONB DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS ix_gst_return_filing_tenant_id ON gst_return_filing(tenant_id);
ALTER TABLE gst_return_filing ENABLE ROW LEVEL SECURITY;
ALTER TABLE gst_return_filing FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS gst_return_filing_isolation ON gst_return_filing;
CREATE POLICY gst_return_filing_isolation ON gst_return_filing FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON gst_return_filing TO nomo_api;

-- TDS / TCS Statutory Register
CREATE TABLE IF NOT EXISTS tds_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    voucher_id UUID,
    party_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    pan_number VARCHAR(10) NOT NULL,
    section_code VARCHAR(16) NOT NULL,
    payment_amount NUMERIC(14, 2) NOT NULL,
    tds_rate NUMERIC(5, 2) NOT NULL,
    tds_amount NUMERIC(14, 2) NOT NULL,
    challan_number VARCHAR(32),
    bsr_code VARCHAR(7),
    date_of_deposit DATE
);
CREATE INDEX IF NOT EXISTS ix_tds_entry_tenant_id ON tds_entry(tenant_id);
ALTER TABLE tds_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE tds_entry FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tds_entry_isolation ON tds_entry;
CREATE POLICY tds_entry_isolation ON tds_entry FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON tds_entry TO nomo_api;

-- ==============================================================================
-- 15. CUSTOM DOCUMENT TEMPLATES & GENERAL ATTACHMENTS
-- ==============================================================================

-- Custom Print Document Templates
CREATE TABLE IF NOT EXISTS document_template (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    template_type VARCHAR(32) NOT NULL DEFAULT 'INVOICE',
    name VARCHAR(128) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    html_content TEXT NOT NULL,
    header_html TEXT,
    footer_html TEXT,
    css_styles TEXT,
    page_size VARCHAR(16) NOT NULL DEFAULT 'A4',
    orientation VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT',
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_document_template_tenant_id ON document_template(tenant_id);
ALTER TABLE document_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_template FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS document_template_isolation ON document_template;
CREATE POLICY document_template_isolation ON document_template FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON document_template TO nomo_api;

-- Ubiquitous Document Attachments (PDFs, Scans, POs, Delivery Proofs)
CREATE TABLE IF NOT EXISTS document_attachment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    entity_type VARCHAR(64) NOT NULL,
    entity_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_size BIGINT DEFAULT 0,
    mime_type VARCHAR(64),
    uploaded_by UUID
);
CREATE INDEX IF NOT EXISTS ix_document_attachment_tenant_id ON document_attachment(tenant_id);
CREATE INDEX IF NOT EXISTS ix_document_attachment_entity ON document_attachment(entity_type, entity_id);
ALTER TABLE document_attachment ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_attachment FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS document_attachment_isolation ON document_attachment;
CREATE POLICY document_attachment_isolation ON document_attachment FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON document_attachment TO nomo_api;
