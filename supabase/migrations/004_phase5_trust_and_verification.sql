-- Phase 5 Database Migration: Document Trust & Public Verification
-- Hard Rule 8: ENABLE and FORCE row level security preserved on all tables.
-- Hard Rule 13: Cryptographic verification token is publicly verifiable.

DROP POLICY IF EXISTS document_signature_tenant_isolation ON document_signature;
CREATE POLICY document_signature_tenant_isolation ON document_signature
    FOR ALL
    TO nomo_api
    USING (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
        OR verification_token IS NOT NULL
    )
    WITH CHECK (
        tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON document_signature TO nomo_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON company_stamp TO nomo_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON document_estamp TO nomo_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON digital_certificate TO nomo_api;
