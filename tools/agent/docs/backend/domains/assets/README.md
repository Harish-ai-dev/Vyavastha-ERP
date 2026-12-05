# Assets Domain
## What It Does
The Assets domain handles the tracking, valuation, and depreciation of fixed assets within the organization. It complies with Indian accounting standards (Companies Act 2013 Schedule II and Ind AS 16), calculating Straight-Line (SLM) or Written Down Value (WDV) depreciation, and pushing those calculations as Journal Entries to the General Ledger.

## Location: backend/domains/assets/

## Subdirectory Structure
- `models/`
  - `asset.py`
  - `assets_models.py`
  - `asset_depreciation_schedule.py`
- `services/`
  - `assets_service.py`

## Database Models

### Asset (TenantBase)
- `id`: String (PK, UUID)
- `asset_name`: String (Indexed)
- `item_id`: String (FK to items)
- `asset_category`: String (Default: "EQUIPMENT")
- `gross_purchase_amount`: Float
- `salvage_value`: Float
- `current_value`: Float
- `depreciation_method`: String (STRAIGHT_LINE, DOUBLE_DECLINING, SLM, WDV)
- `total_number_of_depreciations`: Integer (Years, Default: 5)
- `frequency_of_depreciation`: Integer (Months, Default: 12)
- `status`: String (DRAFT, SUBMITTED, FULLY_DEPRECIATED, SOLD)
- `custodian_id`: String
- `customer_id`: String (FK to account_masters)
- `location`: String
- `purchase_date`: DateTime
- `created_at`: DateTime

### AssetDepreciationSchedule (TenantBase)
- `id`: String (PK, UUID)
- `asset_id`: String (FK to assets)
- `schedule_date`: DateTime
- `depreciation_amount`: Float
- `accumulated_depreciation_amount`: Float
- `journal_entry_id`: String (FK to journal_entries)
- `is_posted`: Boolean
- `created_at`: DateTime

## API Endpoints
*(Handled through standard CRUD generic endpoints or integrated directly into finance closing routines; no standalone router explicitly scanned here)*

## Pydantic Schemas
*(Not present in the scanned module output)*

## Service Functions

### `calculate_schedule_ii_depreciation`
- **Input:** `asset: Asset`, `days_in_period: int = 365`
- **Output:** Float (Depreciation amount)
- **Business Logic:** Calculates depreciation based on Companies Act 2013 Schedule II.
  - SLM: `(cost - salvage) / life`
  - WDV Rate: `1 - (Salvage / Cost) ^ (1 / Useful_Life)`. Fallback to 40% if calculation fails.
  - Computes period depreciation based on `days_in_period`. Caps it at `book_val - salvage`.

### `run_asset_depreciation_posting`
- **Input:** `db`, `asset_id`, `days_in_period`, `user_id`, `client_ip`
- **Output:** Dictionary indicating posted depreciation and new book value.
- **Business Logic:** Looks up the asset, computes the depreciation, updates `accumulated_depr` and `current_book_value`, and creates an audit log. Implicitly relates to posting an Ind AS 16 Journal Entry (Dr. Depreciation Expense, Cr. Accumulated Depreciation).

## Business Rules
- **Salvage Value:** If not provided, assumed to be 5% of cost per Schedule II defaults.
- **Depreciation Rate Fallback:** Hardcoded to 40% WDV (standard rate for IT equipment) if formula calculation errors out.
- Assets tie directly back to `items` (purchase) or `account_masters` (customer site deployment).

## How it Connects to Other Domains
- Connects to **Inventory** via `item_id`.
- Connects to **Customers** via `customer_id`.
- Heavily relies on **Accounting/Finance** domain by posting to `domains.accounting.services.gl_engine.post_gl_entry` and recording `journal_entry_id`.
