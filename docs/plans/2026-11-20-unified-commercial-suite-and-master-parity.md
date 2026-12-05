# Unified Commercial Suite: Universal Masters, Draft Lifecycle, Post-Save Editing, and Multi-Format Printing Implementation Plan

> **Execution:** Follow this plan task-by-task within the user-authorized scope. If the installed environment provides an executing-plans skill, read it before use; this catalog entry does not bundle that dependency.

**Goal:** Unify Quotations, Sales Orders, Sales Invoices, and Purchases with shared real-time Party and Item master access, resilient auto-draft and post-save editability, zero-delay sequential ID generation, and multi-format GST Rule 46 print layouts.

**Architecture:** A shared data-access contract across frontend commercial forms (`QuotationEditor`, `InvoiceForm`, `SOForm`, `PurchaseBillForm`) backed by a centralized party/item caching layer, bidirectional inline master creation modals, browser-backed auto-draft state machines (`useAutoDraft`), full CRUD update endpoints for saved commercial vouchers with automatic stock/GL balancing, and a unified polymorphic print engine (`UniversalPrintModal`) supporting 4 distinct print templates.

**Tech Stack:** Next.js 16 (App Router, Turbopack, React 19), Zustand, Lucide Icons, TailwindCSS, FastAPI, SQLAlchemy 2.0 (Nomo Framework), PostgreSQL 18 / Pure-Python pg8000, Pytest.

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────────┐
│                      SHARED MASTER REGISTRY                            │
│  Parties (Customer/Vendor)  &  Items (Goods/Services, HSN, Rates, UOM) │
└───────────────────▲───────────────────────────────▲────────────────────┘
                    │                               │
        Real-time Inline Quick Add & Edit / Unified Search
                    │                               │
┌───────────────────┴───────────────────────────────┴────────────────────┐
│                  COMMERCIAL LIFECYCLE CONTROLLER                       │
│                                                                        │
│   [QUOTATIONS]  ──►  [SALES ORDERS]  ──►  [SALES INVOICES]             │
│        ▲                   ▲                     ▲                     │
│        │                   │                     │                     │
│        └─────────────── [AUTO-DRAFT SYSTEM] ─────┘                     │
│               (Local State + Zero-Loss Resilience)                     │
│                                                                        │
│   [PURCHASE ORDERS] ──► [PURCHASE BILLS / INWARD INVOICES]             │
│                                │                                       │
│                                ▼                                       │
│                  [POST-SAVE EDITABILITY ENGINE]                        │
│            (Differential Stock Sync + Journal Balancing)               │
└────────────────────────────────┬───────────────────────────────────────┘
                                 │
                                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   MULTI-FORMAT PRINTING ENGINE                         │
│  - Template 1: Standard GST Rule 46 Tax Invoice (B2B/B2C, QR, E-way)   │
│  - Template 2: Executive Commercial Quotation (BOQ, Scope, Terms)      │
│  - Template 3: Purchase Order / Inward Goods Receipt                   │
│  - Template 4: Compact / Thermal Dispatch Slip                         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Bite-Sized Implementation Tasks

### Task 1: Cleanse Master Data Fallbacks & Enable Shared Real-Time Party/Item Search

**Files:**
- Modify: `frontend/src/components/UniversalSearchModal.tsx`
- Modify: `frontend/src/api/client.ts`
- Test: `backend/tests/test_commercial_flows.py`

**Description:**
Remove all hardcoded sample customers (`FALLBACK_CUSTOMERS` like Sourav Jain, Tata Projects, etc.) and fallback items from `UniversalSearchModal.tsx`. Ensure real backend queries to `/api/v1/parties` and `/api/v1/items` are executed with optimistic in-memory caching. When a party or item is added or updated in Quotations, Sales, or Purchases, it immediately invalidates the cache and updates all picker dropdowns across the ERP without requiring a page refresh.

**Step 1: Write the failing backend test for party and item query endpoints**

```python
def test_universal_party_and_item_retrieval(client, auth_headers):
    # Verify party listing returns active customers and vendors
    p_resp = client.get("/api/v1/parties", headers=auth_headers)
    assert p_resp.status_code == 200
    assert isinstance(p_resp.json(), list)

    # Verify item listing returns active catalog items with HSN and rates
    i_resp = client.get("/api/v1/items", headers=auth_headers)
    assert i_resp.status_code == 200
    assert isinstance(i_resp.json(), list)
```

