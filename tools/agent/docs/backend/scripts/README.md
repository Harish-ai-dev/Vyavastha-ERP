# Backend Scripts

## Purpose
The `scripts/` directory contains an array of developer tools and administrative automation functions. This includes schema migrations, data imports from legacy databases (SQLite/QuotePro), database backups, web scraping diagnostics, and a rigorous suite of end-to-end integration tests (Phases 1 through 10).

## Scripts Overview

| Filename | Purpose | Execution |
|---|---|---|
| `backup_engine.py` | Backs up PostgreSQL DB using `pg_dump` to `D:\DATA\backups`. Runs on startup. | `python scripts/backup_engine.py` |
| `create_tables.py` | Bootstraps SQLAlchemy master tables and default tenant tables. | `python scripts/create_tables.py` |
| `import_jogi_data.py` | Heavy migrator mapping QuotePro SQLite schemas to PostgreSQL tenant schemas. | `python scripts/import_jogi_data.py` |
| `migrate_quotations.py` | Adds quotation-related columns via raw `ALTER TABLE` execution. | `python scripts/migrate_quotations.py` |
| `migrate_sqlite.py` | PostgreSQL auto-migrator (applies missing columns). Legacy SQLite auto-migrate is deprecated. | Called automatically on server startup. |
| `migrate_validity.py` | Adds `quotation_default_validity_days` column via raw SQL. | `python scripts/migrate_validity.py` |
| `migration_add_company_details.py` | SQLAlchemy script appending address/phone/email settings. | `python scripts/migration_add_company_details.py` |
| `migration_remove_extra_contacts.py` | SQLAlchemy script dropping deprecated columns from `system_settings`. | `python scripts/migration_remove_extra_contacts.py` |
| `scrape_test.py` | Proof-of-concept urllib script testing ClearTax DOM scraping for GSTINs. | `python scripts/scrape_test.py` |
| `verify_all_endpoints.py` | Tests full FastAPI app via `TestClient`. Checks customer creation, quote to sales flows, and restores. | `python scripts/verify_all_endpoints.py` |
| `verify_phase1.py` | Verifies backup zip integrity, DB connect, AES-256 encryption, core routes. | `python scripts/verify_phase1.py` |
| `verify_phase2.py` | Verifies `taxes_and_totals`, state machines, PDF generation, quote routes. | `python scripts/verify_phase2.py` |
| `verify_phase3.py` | Verifies general ledger double-entry balancing. | `python scripts/verify_phase3.py` |
| `verify_phase4.py` | Verifies 3-Way Matching engine (PO qty vs Received qty vs Invoiced qty). | `python scripts/verify_phase4.py` |
| `verify_phase5.py` | Verifies stock ledger Moving Average Valuation calculation. | `python scripts/verify_phase5.py` |
| `verify_phase6.py` | Verifies Regional India module (GSTIN validations, E-Invoice schema). | `python scripts/verify_phase6.py` |
| `verify_phase7.py` | Verifies Project P&L and profit margin calculations. | `python scripts/verify_phase7.py` |
| `verify_phase8.py` | Verifies CRM lead and opportunity pipeline status transitions. | `python scripts/verify_phase8.py` |
| `verify_phase9.py` | Verifies Asset Depreciation calculations (Straight-Line & Declining). | `python scripts/verify_phase9.py` |
| `verify_phase10.py` | Verifies HRMS Salary Slip computation engine. | `python scripts/verify_phase10.py` |
| `verify_print_engine.py`| Verifies template registration and flowable table builder functionality. | `python scripts/verify_print_engine.py` |

### Key Details
- **`migrate_sqlite.py`**: Executes massive `ALTER TABLE` blocks via `psycopg2` checking for missing columns globally across tenant schemas.
- **`backup_engine.py`**: Locates Postgres executables, builds `.sql` dump archives using `subprocess.run`, and retains them in `BACKUPS_DIR`.
- **`import_jogi_data.py`**: Specifically maps tables `client` -> `account_masters`, `product` -> `items`, `quotation` -> `invoices`, maintaining relation mapping for the default "jogi" schema.
