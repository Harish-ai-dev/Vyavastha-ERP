# BusyWin Reverse Engineering & Architecture Analysis (RVA)
## Part 3: Transaction Engine, Double-Entry Posting & Voucher Pipelines

---

### 1. The Core Transaction Engine Philosophy

In BusyWin, every business event (an invoice, a payment, a purchase receipt, a stock transfer, or a depreciation entry) is modeled as a unified **Voucher Transaction** across a normalized family of transaction tables: `Tran1` through `Tran5`.

Unlike naive invoice software that only saves text rows, Busy maintains strict **Dual-System Synchronization**:
1. **The Inventory Subledger:** Automatically debits/credits warehouse inventory balances in real-time.
2. **The Financial General Ledger:** Automatically generates balanced double-entry accounting journals (Debits = Credits).

---

### 2. Voucher Type Classification (`VchType`)

Every voucher has an integer `VchType` in `Tran1`:

| `VchType` | Voucher Name | Typical Double-Entry Posting | Inventory Impact |
| :--- | :--- | :--- | :--- |
| **`9`** | **Sales Invoice** | Debit: Customer (MasterType 2)<br>Credit: Sales Account<br>Credit: CGST/SGST/IGST Output Tax | **Outward** (Reduces Stock) |
| **`8`** | **Purchase Voucher** | Debit: Purchase Account<br>Debit: CGST/SGST Input Tax<br>Credit: Supplier Account | **Inward** (Increases Stock) |
| **`2`** | **Payment Voucher** | Debit: Supplier / Expense Account<br>Credit: Bank / Cash Account | None |
| **`26`** | **Receipt Voucher** | Debit: Bank / Cash Account<br>Credit: Customer / Income Account | None |
| **`14`** | **Journal Voucher** | Freeform Debit/Credit adjustment entries (Assets, Depreciation, Provisions) | None |
| **`11`** | **Sales Return (Credit Note)** | Debit: Sales Return / Output Tax<br>Credit: Customer | **Inward** (Restores Stock) |
| **`12`** | **Purchase Return (Debit Note)**| Debit: Supplier<br>Credit: Purchase Return / Input Tax | **Outward** (Reduces Stock) |
| **`1`** | **Contra Voucher** | Cash Deposit to Bank / Cash Withdrawal / Inter-bank transfer | None |
| **`19`** | **Stock Transfer** | None (unless inter-branch valuation difference) | Moves stock from Material Centre A to B |

---

### 3. The `Tran1` – `Tran5` Relational Data Flow

```mermaid
erDiagram
    Tran1 ||--o{ Tran2 : "1:N (Item Line Items)"
    Tran1 ||--o{ Tran3 : "1:N (GL Account Postings)"
    Tran1 ||--o{ Tran4 : "1:N (Bill Sundry Charges)"
    Tran1 ||--o{ Tran5 : "1:N (Payment References)"
    Tran1 ||--|| BillingDet : "1:1 (Customer Address & GSTIN)"
    Tran1 ||--o{ VchGSTSumItemWise : "1:N (GST Tax Item Details)"

    Tran1 {
        int VchCode PK
        int VchType
        string VchNo
        datetime Date
        int MasterCode1 "Party FK"
        int MasterCode2 "Warehouse FK"
        double VchSalePurcAmt "Subtotal"
        double VchAmtBaseCur "Grand Total"
    }
    Tran2 {
        int VchCode FK
        int MasterCode1 "Item FK"
        int SrNo
        double Value1 "Quantity"
        double Value2 "Price"
        double Value3 "Item Amount"
    }
    Tran3 {
        int VchCode FK
        int MasterCode1 "GL Account FK"
        int Method "1=Dr, 2=Cr"
        double Value1 "Debit"
        double Value2 "Credit"
    }
```

---

### 4. Table Specifications

#### 4.1 `Tran1` (Voucher Header)
Stores the master transaction envelope:
- `VchCode`: Internal immutable integer primary key.
- `VchType`: Discriminator (e.g. `9` for Sales).
- `VchNo`: User-facing document string (e.g. `"3"`, `"INV-2026-004"`).
- `VchSeriesCode`: Numbering series FK to `Master1` (MasterType 21).
- `Date`: Date of the transaction.
- `StockUpdationDate`: Date on which stock is altered (allows back-dated invoicing with current stock updates).
- `MasterCode1`: Primary entity (For Sales: Customer Account FK to `Master1`).
- `MasterCode2`: Primary location (For Sales: Godown / Material Centre FK to `Master1`, e.g. `201 = Main Store`).
- `CM1`: Tax Nature / Sale Type FK to `Master1` (MasterType 13, e.g. `1217 = Local-18%`).
- `VchSalePurcAmt`: Gross taxable amount before taxes and bill sundries.
- `VchAmtBaseCur`: Final payable amount in company base currency (`₹`).

#### 4.2 `Tran2` (Inventory Movements / Line Items)
Records individual line items purchased, sold, or moved:
- `VchCode`: Header link.
- `MasterCode1`: Item FK to `Master1` (MasterType 6).
- `MasterCode2`: Material Centre (Warehouse) location of this specific item.
- `SrNo`: Line order index (1, 2, 3...).
- `Value1`: Quantity.
- `Value2`: Unit Price / Selling Rate.
- `Value3`: Gross Item Total (`Quantity * Unit Price`).
- `Balance1`: Historical cumulative running balance of this item at this godown immediately following this transaction.
- `ShortNar`: Item-specific remarks / description notes.

#### 4.3 `Tran3` (General Ledger Double-Entry Legs)
Every voucher decomposes into 2 or more rows in `Tran3`:
- **Row 1:** Customer Account (`MasterCode1=Party`, `Method=1` [Debit], `Value1=₹2,360.00`).
- **Row 2:** Sales Revenue Account (`MasterCode1=Sales`, `Method=2` [Credit], `Value2=₹2,000.00`).
- **Row 3:** CGST Output Tax Account (`MasterCode1=CGST`, `Method=2` [Credit], `Value2=₹180.00`).
- **Row 4:** SGST Output Tax Account (`MasterCode1=SGST`, `Method=2` [Credit], `Value2=₹180.00`).

**Bill-by-Bill Reference Tracking:**
`Tran3` also stores outstanding aging references:
- `RefCode`, `No`, `DueDate`: Enables matching payments against specific invoice numbers.
- When Payment Voucher is entered, `Tran3` records `Method=Against Ref` linked to the original Sales `VchCode`.

#### 4.4 `Tran4` (Bill Sundries / Surcharges)
Stores extra invoice additions and deductions:
- `MasterCode1`: Bill Sundry FK to `Master1` (MasterType 9, e.g. `Freight`, `Packaging`, `Round Off (+/-)`).
- `D1`: Rate / Percentage (e.g. `2%`).
- `D2`: Calculated Amount (e.g. `₹50.00`).

---

### 5. High-Speed Reporting Cache (`DailySum`)

To avoid scanning millions of rows across `Tran3` whenever a user opens a Balance Sheet, Trial Balance, or Account Ledger, Busy computes daily balance buckets stored in `DailySum`:
- `AccountCode`: FK to `Master1`.
- `Date`: Calendar day.
- `DebitTotal`: Sum of debits for the day.
- `CreditTotal`: Sum of credits for the day.

When generating a Ledger report for May 2026:
1. Busy takes Opening Balance at April 1.
2. Sums `DailySum` rows from April 1 to April 30.
3. Reads detailed `Tran3` rows only for May 1 to May 31.
*This architectural trick is why BusyWin generates Trial Balances on 10-year-old databases within milliseconds.*
