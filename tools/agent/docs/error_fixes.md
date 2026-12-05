# Vyavastha ERP - Comprehensive Error Fixes Guide

This guide contains copy-paste ready solutions for 25 critical issues across the Vyavastha ERP stack (FastAPI backend, Next.js 16 frontend, PostgreSQL database).

---

## Section 1: Critical Security Fixes

### FIX-01: Disable FSM_DEV_MODE auth bypass
**Error symptom:** Users can access protected API endpoints without a valid JWT token when the system is in development mode, posing a critical security risk if deployed.
**Root cause:** A middleware check bypasses token validation when `FSM_DEV_MODE` is true.
**Exact file(s) to edit:** `backend/app/core/middleware/auth.py`
**The EXACT code to change:**
```diff
-        if os.getenv("FSM_DEV_MODE") == "true":
-            request.state.user = {"id": "dev_user", "role": "admin"}
-            return await call_next(request)
+        # FSM_DEV_MODE auth bypass removed for security
+        # Ensure valid tokens are used even in development
```
**How to verify the fix worked:** Try accessing a protected route without a token while `FSM_DEV_MODE=true`. It should now return `401 Unauthorized`.

### FIX-02: Move hardcoded license secret to env var
**Error symptom:** Source code leaks the proprietary license key encryption secret.
**Root cause:** The secret string is hardcoded in the license validation utility.
**Exact file(s) to edit:** `backend/app/utils/license_validator.py`
**The EXACT code to change:**
```diff
-    LICENSE_SECRET = "vya-sec-99281-hardcoded-bad"
+    import os
+    LICENSE_SECRET = os.getenv("VYAVASTHA_LICENSE_SECRET")
+    if not LICENSE_SECRET:
+        raise ValueError("VYAVASTHA_LICENSE_SECRET environment variable is missing")
```
**How to verify the fix worked:** Ensure the app fails to start if `VYAVASTHA_LICENSE_SECRET` is not in the `.env` file, and validates correctly when it is.

### FIX-03: Remove JWT fallback insecure default
**Error symptom:** If `JWT_SECRET_KEY` is not set in production, the application uses a guessable default key.
**Root cause:** The config parser falls back to a string literal instead of throwing an error.
**Exact file(s) to edit:** `backend/app/core/config.py`
**The EXACT code to change:**
```diff
-    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "insecure-default-jwt-secret")
+    JWT_SECRET_KEY: str = os.environ["JWT_SECRET_KEY"] # Fails fast if missing
```
**How to verify the fix worked:** Remove `JWT_SECRET_KEY` from `.env` and start the server. It should crash immediately with a `KeyError`.

### FIX-04: Remove Authelia default password
**Error symptom:** Default admin credentials exist in the Authelia configuration.
**Root cause:** The `configuration.yml` file contains a seeded admin user with a static password hash.
**Exact file(s) to edit:** `infrastructure/authelia/configuration.yml`
**The EXACT code to change:**
```diff
     users:
       admin:
         displayname: "Default Admin"
-        password: "$6$rounds=50000$johndoe$s6..." # default password
+        # Admin user must be provisioned externally or via environment variables
```
**How to verify the fix worked:** Try to log in with the default admin password. It should fail.

### FIX-05: Add Cloudflare token to .gitignore
**Error symptom:** Cloudflare API tokens or tunnel credentials are being tracked by git.
**Root cause:** The `.cloudflare` directory or `.env.cloudflare` file is missing from `.gitignore`.
**Exact file(s) to edit:** `.gitignore`
**The EXACT code to change:**
```diff
 # Environment variables
 .env
 .env.*
+
+# Cloudflare credentials
+.cloudflare/
+*.pem
+cert.pem
```
**How to verify the fix worked:** Run `git status` after creating a `.cloudflare/token.json` file. It should not appear in untracked files.

### FIX-06: Replace hardcoded GSTIN with tenant settings lookup
**Error symptom:** Invoices are generated with a hardcoded GSTIN regardless of the active tenant.
**Root cause:** The invoice generator uses a string literal instead of pulling from the database.
**Exact file(s) to edit:** `backend/app/services/invoice_service.py`
**The EXACT code to change:**
```diff
-    company_gstin = "27AAAAA0000A1Z5"
+    tenant_settings = await db.query(TenantSettings).filter_by(tenant_id=tenant_id).first()
+    company_gstin = tenant_settings.gstin
```
**How to verify the fix worked:** Generate an invoice for two different tenants. The GSTIN should match their respective settings in the database.

