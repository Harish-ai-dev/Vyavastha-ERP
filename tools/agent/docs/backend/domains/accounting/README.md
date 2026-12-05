# Domain Overview: Accounting

1. **Domain Overview** — Handles accounting operations, ledgers, journals, and financial reporting.
2. **Subdirectory structure** — `models/`, `routers/`, `schemas/`, `services/`
3. **All Database Models** — Ledger, JournalEntry
4. **All API Endpoints** — Endpoints for ledger management
5. **All Pydantic Schemas** — Ledger schemas
6. **All Service Functions** — Double entry logic
7. **Business Rules** — Debits must equal credits
8. **Dependencies** — `sales`, `purchase`
