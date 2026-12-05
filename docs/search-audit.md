# Smart Search & Picker Audit (Vyavastha ERP)

Date: 2026-10-01  
Specification: A7. UNIVERSAL SMART SEARCH (`<SmartPicker>`)

## Executive Summary
This audit catalogues every search dialog, command palette, combobox, select dropdown, and "pick one" modal across the codebase. Prior to this consolidation, the application contained multiple divergent search implementations with inconsistent borders, varying paddings, duplicate cancel buttons, and incompatible keyboard behaviors.

All pickers are now standardized on the universal **`<SmartPicker>`** component (`components/SmartPicker/*`), with unified responsive sizing (`clamp(560px, 60vw, 880px)` modal, bottom-sheet on `<640px`), fuzzy scoring, recents persistence, ARIA compliance, and zero border lines.

---

## Complete Audit Matrix

| # | Location | Entity / Function | Previous Implementation | Data Source | Selection | Migration Status |
|---|---|---|---|---|---|---|
| **1** | `frontend/src/app/(admin)/layout.tsx` <br/> `components/GlobalCommandPalette.tsx` | Global Command Palette (⌘K) | Custom modal with 1px border, hardcoded search, fixed shortcuts | Local routes + dynamic search prefixes (`>`, `#`, `@`, `/`) | Single | **Migrated to `<SmartPicker mode="modal">`** |
| **2** | `frontend/src/app/(admin)/layout.tsx` <br/> `components/UniversalSearchModal.tsx` | Universal Entity Search (`CUSTOMER`, `PRODUCT`, `VENDOR`, etc.) | Custom portal modal mounted globally via `useSearchStore` | Async API (`/api/parties`, `/api/products`, `/api/quotation_templates`, etc.) + sample offline fallbacks | Single / Quick Add | **Migrated to `<SmartPicker mode="modal">`** |
| **3** | `frontend/src/app/(admin)/quotations/new/page.tsx` | Quotation Standards Directory (Subject, Salutation, Introduction) | Inlined 200-line modal with fullscreen paddings (`p-3 sm:p-6 md:p-10`) | Local arrays (`STANDARD_SUBJECTS`, `STANDARD_SALUTATIONS`, `STANDARD_INTROS`) | Single | **Migrated to `<SmartPicker mode="modal">`** |
| **4** | `frontend/src/app/(admin)/quotations/editor/page.tsx` | Quotation Subject Picker | `LocalTableSearchModal` with `border-b`, `border-2`, `divide-y` | Local array `STANDARD_SUBJECTS` + localStorage customs | Single + Custom | **Migrated to `<SmartPicker mode="modal">`** |
| **5** | `frontend/src/app/(admin)/quotations/editor/page.tsx` | Quotation Salutation Picker | `LocalTableSearchModal` with heavy padding and borderlines | Local array `STANDARD_SALUTATIONS` + localStorage customs | Single + Custom | **Migrated to `<SmartPicker mode="modal">`** |
| **6** | `frontend/src/app/(admin)/quotations/editor/page.tsx` | Quotation Introduction Picker | `LocalTableSearchModal` with heavy padding and borderlines | Local array `STANDARD_INTROS` + localStorage customs | Single + Custom | **Migrated to `<SmartPicker mode="modal">`** |
| **7** | `frontend/src/app/(admin)/quotations/editor/page.tsx` | Load from Quotation Template | `SearchModal` with 24px padding and 1px borders | Backend templates state (`api.getQuotationTemplates`) | Single | **Migrated to `<SmartPicker mode="modal">`** |
| **8** | `frontend/src/app/(admin)/vouchers/journal/page.tsx` | Journal Account Picker | `LocalTableSearchModal` with borders and large paddings | Master accounts array | Single | **Migrated to `<SmartPicker mode="modal">`** |
| **9** | `frontend/src/components/forms/SearchSelectorCard.tsx` | Customer / Vendor Trigger Card | Trigger card invoking `openSearch('CUSTOMER' / 'VENDOR')` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **10** | `frontend/src/components/invoice/LineItemsTable.tsx` | Product line item picker | Trigger card invoking `openSearch('PRODUCT')` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **11** | `frontend/src/app/(admin)/invoices/new/InvoiceForm.tsx` | Invoice Customer / Product Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **12** | `frontend/src/app/(admin)/sales-orders/new/SOForm.tsx` | Sales Order Customer / Product / SO Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **13** | `frontend/src/app/(admin)/purchase-orders/new/POForm.tsx` | Purchase Order Vendor / Product Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **14** | `frontend/src/app/(admin)/delivery-notes/new/DNForm.tsx` | Delivery Note Customer / Item Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **15** | `frontend/src/app/(admin)/supplier-quotations/new/SQForm.tsx` | Supplier Quotation Vendor / Product Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **16** | `frontend/src/app/(admin)/purchase-receipts/new/PRForm.tsx` | Purchase Receipt Vendor / PO Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **17** | `frontend/src/app/(admin)/purchases/new/PurchaseBillForm.tsx` | Purchase Bill Vendor / PO Search | Trigger invoking `openSearch` | `useSearchStore` | Single | Standard trigger invoking `<SmartPicker>` |
| **18** | `frontend/src/components/quotations/DataTemplatePicker.tsx` | Legacy hardcoded template dropdown | `<select>` dropdown with slate styling | Legacy local component | Single | **Deprecated & Deleted (superseded by `<SmartPicker>`)** |
| **19** | `frontend/src/components/quotations/SmartTextPicker.tsx` | Legacy smart text box | Unused stub component with hardcoded borders | Legacy local component | Single | **Deprecated & Deleted (superseded by `<SmartPicker>`)** |
| **20** | `frontend/src/app/(admin)/vouchers/payment/page.tsx` | Payment Ledger Account Select | Hardcoded `<select>` dropdown | Master ledgers array | Single | **Enhanced to `<SmartPicker>`** |

---

## Architectural Guarantees of `<SmartPicker>`
1. **Single Source of Truth**: All search interactions in Vyavastha ERP render `<SmartPicker>` from `@/components/SmartPicker`.
2. **Zero Borders & Zero Excess Space**: Pure borderless glass surfaces (`border-0`), 8pt grid padding, flush search input, dense 2px-gap result rows.
3. **No Redundant Cancel Buttons**: Navigated via keyboard (↑/↓, ↵, Esc, Home/End, PageUp/PageDown, Tab).
4. **Fluid Responsiveness**:
   - `clamp(560px, 60vw, 880px)` modal for desktop / tablet.
   - Dynamic height `max-h-[80dvh]` with content hugging.
   - Bottom sheet on `<640px` with rounded top corners, touch drag-to-dismiss, and 56px touch rows.
5. **Smart Matching**: Multi-token fuzzy ranking (exact > prefix > word-start > fuzzy) with character match highlighting.
6. **Recents & Groups**: Automatically stores and shows last 5 selected items per context in `localStorage`.