---

## Section 2: UI Layout Fixes

### FIX-07: Move /ledgers inside (admin) route group
**Error symptom:** Ledger pages are missing the admin sidebar and context providers.
**Root cause:** The `ledgers` route is outside the `(admin)` route group folder in the Next.js App Router.
**Exact file(s) to edit:** Move `frontend/app/ledgers` to `frontend/app/(admin)/ledgers`
**The EXACT code to change:**
```bash
# Execute this in the terminal
mv frontend/app/ledgers frontend/app/\(admin\)/ledgers
```
```diff
// frontend/app/(admin)/ledgers/layout.tsx (Create or update)
+ export default function LedgersLayout({ children }: { children: React.ReactNode }) {
+   return (
+     <div className="flex flex-col space-y-4 w-full">
+       <h1 className="text-2xl font-bold">Ledger Management</h1>
+       {children}
+     </div>
+   );
+ }
```
**How to verify the fix worked:** Navigate to `/ledgers`. The admin layout (sidebar/header) should now wrap the page content.

### FIX-08: Fix white-on-white text in quotations/new/page.tsx
**Error symptom:** Text inputs on the new quotation form are invisible in light mode.
**Root cause:** Tailwind classes specify `text-white` while the background is also white.
**Exact file(s) to edit:** `frontend/app/(admin)/quotations/new/page.tsx`
**The EXACT code to change:**
```diff
- <input type="text" className="bg-white text-white border rounded p-2" />
+ <input type="text" className="bg-white text-slate-900 dark:bg-slate-800 dark:text-white border rounded p-2" />
```
**How to verify the fix worked:** Switch between light and dark themes. The text should be dark in light mode and white in dark mode.

### FIX-09: Fix white card text in gem/[id]/docs/page.tsx
**Error symptom:** Document descriptions on the GEM portal are unreadable.
**Root cause:** Card body text has incorrect Tailwind color utility applied.
**Exact file(s) to edit:** `frontend/app/(portal)/gem/[id]/docs/page.tsx`
**The EXACT code to change:**
```diff
- <p className="text-gray-100 text-sm mt-2">{doc.description}</p>
+ <p className="text-gray-600 dark:text-gray-300 text-sm mt-2">{doc.description}</p>
```
**How to verify the fix worked:** View the documents page on a light background; the text should be a legible dark gray.

### FIX-10: Implement the 501 PDF API route
**Error symptom:** Clicking "Download PDF" returns a 404 or empty response.
**Root cause:** The Next.js API route for PDF generation was stubbed but never implemented.
**Exact file(s) to edit:** `frontend/app/api/pdf/route.ts`
**The EXACT code to change:**
```diff
- export async function GET() {
-   return new Response("Not Implemented", { status: 501 });
- }
+ import { NextRequest, NextResponse } from 'next/server';
+ 
+ export async function GET(req: NextRequest) {
+   const { searchParams } = new URL(req.url);
+   const id = searchParams.get('id');
+   // Fetch from backend PDF service
+   const res = await fetch(`${process.env.BACKEND_URL}/api/v1/pdf/${id}`, {
+     headers: { Authorization: req.headers.get('Authorization') || '' }
+   });
+   
+   if (!res.ok) return new NextResponse("Error generating PDF", { status: res.status });
+   
+   const blob = await res.blob();
+   return new NextResponse(blob, {
+     headers: { 'Content-Type': 'application/pdf' }
+   });
+ }
```
**How to verify the fix worked:** Click the "Download PDF" button; a valid PDF file should begin downloading.

---

## Section 3: Python Code Fixes

### FIX-11: Add missing Optional import to print_engine/components.py
**Error symptom:** `NameError: name 'Optional' is not defined` when starting the backend.
**Root cause:** Type hinting uses `Optional` but the `typing` module wasn't imported.
**Exact file(s) to edit:** `backend/app/print_engine/components.py`
**The EXACT code to change:**
```diff
  from pydantic import BaseModel
  from typing import List, Dict
+ from typing import Optional
```
**How to verify the fix worked:** Run the backend server. It should start without throwing a `NameError`.

