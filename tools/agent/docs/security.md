# 🛡️ Vyavastha ERP — Security & Multi-Tenant Isolation Reference

This document outlines the security architecture, threat model, cryptographic mechanisms, and statutory compliance controls implemented across Vyavastha ERP v1.

---

## 1. Threat Model & Offline Architecture

Vyavastha ERP is intentionally engineered around an **offline-first security model**:

1. **Zero External Data Leakage**: The entire ERP stack operates on local sockets (`127.0.0.1:20203`, `localhost:20202`, `127.0.0.1:5432`). No financial records, GSTIN figures, or business transactions are transmitted to external analytics or cloud services.
2. **Local Sovereignty**: All corporate databases, user accounts, and attachments remain strictly on the host hardware under the business's direct custody.
3. **Zero Direct Database Access**: End users, client browsers, and external callers have zero direct access or raw socket connections to the database engine. All operations are mediated exclusively through the authenticated, RBAC-checked FastAPI application gateway.

---

## 2. Authentication & Credential Security (ES256 ONLY)

```mermaid
flowchart LR
    CLIENT["Client / Browser"] -->|"Login (Credentials)"| SUPA_AUTH["Supabase Auth Service"]
    SUPA_AUTH -->|"Issues ECDSA Token"| TOKEN["Signed Access Token (ES256)"]
    TOKEN -->|"Bearer Header"| API["FastAPI Gateway (Port 20203)"]
    API -->|"Fetch & Cache Public Keys"| JWKS["Supabase JWKS Endpoint\n/auth/v1/.well-known/jwks.json"]
    API -->|"Verify Signature & Claims"| VERIFIED["Principal Authenticated\n(aud, exp, sub)"]
```

### 2.1 Asymmetric Token Verification (ES256)
- The backend verifies tokens strictly via the Supabase JWKS endpoint.
- **ES256 ONLY**: The verifier accepts elliptic-curve ECDSA SHA-256 tokens and **strictly rejects HS256** or symmetric tokens to eliminate algorithm-confusion attacks.
- Claims verified:
  - Signature against the public key from the JWKS cache.
  - Expiration (`exp`).
  - Expected audience (`aud`).
  - Subject (`sub`) matching user UUID.

### 2.2 Tenant from Token Only
- All API routes are structured under `/api/v1/*`.
- **Zero Tenant or Username in URLs**: The tenant is never accepted via route parameters or query strings. It is resolved exclusively from the verified token principal via `tenant_users` mapping in `backend/core/deps.py`.

---

## 3. Database Security & PostgreSQL Row-Level Security (RLS)

Vyavastha ERP enforces database isolation at the PostgreSQL storage engine level using forced RLS.

### 3.1 Non-Superuser Application Role (`nomo_api`)
- The application connects exclusively using the dedicated database role `nomo_api`.
- `nomo_api` is explicitly configured with `NOSUPERUSER NOBYPASSRLS`:
  ```sql
  CREATE ROLE nomo_api WITH LOGIN PASSWORD '...';
  ALTER ROLE nomo_api NOSUPERUSER NOBYPASSRLS;
  ```
- **Rule**: Runtime application code **never** connects as `postgres` or `supabase_admin`.

### 3.2 Forced Row-Level Security on Every Tenant Table
- Every table containing a `tenant_id` column has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`:
  ```sql
  ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
  ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;
  
  CREATE POLICY tenant_isolation_policy ON <table_name>
      FOR ALL
      TO nomo_api
      USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
      WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
  ```
- `FORCE ROW LEVEL SECURITY` guarantees that RLS applies unconditionally, even to table owners.

### 3.3 In-Transaction Session Setting
- Setting `app.tenant_id` in a separate connection pool session or middleware creates cross-request race conditions.
- Vyavastha sets `set_config('app.tenant_id', :tenant_id, true)` **inside the same database session and transaction** that executes the query via the `get_db` FastAPI dependency:
  ```python
  session.execute(
      text("SELECT set_config('app.tenant_id', :t, true)"),
      {"t": str(tenant_id)}
  )
  ```
- The third argument (`true`) scopes the configuration strictly to the current transaction.

### 3.4 INSERT-Only Audit Trail
- To satisfy MCA 2013 and statutory audit mandates:
  - `nomo_api` is granted only `SELECT` and `INSERT` permissions on `audit_log`.
  - `UPDATE` and `DELETE` grants are omitted.
  - No user or API operation can modify or truncate audit logs.

---

## 4. Setup Required Gate (RFC 7807 HTTP 428)

To enforce proper multi-tenant onboarding:
1. Upon registration or login, `GET /api/v1/me` inspects whether the user's tenant has completed setup (`setup_completed_at IS NOT NULL`).
2. If setup is pending:
   - `GET /api/v1/me` returns `setup_required: true`.
   - The frontend guard intercepts all route changes and redirects the user to `/setup`.
   - Any attempt to access business routes (`/api/v1/parties`, `/api/v1/sales/*`, etc.) is blocked with **HTTP 428 Precondition Required** formatted as an RFC 7807 Problem Details object:
     ```json
     {
       "type": "https://erp.local/errors/setup-required",
       "title": "Setup Required",
       "status": 428,
       "detail": "Tenant setup wizard must be completed before accessing business routes.",
       "error_code": "SETUP_REQUIRED"
     }
     ```
3. Only `GET /api/v1/me`, `POST /api/v1/setup`, and `GET /health` are accessible prior to setup completion.

---

## 5. Financial & Statutory Invariants

1. **Precision Money Model**:
   - Money and quantities are represented strictly using `Decimal` in Python and `NUMERIC(14,2)` or `NUMERIC(14,4)` in PostgreSQL.
   - IEEE-754 floating-point types (`float`) are strictly prohibited in financial models.
2. **Strict Double-Entry Balance**:
   - Every journal entry posting verifies that `total_debit == total_credit` before committing the transaction.
   - Any imbalance immediately rolls back the transaction and raises `UnbalancedJournalException` (HTTP 422).
3. **GST Validation**:
   - GSTIN format is strictly validated via regex (`^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`).
   - The state code in the GSTIN (first 2 digits) must match the registered address state code.
   - PAN format is strictly validated (`^[A-Z]{5}[0-9]{4}[A-Z]{1}$`).

---

## 6. Document Trust & Verification Pipeline

```text
1. Render PDF Bytes (ReportLab Flowables + NumberedCanvas)
         │
         ▼
2. Embed Vector QR Code (URL: {PUBLIC_BASE_URL}/verify/{token})
         │
         ▼
3. Apply Digital Seal Overlay (PyMuPDF alpha overlay over signatory block)
         │
         ▼
4. (Optional) Cryptographic Signature via PKCS#12 / Hardware Token
         │
         ▼
5. Compute Final SHA-256 Digest of Bytes
         │
         ▼
6. Persist Token & Digest to `document_verifications` (Public /verify/{token})
```

- **Hash Integrity**: The SHA-256 digest is calculated over the *final* generated bytes after all overlays and QR stamps are rendered.
- **Verification**: Public scanning of the QR code opens `{PUBLIC_BASE_URL}/verify/{token}`, which confirms document authenticity, issuance timestamp, tenant name, and exact SHA-256 digest match.
