# 🤖 Vyavastha / Nomo ERP — Agent Instructions (v1)

> **MANDATORY**: Read this file first before working on ANY task in this repository.  
> Every rule and invariant in this file is strictly enforced across the codebase and verified by automated CI test suites.

---

## ⚡ Quick Reference

| Attribute | Specification |
|---|---|
| **System** | Vyavastha / Nomo ERP (Multi-Tenant, India GST Statutory Compliance) |
| **Backend** | FastAPI (Python 3.11/3.14) — native, port `127.0.0.1:20203` (1 worker, uvicorn without `--reload`) |
| **Frontend** | Next.js 16 (React 19, Turbopack, Tailwind CSS v4) — native, port `localhost:20202` |
| **Database** | PostgreSQL on `127.0.0.1:5432/nomo` via self-hosted trimmed Supabase Docker Compose |
| **DB Role** | `nomo_api:nomo_api_local` — strictly `NOSUPERUSER NOBYPARSRLS` with per-table grants |
| **Isolation** | 100% FORCED PostgreSQL Row-Level Security (`ENABLE` and `FORCE ROW LEVEL SECURITY`) |
| **Auth** | Supabase Auth JWKS verification — **ES256 ONLY** (HS256 strictly rejected) |
| **Money** | Strictly `Decimal` in Python, `NUMERIC(14,2)` or `(14,4)` in PostgreSQL — **never `float`** |
| **Print Engine** | ReportLab 4.x vector renderer + PyMuPDF seal overlay + vector QR + SHA-256 seal |

### Execution Commands
```powershell
# Backend (from backend/ directory)
venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 20203 --workers 1

# Frontend (from frontend/ directory)
npm run build && npm run start   # Production mode on port 20202

# Run Full Test Suite (36/36 passing)
venv\Scripts\python.exe -m unittest tests/core/test_phase1_core.py tests/security/test_phase2_rls.py tests/tenants/test_phase3_setup.py tests/commercial/test_phase4_end_to_end.py tests/print_trust/test_phase5_print_and_trust.py tests/test_phase7_system_verification.py

# Knowledge Graph Sync
graphify update .
```

---

## 🚨 Mandatory Hard Rules (Non-Negotiable)

1. **NO HARDCODED BUSINESS DATA**:
   - Zero company names, usernames, GSTINs, banner texts, invoice prefixes, seeded users, or default accounts in code or schemas.
   - Business fields are `NOT NULL` with no default.
   - Missing data returns `422 Unprocessable Entity` listing the exact missing fields.
   - Code and environment variables hold ONLY technical settings (`DATABASE_URL`, `SUPABASE_URL`, `PUBLIC_BASE_URL`).

2. **SETUP IS REQUIRED**:
   - After user registration or first login, `GET /api/v1/me` returns `setup_required=true` until onboarding is complete.
   - Frontend `SetupGuard` redirects all protected pages to `/setup`.
   - Every business route except `/me`, `/setup`, and `/health` returns `428 Precondition Required` (`SETUP_REQUIRED` via RFC 7807 Problem Details).

3. **SETUP WIZARD SPECIFICATION**:
   - Asks: Legal company name, address, state, PIN; registration type; GSTIN and PAN (validates format, and GSTIN state code must match state); financial-year start and books start date; quotation and invoice number format (max 16 characters, live preview); owner name and designation.
   - Bank details, logo, seal, and signature block only the specific actions that require them.

