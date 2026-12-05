# Cheques Domain
## What It Does
The Cheques domain is a very lightweight module that provides a registry for tracking physical cheques (both issued and received). It allows users to view cheque numbers, amounts, bank names, and their current clearance status.

## Location: backend/domains/cheques/

## Subdirectory Structure
- `routers/`
  - `cheques_router.py`

*(Note: Models are assumed to be located in a global `models` module or another domain based on the scan)*

## Database Models

### ChequeRegistry
*(Imported via global `models`, inferred fields based on router)*
- `id`: UUID / String
- `cheque_number`: String
- `bank_name`: String
- `amount`: Float
- `cheque_date`: DateTime/Date
- `status`: String (e.g., Pending, Cleared, Bounced)

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/cheques` | Retrieves a list of all cheque registry records. Rate limited to 120/min. |

## Pydantic Schemas
*(None defined in this specific directory)*

## Service Functions
*(None defined in this specific directory)*

## Business Rules
- Simply exposes a read-only list endpoint (GET `/cheques`) to monitor physical instrument statuses.

## How it Connects to Other Domains
- Connects to the **Finance/Accounting** domain, as physical cheques often represent incoming payments or outgoing vendor bills.
- Has potential crossover with the **Banking** domain for BRS reconciliation via the `cheque_number`.
