# 🏗️ Vyavastha ERP — System Architecture Reference (v1 Multi-Tenant)

> **Architectural Pattern**: Multi-Tenant Enterprise Resource Planning System (India GST)  
> **Backend Platform**: FastAPI Native (`127.0.0.1:20203`, Single Uvicorn Worker, No Reload)  
> **Frontend Platform**: Next.js 16 Native (`localhost:20202`, Production Build & Start)  
> **Database**: Self-Hosted Trimmed Supabase PostgreSQL (`127.0.0.1:5432`) with Forced Row-Level Security (RLS)  
> **Target Environment**: Minimal Machine Load, Zero External Analytics, Zero Hardcoded Business Data

---

## 1. High-Level Architecture

Vyavastha ERP separates concerns into three distinct layers running natively on the host:

```mermaid
graph TD
    subgraph Presentation ["Presentation Layer (Port 20202)"]
        NEXT["Next.js 16 App Router\n• React 19 Client & Server Components\n• Tailwind CSS Design Tokens\n• Apple HIG & Linear Dual-Deck UI\n• Setup Guard (/me -> 428 Redirect)"]
        AUTH_CLIENT["Supabase Auth Client\n• ES256 Bearer JWT\n• Setup State Hydration"]
    end

    subgraph ServiceLayer ["FastAPI Application Gateway (Port 20203)"]
        FASTAPI["FastAPI 0.115+ Gateway\n• Single Uvicorn Worker\n• RFC 7807 Problem Details\n• Route Prefix: /api/v1/*\n• No Tenant/Username in URLs"]
        
        subgraph CorePlatform ["Core Infrastructure & Middleware"]
            JWKS["Supabase ES256 JWKS Verifier\n(HS256 Strictly Rejected)"]
            GUARD["Setup Gate Middleware\n(428 SETUP_REQUIRED Guard)"]
            DB_DEP["get_db Dependency\n(set_config('app.tenant_id', :t, true))"]
            EXC["core/exceptions.py\n(RFC 7807 Error Hierarchy)"]
        end

        subgraph DomainModules ["Domain Services & Repositories"]
            TENANT["Tenant & Setup Service\n(Atomic 1-Tx Onboarding)"]
            PARTIES["Party & Address Service\n(Customers & Suppliers)"]
            INVENTORY["Inventory & Stock Service\n(Stock Ledger & Valuation)"]
            QUOTES["Quotation Service\n(1-Click Conversion)"]
            SALES["Sales Service (GST Rule 46)\n(Atomic Stock + Balanced GL)"]
            PURCHASE["Purchase Service\n(Bills & Expense Postings)"]
            ACCOUNTING["Accounting & General Ledger\n(Strict Double-Entry Balance)"]
            PRINT["Print Engine & Trust\n(ReportLab + PyMuPDF + QR + SHA256)"]
        end
    end

    subgraph DatabaseTier ["PostgreSQL 15+ Tier (Port 5432)"]
        APP_ROLE["nomo_api Database Role\n• NOSUPERUSER NOBYPASSRLS\n• Dedicated Grants per Table"]
        RLS["PostgreSQL Row-Level Security\n• ENABLE & FORCE ROW LEVEL SECURITY\n• Tenant Policy on app.tenant_id"]
        AUDIT["audit_log Table\n• INSERT-Only Grants (No Edit/Delete)"]
    end

    NEXT -->|"HTTP REST / JSON (Port 20203)"| FASTAPI
    FASTAPI --> CorePlatform
    CorePlatform --> DomainModules
    DomainModules -->|"SQLAlchemy 2.x Session"| APP_ROLE
    APP_ROLE --> RLS
    RLS --> AUDIT
```

---

## 2. Multi-Tenant Database Architecture & PostgreSQL RLS

Unlike single-tenant systems or complex schema-per-tenant setups, Vyavastha ERP uses **Row-Level Security (RLS)** in PostgreSQL with a non-superuser application role.

