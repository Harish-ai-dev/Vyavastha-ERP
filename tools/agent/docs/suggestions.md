# 🟡 Suggestions & Improvements

> 32 actionable improvements — each with priority, effort, affected files, and copy-paste code.  
> Last updated: August 14, 2026

---

## Section 1: Security 🔒

### S01 — Move ALL Secrets to Environment Variables
**Priority**: 🔴 Critical | **Effort**: Small

Every secret currently hardcoded in source code — move them all to `.env`:

| Secret | Current Location | Env Var to Use |
|--------|-----------------|----------------|
| License HMAC key | `services/license_service.py` | `LICENSE_HMAC_SECRET` |
| JWT fallback key | `core/config.py` | `FSM_SECRET_KEY` (make required) |
| Authelia admin password | `authelia/users_database.yml` | Remove from repo entirely |
| Cloudflare token | `cloudflare/tunnel_token.txt` | `CLOUDFLARE_TUNNEL_TOKEN` |
| Hardcoded GSTIN | `routers/gst.py` | `SystemSettings.gstin` from DB |

```python
# core/config.py — Before (WRONG)
class Settings(BaseSettings):
    FSM_SECRET_KEY: str = 'fsm-dev-only-key-do-not-use-in-production'

# core/config.py — After (CORRECT)
class Settings(BaseSettings):
    FSM_SECRET_KEY: str  # No default — crashes on startup if missing
    
    @validator('FSM_SECRET_KEY')
    def secret_must_be_strong(cls, v):
        if len(v) < 32:
            raise ValueError('FSM_SECRET_KEY must be at least 32 characters')
        return v
```

---

### S02 — Add Startup Secret Validation
**Priority**: 🔴 Critical | **Effort**: Small  
**File**: `backend/main.py`

Add a pre-flight check that crashes the app on startup if any required secret is missing or weak:

```python
# In backend/main.py — add before app = FastAPI(...)
import sys

def validate_secrets():
    required = ["FSM_SECRET_KEY", "DATABASE_URL"]
    missing = [k for k in required if not os.environ.get(k)]
    if missing:
        print(f"[FATAL] Missing required environment variables: {missing}")
        sys.exit(1)
    if os.environ.get("FSM_DEV_MODE") == "1" and os.environ.get("FSM_PRODUCTION") == "true":
        print("[FATAL] FSM_DEV_MODE=1 cannot be used in production!")
        sys.exit(1)

validate_secrets()
```

---

### S03 — Enforce HTTPS in Production
**Priority**: 🔴 High | **Effort**: Small  
**File**: `backend/main.py`

```python
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware

if os.environ.get("FSM_PRODUCTION") == "true":
    app.add_middleware(HTTPSRedirectMiddleware)
```

---

### S04 — Add Request Size Limits (DoS Prevention)
**Priority**: 🟡 Medium | **Effort**: Small  
**File**: `backend/main.py`

```python
from fastapi import Request
from fastapi.responses import JSONResponse

@app.middleware("http")
async def limit_request_size(request: Request, call_next):
    max_size = 10 * 1024 * 1024  # 10MB
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > max_size:
        return JSONResponse(status_code=413, content={"detail": "Request too large"})
    return await call_next(request)
```

---

### S05 — Add `security.txt` and CSP Headers
**Priority**: 🟡 Medium | **Effort**: Small  
**File**: `frontend/next.config.ts`

```typescript
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
]

// In nextConfig:
async headers() {
  return [{ source: '/(.*)', headers: securityHeaders }]
}
```

---

## Section 2: Code Architecture 🏗️

### S06 — Adopt Alembic for Database Migrations
**Priority**: 🔴 Critical | **Effort**: Medium  
**Current**: Raw `ALTER TABLE` scripts with no rollback  
**Files**: All domain `models/` files

```bash
# Setup (run once)
pip install alembic
cd backend
alembic init migrations

# Edit migrations/env.py to import your models
# Then use daily:
alembic revision --autogenerate -m "add_payment_status_to_invoices"
alembic upgrade head       # apply
alembic downgrade -1       # rollback one version
alembic history            # view all versions
```

