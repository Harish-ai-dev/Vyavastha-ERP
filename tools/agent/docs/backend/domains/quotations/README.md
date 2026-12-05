# Quotations Domain
## What It Does
The Quotations domain is responsible for creating, managing, and generating PDFs for sales quotations sent to customers. It handles pricing, tax calculations (CGST/SGST vs IGST), discounting, terms & conditions, extra sections, and managing BOQ (Bill of Quantities) items. It also allows saving quotation text and line items as reusable templates.

## Location: backend/domains/quotations/

## Subdirectory Structure
- `models/`
  - `m01_quotations.py`
  - `quotations_models.py`
- `routers/`
  - `m01_quotations.py`
  - `quotations_router.py`
  - `quotations_v1.py`
- `schemas/`
  - (Multiple schemas such as `quotations_schemas.py` and `m01_quotations.py`)
- `services/`
  - `m01_quotation_service.py`
  - `quotations_service.py`
  - `quotation_engine.py`

## Database Models

### Quotation (TenantBase)
- `id`: String (PK)
- `quote_number`: String (Unique, Indexed)
- `customer_id`: String (FK to account_masters)
- `place_of_supply`: String
- `salutation`: String
- `subject`: String
- `introduction`: Text
- `product_scope_of_work`: Text
- `custom_scope_of_work`: Text
- `source`: String (Default: "DIRECT")
- `subtotal`: Float
- `discount`: Float
- `tax_type`: String (Default: "CGST_SGST")
- `tax_rate`: Float (Default: 18.0)
- `cgst_amount`: Float
- `sgst_amount`: Float
- `igst_amount`: Float
- `cess_amount`: Float
- `round_off`: Float
- `gross_total`: Float
- `amount_in_words`: String
- `status`: String (Default: "DRAFT")
- `notes`: Text
- `terms_conditions`: Text
- `extra_sections`: JSON
- `print_template_type`: String (Default: "vyavastha")
- `created_at`: DateTime
- `updated_at`: DateTime
- `valid_until`: DateTime

### QuotationItem (TenantBase)
- `id`: String (PK)
- `quotation_id`: String (FK to quotations)
- `item_id`: String (FK to items)
- `sort_order`: Integer
- `description`: Text
- `scope_of_work`: Text
- `unit`: String (Default: "Nos")
- `quantity`: Float
- `unit_price`: Float
- `cgst_amount`: Float
- `sgst_amount`: Float
- `igst_amount`: Float
- `cess_amount`: Float
- `total`: Float

### QuotationTemplate (TenantBase)
- `id`: String (PK)
- `name`: String (Unique)
- `salutation`: String
- `subject`: String
- `introduction`: Text
- `product_scope_of_work`: Text
- `custom_scope_of_work`: Text
- `notes`: Text
- `terms_conditions`: Text
- `boq_items`: JSON
- `extra_sections`: JSON

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/quotations` | List all quotations. Rate limited to 120/min. |
| POST | `/quotations` | Create a quotation. Rate limited to 60/min. Records audit log. |
| GET | `/quotations/{quote_id}` | Get detailed data for a specific quotation. |
| PATCH | `/quotations/{quote_id}/status` | Update quotation status (e.g., Cancel, Approve). Records audit log. |
| DELETE | `/quotations/{quote_id}` | Delete quotation. |

## Pydantic Schemas

### QuotationItemCreate
- `item_id`: Optional[str] (defaults to 'custom')
- `description`: str
- `scope_of_work`: Optional[str]
- `quantity`: int (Default 1)
- `unit_price`: float

### QuotationCreate
- `quote_number`: Optional[str]
- `customer_id`: str
- `place_of_supply`: Optional[str]
- `salutation`: Optional[str]
- `subject`: Optional[str]
- `introduction`: Optional[str]
- `product_scope_of_work`: Optional[str]
- `custom_scope_of_work`: Optional[str]
- `source`: Optional[str]
- `tax_rate`: Optional[float]
- `discount`: Optional[float]
- `notes`: Optional[str]
- `terms_conditions`: Optional[str]
- `valid_until`: Optional[str]
- `extra_sections`: Optional[List[dict]]
- `print_template_type`: Optional[str]
- `items`: List[QuotationItemCreate]

## Service Functions

### `create_quotation`
- **Input:** JSON payload/Pydantic model of the quotation, DB session.
- **Output:** DB model of the saved quotation.
- **Business Logic:** Automatically assigns a quotation number if not provided by polling `generate_document_number`. It calculates total discounts, computes CGST/SGST vs IGST using `TaxEngine.calculate_gst` based on `place_of_supply` vs `home_state_code`. It loops through items to save them with their respective calculated tax portions and round off the `gross_total`. Lastly, it runs `amount_in_words` for standard formatting.

### `generate_quotation_pdf`
- **Input:** `quote_id`, `template_type`
- **Business Logic:** Uses `quotation_engine.generate_pdf` to create the final document on demand. Gathers settings for logo, company name, GST, and terms formatting (via `_clean_terms_conditions`).

## Business Rules
- Tax calculation logic assumes IGST if the `place_of_supply` state code is different from the tenant's `home_state_code`. Otherwise, splits it evenly into CGST and SGST.
- Rounding is actively performed on the final `gross_total` to the nearest integer, and the difference is recorded in `round_off`.
- Validity dates for quotations can be explicitly set or defaulted to a tenant setting `quotation_default_validity_days` from the creation date.
- PDF generation is strictly "on-demand" (when a user clicks Print) to speed up the saving process of new quotations.

## How it Connects to Other Domains
- Connects to the **CRM/Accounts** domain through the `customer_id` which references `account_masters`.
- Uses `TaxEngine` from core services to apply taxes.
- Fetches from `items` master data, though it heavily supports "custom" (unregistered) items in BOQ lines.
- Can be "converted to sale" which implies a hand-off to the **Sales/Invoicing** domain.
