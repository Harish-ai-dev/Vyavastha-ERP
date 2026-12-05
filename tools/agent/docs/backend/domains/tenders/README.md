# Tenders Domain
## What It Does
The Tenders domain manages the bidding pipeline, specifically focusing on Government e-Marketplace (GeM) tenders. It tracks tender opportunities, expected EMD amounts, statuses, and includes sophisticated document generation engines to automate the creation of mandatory GeM Annexures (like MII certificates, Non-Blacklisting declarations) and formatted Bid PDFs.

## Location: backend/domains/tenders/

## Subdirectory Structure
- `routers/`
  - `m06_gem.py`
  - `tenders_router.py`
  - `tenders_v1.py`
- `services/`
  - `gem_docs_engine.py`
  - `gem_document_engine.py`
  - `tender_engine.py`

## Database Models

### GeMTender (TenantBase)
*(Fields inferred from schemas and router implementations)*
- `id`: String (PK, UUID)
- `tender_number`: String
- `authority_name`: String
- `department`: String
- `bid_end_date`: DateTime
- `emd_amount`: Float
- `estimated_value`: Float
- `notes`: Text
- `status`: String

### GeMTenderItem (TenantBase)
- `tender_id`: String (FK to GeMTender)
- `item_description`: String
- `quantity`: Float
- `unit_price`: Float
- `total_price`: Float

### CustomGemTemplate (TenantBase)
*(Inferred)* Template model for generating custom GeM documents.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/gem/tenders` | (M06) Returns a mock pipeline of GeM tenders and checklists. |
| POST | `/gem/documents/generate` | (M06) Generates standard Annexure PDFs (MII, Non-Blacklisting). |
| GET | `/` (in tenders_router) | Lists all base tenders. Rate limit 120/min. |
| GET | `/` (in tenders_v1) | Lists all GeM Tenders. |
| POST | `/` (in tenders_v1) | Create a new GeM Tender and its line items. |
| GET | `/{tender_id}` | Get specific tender details. |
| PUT | `/{tender_id}` | Update tender details and recreate line items. |
| PATCH | `/{tender_id}/status` | Update tender status. |
| GET | `/{tender_id}/pdf` | Downloads the main Bid PDF generated via `tender_engine`. |
| GET | `/templates` | Get custom GeM document templates. |
| POST | `/templates` | Create a custom GeM template. |
| POST | `/{tender_id}/custom-document` | Generates a custom PDF based on dynamic JSON blocks and saves to disk. |

## Pydantic Schemas

### TenderCreate
- `tender_number`: str
- `authority_name`: str
- `department`: Optional[str]
- `bid_end_date`: Optional[datetime]
- `emd_amount`: float
- `estimated_value`: float
- `notes`: Optional[str]
- `items`: List[TenderItemCreate]

### TenderItemCreate
- `item_description`: str
- `quantity`: float
- `unit_price`: float

## Service Functions

### `GeMDocumentEngine.generate_document`
- **Input:** `doc_type`, `tender_id`, `company`, `signatory`
- **Business Logic:** Automates standard GeM Annexures (MII_CERTIFICATE, NON_BLACKLISTING, COVER_LETTER). Returns text/mock representation (which would be passed to a PDF builder in production).

### `generate_custom_gem_document`
- **Input:** `payload`, `settings`, `company_info`
- **Business Logic:** Uses `reportlab` to construct a dynamic, highly customized PDF based on an array of blocks (paragraphs, tables, headings, page breaks). Defines strict A4 formatting, fonts, and headers/footers.

### `generate_tender_pdf`
- **Input:** `tender`, `settings`
- **Business Logic:** Uses `reportlab` to generate a standard "TECHNICAL & FINANCIAL BID COVER" PDF for a given GeM tender.

## Business Rules
- **Item Updates:** Updating a tender via PUT completely wipes existing items (`db.query(...).delete()`) and recreates them from the payload.
- **Custom Document Generation:** Custom documents are generated and then actively written to the host filesystem (e.g., `D:\output\<company>\GEM\<bid>\`), requiring directory creation and permission checks.

## How it Connects to Other Domains
- Pulls company details and print settings from **Core / System Settings** (e.g., `SystemSettings.company_name`).