In `migrations/env.py`:
```python
from models.core import MasterBase
from domains.sales.models.sales_models import Invoice
# Import ALL your models so Alembic can detect them
target_metadata = MasterBase.metadata
```

---

### S07 — Standardize All Frontend Data Fetching
**Priority**: 🔴 High | **Effort**: Medium  
**Current problem**: Mix of `useQuery`, raw `fetch()`, `useEffect+useState`

**Standard pattern to adopt everywhere**:
```tsx
// src/hooks/useApiQuery.ts (new file to create)
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'

// Usage in any page:
export function useInvoices() {
  return useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.getInvoices(),
    staleTime: 30_000, // 30 seconds cache
  })
}

export function useCreateInvoice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: InvoiceCreate) => api.createInvoice(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices'] }),
  })
}

// In page component — Before (WRONG pattern):
useEffect(() => {
  fetch('/api/invoices').then(r => r.json()).then(setData)
}, [])

// After (CORRECT pattern):
const { data, isLoading, error } = useInvoices()
```

---

### S08 — Create Custom React Hooks Directory
**Priority**: 🔴 High | **Effort**: Medium

Create `frontend/src/hooks/` with these 5 hooks:

```
src/hooks/
├── useDebounce.ts          ← debounce search inputs
├── useKeyboard.ts          ← keyboard shortcuts (Ctrl+K, Escape, etc.)
├── usePrint.ts             ← PDF download + print logic
├── useTableState.ts        ← pagination + sort + filter state
└── useLocalStorage.ts      ← persist state across page refreshes
```

```typescript
// src/hooks/useDebounce.ts
import { useState, useEffect } from 'react'

export function useDebounce<T>(value: T, delay: number = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

// Usage in search inputs:
const [search, setSearch] = useState('')
const debouncedSearch = useDebounce(search, 400)
// Only fires API call 400ms after user stops typing
```

---

### S09 — Split InvoiceForm.tsx (1065 lines → 5 components)
**Priority**: 🔴 High | **Effort**: Medium  
**File**: `frontend/src/app/(admin)/invoices/InvoiceForm.tsx`

```
components/invoice/
├── InvoiceHeader.tsx       ← Customer selector, date, invoice type, reference
├── LineItemsTable.tsx      ← Item rows, qty, unit price, discount, tax
├── TransportDetails.tsx    ← Vehicle no, e-way bill fields, driver
├── TaxSummary.tsx          ← CGST/SGST/IGST/CESS breakdown panel
├── InvoiceActions.tsx      ← Save draft, submit, print, email buttons
└── index.tsx               ← Assembles all 5 sub-components
```

Each sub-component receives only the props it needs, making them individually testable and reusable on the quotation and purchase order forms.

---

### S10 — Add TypeScript Return Types to API Client
**Priority**: 🔴 High | **Effort**: Medium  
**File**: `frontend/src/api/client.ts`

```typescript
// Before (returns any — bugs only caught at runtime)
async getInvoices(): Promise<any> { ... }

// After (typed — bugs caught at compile time)
interface Invoice {
  id: string
  invoice_number: string
  customer_id: string
  customer_name: string
  invoice_date: string
  total_amount: number
  tax_amount: number
  status: 'draft' | 'submitted' | 'paid' | 'cancelled'
  line_items: LineItem[]
}

interface LineItem {
  item_id: string
  item_name: string
  qty: number
  unit_price: number
  tax_rate: number
  amount: number
}

async getInvoices(): Promise<Invoice[]> { ... }
async getInvoice(id: string): Promise<Invoice> { ... }
async createInvoice(data: Omit<Invoice, 'id'>): Promise<Invoice> { ... }
```

Create `frontend/src/types/api.ts` with all response type definitions.

---

### S11 — Remove Dead Prisma References
**Priority**: 🟢 Low | **Effort**: Small  
**Files to delete/edit**:

