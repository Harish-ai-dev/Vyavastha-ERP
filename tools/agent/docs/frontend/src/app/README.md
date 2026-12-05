# App Router (`src/app`)

## Purpose
This directory contains the Next.js App Router pages and API routes.

## Layout & `(admin)` Route Group
The `(admin)` directory is a Next.js Route Group. It does not affect the URL path but applies a shared layout (`layout.tsx`) to all nested routes.
- **Sidebar**: Provides main navigation.
- **Topbar**: Provides notifications, search trigger, and theme toggle.
- **Other Providers**: `GlobalCommandPalette`, `UniversalSearchModal`, and session checking.

## NextAuth Session
Authentication is handled via NextAuth. Configuration is in `src/lib/auth-config.ts`. The actual API route handler is located at `/api/auth/[...nextauth]`. It stores the backend JWT in an encrypted session cookie.

## Route Table & Pages

- `/`: Redirects or shows home.
- `/dashboard`: `DashboardPage` - Renders charts and recent invoices.
- `/account`: `AccountPage` - User profile and password update.
- `/accounting`: `AccountingDashboardPage` - Financial summaries.
- `/accounts`: `MasterAccountsDirectory` - List of accounts.
- `/accounts/new`: `AccountFormPage` - Create an account.
- `/accounts/[id]`: `PartyLedgerPage` - View account ledger.
- `/accounts/[id]/edit`: `EditAccountPage` - Edit account details.
- `/analytics`: `AnalyticsPage` - Data visualizations.
- `/assets`: `AssetsPage` - Asset tracking.
- `/attendance`: `AttendancePage` - Employee attendance.
- `/audit-logs`: `AuditLogsPage` - System audit logs.
- `/cheques`: `ChequesPage` - Cheque management.
- `/credit-notes`: `CreditNotesPage` - Credit note lists.
- `/debit-notes`: `DebitNotesPage` - Debit note lists.
- `/delivery-notes`: `DeliveryNotesPage` - Delivery note management.
- `/delivery-notes/new`: `NewDeliveryNotePage` - Uses `DNForm` to create DN.
- `/document-maker`: `DocumentMakerPage` - Document generator.
- `/employees`: `EmployeesPage` - Employee management.
- `/financial-reports`: `FinancialReportsPage` - Generate financial PDFs.
- `/gem`: `GeMDashboardPage` - Government e-Marketplace dashboard.
- `/gem/pipeline`: `GeMPipelinePage` - Tender pipeline board.
- `/group-ledger`: `GroupLedgerPage` - Ledger by groups.
- `/invoices`: `InvoicesPage` - Invoice management.
- `/invoices/new`: `NewInvoicePage` - Uses `InvoiceForm` to create invoices.
- `/invoices/[id]/print`: `InvoicePrintPage` - Print template for invoices.
- `/items`: `ItemsPage` - Inventory item list.

*(See the `src/app` directory for the full list of pages.)*

## Known Bugs
- Some pages (like ledger prints) might be placed outside the `(admin)` layout, preventing them from accessing shared state/providers.
- Dark mode text issues may exist on certain printed or modal components.

## How to Add a New Page
1. Create a new directory under `src/app/(admin)/` (e.g., `new-feature/`).
2. Add a `page.tsx` file inside the new directory.
3. Export a default React component (e.g., `export default function NewFeaturePage() { return <div>...</div> }`).
4. If it requires data fetching, use `useQuery` or the `api` client inside a `useEffect`.
5. Add navigation links to `src/components/sidebar/navConfig.ts`.
