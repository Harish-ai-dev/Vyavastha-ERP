# Changes Log

## Phase 1 (Stabilization)
- Refactored `backend/database.py` to use a single shared connection pool for all tenants instead of dynamic per-tenant engine creation, preventing connection exhaustion and memory leaks. Added `pool_recycle` and `pool_timeout` settings.
- Replaced O(N) `while True` invoice/quotation number loops with atomic `SELECT FOR UPDATE` sequences in `invoices_v1.py` and `quotations_v1.py`.
- Replaced memory-heavy `sum(...all())` operations in `finance_v1.py` with SQL-level `func.sum()` scalar queries.
- Closed the authentication bypass by setting `FSM_DEV_MODE=0` in `backend/.env`.

## Phase 2 (Performance)
- Updated `frontend/tsconfig.json` target to `ES2022` to reduce bundle size and leverage modern JS engine optimizations.
- Updated `backend/scripts/migrate_sqlite.py` to add database indexes on frequently queried columns (`status`, `type`, `customer_id`, `supplier_id`, etc.) across all tenant schemas to prevent full table scans. Added error handling for tenant-specific failures.
- Implemented pagination for list endpoints in `accounting_v1.py` (`/groups`, `/ledgers`), `inventory_router.py` (`/items`), and `customers_router.py` (`/`).
- Refactored PDF generation to use `asyncio.get_event_loop().run_in_executor` in `invoices_v1.py` and `quotations_v1.py` to prevent blocking the main FastAPI thread pool.
- Implemented React `useDeferredValue` for search components in `frontend/src/components/ListView.tsx` and `frontend/src/components/UniversalSearchModal.tsx` to native debounce filtering.

## Phase 3 (Bug Fixes & Cleanups)
- Moved `frontend/src/app/ledgers` to `frontend/src/app/(admin)/ledgers` to enforce layout.
- Removed dead `prisma.ts` and `test-qs.js` references.
- Fixed `FIX-P3-02`: Moved hardcoded license secret in `backend/services/license_service.py` to `LICENSE_SECRET_KEY` environment variable.
- Fixed `FIX-P3-08`: Fixed white-on-white text fields in `DataTemplatePicker.tsx` by explicitly adding `text-slate-900`.
- Fixed `FIX-P3-09`: Deleted unused dummy route `frontend/src/app/api/sales/pdf/route.ts` that was returning 501.
- Fixed `FIX-P3-10`: Added missing `Optional` import in `backend/print_engine/components.py`.
- Fixed `FIX-P3-14`: Deleted duplicate obsolete `backend/domains/auth/routers/auth_router.py` to avoid route conflicts with `auth_v1.py`.
- Fixed `FIX-P3-23`: Verified that `current_user: models.User = Depends(get_current_user)` auth guard is already active on all routes in `backend/routers/sync.py`.

## Phase 4 (SQLite Multi-Tenant Architecture & Quotations Migration)
- Transitioned default local development and single-server deployments to isolated per-tenant SQLite databases located in `backend/data/db/tenant_<id>.db` and `backend/data/db/vyavastha.db` (Master DB).
- Implemented cryptographic license key generation (`VYAVAS-XXXX-XXXX-XXXX-XXXX`) signed via HMAC-SHA256 in `license_service.py` and added to all migrated tenant databases.
- Backfilled quotation schemas, items, and detailed text blocks (`subject`, `salutation`, `introduction`, `scope_of_work`, `custom_scope_of_work`, `amount_in_words`, `terms_conditions`) directly from legacy archives into the dedicated `Quotation` and `QuotationItem` tables.
- Built a standalone GUI desktop application (`AdminPanel.py` / `VyavasthaAdmin.bat`) using Tkinter for secure user password and license management without command-line scripts.

## Phase 5 (High-Performance Engine, Process Management & Route Fixes)
- Enabled Write-Ahead Logging (`PRAGMA journal_mode=WAL;`), `synchronous=NORMAL;`, and `busy_timeout=5000;` on SQLite engines in `backend/database.py` to eliminate concurrent lock freezes.
- Merged `backend/core/security.py` into `backend/core/security/__init__.py` alongside `rbac.py`, fixing Python package shadowing and enabling all 232 backend API routes to register with 0 errors.
- Built `DebouncedInput.tsx` and integrated it into `SmartDataTable.tsx` to stop 500-row table re-render freezes on search keystrokes.
- Resolved App Router navigation bugs:
  - Added default component export for `/jobs/[id]` in `frontend/src/app/(admin)/jobs/[id]/page.tsx`.
  - Added React `<Suspense>` boundaries around `useSearchParams()` in `/quotations/editor` and `/payments/new`.
  - Migrated `/accounts/[id]` and `/gem/[id]/docs` to `useParams()` from `next/navigation`.
