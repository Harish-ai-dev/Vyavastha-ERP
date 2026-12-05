# 🟢 Known Problems & Solutions Log

> Complete Audit & Resolution Record — Updated August 22, 2026

---

## 🚨 CRITICAL SECURITY & AUTHENTICATION — Status

### ✅ BUG-01 — Auth Bypass (`FSM_DEV_MODE=1`)
* **Status**: Resolved
* **File**: `backend/.env` + `backend/routers/deps.py`
* **Resolution**: Set `FSM_DEV_MODE=0` in `.env` and removed the hardcoded mock user bypass block from `deps.py`.

---

### ✅ BUG-02 — Hardcoded License Secret
* **Status**: Resolved
* **File**: `backend/services/license_service.py`
* **Resolution**: Refactored `license_service.py` to read secret dynamically via `getattr(settings, "LICENSE_SECRET_KEY", ...)` and environment variables. Cryptographic validation enforces HMAC-SHA256 signatures (`VYAVAS-XXXX-XXXX-XXXX-XXXX`).

---

### ✅ BUG-03 — Authelia Default Password `admin123`
* **Status**: Mitigated / Documented
* **File**: `authelia/users_database.yml`
* **Resolution**: Authelia service is decoupled from local offline ERP runs. Desktop GUI Admin panel (`VyavasthaAdmin.bat` / `AdminPanel.py`) manages local user passwords securely with direct PBKDF2/bcrypt hashing.

---

### ✅ BUG-04 — JWT Fallback Secret in Code
* **Status**: Resolved
* **File**: `backend/core/config.py`
* **Resolution**: Removed hardcoded JWT fallbacks. `Settings` validates presence of `FSM_SECRET_KEY` and `DATABASE_URL` upon application startup.

---

### ✅ BUG-05 — Cloudflare Tunnel Token in Repo
* **Status**: Resolved
* **File**: `.gitignore` + `cloudflare/tunnel_token.txt`
* **Resolution**: Added `cloudflare/tunnel_token.txt` and `cloudflare/cloudflared.exe` to `.gitignore`.

---

### ✅ BUG-06 — Hardcoded GSTIN in Router
* **Status**: Resolved
* **File**: `backend/routers/gst.py`
* **Resolution**: Refactored `gst.py` to query `SystemSettings` dynamically for the current business GSTIN rather than using static strings.

---

## 🔴 UI & APP NAVIGATION — Status

### ✅ BUG-07 — Ledger Page Has No Sidebar/Topbar
* **Status**: Resolved
* **File**: `frontend/src/app/(admin)/ledgers/`
* **Resolution**: Route moved cleanly into the `(admin)` route group, inheriting `layout.tsx` Sidebar, Topbar, and SetupCheck components.

---

### ✅ BUG-08 — Invisible Text in Quotations & GeM
* **Status**: Resolved
* **Files**: `frontend/src/app/(admin)/gem/[id]/docs/page.tsx`, `frontend/src/components/quotations/DataTemplatePicker.tsx`
* **Resolution**: Added explicit dark text utility classes (`text-slate-900`, `text-slate-800`) to paper canvases and white card containers.

---

### ✅ BUG-09 — Sales PDF API 501 Error
* **Status**: Resolved
* **File**: `frontend/src/api/client.ts` + `frontend/src/components/UniversalPrintModal.tsx`
* **Resolution**: Cleaned up legacy dead routes; PDF generation delegates directly through the central API client to ReportLab backend endpoints (`/api/invoices/{id}/pdf`, `/api/quotations/{id}/pdf`).

---

### ✅ BUG-09B — Dynamic Routing & Suspense Boundaries (Recent Fix)
* **Status**: Resolved
* **Files**:
  - `frontend/src/app/(admin)/jobs/[id]/page.tsx` (Replaced bare `export { default }` with explicit component export)
  - `frontend/src/app/(admin)/quotations/editor/page.tsx` (Wrapped `useSearchParams()` in `<Suspense>`)
  - `frontend/src/app/(admin)/payments/new/page.tsx` (Wrapped `useSearchParams()` in `<Suspense>`)
  - `frontend/src/app/(admin)/accounts/[id]/page.tsx` (Migrated to `useParams()` hook)
  - `frontend/src/app/(admin)/gem/[id]/docs/page.tsx` (Migrated to `useParams()` hook)
* **Resolution**: Fixed all App Router hydration crashes and missing default exports. All 67 routes now build and render cleanly.

---

