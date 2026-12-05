# Nomo Server: Server-Authoritative Processing, Zero Direct DB Access & Exception Architecture
**Execution Timestamp**: `2026-11-16_01-30`  
**Standardized Format**: `<work>_<data>_<time>` (`Nomo_Server_Authoritative_Security_and_Exception_Handling_Report_2026-11-16_01-30.md`)  
**Target Platform**: Nomo Enterprise Server on Supabase PostgreSQL 18 (Port 5432)  
**Security Mandate**: Server-Authoritative Compute, Zero Direct Database Access, Granular RFC 7807 Exception Isolation

---

## 1. Architectural Overview & Security Invariants

In response to enterprise security and architectural mandates, the Vyavastha ERP backend is now formally operating as the **Nomo Enterprise Server**. Three non-negotiable architectural invariants have been implemented and verified:

1. **Rule 1: Always Process Data on Server (Server-Authoritative Compute)**  
   Clients (Next.js web, Python desktop, mobile, optical scanner guns) are strictly presentation and intent-dispatch channels. Zero client-side computation is trusted for tax calculations, subtotals, sequential identifiers, running balances, or stock deductions.
2. **Rule 2: Zero Direct Database Access Under Any Condition**  
   Users and clients are strictly barred from direct PostgreSQL connections, unmediated raw SQL queries, or credential exposure. All operations are strictly gated, verified, and tenant-isolated through Nomo Framework layers (`NomoWall`, `verify_tenant_access`, `NomoDatabaseGate`, `UniversalPersistenceGateway`).
3. **Rule 3: Individual Call Error & All Possible Exception Handling**  
   Every failure mode is mapped to a typed RFC 7807 Problem Details response containing an HTTP status code, domain-specific `error_code`, human-readable explanation, and unique `X-Request-ID` correlation tracking.

```mermaid
flowchart TD
    subgraph Client & Physical Tier
        User["User / Client (Next.js / Desktop / Scanner Gun)"]
    end

    subgraph Nomo Security & Enforcement Layer
        NW["NomoWall<br/>(Hardware Seal + Path Traversal Defense)"]
        NDG["NomoDatabaseGate<br/>(Zero Direct SQL Check & Tenant Context Verification)"]
        SACP["ServerAuthoritativeComputePolicy<br/>(Strips Client Totals & Recomputes Taxes on Server)"]
        EH["RFC 7807 Error Handler<br/>(Individual Call Exception Isolation & X-Request-ID)"]
    end

    subgraph Universal Core Engines
        UPG["UniversalPersistenceGateway<br/>(Auto Tenant Context Injection & Atomic Transactions)"]
        USE["UniversalSequenceEngine<br/>(SELECT FOR UPDATE Row-Level Sequence Locks)"]
        UITE["UniversalIndianTaxEngine<br/>(CGST/SGST 50/50 Split & IGST)"]
        UDVD["UniversalDocumentVaultDispatcher<br/>(Security Claw Sharded Storage)"]
    end

    subgraph Data Tier
        PG[("Supabase PostgreSQL 18 (Port 5432)<br/>Row-Level Security (app.tenant_id)")]
    end

    User -->|Raw Intent| NW
    NW --> NDG
    NDG --> SACP
    SACP --> UPG
    UPG --> USE
    UPG --> UITE
    UPG --> UDVD
    UPG -->|set_config('app.tenant_id')| PG
    NDG -.->|Direct SQL Attempt?| EH
    SACP -.->|Tamper Detected?| EH
    UDVD -.->|Traversal Attempt?| EH
    EH -->|RFC 7807 Error JSON| User
```

---

## 2. Core Modules & Security Gates Implemented

### 2.1 Server-Authoritative Compute Policy (`ServerAuthoritativeComputePolicy`)
- **File**: `backend/nomo/policy.py`
- **Key Capabilities**:
  - `compute_line_item()`: Authoritatively calculates line item taxable values, statutory CGST/SGST/IGST tax splits, and gross totals using `UniversalIndianTaxEngine`.
  - `sanitize_client_intent()`: Automatically strips client-provided fields (`total_amount`, `tax_amount`, `cgst`, `sgst`, `igst`, `balance`, `residual_amount`, `running_balance`) before persistence, ensuring malicious client payload tampering is neutralized.
  - Raises typed `ServerAuthoritativeComputeError` on unauthorized bypass attempts.

### 2.2 Nomo Database Gate (`NomoDatabaseGate`)
- **File**: `backend/nomo/db_gate.py`
- **Key Capabilities**:
  - `assert_no_direct_sql()`: Unconditionally rejects direct SQL query execution from API endpoints.
  - `verify_request_context()`: Enforces that every database interaction carries a valid, authenticated user and tenant scope.
  - Raises `DirectDatabaseAccessForbiddenException` (HTTP 403, `DIRECT_DB_ACCESS_FORBIDDEN`).

### 2.3 Database Studio & Table Explorer Hardening
- **File**: `backend/routers/database.py`
- **Hardening Steps**:
  - `POST /database/query`: Direct SQL execution is permanently blocked and raises `DirectDatabaseAccessForbiddenException`.
  - `GET /tables/{table_name}` & `GET /overview`: Strictly gated behind `NomoDatabaseGate.verify_request_context(current_user)`.
- **Engine Protection**: `backend/nomo/supabase.py` (`execute_safe_query`): Enforces `verified_internal_caller=True`, rejecting any direct user query attempt.