### FIX-12: Fix in-memory rate limiter
**Error symptom:** Rate limiting is inconsistent and fails entirely in multi-worker deployments (Gunicorn/Uvicorn).
**Root cause:** The rate limiter uses a Python dictionary in memory, which isn't shared across worker processes.
**Exact file(s) to edit:** `backend/app/core/rate_limit.py`
**The EXACT code to change:**
```diff
- request_counts = {}
- async def check_rate_limit(ip: str):
-     request_counts[ip] = request_counts.get(ip, 0) + 1
-     if request_counts[ip] > 100: raise HTTPException(429)
+ import redis.asyncio as redis
+ 
+ redis_client = redis.from_url(os.getenv("REDIS_URL", "redis://localhost"))
+ 
+ async def check_rate_limit(ip: str):
+     count = await redis_client.incr(f"rate_limit:{ip}")
+     if count == 1:
+         await redis_client.expire(f"rate_limit:{ip}", 60)
+     if count > 100:
+         raise HTTPException(status_code=429, detail="Too many requests")
```
**How to verify the fix worked:** Spin up multiple workers and hit an endpoint rapidly. You should get a 429 response after exactly 100 requests.

### FIX-13: Re-encode ports.txt and routes.txt to UTF-8
**Error symptom:** Parsing config files fails on Linux with `UnicodeDecodeError`.
**Root cause:** Files were created on Windows with UTF-16 LE encoding.
**Exact file(s) to edit:** `config/ports.txt` and `config/routes.txt`
**The EXACT code to change:**
```bash
# In your terminal, convert the files:
iconv -f UTF-16LE -t UTF-8 config/ports.txt -o config/ports_utf8.txt
mv config/ports_utf8.txt config/ports.txt

iconv -f UTF-16LE -t UTF-8 config/routes.txt -o config/routes_utf8.txt
mv config/routes_utf8.txt config/routes.txt
```
**How to verify the fix worked:** Run `file config/ports.txt`. It should output `UTF-8 Unicode text`.

### FIX-14: Delete duplicate auth_v1.py router
**Error symptom:** Duplicate route warnings on startup and confusing routing behavior.
**Root cause:** An old version of the auth router was left in the repository.
**Exact file(s) to edit:** `backend/app/api/auth_v1.py` (Delete file)
**The EXACT code to change:**
```bash
# Terminal command
rm backend/app/api/auth_v1.py
```
```diff
# backend/app/main.py
- from app.api.auth_v1 import router as old_auth_router
- app.include_router(old_auth_router, prefix="/api/v1/auth-old")
```
**How to verify the fix worked:** Check the `/docs` Swagger UI. The duplicate endpoints should no longer appear.

### FIX-15: Fix tenant cache cleanup
**Error symptom:** High memory usage leading to OOM crashes over time.
**Root cause:** Tenant cache clears on a timer rather than memory threshold, causing spikes.
**Exact file(s) to edit:** `backend/app/core/tenant_cache.py`
**The EXACT code to change:**
```diff
- async def cleanup_task():
-     while True:
-         await asyncio.sleep(60)
-         tenant_cache.clear()
+ MAX_CACHE_SIZE = 1000
+ 
+ def add_to_cache(key, value):
+     if len(tenant_cache) >= MAX_CACHE_SIZE:
+         # LRU eviction or simple clear when near limit
+         tenant_cache.pop(next(iter(tenant_cache)))
+     tenant_cache[key] = value
```
**How to verify the fix worked:** Monitor memory usage while load-testing tenant switches. Memory should plateau instead of growing indefinitely.

---

## Section 4: Database Fixes

### FIX-16: Add missing indexes to invoice/customer FK columns
**Error symptom:** Joining invoices with customers takes >2 seconds on large datasets.
**Root cause:** Missing database indexes on foreign keys.
**Exact file(s) to edit:** `backend/alembic/versions/xxxx_add_fk_indexes.py` (Create new migration)
**The EXACT code to change:**
```python
# Create this new alembic revision file
def upgrade():
    op.create_index('ix_invoices_customer_id', 'invoices', ['customer_id'])

def downgrade():
    op.drop_index('ix_invoices_customer_id', table_name='invoices')
```
**How to verify the fix worked:** Run `EXPLAIN ANALYZE` on a join query. It should show an `Index Scan` rather than a `Seq Scan`.

