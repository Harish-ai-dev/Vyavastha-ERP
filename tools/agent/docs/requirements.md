# Product Requirements Document: Vyavastha ERP

## 1. Product Vision
Vyavastha ERP aims to revolutionize business management for Indian Small and Medium Businesses (SMBs) through **Extreme Automation**. Our core philosophy is "Quote to Invoice in 1 click". Vyavastha is designed as a free, open-source enterprise resource planning system that eliminates manual data entry, guarantees operational accountability, and accelerates cash flow. We envision a system where tedious administrative tasks vanish, leaving business owners free to focus on growth.

## 2. Target Users
- **Indian SMBs**: Companies looking to digitize their operations without massive licensing fees.
- **Field Service Companies**: Businesses specializing in CCTV installation, Solar panel deployment, and IT networking infrastructure.
- **Trading Businesses**: Wholesalers and retailers needing robust inventory, accounting, and GST compliance.

## 3. Competitive Analysis

| Competitor | Target Market | Key Strengths | Vyavastha's Advantage |
|---|---|---|---|
| **Tally Prime** | Accountants, Traders | Ubiquitous, robust accounting | Cloud-native, mobile-first, integrated field operations, open-source. |
| **ERPNext** | Global Mid-Market | Highly customizable, full-featured | Pre-configured for Indian GST/SMBs out-of-the-box, zero setup fatigue, extreme automation focus. |
| **Zoho Books/ERP**| SaaS Users | Polished UI, ecosystem integration | Open-source (no vendor lock-in), deep field service integration, no per-user subscription fees. |
| **Marg ERP** | Pharma, FMCG | Domain-specific features (batch expiry) | Modern web architecture, API-first, mobile app with offline sync. |
| **Busy** | Traders, Manufacturers | Strong inventory and GST | Better UX/UI, true open-source community, advanced work ticketing for services. |

## 4. Unique Value Propositions
1. **Extreme Automation**: Minimal data entry. Generating a delivery note or sales invoice from a quotation takes exactly one click.
2. **Built for the Field**: Natively supports capacity planning, work tickets, and offline-first mobile apps for technicians.
3. **Hyper-Localized for India**: Deep integration with GSTIN APIs, E-Way Bill, and E-Invoice IRN generation built straight into the core.
4. **Open Source & Self-Hostable**: Complete data sovereignty. No recurring user license fees.
5. **Zero-Trust Accountability**: Built-in anomaly detection, GPS tracking for field workers, and un-deletable audit trails.

## 5. Success Metrics
- **Click Reduction**: Reduce the process from lead creation to invoice generation from an industry average of 20+ clicks to **under 3 clicks**.
- **Employee Accountability**: Achieve 100% accountability with GPS-verified check-ins, proof of work submission, and material handover tracking.
- **Onboarding Time**: Reduce time-to-first-invoice for a new company to under 15 minutes.
- **Error Rate**: 0% GST calculation errors and mismatch in three-way PO matching.

---

## 6. Functional Requirements

### FR-01: Sales Module
The Sales module handles the complete order-to-cash lifecycle.

**Document Types & Required Fields:**
- **Quotation**: Customer, Date, Valid Till, Items (Code, Qty, Rate, Tax, Discount), Terms.
- **Sales Order**: Quotation Ref, Expected Delivery Date, Billing Address, Shipping Address.
- **Delivery Note**: Sales Order Ref, Transporter Details, E-Way Bill Number, Items (Shipped Qty).
- **Sales Invoice**: Delivery Note Ref, Due Date, IRN (E-Invoice), Payment Terms, Accounts (Debtors, Income, Tax).
- **Payment Entry**: Invoice Ref, Payment Mode, Amount, Reference Number, Bank Account.

**Automation Rules:**
- 1-click conversion from Quotation to Invoice.
- Automatic stock reservation on Sales Order creation.
- Background accounting postings on Sales Invoice (Debit AR, Credit Income & Tax).

**State Machine Diagram:**
```mermaid
stateDiagram-v2
    [*] --> Quotation: Draft
    Quotation --> Quotation: Submitted
    Quotation --> SalesOrder: Accepted
    Quotation --> [*]: Rejected
    SalesOrder --> DeliveryNote: Shipped
    DeliveryNote --> SalesInvoice: Invoiced
    SalesInvoice --> PaymentEntry: Paid
    PaymentEntry --> [*]: Closed
```

### FR-02: Purchase Module
The Purchase module handles the procure-to-pay lifecycle.

**Document Types:**
- Supplier Quotation
- Purchase Order (PO)
- Purchase Receipt (PR)
- Purchase Invoice (PI)
- Payment Entry

**Three-Way Matching:**
System mandates matching between Purchase Order (price/terms), Purchase Receipt (quantity delivered), and Purchase Invoice (amount billed). Tolerance levels can be configured.

