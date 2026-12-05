# Backend Schemas

## Purpose
The `schemas/` directory defines all Pydantic v2 validation models for handling incoming HTTP requests (Create, Update) and outgoing HTTP responses (Out/Response).

---

## `__init__.py`
**File Size**: 781 lines
This massive module exports all schemas for the application, categorized by module:

### Auth & Users
- **`LoginRequest`**: `username`, `password`, `license_key`
- **`TokenResponse`**: `access_token`, `token_type`, `role`, `full_name`, `user_id`
- **`RenewLicense`**: `username`, `password`, `new_license_key`
- **`UserBase`**: `full_name`, `email`, `role`, `phone`
- **`UserCreate`** (Req): `username`, `password`, `company_name`, `corp_id`, `license_key`
- **`UserOut`** (Res): `id`, `emp_id`, `live_status`, `is_active`, etc.

### Account Master
- **`AccountMasterBase`**: `account_code`, `party_name`, `print_name`, `group_name`, `gstin`, `pan_number`, `state_code`, `state_name`, `contact_name`, `contact_phone`, `contact_email`, `billing_address`, `shipping_address`, `opening_balance`, `credit_days`, `credit_limit`
- **`AccountMasterCreate`** (Req)
- **`AccountMasterOut`** (Res): adds `id`, `created_at`

### Jobs
- **`JobCreate`** (Req): `job_type`, `priority`, `description`, `l1_triage_notes`, `customer_id`, `assigned_employee_id`, `scheduled_date`
- **`JobClosingDetailOut`** (Res)
- **`JobOut`** (Res)
- **`JobClose`** (Req): payload for closing a job.

### Attendance & Location Tracking
- **`PunchIn` / `PunchOut`** (Req)
- **`AttendanceOut`** (Res)
- **`ManualAttendance`** (Req)
- **`WaypointSync`** (Req)
- **`LocationPingCreate`** (Req)
- **`LiveStatusUpdate`** (Req)

### Assets & RMA
- **`RMACreate` / `RMAOut`**
- **`AssetCreate` / `AssetOut`**

### System Settings
- **`SystemSettingsUpdate`** (Req): Extensive validator defining rules to sanitize ints/bools.
- **`SystemSettingsOut`** (Res): heavily prepopulated with default system values (e.g. `company_name="Vyavastha Enterprise System"`).

### Financials & Invoices
- **`ExpenseClaimCreate` / `ExpenseClaimOut`**
- **`InvoiceCreate` / `InvoiceOut`**
- **`AccountGroupBase` / `Create` / `Out`**
- **`LedgerAccountBase` / `Create` / `Out`**
- **`JournalEntryBase` / `Line` / `Create` / `Out`**
- **`PaymentVoucherBase` / `Create` / `Out`**

### Phase 7 & Custom HR/GeM Docs
- Schema collections for `Site`, `TaxCategory`, `Item`, `VanStock`, `ChatMessage`, `SalarySlip`, `Cheque`, `CustomGemDocItem`.

---

## `m06_gem.py`
Dedicated schema file for GeM (Government e-Marketplace) specific tender structures.

- **`GeMDocumentChecklist`**: Track uploads of tender proofs (all boolean defaults False).
- **`GeMTenderBase`**: `bid_number`, `title`, `department`, `emd_amount`, `due_date`, `status`
- **`GeMTenderCreate`** (Req)
- **`GeMTenderResponse`** (Res): configures `orm_mode=True`.
- **`DocumentGenerationRequest`** (Req): Specifies which custom document to generate (`document_type`, `company_name`, `authorized_signatory`, `tender_id`).
