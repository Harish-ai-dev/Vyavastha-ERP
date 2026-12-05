# Open-Source ERP Architecture & Comparative Analysis (RVA)
## Deconstructing ERPNext (Frappe), Odoo, and Modern Accounting Engines

---

### 1. Executive Summary

To build the most resilient, modern, and high-performance backend for **Vyavastha / NOMO ERP**, we conducted a comparative reverse engineering analysis of the world's leading open-source enterprise accounting systems:
1. **ERPNext (Frappe Framework):** Python / MariaDB / PostgreSQL.
2. **Odoo (OpenERP):** Python / PostgreSQL.
3. **LedgerSMB / SQL-Ledger:** PostgreSQL double-entry engine.
4. **Desktop Accounting Engines (e.g. BusyWin, Tally):** Local ISAM / Jet / flat-file ledgers.

---

### 2. General Ledger Model Comparison

| Dimension | ERPNext (Frappe) | Odoo (OpenERP) | Legacy Desktop (BusyWin) | **NOMO / Vyavastha (Our Blueprint)** |
| :--- | :--- | :--- | :--- | :--- |
| **Header Model** | Separate DocTypes (`Sales Invoice`, `Journal Entry`) | Unified Header: `account.move` with `move_type` | `Tran1` (Voucher Header with `VchType`) | **Domain Vouchers (`SalesInvoice`, `Payment`) + `JournalEntry`** |
| **Line Model** | `GL Entry` (`debit`, `credit`, `party`) | `account.move.line` (`debit`, `credit`, `partner_id`) | `Tran3` (`Method 1=Dr, 2=Cr`, `Value1`, `Value2`) | **`JournalItem` (`debit: Decimal`, `credit: Decimal`, `account_id`)** |
| **Balanced Constraint** | Enforced in Python controller before commit | Enforced in Python `@api.constrains` | Enforced at UI and voucher save | **Strict Python & DB Validation (`SUM(dr) == SUM(cr)`)** |
| **Lifecycle State** | `Draft (0)`, `Submitted (1)`, `Cancelled (2)` | `draft`, `posted`, `cancel` | Implicit Save (Instant lock) | **`DRAFT` (mutable) -> `POSTED` (immutable GL/Stock lock)** |
| **Immutability** | Cancellation generates reversing entries | Cancel / Reverse moves only | Voucher deletion removes rows (Audit risk) | **Strict Append-Only: Reversal entries via Credit/Debit Notes** |

---

### 3. Key Architectural Innovations from ERPNext

#### 3.1 The `GL Entry` Ledger Design
In ERPNext, every transaction document (`Sales Invoice`, `Purchase Invoice`, `Payment Entry`) writes rows to `tabGL Entry`:
```python
class GLEntry(Document):
    account: str                 # Link to Chart of Accounts
    party_type: str              # 'Customer' | 'Supplier'
    party: str                   # Party Identifier
    posting_date: date           # Effective accounting date
    debit: Decimal               # Base currency debit
    credit: Decimal              # Base currency credit
    voucher_type: str            # 'Sales Invoice', 'Payment Entry'
    voucher_no: str              # 'SINV-2026-00001'
    against: str                 # Counterpart accounts memo
    is_cancelled: int            # 0 = Active, 1 = Cancelled
```
**NOMO Adoption:** Our `JournalItem` and `JournalEntry` adopt this exact decoupled schema. The business document (e.g. `SalesInvoice`) remains clean and customer-facing, while the `JournalEntry` acts as the pure financial audit ledger.

#### 3.2 The `Stock Ledger Entry` (SLE) & Perpetual Inventory
ERPNext maintains point-in-time inventory movements through `Stock Ledger Entry`:
- `actual_qty`: Positive for inward goods (purchase/production), negative for outward goods (sales/dispatch).
- `qty_after_transaction`: Real-time warehouse balance after this movement.
- `valuation_rate`: Weighted Average or FIFO cost per unit.
- `stock_value_difference`: Change in balance sheet inventory asset value.
**NOMO Adoption:** Implemented in `modules/inventory` via `StockMovement`, automatically linked to Sales and Purchase posting coordinators.

---

### 4. Key Architectural Innovations from Odoo

#### 4.1 Payment Reconciliation Engine (`amount_residual`)
In Odoo, an invoice is paid not by altering the invoice row, but by linking matching lines in `account.move.line`:
- When an invoice for ₹10,000 is posted, the Customer Receivable line has `amount_residual = 10000.00`.
- When a payment of ₹6,000 is posted, a `partial_reconcile` object binds the payment credit line to the invoice debit line.
- The invoice residual drops to ₹4,000, and its `payment_status` automatically transitions from `UNPAID` to `PARTIAL`.
**NOMO Adoption:** We adopt `amount_residual` tracking on `SalesInvoice` and `PurchaseInvoice`, avoiding destructive updates.

---

### 5. Open-Source Taxes & Charges Engine

In ERPNext, taxes and bill surcharges are modeled as a flexible pipeline:
- **Calculation Methods:**
  1. `On Net Total`: Tax or surcharge calculated on items subtotal.
  2. `On Previous Row Amount`: Cascading / cumulative taxes.
  3. `Actual / Flat`: Fixed freight, round-off, or loading charges.
- **Account Binding:** Every tax or surcharge row explicitly names its destination Chart of Accounts code (`Output CGST`, `Freight Income`, `Discount Allowed`).

---

### 6. The Synthesis: The NOMO / Vyavastha Architecture

By combining:
1. **The lightning-fast ergonomics and pre-aggregated balance caching of Desktop Accounting (`DailySum`).**
2. **The robust double-entry `GL Entry` and `Stock Ledger Entry` separation of ERPNext.**
3. **The immutable lifecycle and payment reconciliation (`amount_residual`) of Odoo.**
4. **Modern Python 3.14 (FastAPI + SQLModel + Async PostgreSQL/SQLite WAL).**

We achieve an ERP engine that is:
- **100% Offline Capable & Zero-Load** on local workstations.
- **Formally Correct:** Zero financial imbalance, zero unindexed table scans.
- **Statutorily Compliant:** Automated Indian GST Place of Supply, Rule 46 numbering, and E-Invoice support.
- **Clean & Unencumbered:** Zero proprietary brand names or legacy technical debt.
