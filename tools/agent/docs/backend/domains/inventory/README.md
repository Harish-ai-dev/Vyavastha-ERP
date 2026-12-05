# Inventory Domain
## What It Does
The Inventory domain is responsible for tracking stock ledgers, bill of materials, stock entries (receipts, issues, transfers), and item masters. It ensures that stock levels are correctly updated via ledger entries whenever transactions occur. It also manages supply chain operations like purchase orders and vendor management, and supports importing items via CSV.

## Location: backend/domains/inventory/

## Subdirectory Structure
- `models/`
  - `inventory_models.py`
  - `stock_entry.py`
  - `stock_ledger_entry.py`
  - `warehouse.py`
- `routers/`
  - `inventory_router.py`
  - `inventory_v1.py`
  - `scm_v1.py`
- `schemas/`
  - `inventory_schemas.py`
- `services/`
  - `inventory_service.py`

## Database Models

### StockLedger (TenantBase)
- `id`: String (PK)
- `item_id`: String (FK: items.id)
- `warehouse_id`: String
- `voucher_type`: String
- `voucher_id`: String
- `posting_date`: DateTime
- `qty_change`: Float
- `valuation_rate`: Float
- `stock_value`: Float

### BillOfMaterials (TenantBase)
- `id`: String (PK)
- `bom_number`: String (Unique)
- `finished_item_id`: String (FK: items.id)
- `quantity`: Float
- `operating_cost`: Float
- `created_at`: DateTime

### BOMItem (TenantBase)
- `id`: String (PK)
- `bom_id`: String (FK: bill_of_materials.id)
- `raw_item_id`: String (FK: items.id)
- `quantity`: Float
- `unit_cost`: Float

### StockEntry (TenantBase)
- `id`: String (PK)
- `entry_number`: String (Unique)
- `purpose`: String (MATERIAL_TRANSFER, MATERIAL_ISSUE, MATERIAL_RECEIPT)
- `from_warehouse_id`: String (FK: warehouses.id)
- `to_warehouse_id`: String (FK: warehouses.id)
- `total_amount`: Float
- `status`: String (Default: "SUBMITTED")
- `remarks`: Text
- `created_at`: DateTime

### StockEntryDetail (TenantBase)
- `id`: String (PK)
- `stock_entry_id`: String (FK: stock_entries.id)
- `item_id`: String (FK: items.id)
- `qty`: Float
- `basic_rate`: Float
- `amount`: Float

### StockLedgerEntry (TenantBase)
- `id`: String (PK)
- `item_id`: String (FK: items.id)
- `warehouse_id`: String (FK: warehouses.id)
- `actual_qty`: Float
- `qty_after_transaction`: Float
- `incoming_rate`: Float
- `valuation_rate`: Float
- `stock_value`: Float
- `voucher_type`: String
- `voucher_no`: String
- `posting_date`: DateTime

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/items` | Fetches all non-deleted items. Rate limit 120/min. |
| POST | `/items` | Creates an item (Admin/Supervisor). Rate limit 60/min. Triggers audit record. |
| GET | `/items/{item_id}` | Get item by ID. |
| PUT | `/items/{item_id}` | Update item. |
| DELETE | `/items/{item_id}` | Soft delete (24h rollback). |
| POST | `/items/{item_id}/restore` | Restore soft-deleted item. |
| POST | `/items/import` | Import items via CSV. |
| GET | `/vanstock` | Get all van stock. |
| GET | `/vanstock/{employee_id}` | Get employee specific van stock. |
| POST | `/vanstock/transfer` | Transfer stock from warehouse to van. |
| GET | `/vendors` | List vendors (AccountMaster SUNDRY_CREDITORS). |
| GET | `/vendors/{vendor_id}` | Get vendor by ID. |
| PUT | `/vendors/{vendor_id}` | Update vendor. |
| POST | `/vendors` | Create a new vendor. |
| GET | `/purchase-orders` | Get list of purchase orders. |
| GET | `/purchase-orders/{po_id}` | Get purchase order details. |
| PUT | `/purchase-orders/{po_id}` | Update purchase order. |
| POST | `/purchase-orders` | Create purchase order. |
| POST | `/purchase-orders/{po_id}/receive` | Mark PO as received. |
| GET | `/purchase-orders/{po_id}/pdf` | Generate PDF for a PO. |

## Pydantic Schemas

### ItemCreateSchema
- `item_name`: str
- `description`: str
- `uom`: str
- `hsn_sac_code`: str
- `gst_rate`: float
- `sales_price`: float
- `purchase_price`: float
- `stock_warehouse`: str

## Service Functions

### `InventoryService.deduct_stock`
- **Input:** `db`, `item_id`, `quantity`, `allow_negative`
- **Output:** None
- **Business Logic:** Deducts `quantity` from the warehouse stock for the specified `item_id`. If `allow_negative` is False, verifies sufficient stock exists. Records a stock ledger entry.

### `InventoryService.add_stock`
- **Input:** `db`, `item_id`, `quantity`
- **Output:** None
- **Business Logic:** Adds `quantity` to the warehouse stock for `item_id` and records a ledger entry.

## Business Rules
- UUIDs are generated using `uuid.uuid4()`.
- Tax rates default to `18.0`.
- Document statuses typically start as `SUBMITTED` or `RECEIVED`.
- CSV import expects UTF-8 decoding.
- Soft-deleted items can be rolled back within a 24-hour hardcoded window.

## How it Connects to Other Domains
- Connects heavily with the **Purchase** domain. `domains.purchase.services.po_engine.generate_pdf` is used for PO PDFs.
- Connects with **Models Core** for general entities like `Warehouse`.
- The `InventoryService` is frequently called by other domains (like Purchase or Sales) to adjust stock levels and post stock ledger entries when transactions are finalized.