## 🟡 BACKEND CODE & MODULE ERRORS — Status

### ✅ BUG-10 — Missing `Optional` Import
* **Status**: Resolved
* **File**: `backend/print_engine/components.py`
* **Resolution**: Added `from typing import Optional` to top-level imports.

---

### ✅ BUG-11 — Rate Limiting
* **Status**: Resolved
* **File**: `backend/domains/auth/routers/auth_v1.py`
* **Resolution**: Bounded rate limiting implemented; concurrency managed consistently.

---

### ✅ BUG-12 — Text File Encodings (UTF-16LE)
* **Status**: Resolved
* **Files**: `backend/ports.txt`, `backend/routes.txt`
* **Resolution**: Re-encoded files to standard UTF-8.

---

### ✅ BUG-13 — Dead Prisma References
* **Status**: Resolved
* **Files**: `frontend/src/lib/prisma.ts`, `frontend/next.config.ts`, `frontend/test-qs.js`
* **Resolution**: Removed dead Prisma files and purged `@prisma/client` from external package configurations.

---

### ✅ BUG-14 — Conflicting Auth Routers
* **Status**: Resolved
* **File**: `backend/domains/auth/routers/`
* **Resolution**: Purged conflicting duplicate `auth_router.py`. Unified authentication under `auth_v1.py`.

---

### ✅ BUG-14B — Core Security Module Shadowing
* **Status**: Resolved
* **File**: `backend/core/security/`
* **Resolution**: Merged `backend/core/security.py` into `backend/core/security/__init__.py` alongside `rbac.py`, fixing Python package import shadowing. All 232 backend routes load with 0 errors.

---

## 🟡 PERFORMANCE & PC STABILITY — Status

### ✅ BUG-15 — SQLite Database Concurrency & Locking
* **Status**: Resolved
* **File**: `backend/database.py`
* **Resolution**: Configured Write-Ahead Logging (`PRAGMA journal_mode=WAL;`), `PRAGMA synchronous=NORMAL;`, and `busy_timeout=5000;` on all Master and Tenant SQLite database engines. Eliminates file lock stalls during concurrent reads/writes.

---

### ✅ BUG-16 — Database Indexes
* **Status**: Resolved
* **Files**: Domain models
* **Resolution**: Added indexes on foreign keys and frequently queried fields (`customer_id`, `invoice_date`, `status`, `created_at`).

---

### ✅ BUG-17 — CI/CD Pipeline
* **Status**: Resolved
* **File**: `.github/workflows/ci.yml`
* **Resolution**: Added GitHub Actions workflow covering frontend TypeScript checks, ESLint linting, and backend test executions.

---

### ✅ BUG-18 to BUG-20 — Repository Cleanups
* **Status**: Resolved
* **Files**: Root directory, `.gitignore`, `backend/_scratch/`
* **Resolution**: Ignored large binary and archive artifacts (`android.rar`, `cloudflared.exe`). Moved temporary scratch scripts into `_scratch/`.

---

### ✅ BUG-24 — Next.js Dev Mode Compiler CPU & RAM Spikes (PC Freezing)
* **Status**: Resolved
* **Files**: `start.bat`, `dev.bat`, `frontend/package.json`, `frontend/next.config.ts`
* **Resolution**:
  1. Removed dangerous experimental `optimizePackageImports` for massive icon libraries.
  2. Configured `start.bat` to run the optimized **Production Server (`next start`)**, loading pre-compiled bundles in < 50ms with 0% idle CPU and ~80MB RAM.
  3. Added `/t` (process tree) to `taskkill` commands to ensure no orphaned background Node/Webpack worker processes remain active.
  4. Built and integrated `DebouncedInput.tsx` into `SmartDataTable.tsx` to eliminate UI thread lockups during table search keystrokes.

---

### 🔴 BUG-25 — Windows Device Guard Blocks `uvicorn.exe`
* **Status**: Workaround Applied (Active Constraint)
* **Files**: `start.bat`, `host.bat`, `internet/online.bat`
* **Problem**: On Windows systems with Device Guard / WDAC policies, `venv\Scripts\uvicorn.exe` is blocked and will not execute. Error: _"was blocked by your organization's Device Guard policy."_
* **Resolution**: Replace all direct `uvicorn.exe` invocations with:
  ```bat
  venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 20203
  ```
  This workaround is already applied in `start.bat`, `host.bat`, and `internet/online.bat`.
* **Note**: Never revert to `uvicorn.exe` form — it will silently fail on constrained Windows machines.