- Upgraded `start.bat` to run high-performance Production Mode (`next start`) with pre-compiled `.next` bundles, reducing page load times from 15–20s down to < 50ms and dropping RAM usage from 4,000MB to ~80MB with 0% idle CPU.
- Added `/t` process tree flag to all `taskkill` routines to ensure no orphaned Node background worker processes remain to lag the host system.
- Created `dev.bat` for dedicated hot-reload developer workflows.

## Phase 6 (nomo Engine Migration, Vite Removal & Reticle Testing)
- Shifted architecture from legacy custom auth, security, and database to self-hosted nomo engine for Auth, Security, and Database while strictly enforcing 100% local operation without external APIs.
- Resolved project rename discrepancy across codebase: confirmed and applied `nomo` across `nomo-src/.env`, `docker-compose.yml`, `start.bat`, `host.bat`, `setup.bat`, `backend/services/license_service.py`, `backend/core/deps.py`, `test_nomo_local.py`, and `test_nomo_custom_auth.py`.
- Completely removed legacy Vite remnants (`index.html`, `src/main.jsx`, `src/App.jsx`, `src/assets/vite.svg`, Vite eslint configs, `import.meta.env`) in favor of a pure Next.js 14 App Router architecture.
- Migrated frontend pages to Next.js App Router (`app/` directory) and configured Reticle client instrumentation via `<ReticleDev />` and `@reticlehq/next`.
- Executed browser-based verification using Reticle skills and MCP tools across all core routes.

## Phase 7 (Nomo Framework Integration, Hardware Wall, User-Scoped Routing & Clean Start Orchestration)
- Booted backend runtime through the central `NomoEngine` (`nomo.create_app()`), eliminating unhandled exceptions with global standardized error envelopes.
- Built the `NomoWall` (`backend/nomo/wall.py`) featuring an offline hardware key derived via HMAC-SHA256 (`uuid.getnode()` + machine platform + secret key) providing instance seals (`X-Nomo-Seal`), cryptographic payload sealing, and path-traversal firewall defense.
- Established structural tenant routing: all business endpoints live under `/api/v1/{username}/*` guarded by `verify_tenant_access()`, stopping silent data crossover. Kept public auth routes at `/api/v1/auth/*` and legacy `/api/*` fallbacks.
- Built `nomo.context` AI agent memory layer (`scratch.json`, `knowledge.json`, `agent_log.jsonl`) following filesystem-based context engineering patterns.
- Built `nomo.db` unified data access adapter bridging SQLModel local persistence and self-hosted Appwrite NoSQL document storage (`nomo`).
- Built frontend `nomo/client.ts` SDK with automatic session management and dynamic user-scoped URL resolution, alongside Apple HIG precision design tokens in `nomo/design.ts`.
- Updated `start.bat` to be the sole, clean orchestrator: sets persistent secret key, frees ports, starts Appwrite NoSQL engine, boots FastAPI on 8001, and starts Next.js on 3000 without destructive database resets.
- Eradicated all ephemeral test files from disk, keeping codebase 100% clean.

## Phase 8 (Dedicated Port Migration & Process Isolation)
- Migrated all application services away from common/colliding ports (3000, 8000, 8001, 80, 443) to dedicated high ports in the 20000+ range:
  - Frontend (Next.js): Port `20202`
  - Backend API Gateway (FastAPI / Uvicorn): Port `20203`
  - nomo NoSQL Engine & Console (Appwrite): Port `20204` (HTTP) / `20205` (HTTPS)