**Step 2: Run test to verify it passes on backend**
Run: `backend\venv\Scripts\pytest -k "test_universal_party_and_item_retrieval" -v`

**Step 3: Update `UniversalSearchModal.tsx` to eliminate mock data pollution**
Remove hardcoded sample customer and product arrays. Replace with clean asynchronous fetch from `api.getCustomers()`, `api.getVendors()`, and `api.getItems()` with immediate response handling and empty-state guidance prompting the user to create new records.

---

### Task 2: Inline Quick-Create & Quick-Edit for Parties & Items in All Commercial Forms

**Files:**
- Create: `frontend/src/components/common/QuickPartyModal.tsx`
- Create: `frontend/src/components/common/QuickItemModal.tsx`
- Modify: `frontend/src/app/(admin)/quotations/editor/page.tsx`
- Modify: `frontend/src/app/(admin)/invoices/new/InvoiceForm.tsx`
- Modify: `frontend/src/app/(admin)/sales-orders/new/SOForm.tsx`
- Modify: `frontend/src/app/(admin)/purchases/new/PurchaseBillForm.tsx`

**Description:**
Provide an inline "+ New Party" and "+ New Item" button inside the picker of Quotations, Invoices, Sales Orders, and Purchases. When clicked, a streamlined modal opens allowing instant entry of Legal Name, GSTIN, State, PAN, Address, or Item Name, HSN, Tax Rate, Unit, Price. Upon saving:
1. It persists immediately to the database via API.
2. It auto-selects the newly created entity into the active form line or party card.
3. It broadcasts an update event so other open forms or pickers have the new party/item in their list.

**Step 1: Create `QuickPartyModal.tsx`**
Supports both `CUSTOMER` and `VENDOR` roles, extracts State and PAN mathematically from GSTIN without fake prefill, and calls `api.createParty()`.

**Step 2: Create `QuickItemModal.tsx`**
Supports Goods & Services, default HSN/SAC, base price, tax rate (0%, 5%, 12%, 18%, 28%), and UOM (`NOS`, `KGS`, `MTR`, `SET`, `HRS`).

**Step 3: Integrate into all 4 commercial form components**
Replace the static selection trigger with dual actions: "Search Directory (⌥P)" and "Quick Create (+)".

---

### Task 3: Universal Auto-Draft & Unsaved State Resilience (`useAutoDraft`)

**Files:**
- Create: `frontend/src/hooks/useAutoDraft.ts`
- Modify: `frontend/src/app/(admin)/quotations/editor/page.tsx`
- Modify: `frontend/src/app/(admin)/invoices/new/InvoiceForm.tsx`
- Modify: `frontend/src/app/(admin)/sales-orders/new/SOForm.tsx`
- Modify: `frontend/src/app/(admin)/purchases/new/PurchaseBillForm.tsx`

**Description:**
Solves the user's requirement: *"THE STATE LIKE THE DRAFT IN CASE NOT SVE IT ONE OPTION TO NOT DO SAME THINGS"*.
Provides automatic, debounced browser persistence for all active draft inputs. If the user navigates away, reloads, or experiences a crash, the form detects the draft and provides:
1. Automatic recovery banner: *"Unsaved draft from 2 minutes ago detected. [Restore Draft] [Discard]"*.
2. An explicit "Save as Draft" status vs "Confirm & Post".
3. Clear draft cleanup upon successful server save so stale data never persists.

**Step 1: Write `useAutoDraft` hook**
```typescript
export function useAutoDraft<T>(key: string, currentState: T, onRestore: (state: T) => void) {
  // Debounced auto-save to localStorage every 1000ms on change
  // Exposes hasDraft, restoreDraft(), discardDraft(), clearDraftOnSave()
}
```

**Step 2: Wire `useAutoDraft` into Quotation Editor, InvoiceForm, SOForm, and PurchaseBillForm**
Ensure field changes trigger the auto-draft save, showing a discreet "Draft auto-saved" pill in the header.

---

### Task 4: Post-Save Full Editability Across All Commercial Documents

**Files:**
- Modify: `backend/modules/quotations/router.py` & `services.py`
- Modify: `backend/modules/sales/router.py` & `services.py`
- Modify: `backend/modules/purchases/router.py` & `services.py`
- Modify: `frontend/src/app/(admin)/quotations/[id]/page.tsx`
- Modify: `frontend/src/app/(admin)/invoices/[id]/page.tsx`
- Modify: `frontend/src/app/(admin)/sales-orders/[id]/page.tsx`
- Modify: `frontend/src/app/(admin)/purchases/[id]/page.tsx`

