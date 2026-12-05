# 🔬 deep.md — Vyavastha ERP: Deep Concept Analysis

> **Purpose**: Every concept, what we have now, why we chose it, how it becomes a problem, exact fix, and new problems that may arise after fixing.
> **Urgency**: Read top to bottom. Each section is self-contained.
> **Location**: `C:\Users\shado\Documents\GitHub\NEW\`
> **Last Updated**: August 15, 2026

---

# Table of Contents

| # | Topic |
|---|-------|
| 1 | [System Architecture — The Big Picture](#1-system-architecture--the-big-picture) |
| 2 | [Database Connection Pool](#2-database-connection-pool) |
| 3 | [Multi-Tenant Schema Isolation](#3-multi-tenant-schema-isolation) |
| 4 | [AES Encryption Middleware](#4-aes-encryption-middleware) |
| 5 | [Next.js Dev Compiler (Webpack vs Turbopack)](#5-nextjs-dev-compiler-webpack-vs-turbopack) |
| 6 | [Uvicorn File Watcher](#6-uvicorn-file-watcher) |
| 7 | [API Request Logging](#7-api-request-logging) |
| 8 | [Google Fonts Loading](#8-google-fonts-loading) |
| 9 | [JWT Authentication & FSM_DEV_MODE](#9-jwt-authentication--fsm_dev_mode) |
| 10 | [PDF Generation (ReportLab)](#10-pdf-generation-reportlab) |
| 11 | [GST Tax Engine](#11-gst-tax-engine) |
| 12 | [In-Memory Rate Limiter](#12-in-memory-rate-limiter) |
| 13 | [Tenant Engine Cache](#13-tenant-engine-cache) |
| 14 | [Frontend State Management](#14-frontend-state-management) |
| 15 | [Missing Database Indexes](#15-missing-database-indexes) |
| 16 | [No Migration System (No Alembic)](#16-no-migration-system-no-alembic) |
| 17 | [Hardcoded Secrets](#17-hardcoded-secrets) |
| 18 | [No CI/CD Pipeline](#18-nocicd-pipeline) |
| 19 | [InvoiceForm.tsx — 1065 Line Monster](#19-invoiceformtsx--1065-line-monster) |
| 20 | [Mobile App — Capacitor WebView](#20-mobile-app--capacitor-webview) |

---

# 1. System Architecture — The Big Picture

## What We Have Now

```
┌──────────────────────────────────────────────────────────────────┐
│                    CURRENT ARCHITECTURE                           │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Browser                                                          │
│    │                                                              │
│    ▼ port 3000                                                    │
│  Next.js 16 (App Router, Turbopack)                              │
│    │ AES-256 encrypted body                                       │
│    ▼ /api/* → http://127.0.0.1:8001/api/*  (rewrite proxy)      │
│  FastAPI (Uvicorn, single worker, port 8001)                     │
│    │ EncryptionMiddleware → CORSMiddleware → log_requests        │
│    │ JWT auth → tenant_id extract                                 │
│    ▼                                                              │
│  PostgreSQL 15 (schema-per-tenant)                               │
│    ├── public schema       (Master: users, tenants, licenses)     │
│    ├── tenant_default      (Default business data)               │
│    └── tenant_<id>         (Per-business isolated data)          │
│                                                                   │
│  Extras:                                                          │
│    Authelia  :9091  → SSO/OIDC                                   │
│    Cloudflare tunnel → remote access                             │
│    MCP Server → AI agent tools                                    │
│    Capacitor → Android WebView wrapper                           │
└──────────────────────────────────────────────────────────────────┘
```

## Why This Architecture Was Chosen

| Decision | Reason |
|----------|--------|
| FastAPI | Fastest Python web framework, async-native, auto OpenAPI docs |
| Next.js App Router | Built-in routing, SSR, Turbopack, edge functions ready |
| PostgreSQL schema isolation | One DB instance, full data isolation, no cross-tenant leaks |
| AES payload encryption | Extra security layer even over HTTPS (for Cloudflare tunnel traffic) |
| Capacitor | Reuse existing Next.js web app as Android app — zero rewrite |

## How the Architecture is a Problem

| Problem | Impact |
|---------|--------|
| Single Uvicorn worker | Cannot use multiple CPU cores |
| No Redis | No shared cache between restarts, no pub/sub |
| No job queue (Celery/RQ) | PDF generation blocks the API thread |
| No CDN for static assets | Every page load hits the Next.js server |
| No API versioning | Breaking changes break all clients immediately |

## How to Fix

```
Phase 1 (now):    Single worker + optimize existing code ✅ Done
Phase 2 (soon):   Add Redis for caching + rate limiting
Phase 3 (later):  Add Celery for background PDF generation
Phase 4 (future): Add CDN + API versioning /api/v1/
```

## New Problems That May Arise After Fix

- Redis adds a new service to manage (start/stop, memory)
- Celery requires a message broker (Redis or RabbitMQ)
- CDN caching may serve stale data if cache invalidation is wrong

---

# 2. Database Connection Pool

## What We Have Now

```python
# backend/database.py

# MASTER engine (1 shared engine)
MasterEngine = create_engine(
    DATABASE_URL,
    pool_size=5,        # ← FIXED (was 20)
    max_overflow=5,     # ← FIXED (was 10)
    pool_pre_ping=True,
    pool_recycle=300,   # ← NEW: recycle every 5 min
    pool_timeout=10,    # ← NEW: fail fast if no connection available
    connect_args={'connect_timeout': 3}
)

# PER-TENANT engine (1 engine per tenant, cached in dict)
_tenant_engines = {}   # { "tenant_abc": engine_object }
# Each engine: pool_size=3, max_overflow=2 = 5 connections per tenant
```

## Why Connection Pools Are Used

**Without a pool**: Every API request opens a new PostgreSQL connection (TCP handshake + auth = ~50ms overhead). With 100 requests/second = 100 new connections/second. PostgreSQL crashes.

**With a pool**: N connections stay open permanently. Requests borrow a connection, use it, return it. Zero connection overhead per request.

## How It Was a Problem

```
BEFORE (causing system hang):

MasterEngine:   pool_size=20 + max_overflow=10 = 30 connections ALWAYS open

Per tenant engine (pool_size=15 + max_overflow=10 = 25 connections):
  tenant_default:  25 connections
  tenant_abc:      25 connections
  tenant_xyz:      25 connections
  tenant_123:      25 connections
  ─────────────────────────────────
  TOTAL:          130 connections + 30 master = 160 idle connections!

PostgreSQL default max_connections = 100
→ EXCEEDS LIMIT → connection refused errors
→ Every new connection = RAM allocated on BOTH server AND client side
→ 160 connections × ~5MB RAM each = 800MB RAM just for idle DB connections
→ System hangs because RAM is full
```

## How We Fixed It

```
AFTER (fixed):

MasterEngine:   pool_size=5 + max_overflow=5 = 10 connections max

Per tenant engine (pool_size=3 + max_overflow=2 = 5 connections):
  tenant_default:  5 connections
  tenant_abc:      5 connections
  tenant_xyz:      5 connections
  tenant_123:      5 connections
  ─────────────────────────────────
  TOTAL:          25 connections + 10 master = 35 connections
                  ↓ 78% reduction in connections
                  ↓ ~625MB RAM freed
```

## New Problems That May Arise After Fix

| Problem | When It Occurs | Fix |
|---------|---------------|-----|
| **Pool exhaustion** | If 10+ users hit the same tenant simultaneously, all 5 connections are borrowed, new requests wait | Increase `pool_size` to 7 OR add Redis query caching |
| **pool_timeout error** | After 10 seconds waiting for a connection → `TimeoutError` | Catch error, return HTTP 503 with retry-after header |
| **Stale connections** | PostgreSQL closes idle connections after 10 min (server-side), but pool holds reference | Already fixed by `pool_pre_ping=True` + `pool_recycle=300` |

```python
# Guard against pool exhaustion:
# In database.py, catch timeout and return clean error
try:
    engine = get_tenant_engine(tenant_id)
except Exception as e:
    raise HTTPException(503, "Database temporarily unavailable. Retry in 5 seconds.")
```

---

# 3. Multi-Tenant Schema Isolation

## What We Have Now

```
PostgreSQL → one database "vyavastha"
  ├── Schema: public          → users, tenants, license_keys, audit_log
  ├── Schema: tenant_default  → invoices, items, customers (for default tenant)
  ├── Schema: tenant_abc123   → invoices, items, customers (for tenant abc123)
  └── Schema: tenant_xyz789   → invoices, items, customers (for tenant xyz789)

How tenant is identified:
  1. User logs in → JWT token created: { sub: user_id, tenant_id: "abc123" }
  2. Every API request includes JWT in Authorization header
  3. deps.py decodes JWT → extracts tenant_id
  4. get_tenant_db(tenant_id="abc123") called
  5. Engine retrieved from cache for "tenant_abc123"
  6. SQLAlchemy schema_translate_map: {None: "tenant_abc123"}
  7. All queries automatically run against tenant_abc123 schema
```

## Why Schema Isolation Was Chosen

| Approach | Pros | Cons | Chosen? |
|----------|------|------|---------|
| **Row-level isolation** (tenant_id column in every table) | Simple, 1 DB | One bug exposes all tenants | ❌ No |
| **Database-per-tenant** | Perfect isolation | 100 tenants = 100 databases, hard to manage | ❌ No |
| **Schema-per-tenant** ← Us | Good isolation, 1 DB instance, easy backup | Schema creation overhead on new tenant | ✅ Yes |

## How It Is a Problem

```
Problem 1: New tenant creation is SLOW
  When a new tenant signs up:
  → CREATE SCHEMA tenant_<id>          (~200ms)
  → CREATE TABLE invoices IN schema    (~500ms)
  → CREATE TABLE items IN schema       (~500ms)
  → ... (30+ tables) = ~5-10 seconds for first login

Problem 2: Schema creation blocks the request thread
  The very first API call from a new tenant runs:
  get_tenant_engine() → CREATE SCHEMA IF NOT EXISTS → create_all()
  This ALL happens synchronously in the request handler
  → First request takes 5-10 seconds
  → User thinks app is broken

Problem 3: TenantBase.metadata.create_all() creates ALL tenant tables
  Even tables not needed yet (RMA, Tenders, etc.)
  Wastes disk space for simple tenants
```

## How to Fix

```python
# Fix 1: Move schema creation to background task (async)
# In domains/auth/routers/auth_router.py — after tenant creation:
from fastapi import BackgroundTasks

@router.post("/register")
async def register_tenant(data: TenantCreate, background_tasks: BackgroundTasks):
    # 1. Create tenant record immediately
    tenant = create_tenant_record(db, data)
    # 2. Return success immediately
    # 3. Schema creation happens in background (doesn't block response)
    background_tasks.add_task(initialize_tenant_schema, tenant.id)
    return {"status": "created", "message": "Setup in progress"}

# Fix 2: Pre-create schemas during off-peak hours
# Fix 3: Only create tables for modules the tenant has enabled
```

## New Problems That May Arise After Fix

- Background schema creation means first login may still fail if schema not ready
- Need a "tenant_ready" status flag checked before first login
- Schema drift: if you add a new table to TenantBase, old tenants don't get it until next `create_all()` → **Must use Alembic migrations**

---

# 4. AES Encryption Middleware

## What We Have Now

```python
# backend/encryption.py

class EncryptionMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # STEP 1: Read raw request body
        body = await request.body()

        if body:
            # STEP 2: Parse JSON
            data = json.loads(body)

            # STEP 3: Decrypt the "payload" field
            if "payload" in data:
                key = settings.ENCRYPTION_KEY
                decrypted = AES.decrypt(data["payload"], key)
                # STEP 4: Replace request body with decrypted plain JSON
                request._body = decrypted.encode()

        # STEP 5: Call actual route handler
        response = await call_next(request)

        # STEP 6: Read response body
        response_body = b""
        async for chunk in response.body_iterator:
            response_body += chunk

        # STEP 7: Encrypt the response
        encrypted = AES.encrypt(json.loads(response_body), key)

        # STEP 8: Return encrypted response
        return Response(
            content=json.dumps({"payload": encrypted}),
            status_code=response.status_code,
            media_type="application/json"
        )
```

## Why AES Encryption Was Added

Even with HTTPS, the Cloudflare tunnel terminates SSL at Cloudflare's edge. The traffic between Cloudflare and the local machine is unencrypted. AES payload encryption adds a second layer so even if traffic is intercepted locally, data is unreadable.

## How It Is a Problem

```
Problem 1: EVERY request goes through encrypt/decrypt
  Even static data fetches (GET /api/dashboard) that don't need encryption
  → Extra CPU cycles on every single request
  → Adds ~5-15ms to every API response

Problem 2: Reading entire response body into memory
  response_body = b""
  async for chunk in response.body_iterator:
      response_body += chunk   ← ENTIRE response in RAM before encrypting
  For a large PDF (500KB) or report (200KB items) this is very heavy

Problem 3: Breaks streaming responses
  Once you read the entire body, you lose streaming capability
  PDFs should stream to client, not be buffered entirely in middleware

Problem 4: Encryption key in frontend .env is visible
  ENCRYPTION_KEY in frontend .env.local is readable by anyone with access
  to the deployed server. Doesn't protect against server compromise.
```

## How to Fix

```python
# Fix 1: Skip encryption for GET requests with no body (read-only queries)
async def dispatch(self, request: Request, call_next):
    # Only decrypt if there's actually a body to decrypt
    if request.method in ("POST", "PUT", "PATCH") and await request.body():
        # ... decrypt
    else:
        response = await call_next(request)
        # ... encrypt response only if needed

# Fix 2: Skip encryption for PDF/file downloads
if response.media_type == "application/pdf":
    return response  # Don't encrypt binary files

# Fix 3: Add streaming support for large responses
# Use a proper async generator instead of reading all chunks at once
```

## New Problems That May Arise After Fix

- Skipping encryption for GETs means read data is unencrypted — acceptable since GETs have no sensitive write operations
- If you skip encryption for PDFs, ensure the PDF download URL is short-lived (signed URL) to prevent unauthorized access

---

# 5. Next.js Dev Compiler (Webpack vs Turbopack)

## What We Have Now

```json
// frontend/package.json
{
  "scripts": {
    "dev": "next dev --turbo -p 3000",           ← FIXED: now uses Turbopack
    "dev:safe": "cross-env NODE_OPTIONS=--max-old-space-size=1024 next dev --turbo -p 3000"
  }
}
```

## Why Next.js Uses a Compiler

Next.js doesn't serve raw TypeScript/JSX to browsers. It compiles them:
- TypeScript → JavaScript
- JSX → `React.createElement()` calls
- Tailwind CSS → minimal CSS
- Imports → bundled modules

In development, this happens **on demand** — when you navigate to a page, it compiles that page's code.

## How Webpack (Old) Was a Problem

```
WEBPACK (before fix):
  Written in JavaScript (single-threaded)
  Cannot use multiple CPU cores
  Full re-bundle on every file change
  Cold start: 15-45 seconds for first page load
  HMR (hot reload): 2-8 seconds per change
  RAM usage: 1.5 - 3 GB typical for large Next.js app

TURBOPACK (after fix):
  Written in Rust (multi-threaded, compiled)
  Uses all CPU cores in parallel
  Only re-compiles changed modules
  Cold start: 1-3 seconds
  HMR: 50-200ms per change
  RAM usage: 0.5 - 1 GB typical

DIFFERENCE:
  Cold start: 15x faster
  HMR: 10-40x faster
  RAM: ~70% less
```

## How the Old Setup Was Causing System Hang

```
System has 8 GB RAM:
  Windows OS:           1.5 GB
  Chrome (6 tabs):      1.2 GB
  Antigravity IDE:      0.8 GB
  PostgreSQL:           0.5 GB
  FastAPI + Python:     0.3 GB
  Next.js (Webpack):    2.5 GB  ← THIS was the killer
  ─────────────────────────────
  Total:                6.8 GB  → System starts swapping to disk
  Disk I/O swap = COMPLETE SYSTEM FREEZE
```

## How We Fixed It

```bash
# Before
next dev -p 3000

# After — Turbopack uses Rust, 70% less RAM, 10x faster
next dev --turbo -p 3000

# Safe mode — caps Node.js at 1GB RAM
cross-env NODE_OPTIONS=--max-old-space-size=1024 next dev --turbo -p 3000
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Some packages don't work with Turbopack | Turbopack is still not 100% compatible with all Webpack plugins | Check `next dev --turbo` output for warnings. Add incompatible packages to `transpilePackages` in next.config.ts |
| `--max-old-space-size=1024` causes crash | Some large operations exceed 1GB limit | Increase to `2048` if crashes occur |
| Turbopack hot reload misses CSS changes | Known Turbopack bug in some versions | Run `npm run dev` (without turbo) temporarily to verify CSS, then switch back |

---

# 6. Uvicorn File Watcher

## What We Have Now

```bat
:: backend/dev.bat (after fix)
python -m uvicorn main:app ^
  --host 127.0.0.1 ^
  --port 8001 ^
  --reload ^
  --reload-delay 2.0 ^
  --reload-exclude "venv*" ^
  --reload-exclude ".git*" ^
  --reload-exclude "__pycache__*" ^
  --reload-exclude "*.pyc" ^
  --reload-exclude "_archive*" ^
  --reload-exclude "uploads*" ^
  --reload-exclude "output*" ^
  --reload-exclude "data*" ^
  --reload-exclude "*.db" ^
  --reload-exclude "*.log" ^
  --reload-exclude "*.pdf" ^
  --reload-exclude "*.rar" ^
  --reload-exclude "*.zip"
```

## Why `--reload` Is Used in Development

`--reload` watches all Python files for changes and automatically restarts the server when any `.py` file changes. Without it, you must manually stop and restart the server every time you edit code. In development this is essential.

## How It Was a Problem

```
WITHOUT --reload-exclude:
  Uvicorn watches EVERYTHING in the backend/ directory recursively

  backend/ contains:
    ├── _archive/          ← Old DB dumps, logs, exports
    │   ├── backups/       ← Many .gz backup files
    │   └── *.sql          ← SQL dumps
    ├── uploads/           ← User-uploaded files (invoices, photos)
    ├── output/            ← Generated PDFs (hundreds)
    ├── data/              ← CSV imports, Excel files
    ├── android.rar        ← 627 MB archive file (!!!)
    └── *.log              ← Growing log files

  File watcher uses OS inotify/ReadDirectoryChangesW
  Windows has a limit on watched directories
  Watching 627MB+ of binary files = massive I/O overhead

  Every time any file changes (log file grows, PDF created):
  → Watcher event fires
  → Python checks: "is this a .py file?"
  → Not .py → ignores, but the I/O interrupt already happened
  → Thousands of spurious watcher events per minute
  → CPU stuck in I/O interrupt handling = SYSTEM HANG
```

## How We Fixed It

Added `--reload-exclude` for all non-Python directories + binary files.
Added `--reload-delay 2.0` so it waits 2 seconds after a change before restarting (debounce).

## New Problems That May Arise After Fix

| Problem | When | Fix |
|---------|------|-----|
| Server doesn't restart on `.env` change | `.env` is excluded from watching | Manually restart dev.bat after changing .env |
| New large directory added to backend/ | If someone adds a new `reports/` folder with many files | Add `--reload-exclude "reports*"` to dev.bat |
| `--reload-delay 2.0` feels slow | During rapid development | Reduce to `--reload-delay 0.5` (but may cause double-restarts) |

---

# 7. API Request Logging

## What We Have Now

```python
# backend/main.py (after fix)
@app.middleware("http")
async def log_requests(request: Request, call_next):
    skip_extensions = (".js", ".css", ".png", ".ico", ".svg",
                       ".woff", ".woff2", ".map", ".jpg", ".jpeg")
    skip_prefixes = ("/api/jobs", "/api/sync")
    path = request.url.path

    # Skip logging entirely for static assets and polling
    if path.endswith(skip_extensions) or any(path.startswith(p) for p in skip_prefixes):
        return await call_next(request)

    start_time = time.time()
    response = await call_next(request)
    process_time = (time.time() - start_time) * 1000

    # Only log if slow (>50ms) or error
    if process_time > 50 or response.status_code >= 400:
        print(f"[API] {request.method} {path} → {response.status_code} ({process_time:.0f}ms)")
    return response
```

## Why Logging Exists

Every API call is logged for debugging. Without logging, when something fails in production you have no trace of what happened.

## How It Was a Problem

```
BEFORE (logging everything):

When user opens /dashboard:
  Browser makes ~50 requests:
    GET /_next/static/chunks/main.js     → print() called
    GET /_next/static/chunks/webpack.js  → print() called
    GET /favicon.ico                     → print() called
    GET /api/dashboard/kpis              → print() called
    GET /api/dashboard/charts            → print() called
    GET /api/jobs/status                 → print() called  (polling every 5s)
    ... 44 more                          → print() called x44

  print() in Python:
    → acquires stdout lock
    → writes to buffer
    → flushes to terminal
    → releases lock

  50 prints × 100 requests/second = 5000 stdout flushes/second
  Each flush is a SYSTEM CALL (expensive)
  → CPU stuck in kernel space doing I/O
  → Other requests queue up
  → VISIBLE LAG on every page
```

## How We Fixed It

- Skip ALL static file requests (no logging for `.js`, `.css`, etc.)
- Skip high-frequency polling endpoints (`/api/jobs`, `/api/sync`)
- Only log when request is SLOW (>50ms) or has an ERROR (status ≥ 400)

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Can't debug fast requests | Sub-50ms requests are silent | Temporarily lower threshold: `if process_time > 10` |
| Missing logs for successful fast requests | By design | Add `DEBUG=true` env var that enables full logging when needed |
| `/api/sync` errors go unlogged | It's in skip_prefixes | Special case: `if response.status_code >= 400: log it anyway` |

---

# 8. Google Fonts Loading

## What We Have Now

```css
/* frontend/src/app/globals.css (after fix) */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
```

## Why External Fonts Were Used

Google Fonts provides professional typography (Inter) without hosting font files yourself. The `@import` in CSS causes the browser to download font files from Google's CDN.

## How It Was a Problem

```
BEFORE (13 font weight requests):
@import url('...Inter:wght@300;400;500;600;700;800;900
              &family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900...')

Browser must download:
  Inter 300 (Light)           → 1 HTTP request + download
  Inter 400 (Regular)         → 1 HTTP request + download
  Inter 500 (Medium)          → 1 HTTP request + download
  Inter 600 (SemiBold)        → 1 HTTP request + download
  Inter 700 (Bold)            → 1 HTTP request + download
  Inter 800 (ExtraBold)       → 1 HTTP request + download  ← rarely used
  Inter 900 (Black)           → 1 HTTP request + download  ← never used
  Plus Jakarta Sans 400       → 1 HTTP request + download  ← redundant
  Plus Jakarta Sans 500       → 1 HTTP request + download  ← redundant
  Plus Jakarta Sans 600       → 1 HTTP request + download  ← redundant
  Plus Jakarta Sans 700       → 1 HTTP request + download  ← redundant
  Plus Jakarta Sans 800       → 1 HTTP request + download  ← never used
  Plus Jakarta Sans 900       → 1 HTTP request + download  ← never used
  ──────────────────────────────────────────────────────
  TOTAL: 13 font files = 13 parallel HTTP requests on EVERY page load

  Each font file: ~15-50KB
  Total font data: ~300KB downloaded before page renders text
  → Invisible text for 1-3 seconds (FOIT: Flash of Invisible Text)
  → 13 DNS lookups + TCP handshakes to fonts.googleapis.com
  → Blocks page render
```

## How We Fixed It

```css
/* Only 4 weights, only Inter */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

/* Removed:
   - Inter 300 (Light) - never used in ERP
   - Inter 800, 900 (ExtraBold, Black) - never used in ERP
   - Entire Plus Jakarta Sans family (redundant, same visual result)
*/
```

**Result**: 4 requests instead of 13. ~70% less font data. Text appears instantly.

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Some text looks thinner | Was using weight 300 somewhere | Search codebase: `grep -r "font-light\|font-thin" frontend/src/` and change to `font-normal` |
| Plus Jakarta Sans missing | Some component explicitly used it | Search: `grep -r "Jakarta" frontend/src/` and change font |
| Still slow on poor connection | Google Fonts is external CDN | **Best fix**: Self-host fonts using `next/font` |

```typescript
// BEST PRACTICE: Self-host with next/font (no external requests at all)
// frontend/src/app/layout.tsx
import { Inter } from 'next/font/google'
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
export default function RootLayout({ children }) {
  return <html className={inter.className}>{children}</html>
}
// This downloads fonts at BUILD TIME, serves from your own server
// Zero external DNS requests at runtime
```

---

# 9. JWT Authentication & FSM_DEV_MODE

## What We Have Now

```python
# backend/routers/deps.py
def get_current_user(token: str = Depends(oauth2_scheme), db = Depends(get_master_db)):
    # 🚨 CRITICAL SECURITY RISK STILL IN CODE:
    if settings.FSM_DEV_MODE == "1":
        # Returns fake admin user — NO TOKEN NEEDED
        return MockUser(id="dev-user", tenant_id="default", role="admin")

    # Normal path: decode and validate JWT
    try:
        payload = jwt.decode(token, settings.FSM_SECRET_KEY, algorithms=["HS256"])
        user_id = payload.get("sub")
        tenant_id = payload.get("tenant_id")
        if not user_id:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise credentials_exception
    return user
```

## Why JWT Was Chosen

JWT (JSON Web Token) is stateless — the server doesn't need to store sessions in a database. The token contains all user info (user_id, tenant_id, role) and is cryptographically signed. Any server can validate it without a DB query.

## How FSM_DEV_MODE Is a Critical Problem

```
IF FSM_DEV_MODE=1 (currently set in backend/.env):

Anyone who can reach port 8001 can:
  curl http://localhost:8001/api/sales/invoices
  → Returns ALL invoices (no auth header needed)

  curl -X DELETE http://localhost:8001/api/customers/123
  → Deletes customer (no auth header needed)

  curl -X POST http://localhost:8001/api/settings/backup
  → Triggers system backup (no auth header needed)

If Cloudflare tunnel is running:
  Anyone on the internet at https://vyavastha.space/api/...
  → Has FULL ADMIN ACCESS to your entire ERP system
  → Can read all invoices, delete all data, export everything
  → This is a CATASTROPHIC security breach
```

## How to Fix RIGHT NOW

```bash
# Step 1: Edit backend/.env
FSM_DEV_MODE=0    # Change from 1 to 0

# Step 2: Restart backend
# Close dev.bat window, reopen it

# Step 3: Add crash-on-insecure-startup to main.py
```

```python
# backend/main.py — add BEFORE app = FastAPI(...)
import sys
if os.environ.get("FSM_PRODUCTION") == "true" and os.environ.get("FSM_DEV_MODE") == "1":
    print("FATAL: Cannot run FSM_DEV_MODE=1 in production!")
    sys.exit(1)
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Login suddenly doesn't work | JWT secret key wrong or missing | Check `FSM_SECRET_KEY` in `.env` matches what it was before |
| Token expiry too short | JWT expires in 8h, users get logged out | Change `ACCESS_TOKEN_EXPIRE_MINUTES=480` to `1440` (24h) |
| 2FA code fails | TOTP clock drift | Ensure server time is synced: `w32tm /resync` on Windows |
| Frontend shows "Unauthorized" on all pages | `NEXTAUTH_SECRET` mismatch | Ensure frontend `.env.local` `NEXTAUTH_SECRET` matches |

---

# 10. PDF Generation (ReportLab)

## What We Have Now

```
API: GET /api/sales/invoices/{id}/pdf
  ↓
invoice_service.generate_pdf(db, invoice_id)
  ↓
print_engine/registry.py → selects template
  ↓
base_engine.py: build PDF synchronously using ReportLab
  ↓
Returns PDF bytes as HTTP response
```

## Why ReportLab Was Chosen

| Alternative | Problem | Why Rejected |
|-------------|---------|--------------|
| Puppeteer/Playwright | Needs Chrome browser on server, 500MB+ RAM | Too heavy for self-hosted |
| WeasyPrint | CSS-based, but complex GST table layout hard to control | Layout control insufficient |
| wkhtmltopdf | Unmaintained, Qt dependency | Security issues |
| **ReportLab** ← Us | Pure Python, precise layout control, no browser | ✅ Chosen |

## How PDF Generation Is a Problem

```
Problem 1: SYNCHRONOUS — blocks the request thread
  When user clicks "Download PDF":
  → HTTP request received by Uvicorn
  → Uvicorn assigns it to the ONE worker thread
  → generate_pdf() runs (takes 1-3 seconds)
  → During those 1-3 seconds: NO other request can be processed
  → All other users see their requests hang

Problem 2: CONCURRENT PDF REQUESTS crash each other
  User A: requests INV-001 PDF
  User B: requests INV-002 PDF simultaneously
  Both call ReportLab at the same time
  ReportLab has global state → data corruption → corrupted PDFs

Problem 3: Large invoices (100+ line items) can take 8-15 seconds
  PDF generation blocks for 15 seconds
  Uvicorn's default request timeout = 30 seconds
  If PDF takes >30 seconds → 504 Gateway Timeout to user
```

## How to Fix

```python
# Fix 1: Async PDF generation with semaphore lock (minimal fix)
import asyncio
_pdf_lock = asyncio.Semaphore(2)  # Max 2 PDFs at once

@router.get("/{invoice_id}/pdf")
async def get_pdf(invoice_id: str, ...):
    async with _pdf_lock:
        # Run in thread pool so it doesn't block event loop
        pdf_bytes = await asyncio.to_thread(generate_pdf_sync, invoice_id)
    return Response(content=pdf_bytes, media_type="application/pdf")

# Fix 2 (better): Background job with polling
@router.post("/{invoice_id}/pdf/generate")
async def generate_pdf_job(invoice_id: str, background_tasks: BackgroundTasks):
    job_id = str(uuid.uuid4())
    background_tasks.add_task(generate_and_store_pdf, invoice_id, job_id)
    return {"job_id": job_id, "status": "processing"}

@router.get("/pdf/status/{job_id}")
async def get_pdf_status(job_id: str):
    # Check if PDF is ready in _archive/pdfs/{job_id}.pdf
    pdf_path = f"_archive/pdfs/{job_id}.pdf"
    if os.path.exists(pdf_path):
        return {"status": "ready", "download_url": f"/api/pdf/download/{job_id}"}
    return {"status": "processing"}
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Semaphore = only 2 concurrent PDFs | Third request waits | Add job queue or increase to `Semaphore(5)` |
| Background PDF generation — file storage | PDFs accumulate in `_archive/pdfs/` | Add cleanup: delete PDFs older than 24h |
| `asyncio.to_thread` not available | Python < 3.9 | Use `loop.run_in_executor(None, generate_pdf_sync, invoice_id)` |

---

# 11. GST Tax Engine

## What We Have Now

```python
# backend/services/tax_engine.py

def calculate_gst(amount, discount, tax_rate, supplier_state, customer_state, cess_rate=0):
    taxable_value = amount - discount

    if supplier_state == customer_state:
        # INTRASTATE → CGST + SGST (split equally)
        cgst = taxable_value * (tax_rate / 2) / 100
        sgst = cgst
        igst = 0
    else:
        # INTERSTATE → IGST (full rate)
        igst = taxable_value * tax_rate / 100
        cgst = sgst = 0

    cess = taxable_value * cess_rate / 100
    return { cgst, sgst, igst, cess, total_tax, grand_total }
```

## Why This Approach

Indian GST law mandates:
- Same state (supplier_state == customer_state): Split tax into CGST (state) + SGST (central) 50/50
- Different state: Single IGST (integrated) at full rate
- Special goods: Additional CESS on top

## How It Is a Problem

```
Problem 1: Hardcoded GSTIN in gst.py router
  return {"gstin": "03BWEPK7105B1Z7", "name": "Jogi Communications"}
  Every business using this ERP gets wrong GSTIN on their tax reports
  → LEGAL COMPLIANCE ISSUE

Problem 2: No rounding rules applied
  GST rules specify: round each tax component to 2 decimal places
  Then round grand total using banker's rounding (round half to even)
  Current code: simple round() which uses standard rounding
  → Minor discrepancy on tax invoices (can fail GST portal validation)

Problem 3: Composition scheme not handled
  Businesses under GST Composition Scheme pay flat 1%/5% instead of CGST/SGST
  Current engine doesn't check: is this business under composition scheme?

Problem 4: Reverse Charge Mechanism (RCM) not implemented
  For certain services (e.g., legal services, GTA), buyer pays GST instead of seller
  Not handled in current engine
```

## How to Fix

```python
# Fix 1: Get GSTIN from database
settings = db.query(SystemSettings).filter_by(tenant_id=current_user.tenant_id).first()
gstin = settings.gstin  # From actual company settings

# Fix 2: Proper GST rounding
import decimal
def round_gst(value: float) -> float:
    return float(decimal.Decimal(str(value)).quantize(
        decimal.Decimal('0.01'),
        rounding=decimal.ROUND_HALF_UP
    ))

# Fix 3: Check composition scheme
if settings.gst_composition_scheme:
    composition_rate = settings.composition_rate  # 1% or 5%
    tax = taxable_value * composition_rate / 100
    return {"composition_tax": round_gst(tax), "cgst": 0, "sgst": 0, "igst": 0}
```

## New Problems That May Arise After Fix

- Changing rounding method may cause ₹0.01 differences on old invoices → Add a note in the UI
- Composition scheme: invoices look different (no CGST/SGST breakdown) → Separate invoice template needed

---

# 12. In-Memory Rate Limiter

## What We Have Now

```python
# backend/domains/auth/routers/auth_v1.py
_LOGIN_ATTEMPTS = {}   # { "ip_address": {"count": 3, "last_attempt": timestamp} }

def check_rate_limit(client_ip: str):
    attempts = _LOGIN_ATTEMPTS.get(client_ip, {"count": 0, "last_attempt": 0})
    if time.time() - attempts["last_attempt"] > 900:  # 15 min reset
        attempts = {"count": 0, "last_attempt": time.time()}
    if attempts["count"] >= 5:
        raise HTTPException(429, "Too many login attempts")
    _LOGIN_ATTEMPTS[client_ip] = {"count": attempts["count"] + 1, "last_attempt": time.time()}
```

## Why Rate Limiting Exists

Prevents brute-force attacks: an attacker trying 1000 passwords/second to guess admin login. Rate limiting stops them after 5 attempts per IP.

## How It Is a Problem

```
Problem 1: In-memory dict = per-process
  If 2 Uvicorn workers are running:
    Worker 1: records 3 failed attempts from attacker IP
    Worker 2: has empty dict, shows 0 attempts from attacker
  Attacker alternates between workers → effectively bypasses rate limit

Problem 2: Restarts clear all rate limit data
  Attacker fails 4 times → restarts the server (e.g. by crashing it)
  → _LOGIN_ATTEMPTS = {} reset to empty
  → Attacker gets fresh 5 attempts again

Problem 3: Memory leak
  _LOGIN_ATTEMPTS grows forever (one entry per unique IP seen)
  Never cleaned up if last_attempt check isn't perfect
  After months: thousands of stale entries in memory

Problem 4: Bypass via IP rotation
  Attacker uses VPN/proxy to rotate IPs every 5 attempts
  Rate limiter per-IP = easily bypassed
```

## How to Fix

```python
# Fix 1: Use Redis for shared rate limit state (survives restarts, multi-worker)
import redis
r = redis.from_url("redis://localhost:6379/0")

def check_rate_limit(client_ip: str):
    key = f"login_attempts:{client_ip}"
    attempts = r.get(key)
    if attempts and int(attempts) >= 5:
        ttl = r.ttl(key)
        raise HTTPException(429, f"Too many attempts. Try again in {ttl} seconds")
    r.incr(key)
    r.expire(key, 900)  # Auto-expire after 15 minutes

# Fix 2: Also rate limit by username (not just IP)
def check_rate_limit(client_ip: str, username: str):
    for key in [f"login_ip:{client_ip}", f"login_user:{username}"]:
        if int(r.get(key) or 0) >= 5:
            raise HTTPException(429, "Too many login attempts")
        r.incr(key)
        r.expire(key, 900)
```

## New Problems That May Arise After Fix

- Redis is now a required dependency — must be installed and running
- If Redis is down → rate limiting fails open (no protection) or fails closed (all logins blocked)
- Add fallback: if Redis unavailable, use in-memory dict (partial protection better than none)

---

# 13. Tenant Engine Cache

## What We Have Now

```python
# backend/database.py
_tenant_engines = {}          # { safe_tenant_id: engine }
_tenant_sessions = {}         # { safe_tenant_id: sessionmaker }
_tenant_last_accessed = {}    # { safe_tenant_id: timestamp }

MAX_CACHED_TENANTS = 100
CACHE_TTL_SECONDS = 3600      # 1 hour

def _cleanup_tenant_cache():
    now = time.time()
    expired = [t for t, ts in _tenant_last_accessed.items() if now - ts > CACHE_TTL_SECONDS]
    for t in expired:
        _tenant_engines.pop(t, None)
        _tenant_sessions.pop(t, None)
        _tenant_last_accessed.pop(t, None)
    # If still >100, remove oldest half
    if len(_tenant_engines) > MAX_CACHED_TENANTS:
        oldest = sorted(_tenant_last_accessed.items(), key=lambda x: x[1])
        for t, _ in oldest[:MAX_CACHED_TENANTS // 2]:
            _tenant_engines.pop(t, None)
```

## Why This Cache Exists

Creating a new SQLAlchemy engine is expensive (~200ms). If every API request created a new engine, performance would be terrible. The cache keeps engines alive so they're reused across requests.

## How It Is a Problem

```
Problem: _cleanup_tenant_cache() is called on EVERY request

# Called here:
def get_tenant_engine(tenant_id: str):
    safe_tenant_id = sanitize(tenant_id)
    _cleanup_tenant_cache()   ← ON EVERY REQUEST
    ...

With 100 requests/second:
  _cleanup_tenant_cache() iterates over _tenant_last_accessed dict 100 times/second
  If 50 tenants are cached: 50 iterations × 100/sec = 5000 iterations/second
  In Python (GIL): this holds the lock briefly on every call
  → Unnecessary CPU work on every single API request
```

## How to Fix

```python
# Fix: Only cleanup when approaching the limit
def get_tenant_engine(tenant_id: str):
    safe_tenant_id = sanitize(tenant_id)

    # Only cleanup when 90% full (not on every request)
    if len(_tenant_engines) >= MAX_CACHED_TENANTS * 0.9:
        _cleanup_tenant_cache()

    if safe_tenant_id in _tenant_engines:
        _tenant_last_accessed[safe_tenant_id] = time.time()
        return _tenant_engines[safe_tenant_id]
    # ... create new engine
```

## New Problems That May Arise After Fix

- If cleanup only runs at 90% capacity, cache may hold stale connections longer
- Already mitigated by `pool_pre_ping=True` which tests connection before use

---

# 14. Frontend State Management

## What We Have Now

```
State Management Stack:
├── TanStack Query v5    ← Server state (API data, caching, loading states)
├── Zustand v5           ← Client state (UI state, user preferences)
├── React Hook Form v7   ← Form state (input values, validation)
└── React useState       ← Local component state
```

## Why This Stack

| Library | What it manages | Why chosen |
|---------|----------------|-----------|
| TanStack Query | API data | Automatic caching, background refetch, loading/error states built-in |
| Zustand | Global UI state | Simple, no boilerplate (vs Redux), tiny bundle |
| React Hook Form | Form inputs | Uncontrolled inputs = no re-render on every keystroke |

## How It Is a Problem

```
Problem 1: Inconsistent usage
  Some pages use TanStack Query correctly
  Some pages use raw useEffect + useState + fetch
  Some pages use Axios directly without going through client.ts
  → No AES encryption on those direct calls
  → No caching → unnecessary re-fetching

Problem 2: No optimistic updates
  User submits invoice → waits 2-3 seconds for response
  Then UI updates
  Should: update UI instantly (optimistic), rollback if fails

Problem 3: No error boundaries per page
  One crashed component = blank white page
  Error state propagates up to root

Problem 4: Form state not persisted
  User fills 50-item invoice form
  Accidentally navigates away → ALL DATA LOST
  No draft save mechanism
```

## How to Fix

```tsx
// Fix 1: Standardize ALL data fetching to TanStack Query
// Remove all raw fetch/useEffect patterns

// Fix 2: Add optimistic updates
const { mutate } = useMutation({
  mutationFn: api.createInvoice,
  onMutate: async (newInvoice) => {
    await queryClient.cancelQueries(['invoices'])
    const previous = queryClient.getQueryData(['invoices'])
    queryClient.setQueryData(['invoices'], old => [...old, newInvoice])  // Instant UI update
    return { previous }
  },
  onError: (err, newInvoice, context) => {
    queryClient.setQueryData(['invoices'], context.previous)  // Rollback on error
  },
})

// Fix 3: Auto-save form to localStorage
const { register, watch } = useForm()
const formValues = watch()
useEffect(() => {
  localStorage.setItem('invoice_draft', JSON.stringify(formValues))
}, [formValues])
```

---

# 15. Missing Database Indexes

## What We Have Now

```python
# Current models — NO indexes defined:
class Invoice(TenantBase):
    __tablename__ = "invoices"
    id = Column(String, primary_key=True)
    customer_id = Column(String, ForeignKey("customers.id"))  # No index
    invoice_date = Column(Date)                               # No index
    status = Column(String)                                   # No index
    tenant_id = Column(String)                                # No index
```

## Why Indexes Matter

Without an index, a query like "get all invoices for customer X" must scan EVERY row in the invoices table. With 10,000 invoices this is 10,000 row reads. With an index, it's 1 lookup + only matching rows read.

```
WITHOUT INDEX: SELECT * FROM invoices WHERE customer_id = 'C001'
  → Full table scan: reads all 10,000 rows
  → Time: 200-500ms

WITH INDEX: Same query
  → Index lookup: finds matching rows in B-tree
  → Time: 2-5ms (100x faster)
```

## How Missing Indexes Are a Problem

```
Dashboard page loads:
  GET /api/dashboard/kpis
  → SELECT SUM(total) FROM invoices WHERE status='submitted' AND invoice_date >= '2024-01-01'
  → Full table scan on invoices (10,000 rows)
  → Full table scan on purchase_orders (5,000 rows)
  → Full table scan on payments (3,000 rows)
  → JOIN across multiple unindexed tables

  Total dashboard load time: 3-8 seconds
  → Users see blank dashboard for 3-8 seconds
  → Appears as "app hanging"
```

## How to Fix

```python
# Add indexes to ALL frequently-queried columns:
from sqlalchemy import Index

class Invoice(TenantBase):
    __tablename__ = "invoices"
    id = Column(String, primary_key=True)
    customer_id = Column(String, ForeignKey("customers.id"))
    invoice_date = Column(Date)
    status = Column(String)

    __table_args__ = (
        Index('ix_invoice_customer_id', 'customer_id'),
        Index('ix_invoice_date', 'invoice_date'),
        Index('ix_invoice_status', 'status'),
        # Composite index for "get invoices by customer in date range"
        Index('ix_invoice_customer_date', 'customer_id', 'invoice_date'),
    )

# Run in PostgreSQL to add indexes to existing tables:
# CREATE INDEX CONCURRENTLY ix_invoice_customer_id ON invoices(customer_id);
# (CONCURRENTLY = no table lock, safe on live production)
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| INSERT becomes slightly slower | Every INSERT must also update indexes | Acceptable — reads are 100x more common than writes |
| Index storage space | Each index takes disk space (~10-30% of table size) | Acceptable — disk is cheap |
| Wrong index choice | PostgreSQL may not use your index (small tables) | Use `EXPLAIN ANALYZE query` to verify index is used |

---

# 16. No Migration System (No Alembic)

## What We Have Now

```
backend/scripts/
├── migrate_sqlite.py       ← Manual schema migration script
├── force_migration.py      ← Another manual migration
├── update_db.py            ← Yet another manual migration
└── verify_phase1-10.py     ← Manual verification scripts
```

## Why No Alembic (Currently)

Alembic was not set up initially. The app started small and used manual scripts. As it grew, more scripts were added ad-hoc.

## How It Is a Problem

```
Problem 1: NO ROLLBACK
  You run migrate_sqlite.py, it adds a column
  The column was named wrong → you can't roll back
  Must manually write a REVERSE migration script
  High risk of data loss

Problem 2: NO VERSION TRACKING
  Which migration has run on which environment?
  Dev machine: ran 12 migration scripts
  Production: ran only 9 (forgot to run 3 of them)
  → Production has different schema than Dev
  → App crashes in production because column doesn't exist

Problem 3: UNSAFE ALTER TABLE
  Manual scripts often use:
    ALTER TABLE invoices ADD COLUMN new_field VARCHAR
  If run twice → "column already exists" ERROR
  No idempotency checks

Problem 4: Dependent on correct run ORDER
  migrate_001.py must run before migrate_002.py
  No system enforces this
  If run out of order → foreign key constraint violations
```

## How to Fix (Step by Step)

```bash
# Step 1: Install Alembic
pip install alembic

# Step 2: Initialize in backend/
cd backend
alembic init migrations

# Step 3: Edit migrations/env.py
from database import MasterEngine
from models.core import MasterBase
# Import ALL your models so Alembic can detect schema
from domains.sales.models import *
from domains.inventory.models import *
# ...

target_metadata = MasterBase.metadata

# Step 4: Create first migration (detects current schema)
alembic revision --autogenerate -m "initial_schema"

# Step 5: Daily usage:
alembic revision --autogenerate -m "add_payment_status_to_invoices"
alembic upgrade head      # Apply all pending migrations
alembic downgrade -1      # Rollback one migration
alembic history           # See all migration history
alembic current           # See what version the DB is at
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Auto-generated migration detects false changes | SQLAlchemy metadata vs actual DB mismatch | Review each migration file before running |
| Multi-tenant: migration only runs on master schema | `alembic upgrade head` only touches public schema | Need custom Alembic env.py that runs migrations on all tenant schemas |
| Migration file conflicts | Two developers create migration at same time | Use Alembic's branching + merging: `alembic merge heads` |

---

# 17. Hardcoded Secrets

## What We Have Now (Current Risks)

```python
# backend/services/license_service.py
HMAC_SECRET = "VYAVASTHA_ENTERPRISE_SECRET_KEY_LICENSE_2026"  # ← IN SOURCE CODE

# backend/core/config.py
FSM_SECRET_KEY: str = 'fsm-dev-only-key-do-not-use-in-production'  # ← IN SOURCE CODE

# authelia/users_database.yml
password: "$argon2id$v=19$m=65536..."  # admin123 hashed  ← IN SOURCE CODE

# cloudflare/tunnel_token.txt
6026ab34-b9c3-4852-a53f-97331452352a  # ← IN SOURCE CODE (GIT HISTORY)

# backend/routers/gst.py
gstin = "03BWEPK7105B1Z7"  # ← WRONG COMPANY DATA IN SOURCE CODE
```

## Why Secrets End Up in Code

Convenience. During development it's easier to hardcode than manage env files. Developers forget to remove them. No automated secret scanning is set up.

## How It Is a Problem

```
Risk 1: License key forgery
  Anyone who reads license_service.py can generate valid license keys for your app
  → Your entire licensing revenue stream is compromised

Risk 2: JWT token forgery
  Default key 'fsm-dev-only-key-do-not-use-in-production' is public knowledge
  Anyone can craft a valid JWT with any tenant_id/role they want
  → Full admin access to any tenant's data

Risk 3: Cloudflare tunnel takeover
  Committed token allows anyone to:
  - Disconnect your tunnel
  - See your tunnel's traffic routes
  Rotate immediately at dash.cloudflare.com → Zero Trust → Tunnels

Risk 4: Git history remembers EVERYTHING
  Even if you delete the file and commit again:
  git log --all -S "VYAVASTHA_ENTERPRISE" → still visible in history
  Must use git filter-branch or BFG Repo Cleaner to truly remove
```

## How to Fix (All Steps)

```bash
# Step 1: Update backend/.env
FSM_SECRET_KEY=<generate with: python -c "import secrets; print(secrets.token_hex(32))">
LICENSE_HMAC_SECRET=<generate with: python -c "import secrets; print(secrets.token_hex(32))">
FSM_DEV_MODE=0

# Step 2: Update code to use env vars
# services/license_service.py
import os
HMAC_SECRET = os.environ["LICENSE_HMAC_SECRET"]  # Will crash if not set

# core/config.py
class Settings(BaseSettings):
    FSM_SECRET_KEY: str  # No default — REQUIRED

# Step 3: Add .env to .gitignore (if not already)
echo "backend/.env" >> .gitignore
echo "frontend/.env.local" >> .gitignore

# Step 4: Remove secrets from git history
pip install git-filter-repo
git filter-repo --path backend/.env --invert-paths
git filter-repo --path cloudflare/tunnel_token.txt --invert-paths
git push --force   # ← WARNING: Force-pushes rewrite history

# Step 5: Rotate the Cloudflare tunnel token
# Go to: dash.cloudflare.com → Zero Trust → Tunnels → your tunnel → Configure → Rotate token
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| App won't start without `.env` | Required env vars now mandatory | Create `.env.example` as template, document in README |
| Old JWT tokens break | Changing `FSM_SECRET_KEY` invalidates all existing tokens | All users will be logged out once. Communicate this. |
| Team members don't have new `.env` | `.env` not in git anymore | Share via secure channel (password manager, not Slack/email) |

---

# 18. No CI/CD Pipeline

## What We Have Now

```
.github/workflows/   ← EMPTY DIRECTORY (no automation)

Current process to deploy:
  1. Developer makes change on local machine
  2. Developer tests manually (maybe)
  3. Developer does git push
  4. Production is NOT automatically updated
  5. Someone manually SSH's into server and pulls latest code
  6. Manually restarts services
```

## How It Is a Problem

```
No TypeScript check:
  Developer introduces a type error in InvoiceForm.tsx
  → Passes "any" where Invoice is expected
  → Compiles fine in dev
  → Crashes at runtime when user clicks "Submit"
  → User loses their entire invoice

No Python tests:
  Developer changes tax calculation formula
  → IGST now calculated on discounted price (correct)
  → But forgot CGST/SGST still uses old formula
  → Produces inconsistent tax invoices
  → GST portal rejects filing
  → Company gets penalty notice

No deployment automation:
  Manual deployments at random times
  → Deployed broken code at 2pm when all users are active
  → Should deploy at off-peak hours automatically
```

## How to Fix

```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  # JOB 1: Frontend checks
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd frontend && npm ci
      - run: cd frontend && npx tsc --noEmit          # TypeScript check
      - run: cd frontend && npx eslint src/           # Lint check
      - run: cd frontend && npx vitest run            # Unit tests

  # JOB 2: Backend checks
  backend:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env: { POSTGRES_PASSWORD: test, POSTGRES_DB: vyavastha_test }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.11' }
      - run: cd backend && pip install -r requirements.txt
      - run: cd backend && python -m pytest tests/ -v  # Run all tests
      - run: cd backend && python scripts/verify_phase1.py

  # JOB 3: Deploy (only on main branch, only if all tests pass)
  deploy:
    needs: [frontend, backend]   # Both must pass
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to production
        run: |
          # Pull latest on server, restart services
          ssh deploy@your-server "cd /app && git pull && systemctl restart vyavastha"
```

---

# 19. InvoiceForm.tsx — 1065 Line Monster

## What We Have Now

```
frontend/src/app/(admin)/invoices/InvoiceForm.tsx
  → 1065 lines
  → Single React component
  → Handles: customer selection, date, invoice type, 50 line items,
             tax calculation, transport details, e-way bill, submit, print
```

## Why It Grew This Large

Features were added incrementally. Each new field (e-way bill, vehicle number, transport charges) was added to the same file because "it's already there." No refactoring was done.

## How It Is a Problem

```
Problem 1: Any change risks breaking everything
  Changing the tax calculation UI (5 lines) requires:
  → Open 1065-line file
  → Find the right section
  → Make change
  → Accidentally affect nearby code
  → Test the ENTIRE form (50+ fields)
  → High chance of regression

Problem 2: Cannot reuse on Quotation page
  Quotation form is 90% identical to Invoice form
  But because it's all in one giant component:
  → Must duplicate 1065 lines as QuotationForm.tsx
  → Now maintaining 2 files with same logic
  → Bug fixed in InvoiceForm.tsx must be manually fixed in QuotationForm.tsx

Problem 3: React renders the ENTIRE form on any state change
  User types in item quantity (field 23)
  → React re-renders ALL 1065 lines
  → SmartDataTable re-renders all 50 rows
  → Tax summary re-calculates
  → User notices 100-200ms lag on every keypress
  → Form feels sluggish

Problem 4: Impossible to unit test
  You can't test "does the CGST calculation work" without
  mounting the entire 1065-line form with all its dependencies
```

## How to Fix

```
Split into these sub-components:

frontend/src/components/invoice/
├── InvoiceForm.tsx          ← Orchestrator (50 lines max)
├── CustomerSelector.tsx     ← Customer search + details
├── InvoiceMetadata.tsx      ← Date, invoice type, reference number
├── LineItemsTable.tsx       ← The items grid
├── TransportDetails.tsx     ← Vehicle, e-way bill fields
├── TaxSummary.tsx           ← CGST/SGST/IGST breakdown
├── InvoiceActions.tsx       ← Save/Submit/Print buttons
└── hooks/
    ├── useInvoiceCalculation.ts  ← Tax + total calculation logic
    └── useInvoiceDraft.ts        ← Auto-save draft to localStorage
```

```tsx
// New InvoiceForm.tsx (50 lines instead of 1065):
export default function InvoiceForm({ invoiceId }: { invoiceId?: string }) {
  const { data: invoice } = useInvoiceDraft(invoiceId)
  const { totals } = useInvoiceCalculation(invoice)

  return (
    <form>
      <CustomerSelector />           // 120 lines in own file
      <InvoiceMetadata />            // 80 lines in own file
      <LineItemsTable />             // 200 lines in own file
      <TransportDetails />           // 60 lines in own file
      <TaxSummary totals={totals} /> // 80 lines in own file
      <InvoiceActions />             // 40 lines in own file
    </form>
  )
}
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Prop drilling | Sub-components need data from parent | Use React Context or Zustand store for invoice state |
| Form state split | Each component has own local state | Use one `useForm()` at top level, pass `register/watch/control` down |
| Testing more files | 7 files instead of 1 | Each file is now independently testable — this is actually better |

---

# 20. Mobile App — Capacitor WebView

## What We Have Now

```
frontend/android/   ← Generated Android project
capacitor.config.ts:
  appId: "com.vyavastha.erp"
  appName: "Vyavastha"
  webDir: "out"   ← Next.js static export
  server:
    url: "https://vyavastha.space"  ← Points to remote server
    cleartext: false
```

## Why Capacitor Was Chosen

| Alternative | Reason Not Chosen |
|-------------|-------------------|
| React Native | Full rewrite needed, separate codebase |
| Flutter | Entirely different language (Dart) |
| Expo | Limited native APIs |
| **Capacitor** ← Us | Wraps existing Next.js web app, minimal extra code |

## How It Is a Problem

```
Problem 1: Not truly offline-first
  app server.url = "https://vyavastha.space"
  → App is just a WebView pointing to your website
  → No internet = blank screen
  → Not a real mobile app experience

Problem 2: App store rejection risk
  Google Play policy: Apps that are "just a website in a WebView"
  without any native functionality may be rejected

Problem 3: Performance on mobile
  Loading the full Next.js web app (2MB+ JavaScript)
  in a WebView on a mid-range Android = 5-10 second startup
  Users uninstall

Problem 4: No push notifications
  Current setup: no Capacitor Push Notifications plugin installed
  Cannot notify employees of new job assignments

Problem 5: No offline data
  Employee opens app in the field (no signal)
  → Cannot view their job assignments
  → Cannot mark attendance
  → Cannot submit proof of work
```

## How to Fix

```typescript
// capacitor.config.ts — Fix 1: Use local bundle for offline
{
  appId: "com.vyavastha.erp",
  webDir: "out",  // Use local static export
  // REMOVE server.url for production (use local bundle)
  // Only keep server.url for development:
  server: process.env.NODE_ENV === 'development'
    ? { url: "http://192.168.1.40:3000" }  // Local dev server
    : undefined  // Production: use local bundle
}

// Fix 2: Add offline data with IndexedDB
// frontend/src/lib/offline-db.ts
import Dexie from 'dexie'
const db = new Dexie('VyavasthaOffline')
db.version(1).stores({
  invoices: 'id, customer_id, status, synced',
  attendance: 'id, employee_id, date, synced',
  sync_queue: '++id, action, data, created_at'
})

// Fix 3: Add push notifications
npm install @capacitor/push-notifications
// Then in Android MainActivity:
// Add PushNotificationsPlugin to registerPlugin()
```

## New Problems That May Arise After Fix

| Problem | Cause | Fix |
|---------|-------|-----|
| Local bundle is outdated | User hasn't updated app | Force app update check on launch (compare version) |
| IndexedDB sync conflicts | User makes changes offline AND server has new data | Implement last-write-wins or manual conflict resolution UI |
| Push notification delivery on Android | Doze mode kills background services | Use Firebase Cloud Messaging (FCM) properly |
| APK size too large | Next.js bundle is large | Use `next export` with `--output standalone` and tree-shaking |

---

## Summary — All Fixes Applied vs Still Needed

### ✅ Already Fixed (Done)
| Fix | File | Impact |
|-----|------|--------|
| DB connection pool reduced | `database.py` | -78% idle connections |
| Turbopack enabled | `package.json` | -70% RAM, 10x faster HMR |
| Uvicorn exclude lists | `dev.bat` | Eliminates watcher I/O spam |
| API logger optimized | `main.py` | -90% stdout flushes |
| Google Fonts reduced | `globals.css` | -70% font requests |
| Bundle tree-shaking | `next.config.ts` | Smaller JS bundles |

### 🔴 Critical — Fix Immediately
| Fix | File | Risk |
|-----|------|------|
| Set FSM_DEV_MODE=0 | `backend/.env` | Full public access to all data |
| Move license secret to env | `license_service.py` | License key forgery |
| Remove JWT default key | `core/config.py` | JWT token forgery |
| Rotate Cloudflare token | Cloudflare dashboard | Tunnel takeover |

### 🟡 Fix Soon (1–2 weeks)
| Fix | File | Impact |
|-----|------|--------|
| Fix ledger page routing | `frontend/src/app/` | Page renders without layout |
| Fix dark mode text | `quotations/new`, `gem/docs` | White-on-white text |
| Add `Optional` import | `print_engine/components.py` | Runtime crash on PDF |
| Add DB indexes | All domain model files | 100x faster queries |
| Add Redis rate limiting | Replace in-memory dict | Actual brute-force protection |

### 🟢 Fix Later (1–3 months)
| Fix | Impact |
|-----|--------|
| Set up Alembic | Safe schema migrations with rollback |
| Split InvoiceForm.tsx | Maintainable, reusable components |
| Add CI/CD pipeline | Catch bugs before production |
| Async PDF generation | Stop PDF from blocking all API requests |
| Self-host fonts with next/font | Zero external DNS on page load |
| Add virtual scrolling | Handle 10,000+ items without freeze |

---

*deep.md — Complete diagnosis of every system problem, why it exists, and exactly how to fix it.*


---

# 21. PDF Template Layout & Text Wrapping Fixes

## What We Have Now

`
Several Python scripts (fix_a5.py, fix_templates*.py) were used to patch
the ReportLab templates (e.g. tax_invoice.py, nexa_classic.py, vyavastha_template.py).
`

## Why the Scripts Were Run

The PDF templates generated errors or had formatting issues:
1. **Broken A5 pagesize**: A bad string replacement merged an import and broke syntax in Vyavastha quotation template.
2. **Empty Metadata Crash**: ReportLab crashed when metadata fields (like E-Way Bill) were missing. The string '-' or '' caused issues.
3. **Invisible Footer Text**: Text elements used light grey (HexColor('#E2E8F0')) rendering them nearly invisible.
4. **Hardcoded Labels**: Invoice templates forced the label 'Invoice No.' instead of adapting to context config.
5. **Address Overflow & Scaling**: Long addresses overflowed bounding boxes. If text couldn't fit on one page, the fallback autofit scaled down to 88%, which looked too small, instead of utilizing multiple pages effectively.

## How It Was a Problem

`
If a customer had a long address (50+ chars), the PDF layout would break.
If they omitted an E-Way bill, generating the PDF would result in a 500 Server Error due to ReportLab crashing on empty tags.
`

## How We Fixed It

The scripts patched the template files directly:
- **Empty strings**: Replaced with &nbsp; to satisfy ReportLab's paragraph parsing.
- **Colors**: Set text1 to #000000 (black) and text2 to #FF0000 (red).
- **Labels**: Changed hardcoded 'Invoice No.' to context.get('other', {}).get('doc_no_label', 'Invoice No.').
- **Address Wrapping**: Added logic to split addresses up to 4 lines based on commas and spaces.
- **Autofit Scale**: Set the fallback scale from 0.88 to 1.0.

## New Problems That May Arise After Fix

- If addresses exceed 4 lines even after splitting, they will be abruptly truncated.
- The red footer text might not suit all customers' branding preferences.


---

# 22. Quotation Templates & Custom Sections

## What We Have Now

```
API Request: GET /api/quotations/templates
      ↓
quotations/routers/quotation_templates.py
      ↓
Returns a list of `QuotationTemplate` models from the database.
```

The `QuotationTemplate` model contains:
- `name`, `salutation`, `subject`, `introduction`, `terms_conditions`
- `boq_items`: JSON list of Bill of Quantity items
- `extra_sections`: JSON list of Custom Sections (e.g., "Why Choose Us", "Benefits")

## Why Templates & Custom Sections Are Stored in Database

Unlike Print Templates (which define PDF *layout* in Python code), Quotation Templates define *content*. Storing them in the database allows the business user to:
1. Edit template text (Introduction, Terms & Conditions)
2. Add standard reusable marketing blocks ("Custom Sections") without code changes.
3. Have different templates for different scenarios (e.g., Standard vs Annual Maintenance Contract).

## How Custom Sections Are Rendered (Print Engine)

When generating a Quotation PDF (e.g., `vyavastha_template.py`):
1. The engine checks `context.get("extra_sections", [])`.
2. If present, it creates a flowable block for each section.
3. Uses ReportLab paragraphs (`Paragraph(content, style)`) to format the custom section content, wrapping text automatically.

## Database Seed

A script `load_templates.py` was created to seed the SQLite/Postgres database with standard templates and custom sections, allowing the user to preview and use them right away instead of having an empty database.
