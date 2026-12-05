# Vyavastha ERP UI redesign plan

## Scope and design read

**Design read:** a desktop-first, multi-tenant ERP for finance and operations teams. It needs a calm, information-dense interface with predictable controls, direct language, and one restrained brand accent — not a marketing-site treatment or a glass-effect dashboard.

The repository contains **78 route pages**, not 67. This plan covers the **72 route pages** below, and deliberately excludes the dashboard and all five quotation routes:

- `/dashboard`
- `/quotations`, `/quotations/new`, `/quotations/editor`, `/quotations/[id]`, `/quotations/[id]/print`

The root (`/`) is a redirect, so it needs no visual redesign. It remains in the route inventory because it is still a page route.

This is a static code audit. It does not claim that every workflow has been exercised in a browser. Every implementation batch therefore includes a visual and keyboard verification pass.

## Audit findings that drive the work

### 1. The intended token system is not yet the system of record — **High**

`frontend/src/app/globals.css` defines semantic surface, text, accent, and status tokens, but 43 page files still contain hard-coded white/black, Slate/Gray, or hex color utilities. `frontend/src/components/AccountForm.tsx` and the notification surface in `frontend/src/components/Topbar.tsx` contain extensive direct dark-theme values. Those values cannot reliably follow the light theme defined in the same stylesheet.

**Fix:** retain the existing semantic names (`background`, `card`, `foreground`, `muted`, `primary`, `success`, `warning`, `destructive`, `info`) and replace page/component color literals with them. Use a visual marker and text for state; do not encode status with color alone.

This follows `color.md > Best practices` and `accessibility.md > Vision`: semantic colors must adapt across appearances and text must meet the 4.5:1 small-text or 3:1 large/bold-text contrast thresholds.

### 2. Shared component adoption is incomplete — **High**

The route scan shows `DataPageHeader` in 18 pages, `SmartDataTable` in 4, `DataTable` in 10, `FormSection` in 1, `PageBtn` in 15, `EmptyState` in 11, and `StatusBadge` in 24. Two button systems coexist: `PageBtn` and `components/ui/button`. The result is inconsistent heights, labels, focus treatment, table density, empty states, and row actions.

**Fix:** make the already-installed Base UI-backed `components/ui/button.tsx` the base button primitive. Consolidate the ERP variants there, then convert `PageBtn` into a temporary compatibility wrapper or remove it after its callers are migrated. Use `DataPageHeader`, `SmartDataTable`/`DataTable`, `FormSection`/`FormField`, `EmptyState`, and `StatusBadge` consistently before touching page-specific markup.

This applies `layout.md > Visual hierarchy`: group related controls, align repeated structures, and use progressive disclosure rather than one-off card treatments.

### 3. The data table is visually strong but misses keyboard semantics — **Critical**

In `frontend/src/components/SmartDataTable.tsx`, sortable headers receive `onClick` on a `th`; they cannot be tabbed to or activated with the keyboard and do not expose `aria-sort`. Its search-clear icon has no accessible name. Compact density reaches 38px rows, which is acceptable for pointer-heavy desktop work only when actions remain easy to target and keyboard paths are complete.

**Fix:** place a labelled `<button>` in each sortable `th`, set `aria-sort`, label the clear-search action, preserve a visible focus ring, and keep the table’s mobile overflow behavior. Keep a 44px comfortable-row mode as the default. Do not make the whole row a click target when it also contains buttons unless the child actions stop propagation and have explicit labels.

This follows `accessibility.md > Speech` (keyboard-only operation), `lists-and-tables.md > Best practices`, and `buttons.md > Accessibility`.

### 4. Navigation and the mobile shell need an accessibility pass — **High**

`frontend/src/components/sidebar/SidebarNav.tsx` removes visible link text in collapsed mode and relies on `title`; add `aria-label` directly to each icon-only link. `frontend/src/components/sidebar/Sidebar.tsx` creates a mobile overlay but does not provide dialog semantics, an Escape exit, or focus containment. `globals.css` hides scrollbars globally, which removes a useful overflow affordance. `app-layout` uses `h-screen`, which is less stable than `dvh` on mobile browsers.

