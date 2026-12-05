-- Migration: Add amount_residual to sales_invoice for payment reconciliation
-- Strictly adheres to Hard Rule 4, 9 and GST Rule 46

ALTER TABLE sales_invoice 
ADD COLUMN IF NOT EXISTS amount_residual NUMERIC(14, 2) NOT NULL DEFAULT 0.00;

-- Grant permissions to nomo_api
GRANT SELECT, INSERT, UPDATE, DELETE ON sales_invoice TO nomo_api;