**Description:**
Solves the user's requirement: *"IT FULLY EDITBALE ALOD ONE THE SAVE NO DEFLY ID THERE"*.
Allows any saved Quotation, Sales Order, Sales Invoice, or Purchase Bill to be reopened in full edit mode:
- Invoices: When edited, recalculates inventory differentials (e.g. if quantity changed from 5 to 7, deducts 2 more units; if changed to 3, returns 2 units to stock) and amends the GL journal voucher to maintain equilibrium.
- Sales Orders / Quotations: Allows modifying party, dates, lines, rates, discounts, custom sections, and recalculates totals instantly.
- Instant ID assignment: Pre-allocate sequential IDs immediately on creation without client-side lag.

**Step 1: Write backend tests for commercial document updates**

```python
def test_sales_invoice_post_save_edit_and_stock_adjustment(client, auth_headers):
    # 1. Create invoice with 5 units
    # 2. Update invoice with 8 units
    # 3. Verify stock is reduced by 8 from original balance, not duplicate deducted
    # 4. Verify updated invoice returns 200 with new totals
```

**Step 2: Run test to verify update logic**
Run: `backend\venv\Scripts\pytest -k "test_sales_invoice_post_save_edit" -v`

**Step 3: Connect Frontend `/[id]` routes to Edit Form mode**
Ensure clicking "Edit" loads the document into the editor with all lines, discounts, and parties populated, and switches the action button to "Update & Save Changes".

---

### Task 5: Multi-Format Printing Engine & Type Selectors

**Files:**
- Create: `frontend/src/components/printing/StandardTaxInvoiceTemplate.tsx`
- Create: `frontend/src/components/printing/ExecutiveQuotationTemplate.tsx`
- Create: `frontend/src/components/printing/PurchaseOrderTemplate.tsx`
- Create: `frontend/src/components/printing/ThermalReceiptTemplate.tsx`
- Modify: `frontend/src/components/UniversalPrintModal.tsx`

**Description:**
Solves the user's requirement: *"THE PRINTING FORMOT AND TYPE AND MORE"*.
Provides a print format switcher with 4 distinct, production-grade statutory templates:
1. **Standard Tax Invoice (GST Rule 46)**:
   - Full statutory header with Supplier & Customer GSTIN, PAN, State Code.
   - Dynamic 2D QR code (signed invoice / B2C UPI payment).
   - Itemized table with HSN/SAC, UOM, Qty, Rate, Discount, Taxable Value, CGST, SGST, IGST.
   - HSN-wise tax summary table (mandatory under Indian GST).
   - Bank details (Account Number, IFSC, Bank Name, Branch).
   - Terms & conditions and Authorized Signatory block with optional uploaded signature image.
2. **Executive Quotation / Proposal**:
   - Company letterhead & logo.
   - Formal scope of work narrative and subject line.
   - Itemized Bill of Quantities (BOQ).
   - Milestone schedule and custom sections ("Why Choose Us", "Warranty").
   - Client acceptance sign-off block.
3. **Purchase Order / Goods Receipt**:
   - Vendor details, Delivery Warehouse location, Expected Delivery Date, PO terms.
4. **Thermal / POS Compact Slip (80mm)**:
   - Optimized for thermal roll printers with concise item listing and barcode.

**Step 1: Build the template components in `frontend/src/components/printing/`**
Implement standard CSS `@media print` rules, vector graphics, and high-contrast typography ensuring zero text clipping or pagination overflow.

**Step 2: Upgrade `UniversalPrintModal.tsx` with a Format Picker**
Add an interactive format dropdown/tabs: `[Standard GST Rule 46] [Executive Proposal] [Thermal POS] [Delivery Challan]`, allowing real-time preview switching before printing or downloading PDF.

---

### Task 6: Comprehensive Verification & Regression Test Suite

**Files:**
- Modify: `backend/tests/test_commercial_flows.py`
- Test: Full backend suite (`pytest`)
- Test: Full frontend build (`next build`)

**Description:**
Run end-to-end tests validating all four flows:
1. Create, edit, and print Quotation.
2. Convert Quotation to Sales Order, edit Sales Order.
3. Convert Sales Order to Sales Invoice, verify stock deduction and GL ledger entries, edit Sales Invoice and verify updated balance.
4. Record Purchase Bill, verify stock increment and GL ledger entries, edit Purchase Bill and verify updated balance.
5. Verify auto-draft save and recovery behavior.
6. Verify print formatting across all 4 templates.