**Fix:** preserve text labels for assistive technologies, add Escape/focus-return behavior to the mobile navigation, expose a scrollbar at least while keyboard scrolling or on hover, and use a `min-h-[100dvh]` shell. Keep the expanded/collapsed sidebar preference, but offer it as a labelled control.

This follows `sidebars.md > Best practices`, `designing-for-macos.md > Navigation and sidebars`, `accessibility.md > Mobility`, and `layout.md > Adaptivity`.

### 5. Forms need one accessible validation treatment — **High**

`FormSection` provides a sound structural starting point, but only one route uses it. Required state is presently a red asterisk, and form pages vary in labels, input height, help text, and inline errors.

**Fix:** require associated labels, programmatic `required`, `aria-describedby` for help/error text, `aria-invalid` for invalid inputs, and an `aria-live` error summary after submit. Keep visible error text; do not rely on the red asterisk or border alone. Use the established 44px standard control height for primary actions and frequently touched controls.

This follows `entering-data.md > Best practices`, `text-fields.md > Accessibility`, and `accessibility.md > Vision and Mobility`.

### 6. Dense product pages need hierarchy, not more decoration — **Medium**

The existing design has a good semantic starting palette, but multiple legacy pages use direct dark surfaces, gradients, and inconsistent radii. A broad Liquid Glass treatment would reduce contrast and make data-heavy screens harder to scan.

**Fix:** use three surface levels only (canvas, grouped surface, raised transient surface), a single 8px/12px radius rule, quiet hairline dividers, and the existing blue accent only for the primary action, current location, focus, and selected state. Use subtle motion for feedback only; retain the reduced-motion behavior already present in `globals.css`.

This follows `layout.md > Visual hierarchy`, `typography.md > Best practices`, `materials.md > Best practices`, and `motion.md > Best practices`. The frontend taste direction is intentionally **low variance / low motion / high information density** (3 / 2 / 7), appropriate for an ERP rather than a marketing page.

## Shared-component-first implementation order

| Order | Shared surface | Required outcome |
| --- | --- | --- |
| 0 | `globals.css`, root/admin layouts, theme initialization | Semantic token contract works in dark, light, increased-contrast, and reduced-transparency modes. No page needs a raw color to express a standard state. |
| 1 | `ui/button.tsx`, `PageBtn.tsx`, `DataPageHeader.tsx` | One button scale, one page-header pattern, explicit accessible name for every icon-only action, predictable primary/secondary/destructive meaning. |
| 2 | `DataTable.tsx`, `SmartDataTable.tsx`, `ui/table.tsx`, `EmptyState.tsx`, `StatusBadge.tsx` | Keyboard-sortable headers, labelled table actions, states conveyed by text/icon plus color, responsive horizontal scroll, consistent empty/loading/error states. |
| 3 | `FormSection.tsx`, `ui/input.tsx`, `ui/select.tsx`, dialogs/drawers | Labels, help/error associations, validation summary, field/control sizing, visible focus, destructive confirmation and recovery behavior. |
| 4 | `Sidebar.tsx`, `SidebarNav.tsx`, `SidebarFooter.tsx`, `Topbar.tsx`, command/search modals | Accessible responsive navigation, scroll affordance, current location, keyboard access, overflow menus and notification surfaces that use tokens. |
| 5 | Route-family migrations | Replace local wrappers and visual literals only after the shared primitives have passed the acceptance checks below. |

### Color, typography, and spacing contract

