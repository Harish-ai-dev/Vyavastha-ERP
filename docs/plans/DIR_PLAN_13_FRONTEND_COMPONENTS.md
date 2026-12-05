# Directory Scope & Strategic Plan: Frontend UI Components & Design System

> **Directory**: `frontend/src/components/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Aria)

---

## 1. Directory Purpose & Scope
`frontend/src/components/` contains reusable UI design system primitives and structural layout shells. It standardizes styling, typography, animations, accessible ARIA attributes, and theme variables across the application.

---

## 2. Component & File Inventory
* `ui/dialog.tsx`: Accessible modal dialogs with focus trapping, backdrop blur, and ESC-to-close.
* `ui/table.tsx`: Data tables with alternating rows and sortable headers.
* `ui/button.tsx`: Styled button variants (primary, secondary, destructive, ghost, outline).
* `ui/input.tsx`, `ui/select.tsx`, `ui/tabs.tsx`, `ui/tooltip.tsx`: Design system primitives.
* `layout/`: Top navigation bar, enterprise sidebar navigation, and tenant switcher.

---

## 3. Identified Problems & Technical Gaps
1. **Virtualization on High-Volume Tables**: Rendering 1,000+ rows directly into DOM nodes causes browser frame drops and scrolling stutter.
2. **Keyboard Navigation & Accessibility (a11y)**: While Radix dialogs are accessible, some nested form controls lack explicit `aria-describedby` links to validation error text.
3. **Responsive Mobile Breakpoints on Dense Tables**: On mobile screens ($< 640\text{px}$), wide BOQ tables require horizontal scrolling, which can be awkward on touch devices.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 13.1: Virtualized Table Component (`VirtualDataTable`)
* Introduce `@tanstack/react-virtual` for data tables:
  - Renders only the visible rows in the viewport (~20 items) while maintaining the native scrollbar height.
  - Guarantees 60 FPS buttery-smooth scrolling even with 100,000 items in memory!

### Plan 13.2: Automated Accessibility (a11y) Audit & Remediation
* Wire automated axe-core accessibility checks in component tests.
* Ensure all form labels have matching `htmlFor` and error spans have associated `aria-invalid` and `aria-errormessage`.

### Plan 13.3: Responsive Card-View Switcher for Mobile
* When viewport is $< 640\text{px}$, allow tables to automatically morph into stacked card views for mobile ergonomics.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement `VirtualDataTable` for high-volume ledger and invoice tables.
- [ ] Complete automated accessibility (a11y) audit.
- [ ] Add mobile card-view responsive transform.
