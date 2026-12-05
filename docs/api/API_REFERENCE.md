# FastAPI Backend API Reference & Endpoints Specification

## 1. Executive Summary
The Vyavastha ERP backend is exposed as a high-performance REST API powered by **FastAPI** running on **Port 20203**. It exposes structured JSON endpoints adhering to OpenAPI 3.1 standards with integrated Swagger UI documentation at `http://127.0.0.1:20203/docs`.

---

## 2. Authentication & Request Headers

### Authentication Protocol
Every authenticated request must provide a valid session JWT token:
* **Via Cookie**: `access_token=<JWT_TOKEN>` (Default for Next.js web application).
* **Via Authorization Header**: `Authorization: Bearer <JWT_TOKEN>` (For mobile applications and external API callers).

### Standard Response Headers
All API responses include standard security and anti-caching headers:
```http
Content-Type: application/json
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Cache-Control: no-cache, no-store, must-revalidate
```

---

## 3. Endpoints Directory by Functional Domain

### Domain 1: Authentication & Identity (`/api/v1/auth`)

| Method | Endpoint | Auth Required | Description |
|---|---|:---:|---|
| `POST` | `/api/v1/auth/register` | No | Self-registers a new SuperAdmin tenant workspace using an activation key |
| `POST` | `/api/v1/auth/login` | No | Authenticates user credentials and sets HttpOnly session cookie |
| `POST` | `/api/v1/auth/logout` | Yes | Invalidates session and clears active cookies |
| `GET` | `/api/v1/auth/me` | Yes | Returns authenticated user profile, permissions, and tenant details |
| `POST` | `/api/v1/auth/renew-key` | Yes | Applies a new license activation key to extend workspace validity |

---

### Domain 2: Quotations & Estimates (`/api/v1/quotations`)

| Method | Endpoint | Query Parameters | Description |
|---|---|---|---|
| `GET` | `/api/v1/quotations` | `party_id`, `status`, `limit`, `offset` | Lists quotations for active tenant |
| `POST` | `/api/v1/quotations` | — | Creates a new draft quotation with server GST calculation |
| `GET` | `/api/v1/quotations/{id}` | — | Fetches full quotation details including line items and party profile |
| `PUT` | `/api/v1/quotations/{id}` | — | Updates quotation items, terms, or party details |
| `PATCH` | `/api/v1/quotations/{id}/stage` | — | Transitions quotation pipeline stage (`DRAFT`..`CONVERTED`) |
| `GET` | `/api/v1/quotations/{id}/print` | `template`, `paper`, `disposition` | Renders and archives ReportLab PDF booklet in versioned vault |

#### Example Request: Generate Quotation PDF
```http
GET /api/v1/quotations/{id}/print?template=vyavastha_standard&paper=A4 HTTP/1.1
Host: 127.0.0.1:20203
Authorization: Bearer <JWT_TOKEN>
```
* **Response**: `200 OK` (`Content-Type: application/pdf`, `Content-Disposition: inline; filename="..."`).

---

### Domain 3: Sales Orders & Tax Invoices (`/api/v1/sales`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/sales/invoices` | Lists sales invoices with outstanding residual filters |
| `POST` | `/api/v1/sales/invoices` | Creates a tax invoice with atomic GL journal posting |
| `GET` | `/api/v1/sales/invoices/{id}` | Fetches invoice breakdown with itemized GST & linked `journal_entry_id` |
| `POST` | `/api/v1/sales/invoices/{id}/post` | Confirms/posts invoice to General Ledger |
| `GET` | `/api/v1/sales/invoices/{id}/print` | Generates official statutory Tax Invoice PDF (ReportLab) |
| `POST` | `/api/v1/accounting/reconcile` | Allocates payment (`PaymentVoucher` + GL) and reduces `amount_residual` |

---

### Domain 4: General Ledger, Finance, Inventory & Operations (`/api/v1/*`)

| Domain | Endpoints | Description |
|---|---|---|
| **Accounting & Finance** | `GET|POST /api/v1/accounting/journals`, `GET /trial-balance`, `GET /profit-and-loss`, `GET /balance-sheet`, `POST /accounting/reconcile`, `GET|POST /finance/ledger`, `GET|POST /finance/payments`, `GET|POST /cheques/`, `GET /gst/gstr1`, `GET /gst/gstr3b` | Double-entry journals, statements, cheques, payments, and GST returns |
| **Parties & Inventory** | `GET|POST|PUT|DELETE /api/v1/parties`, `GET|POST|PUT|DELETE /api/v1/inventory/items`, `POST /items/scan`, `POST /inventory/adjustments`, `GET|POST /inventory/warehouses`, `/stock-entries` | Customer/vendor master, HSN catalog, scanner lookup, stock movements |
| **Procurement** | `GET|POST|PUT /api/v1/purchases`, `/{id}/pdf`, `/api/v1/supplier-quotations`, `/api/v1/purchase-receipts`, `/api/v1/debit-notes` | Vendor bills, GRN inspection, RFQs, debit notes |
| **HR, CRM, Assets & Ops** | `/api/v1/hr/employees`, `/hr/salary-slips`, `/attendance/*`, `/crm/leads`, `/crm/opportunities`, `/assets`, `/rma`, `/tenders`, `/jobs`, `/projects`, `/audit/` | Complete tenant-scoped operational modules |
| `GET` | `/api/v1/accounting/reports/trial-balance` | Computes live balanced Trial Balance |
| `GET` | `/api/v1/accounting/reports/profit-loss` | Computes net P&L over specified date interval |
| `GET` | `/api/v1/accounting/reports/balance-sheet` | Compiles live Balance Sheet statement |

---

### Domain 5: Inventory & Warehouses (`/api/v1/inventory`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/inventory/items` | Lists product catalog with on-hand quantities |
| `POST` | `/api/v1/inventory/items` | Creates a new product SKU with HSN code |
| `GET` | `/api/v1/inventory/warehouses` | Lists physical storage depots |
| `POST` | `/api/v1/inventory/stock-entries` | Records stock receipt, issue, or transfer |
| `GET` | `/api/v1/inventory/stock-ledger` | Fetches chronological stock ledger entries (SLE) |

---

## 4. Standard Error Responses (RFC 7807)

When an error occurs, the API returns a structured Problem Details payload:

```json
{
  "type": "https://vyavastha.local/errors/validation-error",
  "title": "Validation Error",
  "status": 422,
  "detail": "Field 'quantity' must be strictly positive.",
  "instance": "/api/v1/sales/invoices",
  "code": "ERR_VALIDATION_FAILED",
  "timestamp": "2026-11-15T23:58:00Z"
}
```
