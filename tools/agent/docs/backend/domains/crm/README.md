# CRM Domain
## What It Does
The CRM domain is a lightweight module within the ERP that tracks prospective clients as `Leads` and tracks qualified potentials as `Opportunities` with specific stages and expected revenue.

## Location: backend/domains/crm/

## Subdirectory Structure
- `models/`
  - `lead.py`
  - `opportunity.py`

## Database Models

### Lead (TenantBase)
Represents an early-stage inquiry or prospective customer.
- `id`: String (PK, UUID)
- `lead_name`: String (Indexed)
- `company_name`: String
- `email`: String
- `mobile`: String
- `status`: String (Default: "LEAD" — allowed: LEAD, INTERESTED, QUALIFIED, CONVERTED, LOST)
- `source`: String (Default: "DIRECT" — allowed: DIRECT, GEM, WEBSITE, REFERRAL)
- `city`: String
- `state`: String
- `notes`: Text
- `created_at`: DateTime

### Opportunity (TenantBase)
Represents a qualified deal moving through the sales pipeline.
- `id`: String (PK, UUID)
- `opportunity_name`: String (Indexed)
- `customer_id`: String (FK to account_masters)
- `lead_id`: String (FK to leads)
- `stage`: String (Default: "PROSPECTING" — allowed: PROSPECTING, QUALIFICATION, PROPOSAL, CLOSED_WON, CLOSED_LOST)
- `opportunity_amount`: Float (Default: 0.0)
- `probability_pct`: Float (Default: 50.0)
- `notes`: Text
- `items`: JSON (Pre-filled BOQ items)
- `created_at`: DateTime
- `expected_closing`: DateTime

## API Endpoints
*(No specific router files documented in scan; likely managed through standard or general CRUD APIs if present)*

## Pydantic Schemas
*(Not scanned in this module; could be relying on core models)*

## Service Functions
*(No specific service classes present in the scan)*

## Business Rules
- **Lead Status Progression:** Flows logically from LEAD -> INTERESTED -> QUALIFIED -> CONVERTED / LOST.
- **Opportunity Stages:** Flows from PROSPECTING -> QUALIFICATION -> PROPOSAL -> CLOSED_WON / CLOSED_LOST.
- An opportunity ties either back to a generic `Lead` or to an existing `customer_id` (`AccountMaster`), representing the transition of a new prospect into an actual customer account.

## How it Connects to Other Domains
- Connects to **Customers** via `customer_id` referencing `account_masters.id`.
- The JSON `items` field in `Opportunity` acts as a precursor to formal quotation BOQs (Bill of Quantities), loosely coupling with the **Quotations** domain.
