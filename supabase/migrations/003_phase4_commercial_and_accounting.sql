-- Phase 4 Database Migration: Commercial Domains and Double-Entry Accounting
-- Hard Rule 8: Every table with tenant_id has ENABLE and FORCE row level security and one tenant policy.
-- Hard Rule 9: All money is NUMERIC in Postgres.
-- App role nomo_api is NOSUPERUSER NOBYPASSRLS, with per-table grants.

-- 1. Party (Customer & Vendor Master)
CREATE TABLE IF NOT EXISTS party (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    party_type TEXT NOT NULL,
    legal_name TEXT NOT NULL,
    trade_name TEXT,
    gstin VARCHAR(15),
    pan VARCHAR(10),
    email TEXT,
    phone TEXT,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    state_code VARCHAR(2) NOT NULL,
    pincode VARCHAR(6) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_party_tenant_id ON party(tenant_id);
CREATE INDEX IF NOT EXISTS ix_party_party_type ON party(party_type);
CREATE INDEX IF NOT EXISTS ix_party_legal_name ON party(legal_name);
CREATE INDEX IF NOT EXISTS ix_party_gstin ON party(gstin);
CREATE INDEX IF NOT EXISTS ix_party_pan ON party(pan);

ALTER TABLE party ENABLE ROW LEVEL SECURITY;
ALTER TABLE party FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS party_isolation ON party;
CREATE POLICY party_isolation ON party
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON party TO nomo_api;


-- 2. Item Master (Goods & Services Catalog)
CREATE TABLE IF NOT EXISTS item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    name TEXT NOT NULL,
    item_type TEXT NOT NULL,
    hsn_sac TEXT NOT NULL,
    sku TEXT,
    unit TEXT NOT NULL DEFAULT 'NOS',
    purchase_price NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    selling_price NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
    current_stock NUMERIC(14, 4) NOT NULL DEFAULT 0.0000,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS ix_item_tenant_id ON item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_item_name ON item(name);
CREATE INDEX IF NOT EXISTS ix_item_item_type ON item(item_type);
CREATE INDEX IF NOT EXISTS ix_item_hsn_sac ON item(hsn_sac);
CREATE INDEX IF NOT EXISTS ix_item_sku ON item(sku);

ALTER TABLE item ENABLE ROW LEVEL SECURITY;
ALTER TABLE item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS item_isolation ON item;
CREATE POLICY item_isolation ON item
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON item TO nomo_api;


-- 3. Stock Movement Ledger
CREATE TABLE IF NOT EXISTS stock_movement (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    item_id UUID NOT NULL,
    movement_type TEXT NOT NULL,
    reference_type TEXT NOT NULL,
    reference_id UUID NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit_cost NUMERIC(14, 2) NOT NULL,
    balance_after NUMERIC(14, 4) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_stock_movement_tenant_id ON stock_movement(tenant_id);
CREATE INDEX IF NOT EXISTS ix_stock_movement_item_id ON stock_movement(item_id);
CREATE INDEX IF NOT EXISTS ix_stock_movement_movement_type ON stock_movement(movement_type);
CREATE INDEX IF NOT EXISTS ix_stock_movement_reference_type ON stock_movement(reference_type);
CREATE INDEX IF NOT EXISTS ix_stock_movement_reference_id ON stock_movement(reference_id);

ALTER TABLE stock_movement ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movement FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_movement_isolation ON stock_movement;
CREATE POLICY stock_movement_isolation ON stock_movement
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON stock_movement TO nomo_api;


-- 4. General Ledger Journal Entry Header
CREATE TABLE IF NOT EXISTS journal_entry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    entry_number TEXT NOT NULL,
    entry_date DATE NOT NULL,
    reference_type TEXT NOT NULL,
    reference_id UUID NOT NULL,
    narration TEXT NOT NULL,
    total_debit NUMERIC(14, 2) NOT NULL,
    total_credit NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_journal_entry_tenant_id ON journal_entry(tenant_id);
CREATE INDEX IF NOT EXISTS ix_journal_entry_entry_number ON journal_entry(entry_number);
CREATE INDEX IF NOT EXISTS ix_journal_entry_reference_type ON journal_entry(reference_type);
CREATE INDEX IF NOT EXISTS ix_journal_entry_reference_id ON journal_entry(reference_id);

ALTER TABLE journal_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS journal_entry_isolation ON journal_entry;
CREATE POLICY journal_entry_isolation ON journal_entry
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON journal_entry TO nomo_api;


-- 5. General Ledger Journal Item
CREATE TABLE IF NOT EXISTS journal_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    journal_entry_id UUID NOT NULL,
    account_id UUID NOT NULL,
    debit NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    credit NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    narration TEXT
);
CREATE INDEX IF NOT EXISTS ix_journal_item_tenant_id ON journal_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_journal_item_journal_entry_id ON journal_item(journal_entry_id);
CREATE INDEX IF NOT EXISTS ix_journal_item_account_id ON journal_item(account_id);

ALTER TABLE journal_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS journal_item_isolation ON journal_item;
CREATE POLICY journal_item_isolation ON journal_item
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON journal_item TO nomo_api;


-- 6. Quotation Header
CREATE TABLE IF NOT EXISTS quotation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quotation_number VARCHAR(16) NOT NULL,
    quotation_date DATE NOT NULL,
    valid_until DATE NOT NULL,
    party_id UUID NOT NULL,
    place_of_supply TEXT NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_quotation_tenant_id ON quotation(tenant_id);
CREATE INDEX IF NOT EXISTS ix_quotation_quotation_number ON quotation(quotation_number);
CREATE INDEX IF NOT EXISTS ix_quotation_party_id ON quotation(party_id);
CREATE INDEX IF NOT EXISTS ix_quotation_status ON quotation(status);

ALTER TABLE quotation ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quotation_isolation ON quotation;
CREATE POLICY quotation_isolation ON quotation
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON quotation TO nomo_api;


-- 7. Quotation Line Item
CREATE TABLE IF NOT EXISTS quotation_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    quotation_id UUID NOT NULL,
    item_id UUID,
    description TEXT NOT NULL,
    hsn_sac TEXT NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit TEXT NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_quotation_item_tenant_id ON quotation_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_quotation_item_quotation_id ON quotation_item(quotation_id);
CREATE INDEX IF NOT EXISTS ix_quotation_item_item_id ON quotation_item(item_id);

ALTER TABLE quotation_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quotation_item_isolation ON quotation_item;
CREATE POLICY quotation_item_isolation ON quotation_item
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON quotation_item TO nomo_api;


-- 8. Sales Invoice Header (GST Rule 46)
CREATE TABLE IF NOT EXISTS sales_invoice (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    invoice_number VARCHAR(16) NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    party_id UUID NOT NULL,
    place_of_supply TEXT NOT NULL,
    quotation_id UUID,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'POSTED',
    payment_status TEXT NOT NULL DEFAULT 'UNPAID',
    amount_residual NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_tenant_id ON sales_invoice(tenant_id);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_invoice_number ON sales_invoice(invoice_number);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_party_id ON sales_invoice(party_id);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_quotation_id ON sales_invoice(quotation_id);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_status ON sales_invoice(status);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_payment_status ON sales_invoice(payment_status);

ALTER TABLE sales_invoice ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_invoice FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sales_invoice_isolation ON sales_invoice;
CREATE POLICY sales_invoice_isolation ON sales_invoice
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON sales_invoice TO nomo_api;


-- 9. Sales Invoice Line Item
CREATE TABLE IF NOT EXISTS sales_invoice_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    invoice_id UUID NOT NULL,
    item_id UUID,
    description TEXT NOT NULL,
    hsn_sac TEXT NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit TEXT NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_item_tenant_id ON sales_invoice_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_item_invoice_id ON sales_invoice_item(invoice_id);
CREATE INDEX IF NOT EXISTS ix_sales_invoice_item_item_id ON sales_invoice_item(item_id);

ALTER TABLE sales_invoice_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_invoice_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sales_invoice_item_isolation ON sales_invoice_item;
CREATE POLICY sales_invoice_item_isolation ON sales_invoice_item
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON sales_invoice_item TO nomo_api;


-- 10. Purchase Bill Header
CREATE TABLE IF NOT EXISTS purchase_bill (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    bill_number VARCHAR(32) NOT NULL,
    bill_date DATE NOT NULL,
    due_date DATE NOT NULL,
    party_id UUID NOT NULL,
    place_of_supply TEXT NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    total_discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    status TEXT NOT NULL DEFAULT 'POSTED',
    payment_status TEXT NOT NULL DEFAULT 'UNPAID',
    notes TEXT
);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_tenant_id ON purchase_bill(tenant_id);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_bill_number ON purchase_bill(bill_number);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_party_id ON purchase_bill(party_id);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_status ON purchase_bill(status);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_payment_status ON purchase_bill(payment_status);

ALTER TABLE purchase_bill ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_bill FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS purchase_bill_isolation ON purchase_bill;
CREATE POLICY purchase_bill_isolation ON purchase_bill
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_bill TO nomo_api;


-- 11. Purchase Bill Line Item
CREATE TABLE IF NOT EXISTS purchase_bill_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    bill_id UUID NOT NULL,
    item_id UUID,
    description TEXT NOT NULL,
    hsn_sac TEXT NOT NULL,
    quantity NUMERIC(14, 4) NOT NULL,
    unit TEXT NOT NULL DEFAULT 'NOS',
    unit_price NUMERIC(14, 2) NOT NULL,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(14, 2) NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_item_tenant_id ON purchase_bill_item(tenant_id);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_item_bill_id ON purchase_bill_item(bill_id);
CREATE INDEX IF NOT EXISTS ix_purchase_bill_item_item_id ON purchase_bill_item(item_id);

ALTER TABLE purchase_bill_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_bill_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS purchase_bill_isolation ON purchase_bill_item;
CREATE POLICY purchase_bill_isolation ON purchase_bill_item
    FOR ALL
    TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON purchase_bill_item TO nomo_api;