**State Machine Diagram:**
```mermaid
stateDiagram-v2
    [*] --> PurchaseOrder: Draft
    PurchaseOrder --> PurchaseOrder: Submitted
    PurchaseOrder --> PurchaseReceipt: Received
    PurchaseReceipt --> PurchaseInvoice: Billed
    PurchaseInvoice --> PaymentEntry: Paid
    PaymentEntry --> [*]: Closed
```

### FR-03: Inventory Module
Tracks physical and serialized stock across locations.

**Stock Entry Types:**
- **Material Receipt**: Inbound stock (non-purchase).
- **Material Issue**: Outbound stock (consumption).
- **Material Transfer**: Movement between warehouses.
- **Stock Reconciliation**: Correcting book inventory vs physical count.

**Core Rules:**
- Costing Method: Strict **FIFO (First-In-First-Out)**.
- Warehouse Hierarchy: Supports Parent (e.g., Delhi) -> Child (e.g., Connaught Place).
- Alerts: Automated reorder level alerts triggered via email/SMS.

### FR-04: Accounting Module
The financial backbone of Vyavastha.

- **Double-Entry Bookkeeping**: Every transaction posts strict Debit and Credit entries.
- **Chart of Accounts Hierarchy**: Assets, Liabilities, Equity, Revenue, Expense.
- **Financial Reports**: Profit & Loss, Balance Sheet, Trial Balance, General Ledger, Cash Flow Statement.
- **GST Compliance**: Automated calculation of CGST, SGST, IGST, and CESS based on HSN/SAC and state codes.
- **E-Invoice IRN Generation**: Direct integration to generate Invoice Reference Numbers.
- **E-Way Bill Generation**: Part A and Part B generation for goods movement > ₹50,000.

### FR-05: HR & Payroll Module
- **Employee Master**: Captures personal details, roles, department, and reporting manager.
- **Attendance Tracking**: Mobile punch-in/punch-out with geofencing.
- **Leave Management**: Leave policies, accruals, and approval workflows.
- **Salary Structure**: Customizable components (Basic, HRA, DA, PF deductions, TDS).
- **Payroll Processing**: Monthly generation of Salary Slips and automated expense booking.

### FR-06: Field Operations Module
Crucial for CCTV, Solar, and IT Service businesses.

- **Work Ticket Generation**: Auto-created upon Sales Order confirmation.
- **Capacity Planning**: Calculates required manpower and hours based on standardized item installation times.
- **Inventory Handover Tracking**: Digital sign-off when items leave the warehouse for the field.
- **GPS Location Monitoring**: Tracks technician location while on duty.
- **Proof of Work Submission**: Mandatory photo uploads and customer signatures via the mobile app.
- **Anomaly Detection & Notification**: Admin alerts for excessive travel time, geofence breaches, or inventory discrepancies.

### FR-07: GeM & Tender Module
Specifically for handling Government e-Marketplace and external tenders.

- **Tender Registration**: Tracking portal, EMD details, deadlines.
- **Bid Document Generation**: Automated compilation of technical and financial bids.
- **Compliance Checking**: Rules engine to verify MSME certificates, ISO docs, etc.
- **Kanban Pipeline View**: Visual tracking of stages (Evaluation, L1, Awarded, Rejected).
- **Document Version Control**: Store multiple revisions of BoQ (Bill of Quantities) and specs.

### FR-08: Mobile App (Offline-First)
- **Zero Network Capability**: Uses local SQLite storage to allow data entry in basements or remote sites.
- **Background Sync**: Seamlessly pushes and pulls data when network connectivity is restored.
- **Employee App**: View assigned jobs, mark attendance (GPS), submit expense receipts, upload installation photos.
- **Customer App**: View outstanding invoices, download PDFs, make payments via payment gateway links.

---

## 7. Non-Functional Requirements (NFRs)
- **NFR-01: Performance**: Web page load time must be < 2 seconds.
- **NFR-02: Document Generation**: PDF generation (invoices, reports) must complete in < 5 seconds.
- **NFR-03: Scalability**: Architecture must support 100+ concurrent users with zero degradation.
- **NFR-04: Reliability**: Design for 99.9% uptime (highly available deployment).
- **NFR-05: Independence**: Zero external API dependencies for core ERP features (excluding GST/payment gateways).
- **NFR-06: Compliance**: Must adhere to Indian data residency laws and GDPR.
- **NFR-07: Security**: All financial and PII data must be encrypted at rest (AES-256).

---

## 8. Constraints
- **Legal Compliance**: Must strictly comply with current Indian GST law.
- **Regulatory**: E-Invoice generation is mandatory for turnover > ₹5 crore.
- **Localization**: Must support full Unicode (e.g., Hindi/regional characters in addresses and item descriptions).
- **Output Standards**: Generated PDFs must adhere strictly to IRN-compliant formats mandated by the Government of India.