```bash
# Delete these files:
rm frontend/src/lib/prisma.ts
rm frontend/test-qs.js

# Edit frontend/next.config.ts — remove from serverExternalPackages:
# Before: serverExternalPackages: ["@prisma/client", "bcryptjs"]
# After:  serverExternalPackages: ["bcryptjs"]
```

---

### S12 — Standardize FastAPI Error Responses
**Priority**: 🟡 Medium | **Effort**: Medium  
**Current**: Each router raises different error formats

```python
# backend/core/exceptions.py (new file)
from fastapi import HTTPException
from fastapi.responses import JSONResponse

class VyavasthaException(HTTPException):
    def __init__(self, status_code: int, code: str, message: str, details: dict = None):
        self.code = code
        self.details = details
        super().__init__(status_code=status_code, detail=message)

# Consistent error format across all routers:
# { "code": "INVOICE_NOT_FOUND", "message": "Invoice #INV-001 not found", "details": {} }
```

---

## Section 3: Performance ⚡

### S13 — Add Redis Caching Layer
**Priority**: 🔴 High | **Effort**: Medium  
**Install**: `pip install redis[hiredis]`

```python
# backend/core/cache.py (new file)
import redis
import json
from functools import wraps
from core.config import settings

r = redis.from_url(settings.REDIS_URL, decode_responses=True)

def cache(ttl: int = 300, key_prefix: str = ""):
    """Cache decorator for FastAPI route functions"""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            cache_key = f"{key_prefix}:{':'.join(str(v) for v in kwargs.values())}"
            cached = r.get(cache_key)
            if cached:
                return json.loads(cached)
            result = await func(*args, **kwargs)
            r.setex(cache_key, ttl, json.dumps(result, default=str))
            return result
        return wrapper
    return decorator

# Usage in dashboard router:
@router.get("/dashboard/kpis")
@cache(ttl=300, key_prefix="dashboard_kpis")  # Cache 5 minutes
async def get_dashboard_kpis(tenant_id: str, db: Session = Depends(get_tenant_db)):
    ...
```

---

### S14 — Add `pg_trgm` Fuzzy Search
**Priority**: 🔴 High | **Effort**: Small  
**Files**: All domain search endpoints

```sql
-- Run once in PostgreSQL:
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- For each searchable table:
CREATE INDEX CONCURRENTLY ix_customer_name_trgm 
  ON tenant_default.account_master USING gin(party_name gin_trgm_ops);

CREATE INDEX CONCURRENTLY ix_item_name_trgm 
  ON tenant_default.items USING gin(item_name gin_trgm_ops);
```

```python
# In customer search endpoint:
from sqlalchemy import func

def search_customers(query: str, db: Session):
    return db.query(AccountMaster).filter(
        func.similarity(AccountMaster.party_name, query) > 0.3
    ).order_by(
        func.similarity(AccountMaster.party_name, query).desc()
    ).limit(20).all()
```

---

### S15 — Add Virtual Scrolling to SmartDataTable
**Priority**: 🔴 High | **Effort**: Medium  
**File**: `frontend/src/components/SmartDataTable.tsx`  
**Install**: `npm install @tanstack/react-virtual`

```tsx
import { useVirtualizer } from '@tanstack/react-virtual'

// Inside SmartDataTable:
const parentRef = useRef<HTMLDivElement>(null)
const rowVirtualizer = useVirtualizer({
  count: rows.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 48, // row height in px
  overscan: 10,
})

// In JSX — only renders visible rows:
<div ref={parentRef} style={{ height: '600px', overflow: 'auto' }}>
  <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
    {rowVirtualizer.getVirtualItems().map(virtualRow => (
      <div key={virtualRow.index} style={{
        position: 'absolute',
        top: 0,
        transform: `translateY(${virtualRow.start}px)`,
        height: `${virtualRow.size}px`,
        width: '100%',
      }}>
        <TableRow data={rows[virtualRow.index]} />
      </div>
    ))}
  </div>
</div>
```

---

### S16 — Add PDF Generation Concurrency Lock
**Priority**: 🟡 Medium | **Effort**: Small  
**File**: `backend/print_engine/base_engine.py`

