# 🔌 Vyavastha ERP — REST API Reference (v1 Multi-Tenant)

The Vyavastha ERP backend provides a high-throughput, async REST API running on port `20203`. All endpoints are prefixed with `/api/v1`.

---

## 1. General API Information

- **Base URL**: `http://127.0.0.1:20203/api/v1`
- **Frontend URL**: `http://localhost:20202`
- **Interactive OpenAPI Documentation**: `http://127.0.0.1:20203/docs`
- **OpenAPI Schema (JSON)**: `http://127.0.0.1:20203/openapi.json`
- **Content-Type**: `application/json` (or `application/pdf` for binary document streams)
- **Error Standard**: RFC 7807 Problem Details on all 4xx/5xx responses.

---

## 2. Authentication & Authorization

Authentication is mediated via Supabase Auth using asymmetric ES256 Bearer JWTs.

### 2.1 Authenticated Header
All protected API requests must include the Bearer token in the `Authorization` header:
```http
Authorization: Bearer <supabase_es256_token>
```
*Note: Tokens signed with HS256 are rejected immediately.*

### 2.2 Tenant Context
- Routes are structured strictly as `/api/v1/*`.
- **Zero Tenant or Username in URLs**: The tenant ID is never passed as a route or query parameter. The backend derives the tenant ID from the token's authenticated principal via `tenant_users` mapping and sets `app.tenant_id` within the active transaction.

---

## 3. Core Onboarding & Setup Endpoints

### 3.1 Get Current User & Setup Status
`GET /api/v1/me`

Returns the authenticated user's profile and whether their tenant has completed the initial setup wizard.

**Response (`200 OK`):**
```json
{
  "id": "e0b8214f-37ab-4b2a-8c90-95b77c570b1a",
  "email": "owner@company.com",
  "name": "Admin User",
  "tenant_id": "8f8b1a20-3b2e-4b6a-93e1-7d1f92e44312",
  "role": "owner",
  "setup_required": false
}
```

### 3.2 Tenant Setup Wizard
`POST /api/v1/setup`

Executes the atomic, idempotent multi-tenant setup process in **ONE single database transaction**:
- Persists legal company name, address, state, and PIN.
- Validates GSTIN, PAN, and verifies state code match.
- Configures fiscal year start and books start date.
- Initializes series prefixes for quotations and invoices (max 16 chars).
- Seeds standard Chart of Accounts from data template.
- Creates tax ledgers and maps account roles (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`).
- Sets `setup_completed_at` timestamp.

**Request Body:**
```json
{
  "company_name": "Acme Industrial Solutions Pvt Ltd",
  "address_line1": "Plot 42, Sector 18",
  "state": "Maharashtra",
  "pin": "400001",
  "state_code": "27",
  "registration_type": "REGULAR",
  "gstin": "27AAPCA1234A1Z5",
  "pan": "AAPCA1234A",
  "fy_start": "2026-04-01",
  "books_start": "2026-04-01",
  "quote_prefix": "QT-2026-",
  "invoice_prefix": "INV-2026-",
  "owner_name": "Operations Lead",
  "owner_designation": "Managing Director"
}
```

**Response (`200 OK`):**
```json
{
  "status": "success",
  "tenant_id": "8f8b1a20-3b2e-4b6a-93e1-7d1f92e44312",
  "setup_completed_at": "2026-10-13T10:00:00Z"
}
```

---

## 4. Setup Gate & RFC 7807 Error Responses

If a tenant has not completed `/api/v1/setup`, all business routes return **HTTP 428 Precondition Required**.

**Example 428 Response:**
```json
{
  "type": "https://erp.local/errors/setup-required",
  "title": "Setup Required",
  "status": 428,
  "detail": "Tenant setup wizard must be completed before accessing business routes.",
  "error_code": "SETUP_REQUIRED",
  "instance": "/api/v1/parties",
  "timestamp": "2026-10-13T10:05:00Z"
}
```

**Example 422 Validation Error Response (Missing Business Data):**
```json
{
  "type": "https://erp.local/errors/validation-error",
  "title": "Unprocessable Entity",
  "status": 422,
  "detail": "Statutory validation failed. Business fields cannot be empty.",
  "error_code": "STATUTORY_VALIDATION_FAILED",
  "invalid_params": [
    { "field": "gstin", "issue": "GSTIN state code 27 does not match address state code 07" }
  ]
}
```

---

## 5. Parties & Master Accounts API (`/api/v1/parties`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/parties` | List parties (customers & vendors) with pagination |
| `POST` | `/api/v1/parties` | Create customer or supplier with GSTIN/PAN validation |
| `GET` | `/api/v1/parties/{id}` | Retrieve party details and ledger balances |
| `PUT` | `/api/v1/parties/{id}` | Update party details |

---

## 6. Inventory & Stock API (`/api/v1/inventory`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/inventory/items` | List inventory items, HSN/SAC codes, and stock levels |
| `POST` | `/api/v1/inventory/items` | Create new inventory SKU or service item |
| `GET` | `/api/v1/inventory/stock-entries` | View immutable stock ledger history |

---

## 7. Quotations API (`/api/v1/quotations`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/quotations` | List quotations with search and filters |
| `POST` | `/api/v1/quotations` | Create a quotation with line items and GST split |
| `GET` | `/api/v1/quotations/{id}` | Retrieve quotation details |
| `PUT` | `/api/v1/quotations/{id}` | Update draft quotation |
| `POST` | `/api/v1/quotations/{id}/approve` | Mark quotation as approved |
| `POST` | `/api/v1/quotations/{id}/convert-to-invoice` | **1-Click Conversion** to draft sales invoice |
| `GET` | `/api/v1/quotations/{id}/pdf` | Render & stream on-demand quotation PDF |

---

## 8. Sales Invoices API (`/api/v1/sales/invoices`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/sales/invoices` | List sales invoices with pagination |
| `POST` | `/api/v1/sales/invoices` | Create draft sales invoice (GST Rule 46 compliant) |
| `GET` | `/api/v1/sales/invoices/{id}` | Retrieve invoice details |
| `POST` | `/api/v1/sales/invoices/{id}/submit` | **Atomic Submission**: Marks invoice submitted, reduces stock in stock ledger, and auto-posts balanced GL entries in ONE transaction |
| `GET` | `/api/v1/sales/invoices/{id}/pdf` | Render & stream signed, sealed, QR-stamped invoice PDF |

---

## 9. Accounting & General Ledger API (`/api/v1/accounting`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/accounting/accounts` | Chart of Accounts hierarchy |
| `GET` | `/api/v1/accounting/journals` | Journal entries with double-entry debits/credits |
| `POST` | `/api/v1/accounting/journals` | Post manual journal (strictly enforces `total_debit == total_credit`) |
| `GET` | `/api/v1/accounting/ledger` | General Ledger transactions for a specific account |

---

## 10. Public Document Verification API (`/api/v1/verify/{token}`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/verify/{token}` | Public verification endpoint for QR code scans |

**Public Verification Response (`200 OK`):**
```json
{
  "valid": true,
  "document_type": "TAX_INVOICE",
  "document_number": "INV-2026-0042",
  "issuer": "Acme Industrial Solutions Pvt Ltd",
  "recipient": "Beta Enterprises",
  "issued_date": "2026-10-13",
  "total_amount": 118000.00,
  "sha256_hash": "a4b5c6d7e8f90123456789abcdef0123456789abcdef0123456789abcdef0123",
  "signed_at": "2026-10-13T10:15:00Z"
}
```
