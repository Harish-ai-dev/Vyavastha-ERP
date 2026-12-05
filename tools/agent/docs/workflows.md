# ⚙️ Vyavastha ERP — Core Automation Workflows (v1 Multi-Tenant)

This document outlines the core operational workflows orchestrated across Vyavastha ERP v1. All business logic executes natively without background queues, Celery, or external messaging brokers to guarantee low machine load.

---

## Workflow 1: Tenant Onboarding & Setup Wizard

The onboarding pipeline guarantees that no tenant can operate in an unconfigured or inconsistent state.

```mermaid
sequenceDiagram
    autonumber
    actor User as Business Owner
    participant Web as Next.js Frontend (Port 20202)
    participant API as FastAPI Backend (Port 20203)
    participant DB as PostgreSQL (Port 5432)

    User->>Web: Register / First Login
    Web->>API: GET /api/v1/me
    API->>DB: Check tenant setup_completed_at
    DB-->>API: NULL (Not completed)
    API-->>Web: { setup_required: true }
    Web->>Web: Frontend Guard redirects to /setup
    User->>Web: Complete Setup Wizard Form\n(Name, GSTIN, PAN, Address, Series, FY)
    Web->>API: POST /api/v1/setup (Payload)
    Note over API,DB: Single Atomic Database Transaction
    API->>DB: Create/Update Tenant Profile
    API->>DB: Initialize Number Series (Quotes & Invoices)
    API->>DB: Seed Chart of Accounts from Template
    API->>DB: Create Tax Ledgers & Map Account Roles
    API->>DB: Set setup_completed_at = CURRENT_TIMESTAMP
    API-->>Web: { status: "success", tenant_id: "..." }
    Web->>Web: Guard unlocks; Redirect to Dashboard
```

### Key Technical Guarantees:
- **Idempotent Single Transaction**: If any step fails (e.g. invalid GSTIN state code mismatch), the entire setup rolls back. Re-running the setup is safe and updates the existing tenant without duplicating accounts.
- **Role-Based Mapping**: All financial postings reference account roles (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`), never hardcoded account IDs or strings.
- **HTTP 428 Precondition Required**: Any attempt to call business routes before completing this workflow returns 428 with RFC 7807 Problem Details.

---

## Workflow 2: Quote-to-Cash (The 1-Click Core Flow)

The Quote-to-Invoice workflow eliminates manual retyping and ensures 100% statutory consistency.

```mermaid
sequenceDiagram
    autonumber
    actor Sales as Sales Officer
    participant Web as Next.js Frontend (Port 20202)
    participant API as FastAPI Backend (Port 20203)
    participant DB as PostgreSQL (Port 5432)

    Sales->>Web: Create Quotation (Party, Items, Discounts, Terms)
    Web->>API: POST /api/v1/quotations
    API->>DB: Save Quotation (Status: DRAFT)
    Sales->>Web: Click "Approve Quotation"
    Web->>API: POST /api/v1/quotations/{id}/approve
    API->>DB: Status: APPROVED
    Sales->>Web: Click "Convert to Invoice" (1 Click)
    Web->>API: POST /api/v1/quotations/{id}/convert-to-invoice
    API->>DB: Generate Draft Sales Invoice (GST Rule 46)\nCopy line items, tax splits, terms
    API->>DB: Update Quotation (Status: CONVERTED)
    API-->>Web: Return New Invoice Details
    Web->>Web: Open Sales Invoice Editor for Review
```

---

## Workflow 3: Sales Invoice Submission & Atomic Posting

Submitting a sales invoice finalizes the commercial document, updates physical stock, and creates balanced accounting entries in **ONE single database transaction**.

```mermaid
sequenceDiagram
    autonumber
    actor Accounts as Accountant
    participant API as FastAPI Backend (Port 20203)
    participant DB as PostgreSQL (Port 5432)

    Accounts->>API: POST /api/v1/sales/invoices/{id}/submit
    Note over API,DB: BEGIN TRANSACTION (set_config 'app.tenant_id')
    API->>DB: Validate Invoice State (Must be DRAFT)
    API->>DB: Update Invoice Status -> SUBMITTED
    loop For Each Item in Invoice
        API->>DB: Insert Stock Ledger Entry (Negative Qty, OUTWARD)
        API->>DB: Decrement Item Warehouse Stock
    end
    API->>DB: Lookup Account Roles (receivable, sales, tax ledgers)
    API->>DB: Insert GL Entries (Debit: AR | Credit: Revenue + CGST + SGST)
    API->>API: Invariant Check: sum(debit) == sum(credit)
    API->>DB: COMMIT TRANSACTION
    API-->>Accounts: 200 OK (Invoice Submitted & Posted)
```

### Key Technical Guarantees:
- **Zero Partial State**: If an inventory item has insufficient stock or an account role mapping is missing, the entire transaction rolls back. Stock is never deducted without corresponding GL entries.
- **Strict Double-Entry Balance**: Python's `Decimal` guarantees that debits and credits balance to the exact paise. Any discrepancy raises `UnbalancedJournalException` and aborts the commit.

---

## Workflow 4: Print Engine & Document Trust Verification

PDFs are rendered dynamically on demand to minimize server CPU and storage overhead.

```mermaid
flowchart TD
    REQ["User Clicks 'Print' or 'Download PDF'"] --> API["GET /api/v1/sales/invoices/{id}/pdf"]
    API --> CHECK_CACHE{"Cached Hash Exists?"}
    
    CHECK_CACHE -- Yes --> SERVE["Serve Cached PDF Stream"]
    CHECK_CACHE -- No --> RENDER["ReportLab Flowables Assembly"]
    
    RENDER --> AUTOFIT["Autofit Geometry (Fit Single Page if applicable)"]
    AUTOFIT --> NUMBERED["UniversalNumberedCanvas (Page X of Y)"]
    NUMBERED --> QR["Embed Vector QR Code ({PUBLIC_BASE_URL}/verify/{token})"]
    QR --> SEAL["Apply PyMuPDF Company Stamp / Seal Overlay"]
    SEAL --> SIGN["(Optional) PKCS#12 / Hardware Cryptographic Signature"]
    SIGN --> HASH["Compute SHA-256 Digest of Final PDF Bytes"]
    HASH --> RECORD["Persist Token & Hash to document_verifications"]
    RECORD --> SERVE
```

### Public QR Verification:
- Anyone scanning the printed QR code is directed to `{PUBLIC_BASE_URL}/verify/{token}`.
- The endpoint queries `document_verifications` and confirms:
  - Document validity and serial number
  - Tenant legal issuer name and customer recipient
  - Issuance timestamp
  - Cryptographic SHA-256 digest match (ensuring no tampering after printing)

---

## Workflow 5: Low-Load Invariants & Concurrency Limits

To preserve system responsiveness on low-specification host computers:
1. **Single Uvicorn Worker**: Running without `--reload` in production keeps memory footprint under 60 MB.
2. **Synchronous Worker CPU Execution**: PDF rendering executes in standard `def` endpoints so it runs in thread pools without blocking the async event loop.
3. **Concurrency Semaphore**: At most 2 concurrent PDF renders can run simultaneously; excess requests queue briefly, preventing CPU spikes.
4. **No Background Queues**: No Redis, RabbitMQ, or Celery. All operations complete within the request transaction.