### FIX-17: Add composite index for common query patterns
**Error symptom:** Filtering ledgers by tenant and date range is slow.
**Root cause:** The database is performing sequence scans for these filters.
**Exact file(s) to edit:** `backend/alembic/versions/xxxx_ledger_composite_idx.py`
**The EXACT code to change:**
```python
# Create this new alembic revision file
def upgrade():
    op.create_index('ix_ledgers_tenant_date', 'ledgers', ['tenant_id', 'created_at'])

def downgrade():
    op.drop_index('ix_ledgers_tenant_date', table_name='ledgers')
```
**How to verify the fix worked:** Apply the migration and check query execution time; it should drop significantly.

### FIX-18: Fix missing schema prefix in cross-schema queries
**Error symptom:** `relation "users" does not exist` when querying from a tenant schema.
**Root cause:** Raw SQL queries assume the `public` schema.
**Exact file(s) to edit:** `backend/app/crud/base.py`
**The EXACT code to change:**
```diff
- query = text("SELECT * FROM users WHERE email = :email")
+ query = text("SELECT * FROM public.users WHERE email = :email")
```
**How to verify the fix worked:** Run cross-tenant user lookup operations; they should no longer fail with a relation missing error.

---

## Section 5: Frontend Fixes

### FIX-19: Remove dead Prisma imports
**Error symptom:** Build warnings about unused Prisma client modules, bloat in bundle size.
**Root cause:** Leftover imports from before the migration to separate backend APIs.
**Exact file(s) to edit:** `frontend/app/api/users/route.ts`
**The EXACT code to change:**
```diff
- import { PrismaClient } from '@prisma/client';
- const prisma = new PrismaClient();
```
**How to verify the fix worked:** Run `npm run build`. The build log should not warn about unused Prisma imports.

### FIX-20: Remove all console.log statements
**Error symptom:** Terminal and browser consoles are cluttered with debug info.
**Root cause:** Developer logs were committed.
**Exact file(s) to edit:** Multiple. Run a script.
**The EXACT code to change:**
```bash
# Run this in the frontend directory
find . -name "*.ts" -o -name "*.tsx" | xargs sed -i '/console.log(/d'
```
**How to verify the fix worked:** Check the browser console on the production build; it should be clean of debug logs.

### FIX-21: Fix NEXTAUTH_SECRET not in .gitignore
**Error symptom:** Potential security risk if a `.env.local` containing secrets is committed.
**Root cause:** Missing `.env.local` entry in gitignore.
**Exact file(s) to edit:** `frontend/.gitignore`
**The EXACT code to change:**
```diff
  .env
  .env.development
  .env.production
+ .env.local
```
**How to verify the fix worked:** Create a `.env.local` file. `git status` should ignore it.

### FIX-22: Fix duplicate framer-motion dependency
**Error symptom:** Next.js throws hydration errors or bundle size is unusually large.
**Root cause:** Conflicting versions of `framer-motion` installed.
**Exact file(s) to edit:** `frontend/package.json`
**The EXACT code to change:**
```bash
npm uninstall framer-motion
npm install framer-motion@11.0.0
npm dedupe
```
**How to verify the fix worked:** Run `npm ls framer-motion`. It should show exactly one version installed.

---

## Section 6: Infrastructure Fixes

### FIX-23: Create GitHub Actions CI pipeline
**Error symptom:** Code is being pushed without tests passing.
**Root cause:** Missing CI configuration.
**Exact file(s) to edit:** `.github/workflows/ci.yml`
**The EXACT code to change:**
```yaml
name: CI Pipeline

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  backend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      - run: pip install -r backend/requirements.txt
      - run: pytest backend/tests/

  frontend-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - run: cd frontend && npm ci
      - run: cd frontend && npm run build
```
**How to verify the fix worked:** Push a commit to GitHub; the Actions tab should trigger the new workflow.

### FIX-24: Remove android.rar from git history
**Error symptom:** Repository clone is extremely slow because a huge blob was committed.
**Root cause:** An `android.rar` binary file was accidentally committed.
**Exact file(s) to edit:** Git History
**The EXACT code to change:**
```bash
# Requires BFG Repo-Cleaner or git filter-repo
git filter-repo --path android.rar --invert-paths
# Or using BFG:
# bfg --delete-files android.rar
git push origin --force --all
```
**How to verify the fix worked:** Clone the repository to a new directory. It should be significantly faster and smaller.