### 2.1 Security Invariants & RLS Policies
1. **Forced RLS**: Every table containing a `tenant_id` column has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` applied:
   ```sql
   ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
   ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation_policy ON <table_name>
       FOR ALL
       USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
   ```
2. **Dedicated Non-Superuser Role (`nomo_api`)**:
   - `nomo_api` is created with `NOSUPERUSER NOBYPASSRLS`.
   - The application connects exclusively as `nomo_api`. The `postgres` and `supabase_admin` roles are never used by runtime services.
3. **In-Transaction Session Setting**:
   - The session configuration `set_config('app.tenant_id', :tenant_id, true)` is executed in the exact same transaction as the request via FastAPI's `get_db` dependency.
4. **INSERT-Only Audit Logging**:
   - The `audit_log` table allows only `INSERT` and `SELECT` operations for `nomo_api`. `UPDATE` and `DELETE` grants are strictly omitted.

### 2.2 Core Domain Tables

| Domain | Tables | Key Constraints |
|---|---|---|
| **Tenants** | `tenants`, `tenant_users`, `number_series` | `setup_completed_at` timestamp, unique series prefixes (< 16 chars) |
| **Parties** | `parties`, `party_addresses` | GSTIN format validation (state code matching), PAN validation |
| **Inventory** | `items`, `stock_ledger_entries` | Quantity and rate as `Decimal`, moving average costing |
| **Quotations** | `quotations`, `quotation_items` | Status machine (`DRAFT` -> `APPROVED` -> `CONVERTED`) |
| **Sales** | `sales_invoices`, `sales_invoice_items` | GST Rule 46 statutory fields, total taxable + taxes |
| **Purchases** | `purchase_invoices`, `purchase_invoice_items` | Vendor invoice matching, ITC tax breakdown |
| **Accounting** | `accounts`, `gl_entries`, `account_roles` | Role-based posting (`receivable`, `sales`, `output_cgst`), strict double-entry balance |
| **Trust & Print** | `company_stamps`, `document_signatures`, `document_verifications` | Immutable SHA-256 hash, public verification token |

---

## 3. Authentication & Authorization Architecture

1. **Supabase Auth via ES256 ONLY**:
   - JWT tokens are signed using ECDSA SHA-256 (`ES256`).
   - The backend validates tokens against the Supabase JWKS endpoint (`GET /auth/v1/.well-known/jwks.json`).
   - Legacy HMAC-SHA256 (`HS256`) tokens are strictly rejected.
   - Signature, expiration (`exp`), and audience (`aud`) are verified on every request.
2. **Tenant Extraction from Token**:
   - Routes follow `/api/v1/*`. No username or tenant identifier is present in any URL.
   - The user ID is extracted from the JWT `sub` claim.
   - The user's tenant membership is looked up from `tenant_users`.
3. **Setup Required Gate (HTTP 428)**:
   - If a tenant has not completed the onboarding wizard (`setup_completed_at IS NULL`), all business endpoints return `428 Precondition Required` with RFC 7807 Problem Details.
   - Only `GET /api/v1/me`, `POST /api/v1/setup`, and `GET /health` remain accessible.

---

## 4. Class-Based Architecture Pattern

The backend is built upon a standard class-based layer in `backend/core/base/`:
- `TenantBaseModel`: SQLModel/SQLAlchemy base adding `id`, `tenant_id`, `created_at`, `updated_at`.
- `BaseRepository[T]`: Encapsulates database querying, filtering by tenant, and pagination.
- `BaseService[T]`: Implements business invariants, validations, and transaction boundaries.

Domain modules never directly query each other's database tables; they interact through domain services or in-transaction event handlers.

---

## 5. Print & Trust Engine Architecture

The print engine (`backend/print_engine/`) renders pixel-perfect GST Tax Invoices and Quotations on demand:
1. **Low Load Invariant**: PDFs are never generated in background queues. They are rendered only on explicit user click, cached by SHA-256 hash, with at most 2 concurrent renders.
2. **NumberedCanvas Pipeline**:
   - Two-pass ReportLab canvas calculating dynamic "Page X of Y".
   - Renders running header on pages 2+ and dynamic software branding.
3. **Autofit Layout**:
   - Proportional column calculation preventing unwanted second-page overflow.
4. **Trust & Verification Pipeline**:
   - Step 1: Render base PDF with ReportLab.
   - Step 2: Embed vector QR code pointing to `{PUBLIC_BASE_URL}/verify/{token}`.
   - Step 3: Apply alpha-blended company seal overlay via PyMuPDF (`pymupdf`).
   - Step 4: Optional cryptographic signature.
   - Step 5: Compute final SHA-256 hash of bytes and persist token record.
   - PDFs are not permanently stored on disk; they are re-rendered or verified against the hash.

---

## 6. Statutory Indian GST Engine & Rule 46 Compliance

1. **Intra-State Supply (Local)**:
   - When `Supplier State Code == Recipient State Code`:
   - Taxes split equally: `CGST + SGST` (e.g. 9% + 9% for 18% rate).
2. **Inter-State Supply (Out of State)**:
   - When `Supplier State Code != Recipient State Code`:
   - Tax calculated as single: `IGST` (e.g. 18%).
3. **Rule 46 Mandatory Invoice Fields**:
   - Consecutive serial number (< 16 chars).
   - Date of issue.
   - Supplier & Recipient Legal Name, Address, GSTIN/UIN.
   - HSN/SAC codes per item.
   - Taxable value, tax rate, and tax breakup.
   - Place of Supply along with State Name.
   - Reverse charge applicability indicator.
