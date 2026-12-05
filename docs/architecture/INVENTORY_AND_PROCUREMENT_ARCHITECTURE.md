# Inventory & Procurement Architecture

## 1. Executive Summary
The Inventory & Procurement subsystem manages physical supply-chain operations in Vyavastha ERP. It tracks item masters, multi-warehouse stock levels, automated stock ledger entries (SLE), supplier procurement workflows, and inventory valuations.

---

## 2. Procurement Pipeline

```mermaid
flowchart LR
    MR[1. Material Requisition<br/>Low Stock Alert] --> SQ[2. Supplier Quotation<br/>Price Comparison]
    SQ --> PO[3. Purchase Order<br/>Formal Contract]
    PO --> PR[4. Purchase Receipt<br/>Warehouse Receiving]
    PR --> PI[5. Purchase Invoice<br/>Accounts Payable]
    PI --> PV[6. Payment Voucher<br/>Bank Outflow]

    PR -.->|Updates| SL[(Stock Ledger Entries)]
    PI -.->|Posts| GL[(General Ledger)]
```

---

## 3. Double-Entry Stock Ledger Architecture

Inventory is tracked not by overwriting an integer counter on an item row, but via an immutable, chronological **Stock Ledger Entry (SLE)** stream (`backend/modules/inventory/models.py`).

### Stock Invariant
At any given point in time $T$:
$$\text{Stock Balance}(item, warehouse, T) = \sum_{t \le T} \Delta \text{Quantity}(item, warehouse, t)$$

### Movement Types
| Movement | Trigger Document | Quantity Delta ($\Delta Q$) | Valuation Impact |
|---|---|---|---|
| **Receipt** | Purchase Receipt | $+ Q$ | Inward at Purchase Valuation Rate |
| **Delivery** | Delivery Note / Dispatch | $- Q$ | Outward at Current Average Cost |
| **Transfer Out** | Stock Transfer Entry | $- Q$ | Relocated from Source Warehouse |
| **Transfer In** | Stock Transfer Entry | $+ Q$ | Added to Target Warehouse |
| **Adjustment** | Physical Stock Audit | $\pm \Delta Q$ | Inventory Adjustment Account Offset |

---

## 4. Multi-Warehouse Stock Isolation

* **Warehouse Hierarchy**: Support for multiple storage depots (e.g., Central Warehouse, Regional Fulfillment Center, Damaged Goods Bay).
* **Negative Stock Prevention**: The inventory service checks available stock before confirming any outgoing Delivery Note. If available quantity is insufficient, an `InsufficientStockException` aborts the transaction.

---

## 5. Stock Valuation

1. **Weighted Moving Average**:
   $$\text{New Average Rate} = \frac{(\text{Current Qty} \times \text{Current Rate}) + (\text{Incoming Qty} \times \text{Incoming Rate})}{\text{Current Qty} + \text{Incoming Qty}}$$
2. **Balance Sheet Integration**:
   - When goods are received via a Purchase Receipt:
     - Debit: Inventory Asset Account
     - Credit: Stock Received But Not Billed (GRIR Clearing Account)
   - When the Purchase Invoice arrives:
     - Debit: Stock Received But Not Billed (Clearing)
     - Credit: Accounts Payable (Supplier Creditor)