- Updated `start.bat` process killer and launcher to target ports `20202`, `20203`, and `20204` while cleaning up legacy ports.
- Updated `nomo-src/.env` (`_APP_HTTP_PORT=20204`, `_APP_HTTPS_PORT=20205`).
- Updated `backend/.env` and `backend/appwrite_client.py` (`APPWRITE_ENDPOINT=http://localhost:20204/v1`).
- Updated `frontend/.env` and `frontend/src/api/config.ts` (`NEXT_PUBLIC_NOMO_ENDPOINT="http://localhost:20204"`).
- Updated `start.py`, `host.bat`, `internet/online.bat`, `internet/cloudflare_setup.bat`, and `internet/cloudflare/config.yml` to reflect the new port configuration.
- Fixed stale Next.js proxy rewrite error (`ECONNREFUSED 127.0.0.1:8001`): purged legacy `.next/routes-manifest.json` cache, updated `next.config.ts` rewrites to dynamically reference `BACKEND_URL` (default `http://127.0.0.1:20203`), compiled fresh production build (`npm run build`), and added automated stale-cache detection/invalidation in `start.bat` and `start.py`.
- Maintained zero ephemeral test files constraint.
- Comprehensive Zero-Error Verification:
  - Frontend TypeScript: `npx tsc --noEmit` exited code `0` with 0 type errors.
  - Frontend Build: `npm run build` generated 73 static & dynamic routes with 0 build errors.
  - Backend Environment: Added `load_dotenv()` to `security.py`, eliminating session secret warnings.
  - Backend API: All 165 OpenAPI routes registered, verified `/api/v1/auth/login`, `/api/v1/auth/me`, `/api/v1/{username}/dashboard`, `/quotes`, `/clients`, `/settings`, `/employees`, and `/products` returning HTTP 200.
  - Hardware Seal: `X-Nomo-Seal` validated on all framework responses.

## Phase 9 (Unified Context-Aware Smart Search Modal & Full Keyboard Engine)
- Unified all entity searches (`CUSTOMER`, `PRODUCT`, `VENDOR`, `TEMPLATE`) across the entire ERP into a single core search architecture (`SmartPicker`), adhering to `/ponytail` minimal-diff principles and `/context-engineering-collection` context separation.
- Full Keyboard-Driven Operation:
  - 100% keyboard accessibility: `ArrowDown`/`ArrowUp` with instant `scrollIntoView`, `Enter` to select, `Escape` to close.
  - Quick Create shortcut (`Alt+N` / `Ctrl+Enter`): opens the Create New entity modal from anywhere in the input, pre-filling the typed query into the new record form.
  - Enter-on-Empty: pressing `Enter` when no search results exist immediately invokes `createAction` with the typed query.
  - Form escape handling: pressing `Escape` inside the Quick Add form safely returns to the search list.
- High-Fidelity ERP Design (Apple HIG & Anti-Slop):
  - Deep midnight backdrop (`#040816`) with electric blue title (`#38bdf8`) and glowing blue input border.
  - Flush-left alignment for lightning-fast scanning without visual clutter.
  - Emerald `Create New Alt+N ↗` and rose `ESC ✕` action buttons.
  - Search input key badges (`enter ✔`, `↑ ↓`) and footer navigation guide (`↑↓ Move`, `↵ Select`, `Alt+N New`, `Esc Close`).
- Maintained zero ephemeral test files constraint and verified clean TypeScript compilation (`npx tsc --noEmit` exit 0).

## Phase 10 (Linear Studio Dark Dual-Screen Smart Search & Live Inspector)
- Re-architected Smart Search into a 2-column split-view ('couple screen') master-detail layout following Choice 3 (Linear Studio Dark).
- Built `SmartPickerPreview.tsx` live inspector deck displaying real-time 360° record profiles (Overview, Key info, Pricing/GSTIN compliance, Tags, Action prompts) as users navigate rows with arrow keys.
- Updated `SmartPicker.tsx` with responsive dual-pane layout (`bg-[#090d16]/98`, `border-white/[0.08]`, `w-full max-w-6xl`).
- Updated `SmartPickerRow.tsx` with active left-accent border (`border-l-2 border-[#38bdf8]`) and category pill chips.
- Compiled fresh production build (`npm run build` - 73 routes, 0 errors) and validated HTTP 200 on port 20202 (frontend) and 20203 (backend).



## Phase 7 (October 2026 — UI Overhaul, Nexa PDF Engine, Device Guard Fix)

