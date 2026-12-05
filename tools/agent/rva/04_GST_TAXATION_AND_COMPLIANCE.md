# BusyWin Reverse Engineering & Architecture Analysis (RVA)
## Part 4: GST Taxation Engine, Statutory Rules & Compliance Workflows

---

### 1. The Indian Goods & Services Tax (GST) Architecture

Since July 1, 2017, Indian accounting software must comply with the dual GST structure enacted by the Central & State Governments. Busy implements this via a dedicated calculation engine (`BusyVAT21.dll`) paired with real-time tax breakdown tables: `VchGSTSumItemWise` and `GSTInfo`.

---

### 2. Tax Determination & Place of Supply (POS) Logic

#### 2.1 Intra-State vs Inter-State Rule
The core rule executed upon voucher creation compares the **Supplier / Company State Code** with the **Recipient / Place of Supply State Code**:

```
Let Company_State_Code = Substring(Company.GSTNo, 1, 2)   // e.g. "03" (Punjab)
Let Recipient_State_Code = Substring(Customer.GSTNo, 1, 2) // e.g. "03" or "07"

IF Company_State_Code == Recipient_State_Code THEN:
    Tax Type = INTRA-STATE
    Taxes Applied = CGST (Central Tax) + SGST (State Tax)
    CGST_Rate = Item_Tax_Rate / 2
    SGST_Rate = Item_Tax_Rate / 2
    IGST_Rate = 0
ELSE:
    Tax Type = INTER-STATE
    Taxes Applied = IGST (Integrated Tax)
    IGST_Rate = Item_Tax_Rate
    CGST_Rate = 0
    SGST_Rate = 0
```

#### 2.2 Live Evidence from Database (`VchGSTSumItemWise`)

A transaction inspected in `COMP0001\db12026.bds` (Invoice #2, VchCode 7):
```json
{
  "VchCode": 7,
  "VchNo": "2",
  "ItemCode": 1437,
  "PartyCode": 1461,
  "HSNCode": "9987",
  "PartyStateTinDigit": "03",
  "BDStateTinDigit": "03",
  "TaxableAmt": 3500.0,
  "TaxRate": 9.0,
  "TaxRate1": 9.0,
  "TaxAmt": 315.0,
  "TaxAmt1": 315.0,
  "SurchargeRate": 0.0,
  "SurchargeAmt": 0.0
}
```
**Analysis:**
- Both Party State and Billing State have TIN Digit `03` (Punjab).
- Tax Rate is split 50/50: `TaxRate: 9%` (CGST) and `TaxRate1: 9%` (SGST).
- Total tax = `315 + 315 = ₹630.00` on base amount `₹3,500.00`. Total Invoice = `₹4,130.00`.

---

### 3. Detailed Anatomy of `VchGSTSumItemWise`

The `VchGSTSumItemWise` table stores item-by-item tax summaries required for GSTR-1 and GSTR-3B filings:

| Column | Type | Business Significance |
| :--- | :--- | :--- |
| `VchCode` | Integer | Foreign key to `Tran1`. |
| `ItemCode` | Integer | Foreign key to `Master1` (MasterType 6). |
| `HSNCode` | String(20) | Harmonized System of Nomenclature code (e.g. `852580` for cameras, `9987` for repair services). |
| `TaxCatCode` | Integer | Foreign key to Tax Category (MasterType 25: `18%`, `12%`, `5%`, `28%`). |
| `TaxableAmt` | Double | Net base value subject to tax calculation. |
| `TaxRate` | Double | Primary tax percentage (CGST in Intra-state, IGST in Inter-state). |
| `TaxRate1` | Double | Secondary tax percentage (SGST in Intra-state, 0 in Inter-state). |
| `TaxAmt` | Double | Primary tax value in INR. |
| `TaxAmt1` | Double | Secondary tax value in INR. |
| `ACessRate` / `ACessAmt` | Double | Ad-valorem Compensation Cess (e.g. tobacco, luxury automobiles). |
| `StateCessRate` / `Amt` | Double | State-specific calamity / flood cess (e.g. Kerala Flood Cess). |
| `GSTRepBasis` | Integer | Reporting basis: 1=B2B, 2=B2CL (Large Consumer > 2.5L), 3=B2CS (Small Consumer), 4=Export. |
| `ITCClaimedStatus` | Integer | Input Tax Credit eligibility (Eligible, Ineligible Section 17(5), Blocked). |

---

### 4. E-Invoicing & E-Way Bill Integration

1. **E-Invoicing (IRN & Signed QR Code):**
   - For businesses with turnover > ₹5 Crores, B2B invoices must be uploaded to the Invoice Registration Portal (IRP - NIC / ClearTax / Cygnet).
   - The IRP returns an **Invoice Reference Number (IRN - 64-char hex)** and a cryptographically signed JWT payload.
   - Busy stores the IRN in `GSTInfo` and uses `quricol32.dll` to render the signed 500-byte B2B verification QR Code onto printed PDF/dot-matrix invoices.

2. **E-Way Bill Generation:**
   - For goods shipments with consignment value > ₹50,000, Busy generates the E-Way Bill JSON payload:
     - Transporter ID / Vehicle Number / Distance in KM / Transport Mode (Road/Rail/Air/Ship).
     - Upon submission, it captures the 12-digit E-Way Bill Number and expiry date into `GetGeneratedEWayBillDet`.

---

### 5. Statutory Reconciliation Engine (`GSTR2AInfo`, `GSTR2BInfo`)

Busy features an automated GSTR-2B purchase invoice reconciliation pipeline:
- Downloads GSTR-2B JSON from the GST Portal.
- Parses records into `GSTR2BInfo`.
- Executes SQL joins against local purchase vouchers (`Tran1` WHERE `VchType=8`):
  - **Match:** Supplier GSTIN, Invoice Number, Date, and Tax Amounts match within ₹1 tolerance.
  - **Mismatch:** Local purchase voucher missing on portal (unclaimed ITC alert).
  - **Portal Only:** Invoice filed by supplier but unrecorded in books.
