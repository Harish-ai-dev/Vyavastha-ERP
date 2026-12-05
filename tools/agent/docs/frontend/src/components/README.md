# Components (`src/components`)

## Purpose
This directory contains shared React components and shadcn/ui primitives.

## Shared Components Table (Examples)

| Component | File | Renders |
|---|---|---|
| `AccountForm` | `AccountForm.tsx` | Form to create/edit accounts |
| `CustomDatePickerModal` | `CustomDatePickerModal.tsx` | Modal date picker overlay |
| `ErrorBoundary` | `ErrorBoundary.tsx` | React error boundary wrapper |
| `FeatureToggle` | `FeatureToggle.tsx` | Conditionally renders based on flag |
| `GlobalCommandPalette` | `GlobalCommandPalette.tsx` | Cmd+K / Ctrl+K quick actions |
| `ItemForm` | `ItemForm.tsx` | Form to create/edit inventory items |
| `LocalTableSearchModal` | `LocalTableSearchModal.tsx` | Smart table search overlay |
| `SearchModal` | `SearchModal.tsx` | Generic search overlay |
| `SetupCheck` | `SetupCheck.tsx` | System health/setup verification |
| `SmartDataTable` | `SmartDataTable.tsx` | Advanced data table with sorting/pagination |
| `StatusBadge` | `StatusBadge.tsx` | Colored status indicator |
| `UniversalPrintModal` | `UniversalPrintModal.tsx` | Print settings and trigger |
| `UniversalSearchModal` | `UniversalSearchModal.tsx` | Global search overlay |

## Key Components Deep Dive

### `SmartDataTable.tsx`
Advanced data table component. Takes `columns`, `data`, and pagination props. Columns are defined via an interface specifying keys, headers, and custom renderers.

### `GlobalCommandPalette.tsx`
Handles global keyboard shortcuts (like Ctrl/Cmd+K) and provides quick navigation to routes like `/invoices/new`, `/items`, etc.

### `UniversalPrintModal.tsx`
Triggered via state. Shows print templates (e.g., Standard, Modern). Uses `window.print()` or custom PDF generation logic upon confirmation.

### `Sidebar.tsx` & `navConfig.ts`
Renders the left navigation menu. To add a new navigation item, edit `src/components/sidebar/navConfig.ts` and add an entry to `NAV_SECTIONS`.

### `Topbar.tsx`
Shows the current route context, a notification bell, a global search trigger, and a dark/light mode toggle.

## shadcn/ui Primitives (`ui/`)
Contains accessible components built on `@base-ui` and `lucide-react`:
- `button.tsx`
- `calendar.tsx`
- `card.tsx`
- `dropdown-menu.tsx`
- `input.tsx`
- `label.tsx`
- `popover.tsx`
- `select.tsx`
- `table.tsx`

## Creating a New Component
1. Create a `CamelCase.tsx` file in `src/components/`.
2. Define the prop interface.
3. Export the functional component.
4. Use `cn` from `@/lib/utils` for merging Tailwind classes.