### Frontend Quotation Editor
- Replaced flex BOQ table with `table-fixed` + `<colgroup>` to prevent column blowout on large content. 8 pinned columns: drag handle, product, scope, expand, qty, price, total, delete.
- Added native HTML5 drag-and-drop reorder to BOQ line items (`GripVertical` icon, `draggable` attribute, `handleDragStart/Over/Drop/End` state). No new dependencies (ponytail rule).
- Scope of Work textarea changed to `resize-none max-h-24 overflow-y-auto`.
- Spec modal reworked: segmented control (Points List / Continuous Text), bullet-style picker only in Points List mode. Minimum 4 blank specification lines enforced in all paths.
- `npm run build` and `npx tsc --noEmit` both pass clean.

### Backend — Device Guard Fix
- Windows Device Guard blocks `venv\Scripts\uvicorn.exe` binary.
- Workaround applied to `start.bat`, `host.bat`, `internet/online.bat`: replaced `uvicorn.exe` with `python.exe -m uvicorn ...`.

### Backend — Nexa Quotation PDF Template Engine
- **New**: `backend/domains/quotations/services/Quotation_templates/nexa_template.py`
  - Class-based OOP: `NexaPalette`, `NexaStyleRegistry`, `NexaNumberedCanvas`, `NexaSectionBuilder`, `NexaDocumentEngine`, `generate_pdf()`.
  - Two-pass page-count canvas (Page X of Y). 6-page output.
  - Output: `VyavasthaData/output/<Company>/Quotations/<client>_<ref>_nexa.pdf`.
- **Modified**: `__init__.py` routes `nexa`/`nexa_classic`/`nexa_enterprise` to new engine.
- **Modified**: `routers/quotes.py` — boq_items includes `description` + `scope_of_work`.

### Settings Page
- Complete rebuild with macOS System Settings sidebar layout.
- Sections: Company, Brand (logo/sig upload), Number Series, Defaults, Backup.
- Raw fetch for multipart uploads (NOT encrypted api client).

### Items Page
- Complete rebuild with KPI row, category filter chips, right slide-over drawer.
- `createProduct`, `updateProduct`, `deleteProduct` added to `client.ts`.

### Accounts (Party Master) Page
- Complete rebuild with segment tabs (All/Customers/Vendors), right slide-over.
- Party type stored as company name prefix `[C]`/`[V]`/`[B]`.
- `createClient`, `updateClient`, `deleteClient` added to `client.ts`.

### AGENTS.md
- Full rewrite: accurate ports (20202/20203), SQLite, populated domains, Device Guard constraint, design system tokens, PDF template docs, known issues.

---

## v1 Enterprise Multi-Tenant Architecture & India GST System (Phases 0–7)

### Phase 0: Graphify Mapping, Git Grep & Legacy Purge
- Mapped codebase into AST knowledge graph using `graphify`.
- Purged 3,500+ orphaned Appwrite/nomo-src PHP files, `appwrite_client.py`, `prisma.ts`, legacy `auth_v1.py`, and 9 orphaned sales template test scripts.
- Verified zero dead references using `git grep` and updated knowledge graph.

### Phase 1: Core Platform Infrastructure & Security Primitives
- Built `core/config.py` loading database and technical environment variables.
- Implemented RFC 7807 Problem Details error hierarchy in `core/exceptions.py` (`ERPException`, `StatutoryValidationException`, `InsufficientStockException`, `UnbalancedJournalException`).
- Built base classes in `core/base/`: `TenantBaseModel` (UUID PK, forced tenant_id), `BaseRepository`, `BaseService`.
- Built `core/database.py` with `get_db` FastAPI dependency setting `set_config('app.tenant_id', :t, true)` and `set_config('app.user_id', :u, true)` within the active session transaction.
- Implemented ES256 ONLY Supabase JWKS token verifier in `core/security.py`, strictly rejecting HS256. 8/8 tests passed.

### Phase 2: Trimmed Supabase Docker Compose & Forced PostgreSQL RLS
- Configured trimmed Supabase Docker Compose stack (Postgres, Auth, Kong gateway, Studio on demand).
- Created `nomo_api:nomo_api_local` database role as `NOSUPERUSER NOBYPARSRLS` with per-table grants.
- Applied migration `001_phase2_nomo_api_and_rls.sql` activating `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on all tenant tables.
- Made `audit_log` table INSERT-only (UPDATE and DELETE revoked).
- Added CI test verifying 100% of tenant tables enforce forced RLS and cross-tenant data isolation. 4/4 tests passed.

### Phase 3: Multi-Tenancy, 1-Transaction Setup Wizard & 428 Precondition Required
- Applied migration `002_phase3_tenants_and_accounts.sql` for `tenant`, `membership`, `account`, `account_role_mapping`, and `number_series`.
- Implemented `SetupService` and `POST /api/v1/setup`: runs in ONE atomic database transaction, fully idempotent.
- Setup wizard automatically maps dynamic account roles (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`, `input_cgst`, `input_sgst`, `input_igst`, `inventory`).
- Implemented Hard Rule 2: `GET /api/v1/me` returns `setup_required=true` until setup is done; all business routes return 428 `SETUP_REQUIRED`.
- Built `SetupGuard.tsx` in frontend and 4-step `OnboardingSetupClient.tsx` wizard with live number series preview and statutory GST/PAN state validation. 7/7 tests passed.

