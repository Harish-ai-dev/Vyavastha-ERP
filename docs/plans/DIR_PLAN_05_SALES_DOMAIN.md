# Directory Scope & Strategic Plan: Sales & Invoicing Domain (Pure Class-Based Architecture)

> **Directory**: `backend/domains/sales/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Luna, Quinn)  
> **Pattern**: Pure Object-Oriented Single-Responsibility Classes (OOP)

---

## 1. Directory Purpose & Scope
The Sales Domain governs the revenue cycle, including Sales Orders, Delivery Challans, statutory Indian GST Tax Invoices, credit note adjustments, and payment allocation. Every file encapsulates dedicated classes conforming to strict OOP encapsulation principles.

---

## 2. Universal Class & Object Inventory
* `services/sales_service.py`:
  - `class SalesOrderService`: Coordinates sales order workflows, dispatch status transitions, and inventory reservation hooks.
  - `class InvoiceService`: Manages invoice generation, payment allocations, and `amount_residual` updates.
  - `class CreditNoteRebalancer`: Autonomously offsets invoices, updates ledger accounts, and posts reversing journal entries.
* `services/sales_storage_resolver.py`:
  - `class SalesStoragePathResolver`: Constructs canonical, sanitized sharded PDF paths with Security Claw traversal protection:
    $$\text{Path} = \text{storage/output/} \parallel \{\text{company}\} \parallel \text{/sales/} \parallel \{\text{client\_name}\}\text{ }\{\text{last4\_digits}\}\text{.pdf}$$
* `services/tax_engine.py`:
  - `class IndianGstCalculator`: Calculates intra-state (CGST + SGST) vs inter-state (IGST) split based on State Code comparison, reverse charge liabilities, and rounding off rules.
  - `class IndianCurrencyFormatter`: Formats monetary figures in standard Indian notation (₹, Lakhs, Crores) and generates statutory words strings ("Rupees Ten Lakhs Forty-Two Thousand Only").
* `services/sundry.py`:
  - `class SundryCalculator`: Computes packaging, freight inward/outward, transit insurance, and trade discounts.
* `services/eway_bill_exporter.py`:
  - `class EWayBillExporter`: Serializes sales invoices into the NIC E-Way Bill JSON Schema (Version 1.04) for one-click government portal upload.
* `services/Sales_templates/`:
  - `abstract class AbstractSalesInvoiceTemplate`: Base layout contract.
  - `class TaxInvoiceTemplate(AbstractSalesInvoiceTemplate)`: Statutory Indian GST Tax Invoice with HSN/SAC breakdown, Bank RTGS/NEFT details, and B2B QR code.
  - `class NexaClassicInvoiceTemplate(AbstractSalesInvoiceTemplate)`: Executive presentation styling.
  - `class VyavasthaStandardInvoiceTemplate(AbstractSalesInvoiceTemplate)`: Industrial high-density format with Lucida Fax typography.

---

## 3. User Decisions & Design Directives
1. **Focus on Indian GST Compliance (Multi-Currency Deferred)**:
   - User directive: `"later crrunt india is ok"`.
   - 100% focused on Indian statutory taxation: GSTIN verification, Place of Supply state codes, CGST/SGST/IGST breakdown, HSN/SAC 4/6/8-digit schedules, Lakhs/Crores currency words, and NIC E-Way Bill JSON export.
2. **Standardized Sharded Path & Filename**:
   - Directory: `storage/output/{company}/sales/`
   - File Basename: `{client_name} {last4_digits}.pdf` (e.g. `Reliance_Industries 9041.pdf`)
   - Example: `storage/output/bajaj_auto/sales/Reliance_Industries 9041.pdf`
3. **Pure Class Architecture**: Elimination of loose procedural functions in favor of instantiated, testable service and calculator classes.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 5.1: `IndianCurrencyFormatter` Class Implementation
```python
class IndianCurrencyFormatter:
    """Encapsulates statutory Indian Lakhs/Crores monetary representation."""
    
    @staticmethod
    def format_inr(amount: Decimal) -> str:
        s = f"{amount:,.2f}"
        # Transform standard Western 3-digit comma grouping to Indian 2-digit grouping
        parts = s.split('.')
        integer_part = parts[0].replace(',', '')
        decimal_part = parts[1]
        if len(integer_part) <= 3:
            return f"₹{integer_part}.{decimal_part}"
        last3 = integer_part[-3:]
        remaining = integer_part[:-3]
        groups = []
        while len(remaining) > 2:
            groups.insert(0, remaining[-2:])
            remaining = remaining[:-2]
        if remaining:
            groups.insert(0, remaining)
        return f"₹{','.join(groups)},{last3}.{decimal_part}"
        
    @classmethod
    def amount_to_words(cls, amount: Decimal) -> str:
        # Generates statutory words format (Crores, Lakhs, Thousands)
        ...
```

### Plan 5.2: `SalesStoragePathResolver` Class Implementation
```python
class SalesStoragePathResolver:
    """Constructs sanitized, canonical sharded storage paths for sales invoices."""
    
    @staticmethod
    def resolve(base_dir: Path, company_slug: str, client_name: str, invoice_no: str) -> Path:
        safe_company = re.sub(r'[^a-zA-Z0-9_-]', '_', company_slug.strip().lower())
        safe_client = re.sub(r'[^a-zA-Z0-9_-]', '_', client_name.strip())
        digits = re.findall(r'\d+', invoice_no)
        last4_str = digits[-1][-4:] if digits and len(digits[-1]) >= 4 else (digits[-1] if digits else "0000")
        
        target_dir = (base_dir / "output" / safe_company / "sales").resolve()
        target_dir.mkdir(parents=True, exist_ok=True)
        filename = f"{safe_client} {last4_str}.pdf"
        final_path = (target_dir / filename).resolve()
        
        # Security Claw traversal guard
        if not str(final_path).startswith(str(target_dir)):
            raise SecurityClawViolationError("Path traversal detected in sales path resolver")
        return final_path
```

### Plan 5.3: `CreditNoteRebalancer` Class Implementation
* `class CreditNoteRebalancer`:
  - Decrements `amount_residual` on the linked invoice atomically.
  - Automatically posts reversing journal entries to Debtor and Sales accounts via `PostingCoordinator`.
  - Re-evaluates payment state (`Unpaid`, `Partially Paid`, `Paid`).

---

## 5. Action Items (Awaiting Finalization)
- [ ] Refactor all sales templates and services into dedicated single-responsibility classes.
- [ ] Implement `IndianCurrencyFormatter` with Lakhs/Crores and words conversion.
- [ ] Integrate `SalesStoragePathResolver` with path traversal defense.
- [ ] Implement `CreditNoteRebalancer` and `EWayBillExporter`.
