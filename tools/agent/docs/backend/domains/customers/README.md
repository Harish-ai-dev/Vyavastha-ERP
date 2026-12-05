# Customers Domain
## What It Does
The Customers domain is primarily responsible for managing ledger account masters (including Sundry Debtors and Creditors), their contact information, addresses, tax numbers (GSTIN/PAN), and opening balances. It includes tools to autofetch GSTIN details and handles bulk importation of accounts via CSV. It serves as a centralized master data module supporting both sales (customers) and other ledger groups.

## Location: backend/domains/customers/

## Subdirectory Structure
- `models/`
  - `customers_models.py`
- `routers/`
  - `customers_router.py`
  - `customers_v1.py`
  - `masters_v1.py`
- `schemas/`
  - `customers_schemas.py`
- `services/`
  - `customers_service.py`

## Database Models

### AccountMaster (TenantBase)
*(Imported and extended from models.core)*
- `id`: String (PK, UUID)
- `account_code`: String (Unique generated sequence)
- `party_name`: String
- `print_name`: String
- `group_name`: String (e.g., 'SUNDRY_DEBTORS')
- `gstin`: String
- `pan_number`: String
- `state_code`: String
- `state_name`: String
- `contact_name`: String
- `contact_phone`: String
- `contact_email`: String
- `billing_address`: String
- `shipping_address`: String
- `opening_balance`: Float

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/` (in customers_router) | Returns all customers/accounts. Rate limited 120/min. |
| POST | `/` (in customers_router) | Create a single account master. Rate limited 60/min. |
| PUT | `/{customer_id}` | Update account master details by ID. |
| GET | `/autofetch-gstin/{gstin}` | Autofetches GSTIN details from third-party/core service. |
| GET | `/` (in customers_v1) | List accounts (accessible to all authenticated employees). |
| POST | `/` (in customers_v1) | Create customer (Admin/Supervisor). Generates `account_code`. |
| GET | `/{customer_id}` (in customers_v1) | Get specific customer by ID. |
| PUT | `/{customer_id}` (in customers_v1) | Update customer details. |
| POST | `/import` | Bulk import customers via CSV. Generates sequential IDs. |
| GET/POST | `/salesmen`, `/narrations`, `/item-groups`, `/units`, `/unit-conversions`, `/bill-sundries`, `/sale-types`, `/purchase-types`, `/tax-categories` | CRUD endpoints exposed via `masters_v1.py`. |

## Pydantic Schemas

### CustomerCreateSchema
- `party_name`: str (min_length=1)
- `group_name`: Optional[str] = "SUNDRY_DEBTORS"
- `gstin`: Optional[str] (Validated against `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`)
- `pan_number`: Optional[str] (Validated against `^[A-Z]{5}[0-9]{4}[A-Z]{1}$`)
- `state_code`: Optional[str] = "27"
- `state_name`: Optional[str]
- `print_name`: Optional[str]
- `contact_name`: Optional[str]
- `contact_phone`: Optional[str]
- `contact_email`: Optional[str]
- `billing_address`: Optional[str]
- `shipping_address`: Optional[str]
- `opening_balance`: Optional[float] = 0.0

## Service Functions

### `create_customer`
- **Input:** `db`, `data` (dict), `user_id`, `client_ip`
- **Output:** `AccountMaster` DB object.
- **Business Logic:** Parses dictionary input to create an `AccountMaster` record. Standardizes `group_name` to "SUNDRY_DEBTORS" by default, `state_code` to "27". Creates an audit trail record mapping the creation action.

## Business Rules
- **GSTIN & PAN Validation:** Strictly uses regex validators in Pydantic schemas. Invalid formats raise a `ValueError`.
- **Account Codes:** `customers_v1` generation relies on `SystemSettings.cust_prefix` and `SystemSettings.cust_sequence` to uniquely number new accounts.
- **Defaulting:** `group_name` defaults to `SUNDRY_DEBTORS` and `state_code` defaults to `27` (Maharashtra).

## How it Connects to Other Domains
- Used heavily by **Quotations**, **Sales**, and **Purchase** domains (where accounts represent customers or suppliers).
- Autofetch API utilizes `core.gstin_autofetch.autofetch_gstin_details`.
- Contains `masters_v1.py` which exposes basic CRUD operations for various auxiliary models (like `Salesman`, `TaxCategory`, `ItemGroup`) that are globally required across the ERP.
