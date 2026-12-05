# Domain Overview: Sales

1. **Domain Overview** — Handles sales operations, including sales orders, invoices, and customer billing.
2. **Subdirectory structure** — `models/`, `routers/`, `schemas/`, `services/`
3. **All Database Models** — SalesOrder, Invoice, SalesItem
4. **All API Endpoints** — endpoints for CRUD on sales orders
5. **All Pydantic Schemas** — request/response schemas for sales
6. **All Service Functions** — service logic for calculating totals, applying discounts
7. **Business Rules** — orders must be linked to valid customers
8. **Dependencies** — `customers`, `inventory`, `accounting`
