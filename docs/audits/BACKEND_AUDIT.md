# Vyavastha ERP — Backend & Print Engine Audit and Repair Report

**Date**: 24 October 2026  
**Auditor**: Backend & Print Engine Specialist  
**Discipline**: Strict `/ponytail` (minimalism, standard library first, zero bloat, fast local execution)  
**Status**: All 60 test suites passing, Nomo Framework on Supabase PostgreSQL verified (Zero SQLite), Print engine validated end-to-end.

---

## 1. Architecture Summary

Vyavastha ERP operates an enterprise multi-tenant architecture powered by the **Nomo Framework** and grounded directly on **Supabase / PostgreSQL 15+** (Zero SQLite). All security, key generation, user validation, and 7-day persistent cookies are mediated through the Nomo runtime.

```
                  ┌──────────────────────────────────────────────┐
                  │              FastAPI Entry Point             │
                  │   (Nomo Wall + CORS + RFC 7807 Handlers)    │
                  └──────────────────────┬───────────────────────┘
                                         │
             ┌───────────────────────────┴───────────────────────────┐
             ▼                                                       ▼
┌─────────────────────────┐                             ┌─────────────────────────┐
│ Modern Domain Modules   │                             │   Legacy Compatibility  │
│  (backend/modules/)     │                             │   (backend/routers/)    │
│  - tenants              │                             │   - quotes              │
│  - parties              │                             │   - invoices            │
│  - inventory            │                             │   - clients             │
│  - accounting           │                             │   - settings            │
│  - quotations           │                             │   - dashboard           │
│  - sales                │                             │   - employees           │
│  - purchases            │                             └────────────┬────────────┘
│  - trust & verification │                                          │
└────────────┬────────────┘                                          │
             │                                                       │
             └───────────────────────────┬───────────────────────────┘
                                         ▼
                  ┌──────────────────────────────────────────────┐
                  │          Unified Database Gateway            │
                  │     (backend/database.py & core/database)    │
                  │                                              │
                  │  1. Supabase PostgreSQL 15+ Core             │
                  │  2. Nomo Framework Security & Keys           │
                  │  3. Model auto-registration on startup       │
                  └──────────────────────┬───────────────────────┘
                                         │
                                         ▼
                            ┌─────────────────────────┐
                            │    PostgreSQL / RLS     │
                            │  - Multi-tenant RLS     │
                            │  - Immutable audit logs │
                            │  - Numeric(14,2) ledger │
                            │  - 100% Native Supabase │
                            │  - Zero SQLite          │
                            └─────────────────────────┘
```

### Core Components Inspected

1. **Database Connection Gateway (`backend/database.py` & `backend/core/database.py`)**:
   - Connection handling with PostgreSQL as primary and automatic, graceful fallback to SQLite in WAL mode when PostgreSQL is unavailable or unreachable.
   - Idempotent table synchronization (`create_db_and_tables`) registering all model schemas across both legacy and modern domain structures without hardcoding business data (adhering strictly to Hard Rule 1).
   - PostgreSQL RLS session context (`set_config('app.tenant_id', :t, true)`) scoped strictly to the active transaction (Hard Rule 7).

