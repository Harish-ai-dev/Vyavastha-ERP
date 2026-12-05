# 📖 Vyavastha ERP — Operations & User Manual

Welcome to the Vyavastha ERP Operations Manual. This guide provides comprehensive, step-by-step instructions for commercial operators, accountants, and administrators to use the platform efficiently.

---

## 1. Getting Started

### 1.1 Logging In
1. Open your browser and navigate to `http://localhost:3000/login`.
2. Enter your credentials:
   - **Username**: `test` (or your assigned username)
   - **Password**: `test`
3. Click **Sign in**. Upon successful authentication, you will be redirected to the **Executive Operations Dashboard**.

### 1.2 Global Navigation & Command Palette
- **Sidebar**: The left navigation panel organizes modules into logical enterprise groups:
  - **Main**: Dashboard
  - **Main Services**: Quotations, Sales Invoices, Purchase Bills
  - **Operations & ERP**: Sales Orders, Purchase Orders, Debit/Credit Notes, Work Orders, Projects, Warehouses, Stock Movements
  - **CRM & Pipeline**: Leads, Opportunities
  - **HR & Payroll**: Employees, Attendance, Payroll
  - **Accounting**: Accounts Payable, Accounts Receivable, Ledger Accounts, Group Ledgers, Journal Vouchers
  - **Master Data**: Accounts (Parties), Items (Inventory SKUs), Assets, Masters Config
  - **Tenders & Bids**: GeM Tenders, Document Maker
  - **System**: Settings, Smart Templates, Audit Logs, My Account
- **Command Palette (`Ctrl+K` / `⌘K`)**: Press `Ctrl+K` from any screen to open the universal command palette. Search for any document, customer, product SKU, or quickly trigger navigation.
- **Theme Switcher**: Click the sun/moon icon in the Topbar to toggle between **Light Mode** and **Dark Mode**. Both themes provide full WCAG AA contrast.

---

## 2. The Executive Operations Dashboard

The dashboard (`/dashboard`) serves as the financial and operational nerve center of your enterprise:

### 2.1 The 4 Core Financial Pillars
At the top of the dashboard sits the **Executive Financial Statement**:
1. **Gross Sales Turnover**: Shows total invoiced commercial turnover, realization percentage, unsettled receivables, and average ticket size.
2. **Procurement & Inward**: Details vendor purchasing commitments, settled bills, and unbilled Goods Receipt Notes (GRN).
3. **Direct Costs (COGS)**: Displays stock consumption, inward freight/duties, and gross profit margin.
4. **Operating Expenses (OPEX) & Net Retained Profit**: Highlights the final bottom line after deducting operational overhead, payroll, and statutory net GST liabilities.

### 2.2 Working Capital & Operational Pulse
Below the pillars, four compact indicator tiles provide real-time working capital status:
- **Trade Receivables (Debtors Aging)**: Breakdown of collections by age (`< 30d`, `30–60d`, `> 60d`).
- **Trade Payables (Creditors)**: Upcoming supplier bill clearance schedules (`Due in 7d`, `Due in 30d`).
- **Statutory GST Position (GSTR-3B)**: Live calculation of Output GST collected, Input Tax Credit (ITC) offset, and net cash tax payable to the government.
- **Proposal Conversion**: Total commercial proposals, approval count, active reviews, and win rate.

### 2.3 Commercial Vouchers Register
The live transaction register at the bottom of the dashboard displays recent quotations and invoices:
- Filter instantly by status using the tabs: `All`, `Approved`, `Review`, `Draft`.
- Use the search bar to locate vouchers by party name or reference number.
- Click any row to open the full voucher inspector.

---

## 3. Commercial Workflow: Quote to Invoice in 1 Click

Vyavastha ERP specializes in **extreme automation**, eliminating manual re-entry between commercial stages:

```mermaid
flowchart LR
    Q["1. Quotation\n(/quotations/new)"] -->|"1-Click Convert"| SO["2. Sales Order\n(/sales-orders/new)"]
    SO -->|"1-Click Convert"| INV["3. GST Tax Invoice\n(/invoices/new)"]
    INV -->|"Generate PDF"| PDF["Official GST PDF\n(ReportLab Engine)"]
```

### Step 3.1: Creating a New Quotation
1. Navigate to **Quotations** → click **+ New Quotation** (or use the Topbar shortcut).
2. **Header Details**: Select the Series (e.g. `QT-2026`), Quote Date, and Expiry Date.
3. **Select Party**: Click **Bill To (Party)** or press `Alt+P` to search and select a customer from your accounts master.
4. **Add Items**:
   - Click the product pill or press `Alt+A` to search products.
   - Enter Quantity, Unit Price, and Discount percentage.
   - Taxes (CGST/SGST or IGST) calculate automatically based on the party's state code.
5. **Notes & Terms**: Fill in payment milestones and delivery terms.
6. **Save**: Click **Save Quotation** (`Ctrl+S`).

### Step 3.2: Exporting Pixel-Perfect PDF
From the Quotation view, click **Print / Export PDF**. The ReportLab engine compiles the document with official letterhead, HSN summary, and autofitted pagination.

### Step 3.3: Converting to Sales Order & Tax Invoice
Once the client approves the quotation:
1. Open the quotation and click **Convert to Sales Order**. All line items, pricing, and customer metadata transfer automatically.
2. When goods or services are delivered, open the Sales Order and click **Convert to Tax Invoice**.
3. A formal GST Tax Invoice is generated with sequential numbering and MCA audit trail recording.

---

## 4. Procurement & Supply Chain (SCM)

1. **Purchase Orders (`/purchase-orders/new`)**: Generate formal procurement orders for suppliers with expected delivery dates and terms.
2. **Purchase Receipts / GRN (`/purchase-receipts/new`)**: Record inward stock arrivals at the warehouse. Increases inventory quantities automatically.
3. **Purchase Bills (`/purchases/new`)**: Enter vendor tax invoices to record trade payables and accumulate Input Tax Credit (ITC).

---

## 5. Master Data Administration

### 5.1 Accounts (Parties) Master (`/accounts`)
- Navigate to **Accounts** → click **+ New Account**.
- Choose Account Type: `Sundry Debtors` (Customers) or `Sundry Creditors` (Suppliers).
- Enter Party Name, GSTIN, PAN, State Code, and Opening Balance.
- Validates Indian 15-digit GSTIN formats automatically.

### 5.2 Inventory Items & SKUs (`/items`)
- Navigate to **Items** → click **+ New Item**.
- Enter SKU code, Product Title, HSN/SAC Code, Standard Sale Price, Cost Price, and Unit of Measure (UOM: `NOS`, `KGS`, `MTR`, `SET`).
- Set GST tax slab (e.g. `0%`, `5%`, `12%`, `18%`, `28%`).

---

## 6. Zero Direct Database Access & Data Security

To preserve data integrity, protect sensitive accounts, and comply with MCA 2013 audit trail standards, **direct database access is strictly prohibited**:

1. **No Direct User Connection**: Users and browsers never connect directly to the database or raw storage files.
2. **All Operations Mediated by API**: Every ledger entry, quotation update, or inventory adjustment is processed via authenticated FastAPI endpoints on port `8001`.
3. **Audit Trail Inspection**: Audit logs are inspected within the application interface at `http://localhost:3000/audit-logs`, ensuring full user attribution and immutability.
4. **Data Privacy**: All data remains 100% on the local host with zero cloud leaks and zero exposed database ports.