4. **ONE TRANSACTION ATOMIC SETUP**:
   - `POST /api/v1/setup` runs in ONE database transaction and is idempotent.
   - Seeds: Tenant record, owner membership, number series, Chart of Accounts from data template, tax ledgers, account-role mappings (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`, `input_cgst`, `input_sgst`, `input_igst`, `inventory`), and sets `setup_completed_at`.
   - Commercial posting code uses account roles, never hardcoded account names or UUIDs.

5. **TENANT FROM TOKEN ONLY**:
   - Routes are strictly `/api/v1/*`.
   - Never place username or tenant ID in any URL. Tenant identity is resolved solely from the validated JWT token.

6. **JWT ES256 ONLY**:
   - Verifies tokens using the Supabase JWKS endpoint.
   - Accepts **ES256 ONLY**. Rejects HS256 immediately.
   - Validates token expiration (`exp`) and audience (`aud`).

7. **IN-TRANSACTION DB SESSION CONTEXT**:
   - Executes `set_config('app.tenant_id', :t, true)` and `set_config('app.user_id', :u, true)` inside the **SAME session and transaction** that the request executes.
   - Injected via FastAPI's `get_db` dependency after token verification. Never execute in a separate middleware session.

8. **POSTGRESQL FORCED RLS**:
   - Every table with `tenant_id` has `ENABLE` and `FORCE ROW LEVEL SECURITY` and a single tenant policy (`tenant_isolation_policy`).
   - App role `nomo_api` is `NOSUPERUSER NOBYPARSRLS` with per-table grants.
   - `audit_log` table is INSERT-only (updates and deletes revoked).
   - Never connect using `postgres` or `supabase_admin` in application code.

9. **MONEY IS DECIMAL**:
   - Money values are `Decimal` in Python and `NUMERIC(14,2)` or `(14,4)` in PostgreSQL (never `float`).
   - Invariant: Every General Ledger journal entry must balance (`total_debit == total_credit`) before commit.

10. **CLASS-BASED CLEAN ARCHITECTURE**:
    - `core/base/` provides `TenantBaseModel`, `BaseRepository`, `BaseService`.
    - Modules contain `models/`, `schemas.py`, `repository.py`, `services.py`, and `router.py`.
    - Routers remain thin. Business logic resides in services.
    - Modules never read each other's database tables directly; they use domain services or the in-transaction EventBus.

11. **RFC 7807 PROBLEM DETAILS**:
    - All API errors follow the RFC 7807 specification via `core/exceptions.py` (`ERPException`, `EntityNotFoundException`, `StatutoryValidationException`, `InsufficientStockException`, `UnbalancedJournalException`).
    - Zero bare 500 or unstructured errors.

12. **LOW MACHINE LOAD & CONCURRENCY**:
    - `next build` + `next start` on frontend, uvicorn with 1 worker and no `--reload`.
    - Plain `def` endpoints for CPU-intensive work to execute in threadpool.
    - PDF rendered ONLY on explicit user click, cached by document hash, maximum 2 concurrent renders.
    - Server-side paging and debounced input; zero background polling.

13. **DOCUMENT PIPELINE & TRUST VERIFICATION**:
    - Strict rendering sequence: (1) Render vector PDF -> (2) Insert vector QR -> (3) PyMuPDF seal overlay -> (4) Optional signature LAST.
    - SHA-256 digest is computed from the final output bytes.
    - QR encodes `PUBLIC_BASE_URL + /verify/{token}` (never localhost).
    - Documents are not stored as static files; hash and verification token are stored in `document_signature`, re-rendered on demand.
    - Public verification available at `/verify/{token}` and `/api/v1/verify/{token}`.

14. **v1 SCOPE BOUNDARY**:
    - NO queues or workers, API keys, webhooks, idempotency keys, realtime WebSockets, or e-invoice IRN portals.

---

## 🏗️ Codebase Architecture Map

### Backend (`backend/`)
```
backend/
├── main.py                          # FastAPI app entry with RFC 7807 handlers & router mounts
├── core/
│   ├── config.py                    # Settings (DATABASE_URL, SUPABASE_URL, PUBLIC_BASE_URL)
│   ├── database.py                  # get_db session dependency with in-transaction set_config()
│   ├── exceptions.py                # RFC 7807 Problem Details error hierarchy
│   ├── security.py                  # ES256 JWKS verifier & require_setup_completed guard
│   └── base/
│       ├── model.py                 # TenantBaseModel (UUID PK, tenant_id, timestamps)
│       ├── repository.py            # BaseRepository with tenant-scoped queries
│       └── service.py               # BaseService with session management
├── modules/
│   ├── tenants/                     # Tenant, Membership, Account, Role mappings, SetupService
│   ├── parties/                     # Party master (Customer, Vendor), GSTIN/PAN validator
│   ├── inventory/                   # Item master (Goods/Services), StockMovement ledger
│   ├── quotations/                  # Quotations, auto-split GST (CGST/SGST vs IGST), conversion
│   ├── sales/                       # SalesInvoice (GST Rule 46), simultaneous stock + GL posting
│   ├── purchases/                   # PurchaseBill, inward stock movement + AP journal posting
│   ├── accounting/                  # JournalEntry, JournalItem, AccountRole GL balance engine
│   └── trust/                       # CompanyStamp, DocumentSignature, public /verify/{token}
├── print_engine/
│   ├── canvas.py                    # UniversalNumberedCanvas (two-pass Page X of Y)
│   ├── renderer.py                  # ReportLab vector document generator
│   ├── autofit.py                   # Strict A4 printable table column geometry (523 pt max)
│   ├── themes.py                    # Standard, Classic, Minimal theme palette definitions
│   ├── pipeline.py                  # Order: render -> QR -> seal -> SHA-256; concurrency <= 2
│   ├── esign/seal.py                # PyMuPDF stamp/seal overlay insertion
│   ├── esign/qr.py                  # Vector QR flowable generator
│   └── estamp/generator.py          # Official State / GoI e-Stamp certificate cover sheet
└── tests/
    ├── core/test_phase1_core.py                 # Core models, RFC 7807, config
    ├── security/test_phase2_rls.py              # Supabase ES256 & cross-tenant RLS isolation
    ├── tenants/test_phase3_setup.py             # Setup wizard, atomic transaction, 428 guard
    ├── commercial/test_phase4_end_to_end.py     # Commercial posting, stock reduction, GL journals
    ├── print_trust/test_phase5_print_and_trust.py # Canvas, themes, seal, QR, hash, verification
    └── test_phase7_system_verification.py       # Full system verification & CI grep static checks
```

### Frontend (`frontend/src/`)
```
frontend/src/
├── app/
│   ├── layout.tsx                   # Root HTML layout with Geist font & providers
│   ├── setup/                       # OnboardingSetupClient.tsx: 4-step wizard with live preview
│   ├── verify/[token]/page.tsx      # Standalone public document verification certificate page
│   └── (admin)/                     # Protected routes wrapped in SetupGuard + Sidebar + Topbar
│       ├── layout.tsx               # SetupGuard & token synchronization wrapper
│       ├── quotations/page.tsx      # Quotations list, segmented filters, Convert to Invoice action
│       ├── invoices/page.tsx        # Invoices list, status badges, Post to GL Ledger action
│       └── ...                      # Commercial and operational views
├── components/
│   ├── SetupGuard.tsx               # Enforces Hard Rule 2 (redirects to /setup on 428 / setup_required)
│   ├── UniversalPrintModal.tsx      # Apple HIG dual-deck print modal, theme picker, e-stamp toggle
│   ├── Sidebar.tsx & Topbar.tsx     # Linear Studio dark dual-deck navigation
│   └── StatusBadge.tsx              # High-contrast statutory status badges
└── api/
    └── client.ts                    # Central API client targeting /api/v1/* without username in URL
```

---

## 🎨 Frontend Design Discipline

All UI components MUST adhere strictly to `/apple-design` and `/design-taste-frontend`:
- **Linear Studio Dark Dual-Deck**: Deep zinc/slate backgrounds (`#09090b`, `#18181b`), crisp borders (`border-white/[0.08]`).
- **Apple HIG Design Tokens**: Minimum 44px hit-targets for buttons and inputs, SF/Geist typography, high data density without clutter.
- **Keyboard-First**: Keyboard shortcuts, Escape to dismiss modals, Tab navigation across tables.
- **Zero AI-Slop**: No generic centered hero banners, no purple/pink glowing mesh gradients, no floating circular badges without purpose.

---

## 🛡️ Testing & Verification Status

- **Automated Tests**: **36/36 passing** across all test suites in ~3.5 seconds.
- **Forced PostgreSQL RLS**: 100% of tables carrying `tenant_id` have `relrowsecurity = True` and `relforcerowsecurity = True`.
- **CI Static Code Grep**: Verified 0 hardcoded business data, seed accounts, or company names.
- **Frontend Build**: `next build` compiles all 73 application routes cleanly with 0 TypeScript errors.
- **Knowledge Graph**: Up to date in `graphify-out/` via `graphify update .`.
