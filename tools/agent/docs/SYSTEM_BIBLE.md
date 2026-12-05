# 📖 Vyavastha ERP — Complete System Bible

> **Chapter-by-chapter guide**: How it was built, what was used, where every file lives, how it works, and how every API call flows.  
> Location: `C:\Users\shado\Documents\GitHub\NEW\`  
> Last updated: August 2026

---

# Table of Contents

| Chapter | Title |
|---------|-------|
| [Ch 1](#chapter-1-what-is-vyavastha) | What is Vyavastha — Vision & Purpose |
| [Ch 2](#chapter-2-technology-stack) | Technology Stack — Every Tool & Why |
| [Ch 3](#chapter-3-project-structure) | Project Structure — Where Every File Lives |
| [Ch 4](#chapter-4-how-the-backend-was-built) | How the Backend Was Built |
| [Ch 5](#chapter-5-how-the-frontend-was-built) | How the Frontend Was Built |
| [Ch 6](#chapter-6-how-api-calls-work) | How API Calls Work — Request to Response |
| [Ch 7](#chapter-7-how-the-database-works) | How the Database Works — Multi-Tenant Architecture |
| [Ch 8](#chapter-8-how-authentication-works) | How Authentication Works — JWT + NextAuth |
| [Ch 9](#chapter-9-how-pdf-generation-works) | How PDF Generation Works — ReportLab Engine |
| [Ch 10](#chapter-10-how-gst--einvoice-works) | How GST & E-Invoice Works |
| [Ch 11](#chapter-11-how-the-mobile-app-works) | How the Mobile App Works — Capacitor |
| [Ch 12](#chapter-12-how-infrastructure-works) | How Infrastructure Works — Cloudflare + Authelia |
| [Ch 13](#chapter-13-how-each-domain-module-works) | How Each Domain Module Works |
| [Ch 14](#chapter-14-how-the-print-engine-works) | How the Print Engine Works |
| [Ch 15](#chapter-15-known-issues--fixes) | Known Issues & Fixes |

---

# Chapter 1: What is Vyavastha

## 1.1 The Core Problem

Legacy ERP software (Tally, Busy, Marg) forces users through 15–20 clicks to create a single sales invoice. They are:
- Complex to navigate (deep menu trees)
- Not automated (no smart workflows)
- Desktop-only (no mobile, no offline)
- Not built for Indian GST compliance natively

## 1.2 The Solution

**Vyavastha** (Sanskrit: व्यवस्था = "System/Management") is a full-stack ERP that solves this with:

> **Extreme Automation** — If a quotation is approved, it becomes an invoice in **exactly 1 click**. Zero retyping.

### Core Automation Flows
```
Quotation → [1 click] → Sales Invoice → [submit] → GL Entries auto-posted
Sales Invoice → [submit] → Stock reduced → GST calculated → E-Invoice IRN generated
Invoice Approved → Work Ticket created → Employee assigned → GPS tracking begins
```

## 1.3 Target Users
- Indian SMBs (₹10L – ₹50Cr turnover)
- Field service companies (CCTV, Solar, IT installation)
- Trading businesses
- Any company needing Quote-to-Cash automation

## 1.4 Key Metrics
| Metric | Legacy ERP | Vyavastha |
|--------|-----------|-----------|
| Clicks to create invoice | 15–20 | 3 |
| Invoice from Quotation | Manual retyping | 1 click |
| Offline mobile support | None | Full SQLite |
| GST E-Invoice | Manual upload | Auto IRN |
| Employee GPS tracking | Not available | Built-in |

---

# Chapter 2: Technology Stack (v1 Multi-Tenant)

## 2.1 Backend Stack

| Component | Technology | Version | Location | Why Chosen |
|-----------|-----------|---------|----------|-----------|
| Web Framework | **FastAPI** | 0.115+ | `backend/main.py` | Async, native execution, auto OpenAPI docs, lowest idle memory |
| Runtime | **Python** | 3.11 / 3.12 | `backend/` | Native execution on 127.0.0.1:20203, single Uvicorn worker |
| Server | **Uvicorn** | 0.30+ | CLI | ASGI server, 1 worker, no --reload (Rule 12 low machine load) |
| ORM | **SQLAlchemy** | 2.x | `backend/core/` | Battle-tested, class-based repository/service patterns |
| Validation | **Pydantic** | v2 | `backend/schemas/` | Fast, type-safe request/response validation, RFC 7807 errors |
| PDF Engine | **ReportLab + PyMuPDF** | 4.x / 1.24+ | `backend/print_engine/` | Autofit layout, UniversalNumberedCanvas, vector QR & digital seal |
| DB Driver | **psycopg2** | 2.9+ | `backend/requirements.txt` | Standard PostgreSQL driver connecting as `nomo_api` |
| Auth Verifier | **PyJWT + Cryptography** | 2.8+ | `backend/core/deps.py` | Supabase JWKS ES256 verifier (HS256 strictly rejected) |
| Money Precision | **Python Decimal** | stdlib | `models/` & `services/` | Exact paise calculation, zero IEEE-754 float drift (Rule 9) |

## 2.2 Frontend Stack

| Component | Technology | Version | Location | Why Chosen |
|-----------|-----------|---------|----------|-----------|
| Framework | **Next.js** | 16.2+ | `frontend/` | App Router, native server on localhost:20202 |
| Language | **TypeScript** | 5.x | `frontend/src/` | Full type safety, shared domain interfaces |
| Styling | **Tailwind CSS** | v4 | `frontend/src/app/globals.css` | Utility-first, Apple HIG & Linear dual-deck tokens |
| Data Fetching | **TanStack Query** | v5 | `frontend/src/` | Debounced server paging, query caching, zero polling |
| Tables | **TanStack Table** | v8 | `SmartDataTable.tsx` | Headless, server-side paginated data grids |
| Auth & Guard | **Supabase Auth Client** | v2 | `src/lib/` | Bearer JWT pass-through, setup requirement guard |
| Icons | **Lucide React** | v1 | throughout | Clean, consistent icons |

## 2.3 Database Tier (Self-Hosted Trimmed Supabase)

| Component | Technology | Port / Mode | Location | Invariants & Rules |
|-----------|-----------|-------------|----------|-------------------|
| Database Engine | **PostgreSQL** | 5432 | `supabase/` docker | Self-hosted trimmed Supabase container |
| Auth Service | **GoTrue Auth** | 9999 / 8000 | `supabase/` docker | Issues ECDSA ES256 tokens |
| Application Role | **nomo_api** | NOSUPERUSER | Database | NOSUPERUSER NOBYPASSRLS, table-level grants |
| Isolation | **Forced RLS** | Forced | Database | ENABLE and FORCE ROW LEVEL SECURITY on all tenant tables |
| Session Context | `app.tenant_id` | In-Transaction | `core/deps.py` | `set_config('app.tenant_id', :t, true)` in same transaction |
| Audit Trail | **audit_log** | INSERT-Only | Database | No UPDATE or DELETE grants allowed to nomo_api |

---

# Chapter 3: Project Structure

```
c:\Users\shado\Documents\GitHub\New Stable\
│
├── backend/                 ← FastAPI Python backend (127.0.0.1:20203)
│   ├── api/                 ← Routers & endpoints (/api/v1/*)
│   ├── core/                ← Base classes, config, exceptions, get_db dependency
│   ├── models/              ← SQLModel/SQLAlchemy domain entities (parties, sales, etc.)
│   ├── services/            ← Domain business logic & transaction coordinators
│   ├── print_engine/        ← UniversalNumberedCanvas, autofit, seal overlay, QR
│   ├── tests/               ← Pytest verification suite (36/36 tests passing)
│   └── requirements.txt     ← Python dependencies (no bloated packages)
│
├── frontend/                ← Next.js 16 frontend (localhost:20202)
│   ├── src/app/             ← App Router routes (/(admin), /setup, /verify)
│   ├── src/components/      ← Apple HIG & Linear dual-deck UI components
│   └── src/lib/             ← API client, Supabase client, auth guards
│
├── supabase/                ← Trimmed Supabase Compose (Postgres, Auth, Kong)
│   ├── docker-compose.yml   ← Trimmed service definitions
│   └── migrations/          ← Schema migrations with forced RLS & nomo_api role
│
└── my-agent/                ← Master AI agent rules, docs, and architecture specs
```
├── requirements.txt         ← All Python dependencies
├── dev.bat                  ← Start backend in dev mode (optimized)
├── backup.bat               ← Manual backup trigger
├── migrate.bat              ← Run migration scripts
│
├── core/                    ← Shared utilities (16 files)
│   ├── config.py            ← Pydantic Settings, all env vars
│   ├── router_registry.py   ← Auto-discovers and registers all domain routers
│   ├── audit.py             ← AuditLog helper functions
│   ├── backup.py            ← Auto-backup on startup
│   ├── base_repository.py   ← Generic CRUD base class
│   ├── compression.py       ← Response compression
│   ├── constants.py         ← App-wide constants
│   ├── gstin.py             ← GSTIN format validation
│   ├── item_reconciler.py   ← Stock reconciliation logic
│   ├── logger.py            ← Structured logging setup
│   ├── numbering.py         ← Invoice/PO number generation (INV-2024-0001)
│   ├── path_encryptor.py    ← File path encryption for uploads
│   ├── rate_limiter.py      ← IP-based rate limiting
│   ├── sanitizer.py         ← Input sanitization
│   ├── tenant_storage.py    ← Per-tenant file storage paths
│   └── upload_validator.py  ← File upload size/type validation
│
├── models/                  ← SQLAlchemy Master DB models (4 files)
│   ├── __init__.py          ← Exports all models
│   ├── core.py              ← Tenant, User, LicenseKey, AccountMaster,
│   │                           SystemSettings, Site, Warehouse, AuditLog
│   ├── m03_inventory.py     ← Item, ItemCategory, StockLedger, Warehouse
│   └── m05_employee.py      ← Employee, Department, Designation
│
├── schemas/                 ← Pydantic v2 validation schemas (2 files)
│   ├── __init__.py          ← 781 lines — ALL schemas for the entire app
│   └── m06_gem.py           ← GeM (Govt e-Marketplace) specific schemas
│
├── routers/                 ← Shared routers (11 files)
│   ├── deps.py              ← get_current_user(), get_tenant_db() dependencies
│   ├── analytics.py         ← Sales/purchase analytics endpoints
│   ├── audit.py             ← Audit log query endpoints
│   ├── dashboard.py         ← Dashboard KPI aggregation
│   ├── gst.py               ← GST report endpoints (GSTR-1 data)
│   ├── jobs.py              ← Background job status endpoints
│   ├── license.py           ← License validation/activation
│   ├── settings.py          ← SystemSettings CRUD + backup/restore
│   ├── sites.py             ← Branch site management
│   ├── sync.py              ← Mobile offline sync endpoint
│   └── __init__.py
│
├── services/                ← Business logic (5 files)
│   ├── tax_engine.py        ← CGST/SGST/IGST/CESS calculation
│   ├── calculation.py       ← Line item totals, discounts, rounding
│   ├── einvoice.py          ← E-Invoice IRN generation
│   ├── license_service.py   ← HMAC license key validation
│   └── quotation_engine.py  ← Quotation → Invoice conversion
│
├── controllers/             ← Request processing (3 files)
│   ├── __init__.py
│   ├── status_updater.py    ← Document status state machine
│   └── taxes_and_totals.py  ← Tax calculation controller
│
├── api/                     ← API-level handlers (1 file)
│   └── validation_router.py ← Request validation endpoints
│
├── print_engine/            ← ReportLab PDF generator (4 files)
│   ├── __init__.py
│   ├── base_engine.py       ← Core engine, binary-search text autofit (~400 lines)
│   ├── components.py        ← PDF flowable components (tables, headers, QR codes)
│   └── registry.py          ← Template registry (maps doc type → template)
│
├── regional/                ← India-specific compliance
│   └── india/               ← (6 files)
│       ├── __init__.py
│       ├── e_invoice_engine.py  ← IRN generation, NIC/IRP API
│       ├── e_way_bill_engine.py ← E-Way Bill generation
│       ├── gstin_validator.py   ← GSTIN format + checksum validation
│       ├── place_of_supply.py   ← State codes, interstate/intrastate check
│       └── router.py            ← GST compliance API endpoints
│
├── domains/                 ← 16 DDD Domain modules
│   ├── auth/                ← Authentication & Authorization
│   ├── sales/               ← Invoices, Delivery Notes, Credit Notes (~50 files)
│   ├── quotations/          ← Quotation builder & templates
│   ├── purchase/            ← Purchase Orders, Receipts
│   ├── inventory/           ← Stock management
│   ├── accounting/          ← General Ledger, Journal Entries
│   ├── customers/           ← Customer/Vendor master
│   ├── crm/                 ← Leads, Opportunities
│   ├── hr_payroll/          ← Salary, Payroll
│   ├── employees/           ← Employee records
│   ├── assets/              ← Fixed Assets
│   ├── banking/             ← Bank accounts
│   ├── cheques/             ← Cheque registry
│   ├── projects/            ← Project management
│   ├── tenders/             ← GeM tender management
│   └── rma/                 ← Returns
│
└── scripts/                 ← 21 utility scripts
    ├── migrate_sqlite.py    ← Schema migration
    ├── backup_engine.py     ← Backup logic
    ├── import_jogi.py       ← Legacy data import
    ├── verify_phase1.py     ← Phase 1 feature verification
    ├── verify_phase2.py     ← ... through phase 10
    └── verify_print_engine.py
```

## 3.3 Frontend Directory (Full)
```
frontend/
│
├── package.json             ← Dependencies, scripts
├── next.config.ts           ← Next.js config (rewrites, turbopack, optimization)
├── tsconfig.json            ← TypeScript configuration
├── capacitor.config.ts      ← Mobile app config (app ID, server URL)
├── components.json          ← shadcn/ui component registry
├── eslint.config.mjs        ← ESLint rules
├── postcss.config.mjs       ← PostCSS / Tailwind
│
└── src/
    ├── api/
    │   └── client.ts        ← AES-encrypted API client (458 lines)
    │
    ├── lib/
    │   ├── auth-config.ts   ← NextAuth configuration
    │   ├── featureFlags.ts  ← Feature toggle system
    │   ├── rate-limit.ts    ← Client-side rate limiting
    │   ├── secure-request.ts← Secure fetch wrapper
    │   ├── prisma.ts        ← ⚠️ Dead code (exports {})
    │   └── utils.ts         ← cn() class merge utility
    │
    └── app/
        ├── layout.tsx       ← Root HTML layout (fonts, providers)
        ├── globals.css      ← Design system (909 lines, CSS variables)
        ├── login/
        │   └── page.tsx     ← Login form
        ├── api/
        │   └── auth/[...nextauth]/route.ts  ← NextAuth API handler
        └── (admin)/         ← Route group: ALL authenticated pages
            ├── layout.tsx   ← Admin layout (Sidebar + Topbar)
            ├── dashboard/page.tsx
            ├── invoices/
            │   ├── page.tsx         ← Invoice list
            │   └── InvoiceForm.tsx  ← Invoice creation (1065 lines)
            ├── quotations/page.tsx
            ├── inventory/page.tsx
            ├── customers/page.tsx
            ├── employees/page.tsx
            ├── accounting/page.tsx
            ├── purchase-orders/page.tsx
            ├── attendance/page.tsx
            ├── assets/page.tsx
            ├── banking/page.tsx
            ├── tenders/page.tsx
            ├── gem/
            │   ├── page.tsx         ← GeM pipeline
            │   └── [id]/docs/page.tsx
            ├── projects/page.tsx
            ├── settings/page.tsx
            └── ... more routes
```

---

# Chapter 4: How the Backend Was Built

## 4.1 Entry Point: `main.py`

When you run `dev.bat`, it executes:
```
python -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

`main.py` does this in order:
```python
# 1. Validate secrets (crash if missing)
validate_secrets()

# 2. Create FastAPI app
app = FastAPI(title="Vyavastha API")

# 3. Register middleware (order matters — outermost runs first)
app.add_middleware(EncryptionMiddleware)   # AES decrypt request, AES encrypt response
app.add_middleware(CORSMiddleware, ...)    # Allow frontend origin

# 4. Register all routers (from core/router_registry.py)
app.include_router(api_router)

# 5. Add request logger middleware
@app.middleware("http")
async def log_requests(request, call_next): ...

# 6. On startup event
@app.on_event("startup")
def on_startup():
    MasterBase.metadata.create_all(bind=MasterEngine)  # Create master tables
    run_auto_backup()                                    # Backup on start
    seed_default_accounts()                              # Seed default GL accounts
```

## 4.2 Domain-Driven Design (DDD) Architecture

Each business domain is **self-contained** in its own directory:
```
domains/<domain>/
├── models/         ← SQLAlchemy ORM (database tables)
├── schemas/        ← Pydantic (request/response shapes)
├── routers/        ← FastAPI route handlers
└── services/       ← Business logic (pure functions)
```

The router auto-discovery in `core/router_registry.py` scans all `domains/*/routers/` and registers them automatically. No manual import needed when you add a new domain.

## 4.3 How a New Domain is Added

To add a new `payments` domain:
```
1. Create: backend/domains/payments/
2. Create: backend/domains/payments/models/payment_models.py
3. Create: backend/domains/payments/schemas/payment_schemas.py
4. Create: backend/domains/payments/routers/payments_router.py
5. Create: backend/domains/payments/services/payment_service.py
6. The router_registry.py auto-discovers it — no other changes needed
```

---

# Chapter 5: How the Frontend Was Built

## 5.1 Next.js App Router Structure

Next.js 16 uses the **App Router** (not the old Pages Router). Key concepts:

```
src/app/
├── layout.tsx           ← Root layout — wraps EVERY page
├── (admin)/
│   ├── layout.tsx       ← Admin layout — adds Sidebar + Topbar to all (admin) pages
│   └── invoices/
│       └── page.tsx     ← The actual /invoices page
```

The `(admin)` folder is a **Route Group** — it doesn't add to the URL path but provides a shared layout.

## 5.2 Design System

All visual tokens are in `globals.css` as CSS custom properties:
```css
:root {
  --color-bg: #0B1020;           /* Main background */
  --color-surface: #131A2A;      /* Card/panel background */
  --color-primary: #7C3AED;      /* Violet accent */
  --color-text: #FFFFFF;         /* Primary text */
  --color-text-muted: #9CA3AF;   /* Secondary text */
  --color-border: #242D42;       /* Borders */
}
```

## 5.3 How Pages Are Built

Every authenticated page follows this pattern:
```tsx
// src/app/(admin)/invoices/page.tsx
'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { SmartDataTable } from '@/components/SmartDataTable'

export default function InvoicesPage() {
  // 1. Fetch data via TanStack Query (cached, auto-refresh)
  const { data, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.getInvoices(),
  })

  // 2. Render with SmartDataTable
  return (
    <div>
      <SmartDataTable data={data?.items ?? []} columns={columns} />
    </div>
  )
}
```

---

# Chapter 6: How API Calls Work (v1 Multi-Tenant)

## 6.1 The Complete Request Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                      COMPLETE API CALL FLOW                          │
└─────────────────────────────────────────────────────────────────────┘

FRONTEND (port 20202)                   BACKEND (port 20203)
─────────────────────                   ──────────────────

1. User performs an action (e.g. Create Sales Invoice)
   ↓
2. React calls api.createInvoice(data)
   [in: src/lib/api-client.ts]
   ↓
3. Fetch/Axios sends HTTP POST:
   POST http://127.0.0.1:20203/api/v1/sales/invoices
   Headers:
     Authorization: Bearer <supabase_es256_token>
     Content-Type: application/json
   ↓
                                    4. Request hits Uvicorn (1 worker)
                                       ↓
                                    5. Setup Gate Middleware:
                                       - Skips /health, /api/v1/me, /api/v1/setup
                                       - Checks if tenant setup is completed
                                       - If setup pending: returns HTTP 428
                                         SETUP_REQUIRED (RFC 7807)
                                       ↓
                                    6. Route Matched:
                                       POST /api/v1/sales/invoices
                                       ↓
                                    7. Dependencies Resolved:
                                       Depends(get_current_user)
                                       → verifies ES256 signature against JWKS
                                       → rejects any HS256 tokens
                                       → extracts sub (user_id) & tenant_id
                                       ↓
                                       Depends(get_db)
                                       → acquires DB session
                                       → executes set_config('app.tenant_id', :t, true)
                                         inside the active transaction
                                       ↓
                                    8. Pydantic V2 Validates Body:
                                       → SalesInvoiceCreate schema
                                       → raises RFC 7807 422 on invalid business data
                                       ↓
                                    9. Service Executes Business Logic:
                                       → validates GST Rule 46 requirements
                                       → writes draft invoice to PostgreSQL
                                       ↓
                                    10. Response Serialized:
                                       → 201 Created with JSON response
   ↓
11. Frontend receives JSON response
   ↓
12. TanStack Query updates local cache
```

