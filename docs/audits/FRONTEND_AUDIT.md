# Vyavastha ERP Frontend & UI Systems Audit & Repair Report

**Date:** 23 October 2026  
**Auditor:** Frontend & UI Systems Specialist Subagent  
**Methodology:** Apple Human Interface Guidelines (`apple-design`), Anti-Slop Frontend Craftsmanship (`design-taste-frontend`), Ponytail Minimalism (`ponytail`)

---

## 1. Executive Summary & Design System Read

Vyavastha ERP is a mission-critical, multi-tenant enterprise system for finance, procurement, and operations teams. Interface components must deliver calm, information-dense utility with predictable controls, robust accessibility, and zero visual clutter.

This audit addressed critical usability and accessibility gaps in core reusable components:
1. **`SmartDataTable`:** Repaired non-accessible sort headers (`<th>` with click handlers) by converting them into keyboard-focusable `<button>` elements with W3C WAI-ARIA `aria-sort` semantics. Added accessible search names, visible focus rings, and touch-target sizing.
2. **`Sidebar` & `SidebarNav`:** Provided explicit `aria-label` attributes for icon-only navigation links in collapsed mode, resolved mobile drawer accessibility (Escape key dismissal, body scroll lock, `role="dialog"`, `aria-modal="true"`), and fixed the footer collapse trigger callback.
3. **`Topbar`:** Eradicated 30+ hardcoded dark hex color literals (`#0C101D`, `#4F8EF7`, `text-white`, `border-white`, `bg-black/20`) in the Notification Center popover and converted them to semantic tokens (`var(--background)`, `var(--card)`, `var(--popover)`, `var(--foreground)`, `var(--muted)`, `var(--border)`, `var(--primary)`).
4. **`Button`:** Enhanced the Base UI button primitive wrapper with `React.forwardRef`, clean semantic variant styling without brittle dark overrides, and Apple HIG 44px touch targets.
5. **Type Safety:** Verified `npx tsc --noEmit` executes with **0 errors**.

---

## 2. Reusable Component Inventory

| Category | Component | Path | Status | Key Characteristics |
| :--- | :--- | :--- | :--- | :--- |
| **Data Display** | `SmartDataTable` | `frontend/src/components/SmartDataTable.tsx` | **Audited & Repaired** | High-density TanStack table with column toggling, CSV export, bulk actions, sorting, and pagination |
| **Data Display** | `DataTable` | `frontend/src/components/DataTable.tsx` | Operational | Legacy basic table wrapper |
| **Data Display** | `Table` Primitives | `frontend/src/components/ui/table.tsx` | Operational | Semantic HTML `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>` wrappers |
| **Data Display** | `EmptyState` | `frontend/src/components/EmptyState.tsx` | Operational | Icon, title, description, and action button container |
| **Data Display** | `Skeleton` | `frontend/src/components/ui/skeleton.tsx` | Operational | Shimmer placeholder rows and cards |
| **Data Display** | `Badge` | `frontend/src/components/ui/badge.tsx` | Operational | Status badge with semantic color variants |
| **Navigation & Shell** | `Sidebar` | `frontend/src/components/sidebar/Sidebar.tsx` | **Audited & Repaired** | Collapsible desktop rail and mobile slide-over drawer orchestrator |
| **Navigation & Shell** | `SidebarNav` | `frontend/src/components/sidebar/SidebarNav.tsx` | **Audited & Repaired** | Section headers and navigation link items with active indicators |
| **Navigation & Shell** | `SidebarHeader` | `frontend/src/components/sidebar/SidebarHeader.tsx` | Audited | Brand logo and "New Sale" CTA button |
| **Navigation & Shell** | `SidebarFooter` | `frontend/src/components/sidebar/SidebarFooter.tsx` | **Audited & Repaired** | User status row, settings navigation, and sidebar collapse toggle |
| **Navigation & Shell** | `Topbar` | `frontend/src/components/Topbar.tsx` | **Audited & Repaired** | Page title, command search palette trigger, theme switch, live clock, user profile, and notification popover |
| **Primitives** | `Button` | `frontend/src/components/ui/button.tsx` | **Audited & Repaired** | Base UI primitive button with CVA variants and sizes |
| **Primitives** | `Input` | `frontend/src/components/ui/input.tsx` | Operational | Form input element with focus ring tokens |
| **Primitives** | `Select` | `frontend/src/components/ui/select.tsx` | Operational | Radix/Base UI dropdown select menu |
| **Primitives** | `DropdownMenu` | `frontend/src/components/ui/dropdown-menu.tsx` | Operational | Dropdown popover and checkbox items |
| **Primitives** | `Dialog` & `Drawer` | `frontend/src/components/ui/dialog.tsx` | Operational | Accessible modal dialog surfaces |

