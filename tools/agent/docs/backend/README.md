# Backend Directory

## Overview
The `backend` directory serves as the root of the Vyavastha FastAPI backend application. It orchestrates the primary server entry point, database engine connectivity, custom encryption middlewares, and startup/migration routines. It connects isolated domain-specific routers and provides the underlying Multi-Tenant PostgreSQL database architecture.

## File Tree (Root Files)

| File | Description |
|---|---|
| `main.py` | The main entry point for the FastAPI backend application. |
| `database.py` | Manages SQLAlchemy database connections for Master and multi-tenant schemas. |
| `encryption.py` | Custom FastAPI middleware providing AES-256 (CBC) payload encryption/decryption. |
| `requirements.txt` | Specifies Python dependencies for the backend. |
| `.env` | Environment variable configuration file. |
| `backup.bat` | Windows Batch script to execute pg_dump on the PostgreSQL database. |
| `dev.bat` | Windows Batch script to launch Uvicorn development server. |
| `migrate.bat` | Batch script to manually run the Python auto-migration function. |
| `check_role.py` | Script to verify the assigned role of user 'jogi'. |
| `check_server.py` | Script testing if the API is responding on ports 8000/8001. |
| `dump_routes.py` | Diagnostic script that dumps all registered FastAPI routes. |
| `force_migration.py` | Forcefully appends `cess_amount` column via raw SQL injection. |
| `migrate_items.py` | SQLAlchemy script migrating `sort_order` across multiple item tables. |
| `update_db.py` | SQLAlchemy script updating `system_settings` prefixes/sequences. |
| `SAASPY*.py` | ReportLab PDF generation script prototypes for tax invoices. |
| `scratch_migrate_fix.py` | Script used to dynamically rewrite source code to inject raw SQL. |
| `test_*.py` | Various isolation scripts for endpoints, modules, and direct DB testing. |

## Subdirectories

| Directory | Purpose |
|---|---|
| `core/` | System-wide utility functions (encryption, auditing, configs, auto-numbering). |
| `models/` | SQLAlchemy ORM definitions for Master and Tenant databases. |
| `schemas/` | Pydantic v2 schemas used for HTTP request/response validation. |
| `routers/` | Shared/generic API route controllers (settings, sync, licenses, jobs). |
| `services/` | Business logic services (calculations, tax engine, e-invoice mockup, licenses). |
| `scripts/` | Migration, initialization, backup, data import, and verification scripts. |
| `print_engine/` | Dynamic ReportLab-based PDF document generation with auto-scaling algorithms. |
| `regional/` | India-specific tax compliance, GSTIN validations, and Place of Supply rules. |
| `api_controllers/` | State machine validation and complex taxes/totals logic. |

## Key Startup Flow
When `main.py` boots, it follows this sequence:
1. **Initialize App:** `FastAPI()` app is instantiated.
2. **Middleware Stack:**
   - **CORSMiddleware:** Added to allow cross-origin requests.
   - **EncryptionMiddleware:** Added to decrypt/encrypt payloads using AES-256 (intercepts bodies with `x-encrypted: 1`).
   - Exception handlers and request loggers are mounted.
3. **Routers Loading:** `register_all_routers(app)` is executed to import and mount all module endpoints.
4. **Startup Event (`@app.on_event("startup")`):**
   - Triggers `auto_migrate_postgres()` to auto-sync schema.
   - Triggers `run_auto_backup()` to backup existing DB asynchronously.
   - Triggers `seed_default_accounts()` to populate standard ledger tables.

## Environment Variables
- `FSM_SECRET_KEY`: JWT signing secret (hardcoded in dev).
- `DATABASE_URL`: PostgreSQL connection string (e.g., `postgresql://postgres:pass@localhost/vyavastha`).
- `FSM_DEV_MODE`: Set to `1` to enable dummy admin fallback bypassing auth.
- `PAYLOAD_ENCRYPTION_KEY`: AES-256 key for payload encryption via middleware.

## How to Start
Run the server manually using Uvicorn:
```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

## API Route Prefixes
- `/api/auth` (from domains)
- `/api/analytics`
- `/api/audit`
- `/api/dashboard`
- `/api/gst`
- `/api/jobs`
- `/api/license`
- `/api/settings`
- `/api/sites`
- `/api/sync`
- `/api/regional/india` (GST validation, e-way bills)
- Various `/api/*` prefixes for domain-specific controllers.