### 2.4 Individual Call Error & Exception Hierarchy
- **Files**: `backend/core/exceptions.py` & `backend/api/middlewares/error_handler.py`
- **Exception Hierarchy**:
  - `SecurityClawViolationException` (HTTP 400, `SECURITY_CLAW_PATH_VIOLATION`): Emitted on path traversal attempts.
  - `InvalidHsnCodeException` (HTTP 422, `INVALID_HSN_CODE`): Emitted on invalid statutory HSN/SAC codes.
  - `ServerAuthoritativeComputeException` (HTTP 400, `SERVER_COMPUTE_TAMPER_DETECTED`): Emitted on client calculation manipulation.
  - `SequenceAllocationException` (HTTP 409, `SEQUENCE_ALLOCATION_FAILED`): Emitted on concurrency numbering locks.
  - `DatabaseIntegrityException` (HTTP 409, `DATABASE_INTEGRITY_VIOLATION`): Emitted on constraint or uniqueness conflicts without leaking internal SQL queries.
  - `DirectDatabaseAccessForbiddenException` (HTTP 403, `DIRECT_DB_ACCESS_FORBIDDEN`): Emitted on attempts to query the database directly.
  - `EntityNotFoundException` (HTTP 404, `NOT_FOUND`): Emitted when resources do not exist.
- **Middleware**: `register_error_handlers()` binds `RequestIDMiddleware` ensuring every response has a unique correlation ID (`X-Request-ID`).

### 2.5 Nomo Enterprise Server Entry Point
- **File**: `backend/main.py`
- **Server Identity**: Bootstrapped via `nomo.create_app(title="Nomo Enterprise Server", ...)`.
- **Status Endpoint**: `/api/v1/nomo/status` and `/nomo/status` report:
  - `"server": "Nomo Enterprise Server"`
  - `"status": "running"`
  - `"hardware_seal": wall.seal_id`
  - `"rules": {"server_authoritative_compute": True, "direct_database_access": "BLOCKED", ...}`
  - `"engines": {"persistence": "UniversalPersistenceGateway", ...}`

---

## 3. Test Suite & Verification Results

A combined test suite verifying both the Universal Core Engines and the Nomo Server Security & Error Handling was executed:
- **Test Files**:
  - `backend/tests/test_universal_core_engines.py`
  - `backend/tests/test_nomo_server_security_and_errors.py`
- **Command**: `backend\venv\Scripts\python.exe -m pytest backend/tests/test_universal_core_engines.py backend/tests/test_nomo_server_security_and_errors.py -v -p no:cacheprovider`

### 21 / 21 Tests Passed (100% Green)

| Test Name | Suite | Result |
| :--- | :--- | :---: |
| `test_document_vault_quotation_path_format` | Universal Engines | **PASSED** |
| `test_document_vault_sales_path_format` | Universal Engines | **PASSED** |
| `test_document_vault_item_image_path_format` | Universal Engines | **PASSED** |
| `test_document_vault_security_claw_traversal` | Universal Engines | **PASSED** |
| `test_indian_currency_formatter_inr` | Universal Engines | **PASSED** |
| `test_indian_currency_amount_to_words` | Universal Engines | **PASSED** |
| `test_indian_tax_engine_intra_state_split` | Universal Engines | **PASSED** |
| `test_indian_tax_engine_inter_state_igst` | Universal Engines | **PASSED** |
| `test_hsn_validator_valid_lengths` | Universal Engines | **PASSED** |
| `test_hsn_validator_invalid_lengths` | Universal Engines | **PASSED** |
| `test_barcode_engine_code128_svg` | Universal Engines | **PASSED** |
| `test_scanner_input_parser_keyboard_wedge` | Universal Engines | **PASSED** |
| `test_fuzzy_bank_reconciliation_exact_utr` | Universal Engines | **PASSED** |
| `test_fuzzy_bank_reconciliation_fee_tolerance` | Universal Engines | **PASSED** |
| `test_credit_note_rebalancer_lifecycle` | Universal Engines | **PASSED** |
| `test_safe_font_normalizer_fallback` | Universal Engines | **PASSED** |
| `test_server_authoritative_line_item_computation` | Nomo Security | **PASSED** |
| `test_sanitize_client_intent_strips_tampered_totals` | Nomo Security | **PASSED** |
| `test_zero_direct_database_access_blocked` | Nomo Security | **PASSED** |
| `test_database_gate_rejects_unauthenticated` | Nomo Security | **PASSED** |
| `test_individual_call_error_handling_rfc7807` | Nomo Security | **PASSED** |

---

## 4. Specialized Skills Inventory Applied

1. **`security-audit` & `cloud-iam-deep`**: Formulated Zero Direct Database Access invariant, disabled arbitrary SQL endpoints, and enforced hardware-sealed tenant boundaries.
2. **`postgres-patterns` & `database-architect`**: Structured Supabase PostgreSQL 18 Row-Level Security injection via `set_config('app.tenant_id')` and database constraint error normalization.
3. **`clean-code` & `backend-patterns`**: Pure Class & Object-Based Architecture (COBA) adhering to Single Responsibility Principle.
4. **`tdd-workflow` & `testing-patterns`**: Test-driven development covering all 21 core engine, security gate, and exception scenarios.
5. **`powershell-windows` & `windows-shell-reliability`**: Ensured clean execution in Windows sandbox environment with graceful port and process hygiene.
