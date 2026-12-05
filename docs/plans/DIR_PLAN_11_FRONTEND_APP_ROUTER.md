# Directory Scope & Strategic Plan: Frontend App Router

> **Directory**: `frontend/src/app/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Rex, Quinn)

---

## 1. Directory Purpose & Scope
`frontend/src/app/` defines the URL structure, layouts, route groups, and page components of the Next.js 16 application running on Port 20202.

---

## 2. Component & File Inventory
* `layout.tsx`: Root HTML layout with font imports, metadata, and `ThemeProvider`.
* `page.tsx`: Root ingress redirector.
* `login/` & `register/`: High-performance isometric authentication stage.
* `(admin)/`: Protected route group containing the enterprise ERP shell:
  - `dashboard/`: Executive KPI analytics.
  - `quotations/`: Quotation listing, editor, and print preview views.
  - `invoices/`: Tax invoice creation, listing, and inline PDF viewer.
  - `accounting/`: Chart of accounts and double-entry journal vouchers.
  - `inventory/`: Product catalog and warehouse stock entries.
  - `settings/`: Company profile, statutory GST credentials, and print themes.

---

## 3. Identified Problems & Technical Gaps
1. **Dynamic Route Segment Streaming**: Some detail pages (e.g. `quotations/[id]`) wait for all sub-queries to resolve before rendering, instead of streaming initial shell components with React Suspense skeletons.
2. **Missing Granular Error Boundaries**: While a root `error.tsx` exists, individual route segments lack localized error boundaries. A failure on a single nested widget can affect the entire page.
3. **Route Prefetching Overhead**: By default, Next.js prefetches all links in the viewport. On data-dense tables with 50 links, this triggers unnecessary background network calls.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 11.1: Localized React Suspense Skeletons
* Add `loading.tsx` skeletons across `dashboard/`, `quotations/`, and `invoices/`.
* Allows the navigation bar and page header to paint instantly while table records stream in asynchronously.

### Plan 11.2: Granular Segment Error Boundaries
* Add localized `error.tsx` handlers for each entity folder:
  - If a quotation fails to load, only the quotation card displays an error with a "Retry" button; the main ERP navigation remains interactive.

### Plan 11.3: Strategic Prefetching Optimization
* Configure `<Link prefetch={false}>` on dense table row links, triggering prefetch only on hover (`onMouseEnter`).
* Reduces background network traffic by $> 60\%$.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Add `loading.tsx` Suspense skeletons across all admin route folders.
- [ ] Implement granular localized `error.tsx` boundaries.
- [ ] Optimize prefetching on data-dense tables.
