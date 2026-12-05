# Directory Scope & Strategic Plan: Frontend Feature Modules

> **Directory**: `frontend/src/features/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Aria, Luna)

---

## 1. Directory Purpose & Scope
`frontend/src/features/` organizes the UI into cohesive domain feature modules. Each feature encapsulates its domain forms, interactive calculation tables, modals, and presentation components.

---

## 2. Component & File Inventory
* `auth/`:
  - `isometric-auth-stage.tsx`: Central authentication stage with dark/light mode toggle.
  - `login-form.tsx` & `register-form.tsx`: Zod-validated authentication inputs.
  - `legal-disclosure-modal.tsx`: Interactive modals displaying Security, Compliance, Terms, and Privacy disclosures.
  - `isometric-illustration.tsx`: Ambient isometric vector illustration.
* `quotations/`: Quotation form editor, BOQ dynamic item calculators, and print layout selector.
* `invoices/`: Tax invoice creation form, payment allocation modal, and inline PDF viewer.

---

## 3. Identified Problems & Technical Gaps
1. **Coupled Calculation Logic**: GST split calculations (50% CGST + 50% SGST vs. 100% IGST) are implemented in multiple component forms, risking drift if statutory rules change.
2. **Optimistic UI Mutation Handling**: When deleting a line item or toggling a status, components wait for server response before updating the view, causing a visible delay.
3. **Draft Form Auto-Recovery**: If a user accidentally closes the browser tab while composing a 40-item quotation, form state is lost.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 12.1: Unified Calculation Hook (`useTaxCalculation`)
* Create a centralized `useTaxCalculation(items, supplierState, clientState)` hook shared between Quotation and Invoice features.
* Guarantees 100% mathematical parity across the entire frontend.

### Plan 12.2: Optimistic Mutation Updates
* Use TanStack Query / SWR optimistic updates for fast item manipulation:
  - Immediately reflect addition/removal of BOQ items in the UI.
  - Roll back gracefully with a toast notification if the backend rejects the change.

### Plan 12.3: LocalStorage Draft Auto-Save
* Add a lightweight `useDraftAutoSave(formId)` hook:
  - Automatically serializes uncommitted quotation drafts to browser `localStorage` every 10 seconds.
  - Prompts: "Restore unsaved draft from [Timestamp]?" when reopening the editor.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement centralized `useTaxCalculation` hook.
- [ ] Implement optimistic UI state mutations in quotation editor.
- [ ] Add `localStorage` draft auto-save and recovery.
