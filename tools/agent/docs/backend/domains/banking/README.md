# Banking Domain
## What It Does
The Banking domain is a specialized module for managing Bank Reconciliation Statements (BRS). It tracks individual line items from a bank statement (deposits and withdrawals) and reconciles them against entries in the ERP's General Ledger.

## Location: backend/domains/banking/

## Subdirectory Structure
- `models/`
  - `banking_models.py`
- `services/`
  - `banking_service.py`

## Database Models

### BankStatementEntry (TenantBase)
- `id`: String (PK, UUID)
- `bank_account_id`: String (FK to ledger_accounts.id)
- `transaction_date`: DateTime
- `cheque_reference`: String (Nullable)
- `description`: String
- `deposit`: Float (Default: 0.0)
- `withdrawal`: Float (Default: 0.0)
- `is_reconciled`: Boolean (Default: False)
- `reconciled_date`: DateTime
- `gl_entry_id`: String (FK to journal_entries.id)

## API Endpoints
*(No routers explicitly scanned; this logic is likely accessed through core finance routers or automated cron jobs)*

## Pydantic Schemas
*(Not present in the scanned module output)*

## Service Functions

### `reconcile_bank_entry`
- **Input:** `db`, `statement_id`, `gl_entry_id`, `user_id`, `client_ip`
- **Output:** `BankStatementEntry`
- **Business Logic:** Finds a `BankStatementEntry`, sets `is_reconciled` to True, stamps the `reconciled_date`, and links it to a `gl_entry_id` (representing the ERP accounting match). Saves an audit trail log indicating successful BRS action.

## Business Rules
- **BRS Tracking:** A bank transaction is considered reconciled only when `is_reconciled = True` and a valid `gl_entry_id` connects it to the internal accounting system.

## How it Connects to Other Domains
- Tightly coupled with the **Finance/Accounting** domain, specifically linking to `ledger_accounts.id` (the Bank's chart of account) and `journal_entries.id` (the specific ERP transaction).
