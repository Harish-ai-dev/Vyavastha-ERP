# RMA Domain
## What It Does
The RMA (Return Merchandise Authorization) domain is a lightweight module used to track items sent in for repair, replacement, or return. It logs the fault descriptions and tracks the resolution status of specific serialized items.

## Location: backend/domains/rma/

## Subdirectory Structure
- `routers/`
  - `rma_router.py`

*(Models are assumed to be loaded globally or reside elsewhere as per the domain scan).*

## Database Models

### RMARepairItem
*(Inferred from router)*
- `id`: UUID / String
- `job_id`: String (Reference to a repair job or ticket)
- `item_name`: String
- `serial_number`: String
- `fault_description`: String
- `status`: String (e.g., RECEIVED, IN_REPAIR, REPAIRED, RETURNED)

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/rma` | Fetches a list of all RMA items and their repair status. Rate limited to 120/min. |

## Pydantic Schemas
*(None explicitly scanned in this domain)*

## Service Functions
*(None explicitly scanned in this domain)*

## Business Rules
- Exposes a simple registry to track the lifecycle of faulty equipment by its `serial_number`.

## How it Connects to Other Domains
- Likely interfaces with **Inventory** (for serialized items) and potentially **Sales/Customers** (to track who returned the item and under what warranty/job ID).