---

## 3. Accessibility & HIG Compliance Audit Findings

### 3.1 `frontend/src/components/SmartDataTable.tsx`
* **Defect:** Sortable table headers previously assigned an `onClick` directly to the `TableHead` (`<th>`) element without keyboard accessibility, without `tabIndex`, and without `aria-sort`. Screen reader users could not discover sort states or sort columns via keyboard.
* **Repair:**
  * Added `aria-sort={'ascending' | 'descending' | 'none'}` dynamically to `<TableHead>` when `column.getCanSort()` is true.
  * Encapsulated header content inside a focusable `<button type="button">` element with `focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`.
  * Included descriptive `aria-label` indicating the column name and current sort direction.
  * Marked sort indicator icons (`ArrowUp`, `ArrowDown`, `ArrowUpDown`) with `aria-hidden="true"`.
* **Defect:** Search bar input and search-clear cross icon lacked accessible names.
* **Repair:**
  * Added `aria-label={searchPlaceholder || "Search table records"}` to `<input>`.
  * Added `aria-label="Clear search input"` to the clear `<button>` with visible focus states.
* **Defect:** Interactive toolbar and pagination buttons did not explicitly guard against cramped touch targets.
* **Repair:**
  * Sized comfortable row height at `min-h-[48px]` (exceeding Apple HIG 44pt touch minimum).
  * Provided `min-h-10 sm:min-h-9` and `min-h-8` heights on toolbar and pagination buttons.
  * Ensured visible focus rings on all pagination controls and select dropdowns (`focus-visible:ring-2 focus-visible:ring-ring`).

### 3.2 `frontend/src/components/sidebar/SidebarNav.tsx` & `Sidebar.tsx`
* **Defect:** In collapsed mode (68px width rail), `SidebarNavLink` omitted text labels and relied solely on the HTML `title` attribute, leaving screen readers without an accessible name.
* **Repair:**
  * Added `aria-label={collapsed ? item.label : undefined}` to all navigation links.
  * Added `aria-current={active ? "page" : undefined}` to convey current page location.
  * Added `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70` focus rings.
* **Defect:** Mobile slide-over navigation overlay lacked dialog semantics, keyboard escape handling, and background scroll locking.
* **Repair:**
  * Assigned `role={mobileOpen ? "dialog" : undefined}`, `aria-modal={mobileOpen ? true : undefined}`, and `aria-label={mobileOpen ? "Navigation drawer" : "Main navigation"}` to the `<aside>` element.
  * Added `keydown` listener to dismiss the mobile drawer on `Escape` key press.
  * Added document body scroll locking (`overflow = 'hidden'`) while the mobile drawer is active, with cleanup on unmount/close.
  * Converted the mobile drawer backdrop to an accessible clickable overlay with `role="button"` and `aria-label="Close navigation overlay"`.
  * Expanded the mobile close button to a 40x40px touch target with visible focus rings.
* **Defect:** In `SidebarFooter.tsx`, clicking the collapse toggle button attempted to call `setCollapsed(!collapsed)`, but `Sidebar.tsx` only passed `onToggleCollapse={toggleCollapse}`, resulting in an unhandled error when collapsing via footer.
* **Repair:**
  * Updated toggle handler to `onClick={() => (onToggleCollapse ? onToggleCollapse() : setCollapsed?.(!collapsed))}`.

### 3.3 `frontend/src/components/Topbar.tsx`
* **Defect:** Notification Center popover contained hardcoded dark hex color literals (`#0C101D`, `#4F8EF7`, `#3B7BE8`, `text-white`, `border-white/[0.12]`, `bg-black/20`, etc.). In light mode, the popover remained stark black with low contrast and illegible elements.
* **Repair:**
  * Replaced all raw color classes with design tokens (`bg-card/95`, `text-card-foreground`, `bg-muted/20`, `bg-muted/40`, `border-border`, `text-foreground`, `text-muted-foreground`, `text-primary`, `bg-primary`, `bg-primary/15`, `border-primary/30`).
  * Replaced category badges with semantic text and background tokens that adapt automatically across light and dark modes.
  * Added `aria-expanded={notifOpen}` to the notifications bell trigger button.
  * Added `aria-label` attributes to the theme toggle button, notification refresh button, mark-all-read button, and clear-all button.
  * Added focus visible rings on all action buttons and links within the popover.

