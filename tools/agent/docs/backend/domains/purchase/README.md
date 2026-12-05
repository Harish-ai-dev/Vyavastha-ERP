# Purchase Domain
## What It Does
The Purchase domain handles procurement operations including supplier quotations, purchase orders, purchase receipts (GRN), purchase invoices, debit notes, and vendor bills. It deals with automated stock adjustments upon receiving goods, tax calculation (CGST/SGST vs IGST based on home state), PDF generation for orders, and tracking TDS/MSME compliance on vendor bills.

## Location: backend/domains/purchase/

## Subdirectory Structure
- `models/`
  - `debit_note.py`
  - `purchase_invoice.py`
  - `purchase_models.py`
  - `purchase_order.py`
  - `purchase_receipt.py`
  - `supplier_quotation.py`
- `routers/`
  - `debit_note_router.py`
  - `m03_purchases.py`
  - `purchase_receipt_router.py`
  - `purchase_router.py`
  - `supplier_quotation_router.py`
- `schemas/`
  - `debit_note_schemas.py`
  - `m03_purchases.py`
  - `purchase_receipt.py`
  - `purchase_schemas.py`
  - `supplier_quotation.py`
- `services/`
  - `m03_purchase_service.py`
  - `po_engine.py`
  - `purchase_receipt_service.py`
  - `purchase_service.py`
  - `supplier_quotation_service.py`
  - `Purchase_templates/`
    - `purchase_order.py`

## Database Models

### DebitNote
- `note_number`
- `purchase_invoice_id`
- `supplier_id`
- `subtotal`
- `cgst_amount`
- `sgst_amount`
- `igst_amount`
- `gross_total`
- `reason`
- `status`
- `note_date`

### DebitNoteItem
- `debit_note_id`
- `item_id`
- `description`
- `quantity`
- `unit_price`
- `total`

### PurchaseInvoice
- `invoice_number`
- `supplier_id`
- `subtotal`
- `discount`
- `tax_type`
- `cgst_amount`
- `gross_total`
- `status`
- `expected_delivery`

### PurchaseInvoiceItem
(Item details linking to PurchaseInvoice)

### VendorBill
Tracks TDS (194C/J/I/Q) and MSME Sec 43B(h) due dates.
- `bill_number`
- `vendor_id`
- `po_id`
- `tds_section`
- `tds_amount`
- `is_msme_vendor`
- `msme_due_date`
- `net_payable`

### PurchaseOrder
Core model for purchase orders.

### PurchaseOrderItem
Line items for purchase orders.

### PurchaseReceipt
Goods Receipt Notes.
- Fields tracking transporter, vehicle number, LR no.

### PurchaseReceiptItem
Line items for goods receipts.

### SupplierQuotation
Pre-purchase supplier quotes.

### SupplierQuotationItem
Line items for supplier quotes.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/debit-notes/` | List debit notes. |
| POST | `/debit-notes/` | Create a debit note. Triggers `InventoryService.deduct_stock` and `FinanceEngine.post_debit_note_to_ledger`. |
| POST | `/purchases/` | Create purchase transactions (M03). |
| GET | `/purchase-receipts/` | List purchase receipts. |
| GET | `/purchase-receipts/{pr_id}` | Get purchase receipt by ID. |
| POST | `/purchase-receipts/` | Create a purchase receipt. Auto-posts to ledger. |
| GET | `/purchase-router/` | List VendorBills. |
| POST | `/purchase-router/` | Create VendorBill. |
| GET | `/purchase-orders` | List Purchase Orders. Rate limited. |
| POST | `/purchase-orders` | Create a Purchase Order. Rate limited. |
| PATCH | `/purchase-orders/{po_id}/status` | Update PO status. |
| DELETE | `/purchase-orders/{po_id}` | Delete PO. |
| GET | `/supplier-quotations/` | List supplier quotations. |
| GET | `/supplier-quotations/{sq_id}` | Get supplier quotation by ID. |
| POST | `/supplier-quotations/` | Create a supplier quotation. |

## Pydantic Schemas
Various schemas defined in `debit_note_schemas.py`, `m03_purchases.py`, `purchase_receipt.py`, `purchase_schemas.py`, and `supplier_quotation.py`. They use Pydantic `BaseModel` classes with `Config.from_attributes = True` for ORM mapping.

## Service Functions

### `m03_purchase_service`
- Handles PO creation and triggers automated stock addition via `InventoryService.add_stock`.

### `po_engine`
- Generates professional, full-A4 PDF quotations/POs matching strict layout specs via `reportlab`.
- Applies themes (classic, bold, corporate, professional) and uses font fallbacks (Helvetica, Times, Courier, Lucida Fax).

### `purchase_receipt_service`
- **Business Logic:** Handles creation of Purchase Receipts (GRN), calculates local/inter-state taxes based on the supplier's state vs the home state, and pushes financial entries to the `FinanceEngine`.

### `purchase_service`
- **Business Logic:** Implements `create_purchase_order`. Maps TDS rates dynamically (194C -> 1%, 194J -> 10%, 194I -> 10%, 194Q -> 0.1%). Creates `VendorBill` applying TDS and MSME due date logic.

### `supplier_quotation_service`
- Basic CRUD operations for Supplier Quotations.

## Business Rules
- **Tax Calculations:** Defaults heavily to 18% GST (`tax_rate=18.0`). System applies `CGST_SGST` if `place_of_supply == home_state_code`, else `IGST`.
- **TDS Mappings:** Hardcoded mappings are used based on sections (e.g., 194C, 194J, etc.).
- **Number Sequencing:** Document numbers are generated using an offset sequence (e.g., `count + 1001` or `count + 500`).
- **PDF Generation:** Strict canvas layout and margins are enforced in the PDF engine to create standardized company documents.

## How it Connects to Other Domains
- Interfaces with the **Inventory** domain via `InventoryService` (e.g., `deduct_stock` for Debit Notes, `add_stock` for Purchase Receipts).
- Communicates with the **Finance** domain by pushing accounting entries to `FinanceEngine.post_debit_note_to_ledger` and handling Accounts Payable.