### Phase 4: Commercial Modules, GST Rule 46 & Balanced Double-Entry Accounting
- Applied migration `003_phase4_commercial_and_accounting.sql` with forced RLS for all 11 commercial and accounting tables.
- Implemented `parties` (Customers/Vendors with statutory GSTIN state matching).
- Implemented `inventory` (Items Goods/Services, stock tracking, and `stock_movement` ledger).
- Implemented `quotations` with automatic intra-state (CGST+SGST) vs inter-state (IGST) tax calculation and 1-click conversion to sales invoice.
- Implemented `sales` and atomic invoice posting (`POST /api/v1/sales/invoices/{id}/post`): simultaneously deducts physical stock and posts balanced General Ledger entries.
- Implemented `purchases` with vendor bill inward stock movement and AP posting.
- Enforced Hard Rule 9: Money is strictly `Decimal` in Python and `NUMERIC` in PostgreSQL; journals must balance (`total_debit == total_credit`) before commit. 7/7 tests passed.

### Phase 5: High-Precision Print & Cryptographic Trust Engine
- Built `UniversalNumberedCanvas`: two-pass canvas calculating total page count ("Page X of Y") with running headers.
- Implemented `autofit.py`: strict A4 printable table geometry (523.0 pt max width).
- Built 3 statutory themes in `themes.py`: `Standard` (Navy/Slate), `Classic` (Bordeaux Serif), `Minimal` (Editorial Monochrome).
- Built `estamp/generator.py`: generates official Government of India / State e-Stamp Certificate cover sheets.
- Built `pipeline.py`: enforces execution order (1. Render -> 2. Vector QR -> 3. PyMuPDF seal overlay -> 4. Optional signature LAST) with SHA-256 final digest and max 2 concurrent renders.
- Applied migration `004_phase5_trust_and_verification.sql` and built `modules/trust/` with public `/verify/{token}` and `/api/v1/verify/{token}` endpoints. 6/6 tests passed.

### Phase 6: Frontend Shell, Dual-Deck Print Modal & Standalone Verification Page
- Enforced `/apple-design` and `/design-taste-frontend` standards across frontend.
- Built Linear Studio dark dual-deck navigation shell with 44px hit-targets and keyboard accessibility.
- Implemented `UniversalPrintModal.tsx`: dual-deck layout with theme switcher, e-Stamp toggle, live iframe preview, copyable SHA-256 digest, and public verification link.
- Built standalone public verification certificate page at `frontend/src/app/verify/[token]/page.tsx` with Section 3A IT Act & CGST Rule 46 disclaimer.
- Added direct "Convert to Invoice" on quotations and "Post Invoice" on invoices.
- Rewrote `frontend/src/api/client.ts` to target `/api/v1/*` without usernames in URL (Hard Rule 5).
- Compiled clean Next.js production build (`npm run build`) covering all 73 application routes.

### Phase 7: Comprehensive System Verification & Knowledge Graph Synchronization
- Created `backend/tests/test_phase7_system_verification.py` verifying full end-to-end integration:
  - CI static code grep finds 0 hardcoded business defaults, company names, or invoice prefixes in business modules.
  - 100% of tables with `tenant_id` have `relrowsecurity = True` and `relforcerowsecurity = True`.
  - Complete lifecycle: Setup -> Customer -> Item -> Quote -> Invoice -> Stock reduction -> Balanced GL journal -> Vector PDF render -> SHA-256 seal -> Public token verification.
  - Cross-tenant RLS isolation: strict 404 response on cross-tenant document and party access.
- All 36 backend tests pass in 3.504s across all suites.
- Synchronized repository knowledge graph via `graphify update .` (10,583 nodes, 18,919 edges, 750 communities).