- **Canvas:** `background`; **grouped content:** `card`; **temporary/elevated UI:** `popover` or `secondary`.
- **Text:** `foreground`, `muted-foreground`; no direct `text-white`, `text-black`, Slate, Gray, or arbitrary hex values in product UI.
- **Action:** `primary` is the only branded accent. Destructive, success, warning, and information colors communicate only semantic state and are always paired with a label or status text.
- **Type:** system UI stack, tabular numerals for money/IDs, 14px body as the product base, 12px minimum only for secondary metadata that passes contrast. Page titles use the shared header. Avoid uppercase letter-spaced labels as the only source of hierarchy.
- **Spacing:** 4px base; fields 8px label-to-control; form rows 16px; sections 24px; pages 24–32px based on available width. Use `max-width` containers for complex forms and print layouts.
- **Shape/elevation:** inputs/actions 8px; cards/dialogs 12px; a hairline border before a shadow. Never use decorative gradients to distinguish ordinary operational groups.

## Route migration batches

Each batch is independent only after shared orders 0–4 are complete. Route lists are exhaustive and total 72, including the redirect route.

### Batch A — identity, recovery, and setup (7)

`/`, `/login`, `/register`, `/reset-password`, `/verify/[token]`, `/renew-license`, `/setup`

- Simplify `AuthShell` to one focused task, clear field help and recovery links, concrete error copy, and a visible progress/result state.
- Keep the full product navigation out of auth/setup pages. Use the same tokens without copying the admin card visual language.
- **Accept when:** tab order follows visual order; password recovery and verification errors are announced; 200% zoom has no clipped action; loading never looks like a completed state.

### Batch B — master data (11)

`/accounts`, `/accounts/new`, `/accounts/[id]`, `/accounts/[id]/edit`, `/items`, `/items/new`, `/items/[id]`, `/items/[id]/edit`, `/assets`, `/warehouses`, `/masters`

- Establish the canonical list → detail → edit pattern: shared header, filter toolbar, table, empty state, detail summary, form sections, and sticky save/cancel only where it prevents scrolling back to a primary action.
- Refactor the large `AccountForm` from hard-coded dark palette to the common primitives before its route variants are restyled.
- **Accept when:** every record form exposes required/invalid states programmatically; all ID/money values use tabular numerals; delete/archive asks for confirmation and preserves a recovery path where supported.

### Batch C — sales and CRM documents (12)

`/invoices`, `/invoices/new`, `/invoices/[id]`, `/invoices/[id]/print`, `/sales-orders`, `/sales-orders/new`, `/delivery-notes`, `/delivery-notes/new`, `/credit-notes`, `/rma`, `/leads`, `/opportunities`

- Use a common transaction editor layout: identity/party block, line-items table, tax/total summary, attachments/activity as secondary content, and clear draft/posted/cancelled status.
- Keep the print route as a purpose-built paper layout with print CSS; do not inherit dark canvas/shell styles into a printable document.
- **Accept when:** totals are visually distinct but not simulated as dashboard metrics; line item actions are keyboard-reachable; all print output is legible in black-and-white and without background graphics.

### Batch D — purchasing and receiving (8)

`/purchases`, `/purchases/new`, `/purchase-orders`, `/purchase-orders/new`, `/purchase-receipts`, `/purchase-receipts/new`, `/supplier-quotations`, `/supplier-quotations/new`

- Reuse the Batch C transaction architecture so purchasing differs by data and approval status, not by unrelated visual treatment.
- Show matching/receipt exceptions inline with clear next actions; keep approval state textual and semantic.
- **Accept when:** vendor/receipt forms use the shared form grid; tables preserve column priority on narrow widths; export, approval, and create actions remain discoverable without competing primary buttons.

### Batch E — accounting and finance (11)

`/accounting`, `/payable`, `/receivable`, `/ledgers`, `/group-ledger`, `/vouchers/journal`, `/vouchers/payment`, `/cheques`, `/debit-notes`, `/financial-reports`, `/payments/new`

- Use a compact financial workspace: header/action area, period/filter bar, ledger/report table, and optional drill-in panel. Reserve color for actual reconciliation or risk states.
- Treat currency, debit/credit direction, due dates, and unpaid states as structured data with labels/icons, not red/green text alone.
- **Accept when:** accounting values align and remain readable at 200% zoom; filters have labels; report tables can be navigated, sorted, and exported from the keyboard; destructive postings receive confirmation.