---

# Chapter 7: How the Database Works (PostgreSQL with Forced RLS)

## 7.1 Database Architecture & Non-Superuser Role

Vyavastha ERP enforces strict multi-tenant isolation at the PostgreSQL storage engine level using **Row-Level Security (RLS)**:

```
PostgreSQL Server (127.0.0.1:5432)
└── Database: postgres
    ├── Application Role: nomo_api (NOSUPERUSER, NOBYPASSRLS)
    ├── Master Tables: tenants, tenant_users, number_series
    ├── Business Tables: parties, items, quotations, sales_invoices, accounts
    └── Security Audit: audit_log (INSERT-only grants)
```

## 7.2 Forced Row-Level Security Invariants

1. **Forced RLS on Every Tenant Table**:
   Every table with a `tenant_id` column has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`:
   ```sql
   ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
   ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;
   CREATE POLICY tenant_isolation_policy ON <table_name>
       FOR ALL TO nomo_api
       USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
       WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
   ```
2. **In-Transaction Session Setting**:
   The tenant ID is set **inside the exact same transaction** that processes the request:
   ```python
   session.execute(text("SELECT set_config('app.tenant_id', :t, true)"), {"t": str(tenant_id)})
   ```
3. **Application Role Grants**:
   - `nomo_api` is granted `SELECT, INSERT, UPDATE, DELETE` on business tables.
   - On `audit_log`, `nomo_api` is granted only `SELECT, INSERT` (immutable audit trail).
   - Application code **never** connects as `postgres` or `supabase_admin`.
4. **Precision Decimal Money Model**:
   - Money and quantities use Python `Decimal` and PostgreSQL `NUMERIC(14,2)` or `NUMERIC(14,4)`.
   - Floating point types (`float`) are strictly forbidden.
   - Every journal entry posting verifies `total_debit == total_credit` prior to commit.

---

# Chapter 8: How Authentication & Tenant Routing Work

## 8.1 Supabase Auth & Asymmetric ES256 Verification

Authentication is managed via Supabase GoTrue Auth, configured with asymmetric ECDSA (`ES256`):

1. **Token Issuance**: Supabase Auth issues an access token signed with an ES256 private key.
2. **JWKS Verification**: The FastAPI backend downloads and caches the public keys from `GET /auth/v1/.well-known/jwks.json`.
3. **Strict ES256 Enforcement**: The token verifier explicitly requires `algorithms=["ES256"]`. Any HS256 tokens are rejected immediately.
4. **Tenant from Token Only**:
   - Routes follow `/api/v1/*`. No username or tenant identifier exists in any URL.
   - The user UUID is read from the `sub` claim.
   - The user's active tenant is resolved from `tenant_users`.

## 8.2 Atomic Tenant Onboarding Wizard

Before any business route can be accessed, the tenant must complete `/api/v1/setup`:
- Runs in **ONE single database transaction**.
- Seeds Chart of Accounts from data template.
- Initializes tax ledgers and binds account roles (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`).
- Financial posting code references account roles, never hardcoded IDs or strings.
- Sets `setup_completed_at` timestamp, unlocking all business routes.

---

# Chapter 9: How PDF Generation Works

## 9.1 The PDF Pipeline

```
API Request: GET /api/sales/invoices/INV-001/pdf
      ↓
invoice_service.generate_pdf(db, "INV-001")
      ↓
print_engine/registry.py
→ looks up template for "sales_invoice"
→ returns base_engine.SalesInvoiceTemplate
      ↓
base_engine.py: generate()
→ creates ReportLab SimpleDocTemplate
→ sets page size (A4), margins
→ calls build_content()
      ↓
build_content():
→ components.InvoiceHeader(company_data)     ← Company letterhead
→ components.BillingDetails(customer_data)   ← Bill To / Ship To
→ components.LineItemsTable(items)           ← Products table
→ components.TaxBreakdown(tax_data)          ← GST summary
→ components.TotalsRow(totals)               ← Grand total
→ components.QRCode(irn_data)                ← GST QR code
→ components.Footer(bank_data)               ← Bank details
      ↓
Binary-Search Text Autofit Algorithm:
→ For each text element that might overflow:
   lo = MIN_FONT_SIZE (6pt)
   hi = MAX_FONT_SIZE (12pt)
   while hi - lo > 0.5:
     mid = (lo + hi) / 2
     if text_fits_at_size(mid):
       lo = mid
     else:
       hi = mid
   use_font_size(lo)
→ Guarantees text always fits in cell, never overflows
      ↓
ReportLab builds PDF bytes
      ↓
Return Response(content=pdf_bytes, media_type="application/pdf")
      ↓
Frontend: window.open(blobURL) or download
```

---

# Chapter 10: How GST & E-Invoice Works

## 10.1 Tax Calculation

```python
# services/tax_engine.py
def calculate_gst(
    taxable_value: float,
    tax_rate: float,       # e.g. 18.0
    supplier_state: str,   # e.g. "29" (Karnataka)
    customer_state: str,   # e.g. "27" (Maharashtra)
    cess_rate: float = 0.0
) -> dict:

    # Determine IGST vs CGST/SGST
    if supplier_state == customer_state:
        # INTRASTATE: split equally
        cgst = taxable_value * (tax_rate / 2) / 100
        sgst = taxable_value * (tax_rate / 2) / 100
        igst = 0.0
    else:
        # INTERSTATE: full IGST
        igst = taxable_value * tax_rate / 100
        cgst = sgst = 0.0

    cess = taxable_value * cess_rate / 100
    total_tax = cgst + sgst + igst + cess

    return {
        "taxable_value": taxable_value,
        "cgst": round(cgst, 2),
        "sgst": round(sgst, 2),
        "igst": round(igst, 2),
        "cess": round(cess, 2),
        "total_tax": round(total_tax, 2),
        "grand_total": round(taxable_value + total_tax, 2)
    }
```

## 10.2 GST E-Invoice (IRN Generation)

```
Step 1: User submits invoice in frontend
        ↓
Step 2: POST /api/sales/invoices/{id}/generate-irn
        ↓
Step 3: regional/india/e_invoice_engine.py
        → fetches invoice + company SystemSettings from DB
        → builds NIC-format JSON payload:
          {
            "Version": "1.1",
            "TranDtls": { "TaxSch": "GST", "SupTyp": "B2B" },
            "DocDtls": { "Typ": "INV", "No": "INV-2024-001", "Dt": "01/01/2024" },
            "SellerDtls": { "Gstin": "29XXXXX", "LglNm": "...", "Addr1": "..." },
            "BuyerDtls": { "Gstin": "27XXXXX", "LglNm": "...", "POS": "27" },
            "ItemList": [{ "SlNo": "1", "PrdDesc": "...", "Qty": 5, "TotAmt": 5000 }],
            "ValDtls": { "TotInvVal": 5900, "TotTxVal": 5000 }
          }
        ↓
Step 4: POST to NIC/IRP API (or GSP like ClearTax)
        → Returns IRN (64-char hash) + SignedQRCode
        ↓
Step 5: Save IRN + QRCode to DB
        ↓
Step 6: Next PDF generation includes QR code on invoice
```

---

# Chapter 11: How the Mobile App Works

## 11.1 Capacitor Architecture

```
frontend/
└── android/              ← Generated Android project

Capacitor wraps the Next.js web app as a WebView-based Android app.
The app currently points to: https://vyavastha.space (remote server)

⚠️ For true offline-first, it should load from local bundle.
```

## 11.2 Offline-First Design (Planned)
```
App Launch
    ↓
Check network connectivity
    ├── Online: sync pending local changes → fetch latest data
    └── Offline: load from local SQLite/IndexedDB
          ↓
User makes changes (creates invoice, marks attendance)
    ↓
Changes saved to local DB + added to sync_queue[]
    ↓
Network restored
    ↓
POST /api/sync/bulk
    body: { operations: sync_queue[] }
    ↓
Backend processes each operation in order
    ↓
Conflict resolution (last-write-wins or custom rules)
    ↓
Sync confirmed → clear local queue
```

---

# Chapter 12: How Infrastructure Works

## 12.1 How All Services Connect

```
                    INTERNET
                       │
              ┌────────▼────────┐
              │  Cloudflare DNS  │
              │  vyavastha.space │
              └────────┬────────┘
                       │ HTTPS
              ┌────────▼────────┐
              │ cloudflared.exe  │
              │ Tunnel Client   │
              └────────┬────────┘
                       │
          ┌────────────┼────────────┐
          │            │            │
    ┌─────▼─────┐ ┌───▼────┐ ┌────▼────┐
    │ Next.js   │ │FastAPI │ │Authelia │
    │ :3000     │ │ :8001  │ │  :9091  │
    └─────┬─────┘ └───┬────┘ └─────────┘
          │            │
          └─────┬──────┘
                │
         ┌──────▼──────┐
         │ PostgreSQL  │
         │   :5432     │
         └─────────────┘

                AI Agents
                    │
           ┌────────▼────────┐
           │   MCP Server    │
           │ (FastMCP:8080)  │
           └────────┬────────┘
                    │
         Uses FastAPI + PostgreSQL directly
```

## 12.2 Start Order

```
1. Start PostgreSQL (should auto-start as Windows service)
2. Run: backend/dev.bat         → starts FastAPI on :8001
3. Run: frontend/npm run dev    → starts Next.js on :3000
4. (Optional) Run: cloudflare/online.bat → starts tunnel
5. (Optional) Start Authelia container
```

---

# Chapter 13: How Each Domain Module Works

## 13.1 Auth Domain (`domains/auth/`)

**Purpose**: Login, JWT issuance, 2FA, license validation, rate limiting

```
Files:
├── models/user_models.py     ← User, Session, TwoFactorSecret models
├── schemas/auth_schemas.py   ← LoginRequest, TokenResponse, TOTPVerify
├── routers/
│   ├── auth_router.py        ← POST /api/auth/login (uses passlib)
│   └── auth_v1.py            ← ⚠️ Duplicate! Uses raw bcrypt. DELETE THIS.
└── services/
    ├── auth_service.py       ← password verify, JWT create
    └── totp_service.py       ← TOTP generate + verify
```

**Login flow**: `POST /api/auth/login` → verify password → check license → issue JWT

---

## 13.2 Sales Domain (`domains/sales/`)

**Purpose**: The largest domain (~50 files). Handles all outgoing documents.

**Document Types & Their Flows**:
```
Quotation ──────────────────────► (no stock/GL impact)
    │ convert
    ▼
Sales Order ────────────────────► reserves inventory
    │ fulfill
    ▼
Delivery Note ──────────────────► reduces stock + records COGS
    │ bill
    ▼
Sales Invoice ──────────────────► creates AR entry + Revenue
    │ payment
    ▼
Payment Entry ──────────────────► closes AR, increases bank
    │ optionally
    ▼
Credit Note ────────────────────► reverses invoice (returns)
```

**Key Endpoints**:
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/sales/invoices` | List invoices with filter/search |
| POST | `/api/sales/invoices` | Create new invoice |
| GET | `/api/sales/invoices/{id}` | Get invoice detail |
| PUT | `/api/sales/invoices/{id}` | Update draft invoice |
| POST | `/api/sales/invoices/{id}/submit` | Submit (triggers GL posting) |
| GET | `/api/sales/invoices/{id}/pdf` | Download PDF |
| POST | `/api/sales/invoices/{id}/generate-irn` | Generate GST E-Invoice IRN |
| POST | `/api/sales/invoices/{id}/cancel` | Cancel submitted invoice |

---

## 13.3 Accounting Domain (`domains/accounting/`)

**Purpose**: Double-entry bookkeeping. Every submitted financial document auto-posts GL entries.

**Double-Entry Rule**: Every transaction = Debit + Credit (always balanced)

```
Sales Invoice submitted → GL Engine posts:
  DEBIT  Accounts Receivable    ₹11,800
  CREDIT Sales Revenue                    ₹10,000
  CREDIT Output CGST                        ₹900
  CREDIT Output SGST                        ₹900

Payment received → GL Engine posts:
  DEBIT  Bank Account           ₹11,800
  CREDIT Accounts Receivable              ₹11,800
```

**Key Models**: `LedgerAccount`, `JournalEntry`, `JournalLine`

---

## 13.4 Inventory Domain (`domains/inventory/`)

**Purpose**: Track stock levels, movements, and valuations.

**Stock Entry Types**:
| Type | Effect |
|------|--------|
| Material Receipt | Increases stock |
| Material Issue | Decreases stock |
| Material Transfer | Moves between warehouses |
| Stock Reconciliation | Corrects physical vs system count |

**FIFO Costing**: Items are valued using First-In-First-Out method.

---

## 13.5 Other Domains (Quick Reference)

| Domain | Purpose | Key Model | Key Endpoint |
|--------|---------|-----------|-------------|
| `purchase` | POs, receipts, bills | `PurchaseOrder` | `POST /api/purchase/orders` |
| `quotations` | Quote builder | `Quotation`, `QuoteLine` | `POST /api/quotations` |
| `customers` | Customer/vendor master | `Customer`, `Vendor` | `GET /api/customers` |
| `crm` | Lead management | `Lead`, `Opportunity` | `POST /api/crm/leads` |
| `hr_payroll` | Salary processing | `SalaryStructure`, `PayrollEntry` | `POST /api/hr/payroll/run` |
| `employees` | Employee records | `Employee` | `GET /api/employees` |
| `assets` | Fixed assets | `Asset`, `Depreciation` | `GET /api/assets` |
| `banking` | Bank accounts | `BankAccount`, `BankTransaction` | `GET /api/banking` |
| `cheques` | PDC tracking | `Cheque` | `GET /api/cheques` |
| `projects` | Project P&L | `Project`, `ProjectExpense` | `GET /api/projects` |
| `tenders` | GeM bidding | `Tender`, `Bid` | `GET /api/tenders` |
| `rma` | Returns/warranty | `RMARequest` | `POST /api/rma` |

---

# Chapter 14: How the Print Engine Works

## 14.1 Component Architecture

```
print_engine/
├── registry.py      ← Maps document type → template class
├── base_engine.py   ← Core rendering engine
└── components.py    ← Individual PDF building blocks

How it connects:
invoice_service.generate_pdf("INV-001")
    ↓
registry.get_template("sales_invoice")  → SalesInvoiceTemplate
    ↓
SalesInvoiceTemplate.generate(invoice_data)
    ↓
base_engine.BasePDFEngine.build(components=[
    InvoiceHeader,
    BillingDetails,
    LineItemsTable,
    TaxSummary,
    Totals,
    QRCode,
    BankDetails,
    Footer
])
    ↓
ReportLab → PDF bytes
```

## 14.2 Binary-Search Autofit Algorithm

The most interesting part of the print engine. Solves: "How do I fit variable-length text into a fixed-width cell without overflow?"

```python
def autofit_font_size(
    text: str,
    max_width: float,
    min_size: float = 6,
    max_size: float = 12
) -> float:
    """Binary search for largest font size that fits text in max_width"""
    lo, hi = min_size, max_size

    while hi - lo > 0.5:
        mid = (lo + hi) / 2
        text_width = pdfmetrics.stringWidth(text, 'Helvetica', mid)

        if text_width <= max_width:
            lo = mid  # Can go bigger
        else:
            hi = mid  # Too big, go smaller

    return lo  # Largest size that fits

# Used for: item names, addresses, long descriptions
# Guarantees: never overflows, always readable
```

---

# Chapter 15: Known Issues & Fixes

## 15.1 Critical Issues (Fix Before Production)

| ID | Issue | File | Fix |
|----|-------|------|-----|
| BUG-01 | Auth bypass via `FSM_DEV_MODE=1` | `backend/.env` | Set to `0` |
| BUG-02 | Hardcoded license secret | `services/license_service.py` | Move to env var |
| BUG-07 | Ledger page has no layout | `frontend/src/app/` | Move to `(admin)/` |
| BUG-08 | White-on-white text | `quotations/new`, `gem/docs` | Add `text-slate-900` |
| BUG-10 | Missing `Optional` import | `print_engine/components.py` | Add import |
| BUG-17 | No CI/CD pipeline | `.github/workflows/` | Create `ci.yml` |
| BUG-26 to 30 | Assorted PDF template issues (A5, layout, text wrapping, footer colors) | `Quotation_templates/`, `Sales_templates/` | **Applied via automated python fix_*.py scripts** |

## 15.2 Performance Fixes (Already Applied)

| Fix | Before | After |
|-----|--------|-------|
| DB Master pool | 20+10 connections | 5+5 connections |
| DB Tenant pool | 15+10 per tenant | 3+2 per tenant |
| Next.js compiler | Webpack | Turbopack (`--turbo`) |
| Google Fonts | 13 weights | 4 weights |
| API logger | Logs every request | Only logs errors/slow requests |
| File watcher | Watches archives, PDFs | Excludes heavy dirs |

---

*This document covers the complete Vyavastha ERP system — from vision to implementation.*  
*For fixes: see `docs/error_fixes.md` | For roadmap: see `docs/future_plan.md`*