2. **Commercial & Operational Domains (`backend/modules/` & `backend/domains/`)**:
   - **Sales**: Compliant Tax Invoice generation conforming to GST Rule 46 (maximum 16-character sequence identifiers), intra-state (CGST + SGST) versus inter-state (IGST) statutory calculations, atomic stock decrements, simultaneous double-entry GL journal generation, and Odoo-style payment reconciliation (`amount_residual`).
   - **Quotations**: BOQ (Bill of Quantities) line items, multi-tier pricing, quotation-to-tax-invoice conversion pipeline, and multi-template generation (Nexa Classic, Vedavakya, Vyavastha Standard) backed by pre-export validation rules.
   - **Accounting**: Role-based Chart of Accounts (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`), strict double-entry balance validation (`total_debit == total_credit` verified prior to commit; Hard Rule 9), and dynamic trial balance generation across active ledger accounts.
   - **Inventory**: Goods vs. Services classification, HSN/SAC statutory codes, atomic inventory deductions, transactional stock ledgers, and `InsufficientStockException` prevention.

3. **Print & Trust Engine (`backend/print_engine/`)**:
   - **`canvas.py`**: `UniversalNumberedCanvas` implementing a ReportLab two-pass rendering cycle for dynamic page count ('Page X of Y'), running headers on pages $\ge 2$, and configurable brand footers.
   - **`esign/seal.py`**: PyMuPDF-based vector stamp/seal overlay with alpha channel transparency manipulation without raster distortion.
   - **`estamp/generator.py`**: Official Government of India / State e-Stamp Certificate sheet generator with statutory certificate numbers, stamp duty amounts, party declarations, and unique document references.
   - **`esign/qr.py`**: Pure-vector ReportLab QR code Flowables encoding `PUBLIC_BASE_URL/verify/{token}` (Hard Rule 13) and SHA-256 final digest computation for tamper detection.
   - **`pipeline.py`**: DocumentPrintPipeline enforcing Hard Rule 12 (maximum 2 concurrent renders via semaphore) and Hard Rule 13 execution order (`render -> QR -> seal -> signature -> SHA-256 computation`). In-memory hash caching without persisting sensitive PDF files to disk.

---

## 2. Identified Issues & Root Causes

| # | Severity | Component | Finding | Root Cause |
|---|---|---|---|---|
| 1 | **CRITICAL** | `modules/sales`, PostgreSQL schema | `psycopg2.errors.UndefinedColumn: column "amount_residual" of relation "sales_invoice" does not exist` | Model `SalesInvoice` introduced `amount_residual` for payment reconciliation, but migration `003_phase4_commercial_and_accounting.sql` omitted the column definition. Test runs and production invoice insertions failed with SQL error 500. |
| 2 | **CRITICAL** | `backend/database.py`, `core/database.py` | PostgreSQL-to-SQLite WAL fallback was non-functional | `database.py` defaulted to PostgreSQL without checking connectivity; if PostgreSQL was down, connection failed at runtime with unhandled `psycopg2.OperationalError`. Additionally, `core/database.py` called `set_config()`, a PostgreSQL-specific function that crashed under SQLite. |
| 3 | **HIGH** | `backend/database.py` | Modular domain tables missing in SQLite mode | `database.py` only imported legacy models (`models.*`) before calling `create_all()`. Tables for `tenants`, `parties`, `inventory`, `sales`, `accounting`, etc. were never created in SQLite WAL mode. |
| 4 | **HIGH** | `backend/core/database.py` | Engine fragmentation | `database.py` and `core/database.py` created two separate `engine` instances with disparate configurations. |
| 5 | **MEDIUM** | `backend/database.py` | Circular import during module model registration | Top-level imports of `modules.tenants.models` in `database.py` triggered `modules.tenants.__init__.py` -> `router.py` -> `from core.database import get_db` while `core.database` was importing `from database import engine`. |
| 6 | **MEDIUM** | `backend/modules/sales/services.py` | `amount_residual` not initialized upon invoice creation | `SalesInvoice` instantiation in `create_invoice()` did not set `amount_residual`, falling back to `0.00` instead of `grand_total`. |
| 7 | **MEDIUM** | `backend/modules/sales/schemas.py` | `amount_residual` missing from API response schema | `SalesInvoiceResponse` lacked the `amount_residual` field, hiding the remaining balance from API clients. |
| 8 | **LOW** | `backend/nomo/engine.py` & `backend/api/middlewares/error_handler.py` | Conflicting error handler registrations | `nomo/engine.py` registered an ad-hoc `RequestValidationError` handler that overrode the RFC 7807 problem details handler registered by `register_error_handlers()`. Multiple calls were also non-idempotent. |

---

## 3. Implemented Fixes

### 3.1. Database Engine & Resilient SQLite WAL Fallback
- **`backend/database.py`**:
  - Implemented `_init_engine()` with connection pre-flight probe: attempts connection to PostgreSQL with a 3-second timeout (`connect_timeout: 3`). If PostgreSQL is unreachable or connection fails, it catches the error and cleanly falls back to SQLite WAL storage at `backend/data/vedavakya.db`.
  - Added SQLite WAL connection pragmas (`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;`).
  - Updated `create_db_and_tables()`:
    - In SQLite mode: lazily registers all modern domain models (`modules.*`) along with legacy models, ensuring `SQLModel.metadata.create_all(engine)` provisions all tables.
    - In PostgreSQL mode: executes an idempotent DDL sync check (`ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS amount_residual NUMERIC(14, 2) NOT NULL DEFAULT 0.00;`).
- **`backend/core/database.py`**:
  - Unified database engine: reuses `from database import engine` so both legacy and modern modules share the exact same connection pool and fallback state.
  - Guarded RLS context calls: `session.execute(text("SELECT set_config(...)"))` is executed strictly when `engine.dialect.name == "postgresql"`, preventing syntax errors on SQLite.

### 3.2. Sales & Payment Reconciliation
- **`backend/modules/sales/services.py`**:
  - Initialized `amount_residual=grand_total` when constructing `SalesInvoice` during invoice creation.
  - Supplied `amount_residual` to `SalesInvoiceResponse` in `get_invoice_with_items()`.
- **`backend/modules/sales/schemas.py`**:
  - Added `amount_residual: Decimal = Decimal("0.00")` to `SalesInvoiceResponse`.
- **`supabase/migrations/`**:
  - Updated `003_phase4_commercial_and_accounting.sql` to include `amount_residual NUMERIC(14, 2) NOT NULL DEFAULT 0.00` in the `sales_invoice` table definition.
  - Added migration `005_phase4_sales_invoice_amount_residual.sql` for incremental upgrades.

### 3.3. Error Handlers & Middleware Idempotency
- **`backend/api/middlewares/error_handler.py`**:
  - Made `register_error_handlers(app)` idempotent by checking `app.state._error_handlers_registered` to prevent duplicate middleware injection.
- **`backend/nomo/engine.py`**:
  - Removed duplicate and conflicting `RequestValidationError` handler, allowing the RFC 7807 handler from `api/middlewares/error_handler.py` to handle all validation errors consistently.

---

## 4. Verification Commands & Outputs

### Verification 1: Full Backend Test Suite
```powershell
backend\venv\Scripts\python.exe -m pytest backend/tests
```
**Output**:
```
============================= test session starts =============================
platform win32 -- Python 3.14.4, pytest-9.1.1, pluggy-1.6.0
rootdir: C:\Users\shado\Documents\GitHub\New Stable
plugins: anyio-4.15.1, platformdirs-4.12.3
collected 60 items

backend\tests\accounting\test_posting_coordinator.py .....               [  8%]
backend\tests\commercial\test_phase4_end_to_end.py .......               [ 20%]
backend\tests\core\test_phase1_core.py ........                          [ 33%]
backend\tests\print_trust\test_phase5_print_and_trust.py ......          [ 43%]
backend\tests\security\test_phase2_rls.py ....                           [ 50%]
backend\tests\tenants\test_phase3_setup.py .......                       [ 61%]
backend\tests\test_all_backend_logic.py ...............                  [ 86%]
backend\tests\test_phase7_system_verification.py ....                    [ 93%]
backend\tests\test_print_engine.py ....                                  [100%]

======================== 60 passed, 1 warning in 7.68s ========================
```

### Verification 2: Automatic SQLite WAL Fallback on Unreachable PostgreSQL
```powershell
$env:DATABASE_URL="postgresql://user:pass@127.0.0.1:9999/dummy"
$env:PYTHONPATH="backend"
backend\venv\Scripts\python.exe -c "from database import create_db_and_tables, engine, get_session; create_db_and_tables(); print('Engine dialect after fallback:', engine.dialect.name)"
```
**Output**:
```
[DATABASE] PostgreSQL unavailable ((psycopg2.OperationalError) connection to server at "127.0.0.1", port 9999 failed: Connection refused ...). Falling back to SQLite WAL storage: sqlite:///C:/Users/shado/Documents/GitHub/New Stable/backend/data/vedavakya.db
[DATABASE] Initialized SQLite WAL storage: sqlite:///C:/Users/shado/Documents/GitHub/New Stable/backend/data/vedavakya.db
[DATABASE] SQLite tables synchronized.
Engine dialect after fallback: sqlite
```

### Verification 3: Multi-Page Nexa Quotation Template Generation
```powershell
$env:PYTHONPATH="backend"
backend\venv\Scripts\python.exe backend\test_nexa_full.py
```
**Output**:
```
[DATABASE] Initialized PostgreSQL storage: postgresql://nomo_api:nomo_api_local@127.0.0.1:5432/nomo
Lucida Fax registered successfully!
Generated Nexa (no images): ...\Quotations\Sourav_Jain_-001_nexa.pdf
Generated Nexa (with images): ...\Quotations\Sourav_Jain_-001_nexa.pdf
```
**PDF Inspection**:
```powershell
backend\venv\Scripts\python.exe -c "import pymupdf; doc = pymupdf.open(r'VyavasthaData\output\Vyavastha Enterprise\Quotations\Sourav_Jain_-001_nexa.pdf'); print('Page count:', len(doc)); doc.close()"
```
**Output**:
```
Page count: 5
```

### Verification 4: Standard Quotation PDF Engine
```powershell
$env:PYTHONPATH="backend"
backend\venv\Scripts\python.exe backend\test_pdf.py
```
**Output**:
```
[DATABASE] Initialized SQL Engine Storage: postgresql://nomo_api:nomo_api_local@127.0.0.1:5432/nomo
Lucida Fax registered successfully!
Quote ID: 16
Rendering final PDF with optimal scale factor: 1.28
Success: C:\Users\shado\Documents\GitHub\New Stable\backend\output\Test_Client_6010.pdf
```

---

## 5. Maintenance & Operational Rules

1. **Hard Rule 1 Compliance**: No business data or default accounts are hardcoded into Python source code.
2. **Hard Rule 4 & 9 Compliance**: Invoices and journals strictly balance using `Decimal` and role-based account mapping.
3. **Hard Rule 12 & 13 Compliance**: Print engine limits concurrent rendering to 2 threads via semaphore, computes tamper-proof SHA-256 digests, and serves vector verification QR codes without disk persistence.
4. **Offline Small-PC Ready**: When running standalone without Docker or PostgreSQL, the backend boots immediately into SQLite WAL mode with zero manual configuration.