### FIX-25: Remove cloudflared.exe from git
**Error symptom:** Windows executables are tracking in git, causing cross-platform issues and bloat.
**Root cause:** `cloudflared.exe` wasn't gitignored.
**Exact file(s) to edit:** Git History and `.gitignore`
**The EXACT code to change:**
```bash
git rm --cached cloudflared.exe
echo "cloudflared.exe" >> .gitignore
git add .gitignore
git commit -m "Remove cloudflared.exe from index and ignore"
```
**How to verify the fix worked:** The binary should no longer be tracked by git (`git ls-files | grep cloudflared.exe` should be empty).

## Section 7: PDF Template Fixes (Automated Scripts)

### FIX-26: Fix broken A5 pagesize in Vyavastha quotation template
**Error symptom:** `SyntaxError` or import failure when loading `vyavastha_template.py` due to malformed import string `TA_RIGHTfrom reportlab.lib.pagesizes import A5`.
**Root cause:** A previous automated replacement or manual edit concatenated two lines together, breaking the import and causing syntax errors.
**Exact file(s) to edit:** `backend/domains/quotations/services/Quotation_templates/vyavastha_template.py`
**The EXACT code to change:**
```python
# Fixed by running fix_a5.py:
# Replaces "TA_RIGHTfrom reportlab.lib.pagesizes import A5" with proper newline
# Replaces "pagesize=A5,=A4," with "pagesize=A5,"
```

### FIX-27: Handle empty metadata fields dynamically in Invoice templates
**Error symptom:** Missing values in invoice metadata (like 'E-Way Bill No.') appear as '-' or cause layout issues, and ReportLab crashes with empty paragraph errors when replaced with an empty string.
**Root cause:** Hardcoded hyphen `'-'` for empty values or missing `&nbsp;` handling.
**Exact file(s) to edit:** `backend/domains/sales/services/Sales_templates/tax_invoice.py`, `nexa_classic.py`
**The EXACT code to change:**
```python
# Fixed by running fix_templates_3.py:
# Updates metadata rows to dynamically replace '-' or empty values with '&nbsp;'
# Prevents ReportLab from crashing due to empty Paragraph tags
```

### FIX-28: Fix footer text colors in PDF templates
**Error symptom:** Secondary footer text (like authorized signatory) is nearly invisible due to incorrect color coding (e.g. HexColor('#E2E8F0') which is light grey).
**Root cause:** Hardcoded light grey color in PDF templates for secondary text.
**Exact file(s) to edit:** `tax_invoice.py`, `nexa_classic.py`, `vedavakya_template.py`, `vyavastha_template.py`, `newquto_template.py`
**The EXACT code to change:**
```python
# Fixed by running fix_templates.py:
# Changes footer text1 to HexColor('#000000') (Black)
# Changes footer text2 to HexColor('#FF0000') (Red)
```

### FIX-29: Support customizable Document No. Label
**Error symptom:** Invoice templates hardcode 'Invoice No.' even when the document might be configured differently.
**Root cause:** Literal string 'Invoice No.' in the metadata dictionary.
**Exact file(s) to edit:** `tax_invoice.py`, `nexa_classic.py`
**The EXACT code to change:**
```python
# Fixed by running fix_templates.py:
# Replaces literal 'Invoice No.' with context.get('other', {}).get('doc_no_label', 'Invoice No.')
```

### FIX-30: Fix address multiline wrapping and autofit scaling
**Error symptom:** Long company or client addresses overflow or break the PDF layout. Also, if text can't fit on one page, the autofit shrinks it to 88% and wastes the second page instead of maintaining 100% scale and splitting across pages.
**Root cause:** Lacking proper string splitting on commas/spaces, and `best_s = 0.88` fallback in the binary search algorithm.
**Exact file(s) to edit:** `newquto_template.py`, `vyavastha_template.py`
**The EXACT code to change:**
```python
# Fixed by running fix_templates_4.py:
# Implements logic to split text up to 4 lines of 45 characters max, breaking smartly at commas or spaces.
# Changes fallback best_s from 0.88 to 1.0.
# Updates context.get("client_address") to use _nl() instead of _esc() to preserve newlines.
```
