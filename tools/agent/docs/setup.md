# ⚙️ Vyavastha ERP — Local Installation & Operational Setup Guide

This guide provides step-by-step instructions to configure, initialize, verify, and run Vyavastha ERP v1.

---

## 1. Prerequisites

| Component | Minimum Version | Recommended | Notes |
|---|---|---|---|
| **Python** | `3.10` | `3.11` or `3.12` | Required for FastAPI backend and ReportLab print engine. |
| **Node.js** | `18.18.0` | `20.x` LTS | Required for Next.js 16 App Router frontend. |
| **Docker** | Docker 24+ | Docker Desktop / Engine | Hosts the trimmed Supabase container stack (PostgreSQL 15+, GoTrue Auth, Kong gateway). |
| **PostgreSQL Client** | `15+` | `15+` or `16+` | Standard `psql` for database inspection. |

---

## 2. Infrastructure Setup (Trimmed Supabase)

Vyavastha runs against a trimmed Supabase environment containing only Postgres, GoTrue Auth, and Kong (Studio only enabled on demand):

```bash
# 1. Navigate to supabase directory
cd supabase

# 2. Start core database and auth containers
docker compose up -d

# 3. Verify containers are running healthy
docker compose ps
```

The database listens locally on `127.0.0.1:5432` and GoTrue Auth via Kong on `http://127.0.0.1:8000`.

---

## 3. Database Role & Migration Setup

Run the migrations to establish the non-superuser application role and forced Row-Level Security:

1. **Verify or create the application role**:
   ```sql
   CREATE ROLE nomo_api WITH LOGIN PASSWORD 'nomo_secret_password';
   ALTER ROLE nomo_api NOSUPERUSER NOBYPARSRLS;
   ```
2. **Apply schema migrations**:
   - Creates all core domain tables with `tenant_id`.
   - Executes `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;`
   - Executes `ALTER TABLE <table_name> FORCE ROW LEVEL SECURITY;`
   - Grants `SELECT, INSERT, UPDATE, DELETE` to `nomo_api` on domain tables.
   - Grants only `SELECT, INSERT` on `audit_log` (INSERT-only audit policy).

---

## 4. Backend Service Startup (FastAPI Native on Port 20203)

Open a terminal dedicated to the backend service:

```bash
cd backend

# 1. Create and activate virtual environment
python -m venv venv
venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start Uvicorn with single worker and no reload (low load rule)
uvicorn main:app --host 127.0.0.1 --port 20203 --workers 1
```

The backend is accessible at `http://127.0.0.1:20203/api/v1` and interactive Swagger docs at `http://127.0.0.1:20203/docs`.

---

## 5. Frontend Service Startup (Next.js 16 Native on Port 20202)

Open a second terminal for the frontend application:

```bash
cd frontend

# 1. Install Node dependencies
npm install

# 2. Build production bundles
npm run build

# 3. Launch native production server on port 20202
npm run start -- -p 20202
```

The web application is accessible at `http://localhost:20202`.

---

## 6. System Verification Suite

Before conducting live business operations, execute the automated verification test suite:

```bash
cd backend
venv\Scripts\activate

# Run all test phases (including RLS, double-entry balance, setup wizard, and PDF hash)
pytest tests/ -v
```

### Key Automated Tests Checked:
- `test_phase2_db_and_rls.py`: Verifies `nomo_api` is `NOSUPERUSER NOBYPARSRLS`, and fails if any table with `tenant_id` lacks `FORCE ROW LEVEL SECURITY`.
- `test_phase2_cross_tenant_isolation.py`: Verifies that Tenant A cannot read or mutate Tenant B records even with direct queries.
- `test_phase3_tenant_setup.py`: Verifies atomic single-transaction setup and 428 `SETUP_REQUIRED` guards.
- `test_phase4_core_domains.py`: Verifies 1-click quote-to-invoice conversion, stock deduction, and balanced double-entry GL journal posting.
- `test_phase5_print_engine.py`: Verifies ReportLab autofit, NumberedCanvas, PyMuPDF seal overlay, vector QR generation, and SHA-256 hash.
- `test_phase7_system_verification.py`: Verifies zero hardcoded business data via code grepping and full end-to-end integration.

---

## 7. First-Time Setup Wizard Flow

1. Navigate to `http://localhost:20202` in your browser.
2. Sign up or log in via Supabase Auth.
3. The frontend guard checks `GET /api/v1/me` and detects `setup_required: true`.
4. The user is automatically redirected to `/setup`.
5. Enter the company profile:
   - Legal company name, address, state, and PIN
   - Registration type (Regular / Composition)
   - GSTIN and PAN (state code matches address)
   - Books start date and financial year start
   - Quotation and Invoice number format prefixes (max 16 chars)
   - Owner name and designation
6. Click **Complete Setup**:
   - The backend runs `POST /api/v1/setup` in a single transaction.
   - Chart of Accounts, tax ledgers, and number series are seeded.
7. Redirects to `/dashboard` with full access to commercial operations.