```python
import asyncio

_pdf_semaphore = asyncio.Semaphore(3)  # Max 3 concurrent PDF jobs

async def generate_pdf_safe(invoice_id: str, template: str) -> bytes:
    async with _pdf_semaphore:
        return await asyncio.to_thread(generate_pdf_sync, invoice_id, template)
```

---

### S17 — Add `React.memo` to Heavy Components
**Priority**: 🟡 Medium | **Effort**: Small  
**Files**: `SmartDataTable.tsx`, `Sidebar.tsx`, `Topbar.tsx`

```tsx
// Wrap components that re-render unnecessarily:
export const SmartDataTable = React.memo(function SmartDataTable({ data, columns, ...props }) {
  // Component code
}, (prevProps, nextProps) => {
  // Return true if re-render should be skipped
  return prevProps.data === nextProps.data && prevProps.columns === nextProps.columns
})
```

---

### S18 — Use Next.js `<Image>` for All Uploads
**Priority**: 🟡 Medium | **Effort**: Small  
**Files**: Any page showing company logos or attachment previews

```tsx
// Before
<img src={logo_url} alt="Company Logo" />

// After — automatic WebP conversion, lazy loading, size optimization
import Image from 'next/image'
<Image src={logo_url} alt="Company Logo" width={120} height={40} />
```

---

## Section 4: Testing 🧪

### S19 — Unit Tests for Tax Engine
**Priority**: 🔴 Critical | **Effort**: Small  
**File**: `backend/tests/test_tax_engine.py` (create new)

```python
import pytest
from services.tax_engine import calculate_gst

class TestGSTCalculation:
    def test_intrastate_invoice_splits_cgst_sgst(self):
        """Same state → CGST 9% + SGST 9% (not IGST 18%)"""
        result = calculate_gst(
            amount=10000, tax_rate=18,
            supplier_state="29",  # Karnataka
            customer_state="29",  # Karnataka (same)
        )
        assert result["cgst"] == 900
        assert result["sgst"] == 900
        assert result["igst"] == 0

    def test_interstate_invoice_applies_igst(self):
        """Different state → IGST 18% (not CGST/SGST)"""
        result = calculate_gst(
            amount=10000, tax_rate=18,
            supplier_state="29",  # Karnataka
            customer_state="27",  # Maharashtra (different)
        )
        assert result["igst"] == 1800
        assert result["cgst"] == 0
        assert result["sgst"] == 0

    def test_tax_calculation_with_discount(self):
        """Tax should apply on (amount - discount), not full amount"""
        result = calculate_gst(amount=10000, discount=1000, tax_rate=18, ...)
        assert result["taxable_value"] == 9000
        assert result["igst"] == 1620  # 18% of 9000

    def test_nil_rated_item_has_zero_tax(self):
        result = calculate_gst(amount=5000, tax_rate=0, ...)
        assert result["total_tax"] == 0

    def test_cess_applied_on_luxury_goods(self):
        result = calculate_gst(amount=100000, tax_rate=28, cess_rate=22, ...)
        assert result["cess"] == 22000
```

---

### S20 — Unit Tests for License Service
**Priority**: 🔴 High | **Effort**: Small  
**File**: `backend/tests/test_license.py`

```python
from services.license_service import generate_license_key, validate_license_key

def test_valid_license_passes():
    key = generate_license_key(tenant_id="test", plan="enterprise", expiry="2027-01-01")
    assert validate_license_key(key, tenant_id="test") == True

def test_tampered_license_fails():
    key = generate_license_key(tenant_id="test", plan="basic", expiry="2027-01-01")
    tampered = key[:-5] + "XXXXX"
    assert validate_license_key(tampered, tenant_id="test") == False

def test_expired_license_fails():
    key = generate_license_key(tenant_id="test", plan="enterprise", expiry="2020-01-01")
    assert validate_license_key(key, tenant_id="test") == False
```

---

### S21 — Frontend Component Tests (Vitest)
**Priority**: 🔴 High | **Effort**: Large  
**Install**: `npm install -D vitest @testing-library/react @testing-library/user-event`

