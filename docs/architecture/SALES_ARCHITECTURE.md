# Sales & Invoicing Architecture

## 1. Executive Summary
The Sales & Invoicing subsystem manages the commercial revenue operations of Vyavastha ERP. It is engineered to satisfy strict statutory compliance under the Indian Goods and Services Tax (GST) Act, handle automated double-entry accounting journal postings, track residual balances down to the paisa, and output audit-compliant Tax Invoices.

---

## 2. Document Flow & Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft : Create Sales Invoice
    Draft --> Confirmed : Confirm & Validate
    Confirmed --> Posted : Post to Ledger (Coordinator)
    Posted --> PartiallyPaid : Partial Payment Received
    PartiallyPaid --> Paid : Full Residual Cleared
    Posted --> Paid : Lump-Sum Payment Received
    Confirmed --> Cancelled : Cancel (Before Ledger Post)
    Posted --> CreditNote : Issue Credit Note (Reversal)
    Paid --> [*]
    Cancelled --> [*]
    CreditNote --> [*]
```

### Document Transition Sequence
1. **Quotation (Optional)**: Agreed commercial proposal with agreed pricing and payment terms.
2. **Sales Order (`sales_order`)**: Legally binding purchase commitment from client.
3. **Delivery Note (`delivery_note`)**: Inventory dispatch and transit challan tracking shipped quantities.
4. **Sales Invoice (`sales_invoice`)**: Statutory Tax Invoice generating accounts receivable and tax liability.
5. **Payment Allocation (`payment_allocation`)**: Receipt voucher matching incoming bank funds against outstanding invoice balances.

---

## 3. Statutory GST Engine & Tax Computation Rules

### A. Place of Supply Rules
The tax engine automatically computes tax legs based on the supplier's state code vs. the client's place of supply:

```python
if supplier_state_code == place_of_supply_code:
    # Intra-State Transaction: Split tax equally into Central & State
    cgst_rate = tax_rate / 2
    sgst_rate = tax_rate / 2
    cgst_amount = round(taxable_value * cgst_rate / 100, 2)
    sgst_amount = round(taxable_value * sgst_rate / 100, 2)
    igst_amount = 0.00
else:
    # Inter-State Transaction: Integrated Goods and Services Tax
    cgst_amount = 0.00
    sgst_amount = 0.00
    igst_amount = round(taxable_value * tax_rate / 100, 2)
```

### B. Statutory HSN/SAC Tax Breakdown Table
Every official Tax Invoice generated via `tax_invoice.py` includes a mandatory HSN/SAC summary block:
* HSN or SAC Code
* Taxable Value of Goods/Services
* CGST Rate (%) & CGST Amount (₹)
* SGST Rate (%) & SGST Amount (₹)
* IGST Rate (%) & IGST Amount (₹)
* Total Tax Amount in words and numbers

---

## 4. Autonomous Double-Entry Ledger Posting

When a Sales Invoice transitions from `Draft` to `Posted`, the `PostingCoordinator` (`backend/modules/accounting/coordinator.py`) automatically generates an immutable balanced journal entry:

| Journal Leg | Account Type | Account Description | Debit (₹) | Credit (₹) |
|---|---|---|---|---|
| **Leg 1** | Asset | Accounts Receivable (Debtor) | **11,800.00** | — |
| **Leg 2** | Revenue | Sales Income / Revenue | — | **10,000.00** |
| **Leg 3** | Liability | Output CGST Payable | — | **900.00** |
| **Leg 4** | Liability | Output SGST Payable | — | **900.00** |
| **Total** | | **Strict Equality ($\Delta = 0$)** | **11,800.00** | **11,800.00** |

> **Hard Invariant**: If $\sum \text{Debits} \neq \sum \text{Credits}$, the transaction is aborted immediately with an atomic database rollback.

---

## 5. Residual Balance Engine (`amount_residual`)

To maintain real-time aging reports, cash flow forecasting, and automated credit tracking:
1. Upon creation, `amount_residual` defaults to `grand_total`.
2. As customer payments arrive via Payment Vouchers:
   $$\text{amount\_residual}_{\text{new}} = \text{amount\_residual}_{\text{current}} - \text{payment\_allocated}$$
3. State transitions:
   - If $\text{amount\_residual} == 0.00$: Invoice is marked **PAID**.
   - If $0.00 < \text{amount\_residual} < \text{grand\_total}$: Invoice is marked **PARTIALLY PAID**.
   - If $\text{amount\_residual} == \text{grand\_total}$: Invoice remains **UNPAID / POSTED**.

---

## 6. Official Invoice Templates

1. **Tax Invoice (`tax_invoice.py`)**:
   - Statutory Indian GST Tax Invoice format.
   - Includes Supplier Details, Recipient Details, Delivery Details, Item Table with HSN/Qty/Rate/GST, HSN Summary Grid, Bank Details for NEFT/RTGS, and QR Code area.
2. **Nexa Classic (`nexa_classic.py`)**:
   - Executive presentation invoice with modern corporate accents.
3. **Vyavastha Standard (`vyavastha_standard.py`)**:
   - Compact industrial format with high print density and Lucida Fax typography.

---

## 7. Storage Archiving & Million-User Scalability
All invoice PDFs are stored under the sharded directory hierarchy:
`storage/output/{company_name}/Invoices/{invoice_number}.pdf`
* Filesystem path traversal is strictly prevented via `backend/core/storage.py`.
* In-flight rendering writes to `storage/temp/` before performing an atomic move to the permanent tenant vault.
