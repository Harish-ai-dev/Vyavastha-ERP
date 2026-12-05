# 💻 Vyavastha ERP — Developer & Engineering Guide (v1 Multi-Tenant)

This guide details development standards, coding conventions, architectural invariants, and verification workflows for contributing to Vyavastha ERP v1.

---

## 1. Development Principles & Code Standards

### 1.1 Backend Standards (FastAPI & Python 3.11+)
- **Type Annotations**: Every function must include explicit Python type hints for arguments and return types.
- **Dependency Injection**: Use FastAPI's `Depends` system for database sessions (`get_db`) and authentication guards (`get_current_user`).
- **Class-Based Architecture (Rule 10)**:
  - Models inherit from `TenantBaseModel` in `backend/core/base/`.
  - Data access is encapsulated in `BaseRepository[T]`.
  - Business rules live strictly in `BaseService[T]`. Routers remain thin.
  - Domain modules never read each other's database tables; they use services or in-transaction event handlers.
- **Precision Money Model (Rule 9)**:
  - All monetary values and quantities use Python's `Decimal` and PostgreSQL `NUMERIC(14,2)` or `NUMERIC(14,4)`.
  - Floating point numbers (`float`) are strictly forbidden.
  - Every journal entry must balance (`sum(debit) == sum(credit)`) before committing.
- **RFC 7807 Error Hierarchy (Rule 11)**:
  - Errors inherit from `ERPException` in `backend/core/exceptions.py`. No bare 500 exceptions.
- **Low Machine Load (Rule 12)**:
  - Production runs with a single Uvicorn worker and no `--reload`.
  - CPU-intensive tasks (e.g. PDF rendering) run in standard `def` endpoints so they execute in thread pools.
  - At most 2 concurrent PDF renders allowed simultaneously.

### 1.2 Frontend Standards (Next.js 16 & React 19)
- **App Router Architecture**: Place authenticated pages within `frontend/src/app/(admin)/` to inherit the global navigation shell and setup guard.
- **Strict Anti-Slop UI (`design-taste-frontend` & `apple-design` Rules)**:
  - **No AI Slop Gradients**: Purple/violet gradients, blurry glassmorphism, and neon button glows are strictly banned.
  - **Apple HIG Design Tokens**: Use Apple-inspired dark dual-deck palette, crisp borders, and monospaced numbers (`font-mono`) for currency, rates, and reference IDs.
  - **Keyboard-First Ergonomics**: Support standard shortcuts (`Cmd+K` / `Ctrl+K` command palette, `Esc` modals, enter submission).
  - **WCAG AA Contrast**: High-contrast text across both Light and Dark themes.

---

## 2. Local Development Environment

### Service Ports:
- **Backend Gateway**: `http://127.0.0.1:20203/api/v1`
- **Frontend Web App**: `http://localhost:20202`
- **PostgreSQL Database**: `127.0.0.1:5432` (connecting as `nomo_api`)

### Running Services:

**Backend Terminal:**
```bash
cd backend
venv\Scripts\activate
uvicorn main:app --host 127.0.0.1 --port 20203 --workers 1
```

**Frontend Terminal:**
```bash
cd frontend
npm run build
npm run start -- -p 20202
```

---

## 3. How to Add a New Domain Module (Class-Based Pattern)

Follow this 5-step process when adding a new domain entity (e.g. `Warehouse`):

### Step 1: Define Model (`backend/models/warehouse.py`)
```python
from sqlmodel import Field
from core.base.models import TenantBaseModel

class Warehouse(TenantBaseModel, table=True):
    __tablename__ = "warehouses"
    
    code: str = Field(index=True, max_length=16)
    name: str = Field(max_length=128)
    address: str = Field(max_length=255)
    is_active: bool = Field(default=True)
```

### Step 2: Create Repository (`backend/repositories/warehouse_repository.py`)
```python
from core.base.repository import BaseRepository
from models.warehouse import Warehouse

class WarehouseRepository(BaseRepository[Warehouse]):
    model_class = Warehouse
```

### Step 3: Create Service (`backend/services/warehouse_service.py`)
```python
from core.base.service import BaseService
from models.warehouse import Warehouse
from repositories.warehouse_repository import WarehouseRepository

class WarehouseService(BaseService[Warehouse]):
    def __init__(self, repo: WarehouseRepository):
        super().__init__(repo)
```

### Step 4: Create Router (`backend/routers/warehouses.py`)
```python
from fastapi import APIRouter, Depends
from core.deps import get_db, get_current_user
from services.warehouse_service import WarehouseService

router = APIRouter(prefix="/api/v1/warehouses", tags=["Warehouses"])

@router.get("/")
def list_warehouses(
    db = Depends(get_db),
    user = Depends(get_current_user),
    service: WarehouseService = Depends()
):
    return service.list_all(db)
```

### Step 5: Add Forced RLS Migration in PostgreSQL
```sql
ALTER TABLE warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouses FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON warehouses
    FOR ALL TO nomo_api
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

---

## 4. Verification & Testing

Always execute the complete test suite before committing code:

```bash
cd backend
venv\Scripts\activate
pytest tests/ -v
```

### Verifications Performed:
1. `test_phase2_db_and_rls.py`: Confirms all tables with `tenant_id` have forced RLS and role `nomo_api` is non-superuser.
2. `test_phase2_cross_tenant_isolation.py`: Validates zero cross-tenant data leaks.
3. `test_phase3_tenant_setup.py`: Verifies setup wizard transaction and 428 guards.
4. `test_phase4_core_domains.py`: Confirms 1-click quote conversion, stock deduction, and double-entry balancing.
5. `test_phase5_print_engine.py`: Confirms autofit PDF generation and SHA-256 verification hash.
6. `test_phase7_system_verification.py`: Scans codebase to ensure zero hardcoded company names, GSTINs, or prefixes.