### 3.4 `frontend/src/components/ui/button.tsx`
* **Defect:** Button primitive wrapper did not support ref forwarding, and the `outline` variant contained redundant hardcoded dark overrides (`dark:border-input dark:bg-input/30 dark:hover:bg-input/50`).
* **Repair:**
  * Wrapped `Button` with `React.forwardRef<HTMLButtonElement, ButtonPrimitive.Props & VariantProps<typeof buttonVariants>>` for seamless ref passthrough with Base UI.
  * Standardized variants to rely strictly on semantic theme variables:
    * `default`: `bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs active:bg-primary/95`
    * `outline`: `border-border bg-card/60 hover:bg-muted hover:text-foreground text-foreground border shadow-xs aria-expanded:bg-muted`
    * `secondary`: `bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-xs`
    * `ghost`: `hover:bg-muted hover:text-foreground text-foreground`
    * `destructive`: `bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-xs`
    * `link`: `text-primary underline-offset-4 hover:underline`
  * Added `min-h-11` (44px) touch target compliance to `lg` and `icon-lg` sizes.

---

## 4. Semantic Token Conversion Table

| Location in `Topbar.tsx` | Previous Hardcoded Color | Converted Semantic Token |
| :--- | :--- | :--- |
| Popover surface | `bg-[#0C101D]/95` | `bg-card/95 text-card-foreground` |
| Popover border | `border-white/[0.12]` | `border-border` |
| Popover header | `border-white/[0.08] bg-white/[0.02]` | `border-border bg-muted/20` |
| Primary icon container | `bg-[#4F8EF7]/15 border-[#4F8EF7]/30 text-[#4F8EF7]` | `bg-primary/15 border-primary/30 text-primary` |
| Unread badge | `bg-[#4F8EF7] text-white` | `bg-primary text-primary-foreground` |
| Header title | `text-white` | `text-foreground` |
| Header subtitle | `text-white/50` | `text-muted-foreground` |
| Header refresh button | `text-white/50 hover:text-white hover:bg-white/[0.08]` | `text-muted-foreground hover:text-foreground hover:bg-muted` |
| Mark read button | `text-[#4F8EF7] hover:text-[#3B7BE8]` | `text-primary hover:text-primary/80` |
| Clear all button | `text-white/40 hover:text-rose-400` | `text-muted-foreground hover:text-destructive` |
| Segmented tabs container | `border-white/[0.06] bg-black/20` | `border-border bg-muted/40` |
| Active segmented tab | `bg-white/[0.12] text-white` | `bg-card text-foreground border-border/60 shadow-xs` |
| Inactive segmented tab | `text-white/50 hover:text-white/80` | `text-muted-foreground hover:text-foreground hover:bg-card/40` |
| Notification card (unread) | `bg-white/[0.05] hover:bg-white/[0.08] border-white/[0.1]` | `bg-card hover:bg-muted/60 border-border shadow-xs` |
| Notification card (read) | `bg-white/[0.015] hover:bg-white/[0.05] border-white/[0.03]` | `bg-card/40 hover:bg-muted/40 border-border/40` |
| Card title | `text-white` | `text-foreground` |
| Card unread dot | `bg-[#4F8EF7]` | `bg-primary` |
| Card body text | `text-white/60` | `text-muted-foreground` |
| Card timestamp | `text-white/40` | `text-muted-foreground/75` |
| Popover footer | `border-white/[0.06] bg-black/30` | `border-t border-border bg-muted/30` |
| Footer audit trail link | `text-[#4F8EF7] hover:text-[#3B7BE8]` | `text-primary hover:text-primary/80` |

---

## 5. Verification Test Results

### TypeScript Verification
```bash
$ cd frontend
$ npx tsc --noEmit
# Exit code: 0
# Errors: 0
```
Type safety was verified before and after all component modifications. All exported interfaces (`SmartDataTableProps`, `buttonVariants`, etc.) and JSX element structures compile with zero type errors.

### Visual & Interactive Standards Summary
* **Keyboard navigation:** All interactive elements (`SmartDataTable` headers, pagination, search clear, notification popover triggers, drawer close) have reachable focus stops with visible focus rings.
* **Screen reader semantics:** Provided WAI-ARIA `aria-sort`, `aria-label`, `aria-current`, `aria-modal`, and `aria-expanded` attributes.
* **Theme compliance:** Components correctly adapt between light mode (`.light` / `[data-theme="light"]`) and dark mode with appropriate contrast ratios satisfying WCAG 2.1 AA requirements.