### Batch F — workforce and operations (10)

`/employees`, `/employees/new`, `/attendance`, `/payroll`, `/jobs`, `/jobs/new`, `/jobs/[id]`, `/projects`, `/stock-entries`, `/analytics`

- Standardize entity pages for people, jobs, and projects; establish clear work-state chips and chronological activity/history presentation.
- Design attendance/payroll as privacy-sensitive data: minimise incidental exposure in tables and avoid color-only indicators.
- **Accept when:** employee/job actions have descriptive labels, charts include textual summaries or table alternatives, and bulk actions announce selection count and result.

### Batch G — tenders, GeM, and documents (8)

`/tenders`, `/tenders/new`, `/tenders/[id]`, `/tenders/[id]/documents`, `/gem`, `/gem/pipeline`, `/gem/[id]/docs`, `/document-maker`

- Use an explicit bid workflow: list, opportunity detail, document checklist, submission state, and immutable/printable document output.
- Replace arbitrary color treatments in the tender and GeM pages with standard status badges and form sections.
- **Accept when:** document requirements show state with an icon/text as well as color; upload/download controls name the file/action; all route states make the next eligible action clear.

### Batch H — account, settings, and support surfaces (5)

`/account`, `/audit-logs`, `/settings`, `/settings/templates`, `/smart-picker-gallery`

- Group settings by intent, keep destructive actions isolated, and use the gallery as an internal component-validation surface rather than a separate visual system.
- Audit logs require dense but scanable tables, named filters, accessible data export, and unambiguous timestamp formatting.
- **Accept when:** account/settings forms use the shared validation model, audit-log filters work from keyboard, and the gallery demonstrates every button/input/table/status state in both appearances.

## Verification gates for every batch

1. **Build and typecheck:** run the project’s TypeScript check, ESLint, and relevant route/unit checks after the migration.
2. **Keyboard:** Tab, Shift+Tab, Enter, Space, Escape, and arrow-key behavior work for navigation, menus, dialogs, searchable tables, filters, pagination, and row actions.
3. **Screen reader semantics:** headings form a sensible outline; icon-only controls have an accessible name; form labels/errors associate correctly; sort/filter/selection state is announced.
4. **Appearance:** verify dark, light, increased contrast, and reduced transparency. Inspect raw CSS class output to ensure standard UI no longer contains arbitrary color literals.
5. **Responsive/zoom:** test 320px, 768px, 1024px, 1440px, and 200% browser zoom. Tables may scroll horizontally but controls may not disappear, overlap, or become unreachable.
6. **States:** test loading, empty, validation error, API error, disabled, destructive confirmation, and success feedback on every edited workflow.
7. **Visual review:** capture a representative page from each batch plus the app shell. Check the hierarchy, surface levels, primary-action count, row density, text contrast, and focus treatment against this plan.

## Implementation guardrails

- Do not add a second component library. Base UI, Tailwind, and the project’s existing shared primitives are enough.
- Do not apply Liquid Glass, gradients, shadows, or animation as a generic “Apple” effect. Use translucency only for transient layers and preserve the existing reduced-transparency fallback.
- Do not redesign excluded dashboard or quotation routes while migrating shared components. Regression-check them after primitive changes because they still consume the shared shell.
- Do not copy page-local CSS into new routes. Add a shared primitive only after two routes demonstrably need the same behavior.
- Keep business logic, API contracts, prints, and user data handling outside this visual migration unless a visual defect proves a small behavior fix is necessary.

## Completion definition

The redesign is complete when all 72 scoped routes use the common semantic palette and component patterns, no standard interaction depends on color alone, all interactive controls have a visible focus state and accessible name, all tables/forms work by keyboard, and the verification gates pass in both appearances. Dashboard and quotation pages remain functionally regression-tested but visually untouched by this work.