```tsx
// frontend/src/components/__tests__/SmartDataTable.test.tsx
import { render, screen } from '@testing-library/react'
import { SmartDataTable } from '../SmartDataTable'

const mockData = [
  { id: '1', name: 'Test Customer', gstin: '29XXXXX', balance: 50000 },
]
const mockColumns = [
  { key: 'name', header: 'Name' },
  { key: 'gstin', header: 'GSTIN' },
  { key: 'balance', header: 'Balance' },
]

test('renders table with data', () => {
  render(<SmartDataTable data={mockData} columns={mockColumns} />)
  expect(screen.getByText('Test Customer')).toBeInTheDocument()
  expect(screen.getByText('29XXXXX')).toBeInTheDocument()
})

test('shows empty state when no data', () => {
  render(<SmartDataTable data={[]} columns={mockColumns} />)
  expect(screen.getByText(/no data/i)).toBeInTheDocument()
})
```

---

### S22 — E2E Tests with Playwright
**Priority**: 🔴 High | **Effort**: Large  
**Install**: `npm install -D @playwright/test && npx playwright install`

```typescript
// frontend/tests/e2e/invoice-flow.spec.ts
import { test, expect } from '@playwright/test'

test('create invoice and download PDF', async ({ page }) => {
  // Login
  await page.goto('/login')
  await page.fill('#username', 'admin')
  await page.fill('#password', 'testpassword')
  await page.click('#login-button')
  await expect(page).toHaveURL('/dashboard')

  // Navigate to new invoice
  await page.click('[data-testid="nav-invoices"]')
  await page.click('[data-testid="btn-new-invoice"]')

  // Fill invoice
  await page.fill('[data-testid="customer-search"]', 'Test Customer')
  await page.click('[data-testid="customer-option-0"]')
  await page.click('[data-testid="add-line-item"]')
  await page.fill('[data-testid="item-search-0"]', 'Test Item')
  await page.click('[data-testid="item-option-0"]')
  await page.fill('[data-testid="qty-0"]', '5')

  // Submit and download PDF
  await page.click('[data-testid="btn-submit-invoice"]')
  const download = await page.waitForEvent('download')
  await download.saveAs('./test-results/invoice.pdf')
  expect(download.suggestedFilename()).toMatch(/invoice.*\.pdf/)
})
```

---

### S23 — Wire Phase Scripts into CI
**Priority**: 🔴 High | **Effort**: Small  
**File**: `.github/workflows/ci.yml`

```yaml
name: CI — Verify All Phases
on: [push, pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.11' }
      - run: pip install -r backend/requirements.txt
      - run: cd backend && python scripts/verify_phase1.py
      - run: cd backend && python scripts/verify_phase2.py
      - run: cd backend && python scripts/verify_phase3.py
      - run: cd backend && python -m pytest tests/ -v
  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: cd frontend && npm ci
      - run: cd frontend && npx tsc --noEmit
      - run: cd frontend && npx eslint src/ --max-warnings 5
      - run: cd frontend && npx vitest run
```

---

## Section 5: Developer Experience 🛠️

### S24 — Create Root `README.md`
**Priority**: 🔴 High | **Effort**: Small

Create `README.md` at repo root with:
1. Project description and vision
2. Prerequisites (`Python 3.11+`, `Node 20+`, `PostgreSQL 15+`)
3. 5-step setup guide
4. Architecture overview
5. Link to `my-agent/` knowledge base

---

### S25 — Add `.env.example` Files

```env
# backend/.env.example
DATABASE_URL=postgresql://postgres:password@localhost:5432/vyavastha
FSM_SECRET_KEY=CHANGE_ME_TO_RANDOM_32_CHAR_STRING
FSM_DEV_MODE=0
FSM_PRODUCTION=false
LICENSE_HMAC_SECRET=CHANGE_ME_TO_RANDOM_SECRET
REDIS_URL=redis://localhost:6379/0
BACKUP_DIR=./_archive/backups
```

```env
# frontend/.env.example
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=CHANGE_ME_TO_RANDOM_SECRET
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001
ENCRYPTION_KEY=CHANGE_ME_TO_32_CHAR_AES_KEY
```

---

### S26 — Stricter ESLint + TypeScript Config
**Priority**: 🟡 Medium | **Effort**: Small  
**File**: `frontend/eslint.config.mjs`

```javascript
rules: {
  'no-console': ['warn', { allow: ['warn', 'error'] }],
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/explicit-function-return-type': 'warn',
  'react-hooks/exhaustive-deps': 'error',
}
```

**File**: `frontend/tsconfig.json`
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "exactOptionalPropertyTypes": true
  }
}
```

---

### S27 — Enhanced Pre-commit Hooks
**File**: `scripts/install_git_hooks.bat`

Add to the existing hook:
```bash
#!/bin/sh
# Run before every commit

# 1. Check for secrets
grep -rn "FSM_DEV_MODE=1\|admin123\|dev-only-key" backend/ && exit 1

# 2. TypeScript check
cd frontend && npx tsc --noEmit || exit 1

# 3. ESLint
npx eslint src/ --max-warnings 0 || exit 1

# 4. Python lint
cd ../backend && python -m flake8 . --max-line-length 120 --exclude=venv,_archive || exit 1

echo "✅ All pre-commit checks passed"
```

---

### S28 — Expose Swagger Docs in Dev
**File**: `backend/main.py`

```python
# Already available via FastAPI — just confirm it's accessible:
app = FastAPI(
    title="Vyavastha API",
    docs_url="/docs" if not is_production else None,      # Swagger UI
    redoc_url="/redoc" if not is_production else None,    # ReDoc
    openapi_url="/openapi.json" if not is_production else None,
)
# Access at: http://localhost:8001/docs
```

---

## Section 6: Future Architecture 🔮

### S29 — Add API Versioning `/api/v1/`
**Priority**: 🔴 High | **Effort**: Small  
**File**: `backend/core/router_registry.py`

```python
api_router = APIRouter(prefix="/api/v1")  # Add /v1 prefix
# When breaking changes needed, add:
api_router_v2 = APIRouter(prefix="/api/v2")
```

---

### S30 — WebSocket for Real-Time Features
**Priority**: 🟡 Medium | **Effort**: Large  
**Use for**: GPS tracking, job status, admin notifications

```python
# backend/routers/websocket.py
from fastapi import WebSocket
from typing import Dict

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, tenant_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[tenant_id] = websocket

    async def broadcast_to_tenant(self, tenant_id: str, message: dict):
        if tenant_id in self.active_connections:
            await self.active_connections[tenant_id].send_json(message)

manager = ConnectionManager()

@router.websocket("/ws/{tenant_id}")
async def websocket_endpoint(websocket: WebSocket, tenant_id: str):
    await manager.connect(tenant_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            # Handle incoming messages (location updates, etc.)
    except:
        del manager.active_connections[tenant_id]
```

---

### S31 — Add Per-Route `error.tsx` Boundaries
**Priority**: 🟡 Medium | **Effort**: Small  
**For each major route directory**, create `error.tsx`:

```tsx
// src/app/(admin)/invoices/error.tsx
'use client'
import { useEffect } from 'react'

export default function InvoicesError({
  error, reset
}: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error('Invoices page error:', error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <h2 className="text-xl font-semibold text-red-400">Failed to load invoices</h2>
      <p className="text-sm text-slate-400">{error.message}</p>
      <button onClick={reset} className="btn-primary">Try again</button>
    </div>
  )
}
```

---

### S32 — Add Request Tracing / Correlation IDs
**Priority**: 🟡 Medium | **Effort**: Small  
**File**: `backend/main.py`

```python
import uuid
from contextvars import ContextVar

request_id_ctx: ContextVar[str] = ContextVar('request_id', default='')

@app.middleware("http")
async def add_correlation_id(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    request_id_ctx.set(request_id)
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response
# Now every log line can include request_id for tracing
```
