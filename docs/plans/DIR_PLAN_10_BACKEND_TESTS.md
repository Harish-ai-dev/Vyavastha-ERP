# Directory Scope & Strategic Plan: Backend Testing & Verification Suite

> **Directory**: `backend/tests/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Quinn, Luna, Dep)

---

## 1. Directory Purpose & Scope
`backend/tests/` contains automated unit tests, integration tests, security verification scripts, and multi-tenant isolation fixtures verifying the reliability of the backend.

---

## 2. Component & File Inventory
* `test_v1_api.py`: Comprehensive V1 API routing test and Zero-Disk SQLite verification script.
* `test_all_backend_logic.py`: Monolithic test runner for domain entities.
* `test_analytics_router.py`: Analytics aggregation verification.
* `accounting/test_posting_coordinator.py`: Unit test verifying double-entry ledger balancing and rollback invariants.
* `core/test_phase1_core.py`: Core technical infrastructure verification.
* `verify_ai.py`: Security tests for prompt injection and credential exfiltration.

---

## 3. Identified Problems & Technical Gaps
1. **Pytest In-Memory Fixtures**: Some unit tests use in-memory SQLite fixtures (`sqlite:///:memory:`) for quick execution. While fast, they do not test PostgreSQL-specific features like `set_config('app.tenant_id')` or `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
2. **Missing Concurrency Race-Condition Tests**: There are no automated tests simulating 50 concurrent requests simultaneously creating invoices to test sequence number locking.
3. **ReportLab Output Pixel / Layout Verification**: PDF tests currently check file existence on disk, but do not assert page counts or overflow boundaries programmatically.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 10.1: Testcontainers PostgreSQL 18 Test Harness
* Add an integration test fixture utilizing a real ephemeral PostgreSQL 18 container (via `testcontainers-python` or dedicated test database `nomo_test`).
* Verifies real PostgreSQL Row-Level Security, sequence locks, and transactional session parameters.

### Plan 10.2: Concurrency & Lock Contention Test Suite
* Add `backend/tests/concurrency/test_concurrent_invoicing.py`:
  - Spins up 20 parallel threads generating invoices with sequential numbering.
  - Asserts zero duplicate sequence numbers and zero deadlocks.

### Plan 10.3: Programmatic PDF Assertion Fixture
* Use `pypdf` / `pdfplumber` in tests to inspect generated PDF pages:
  - Assert single-page quotes strictly have page count $== 1$.
  - Assert multi-page proposals contain cover page, headers, and running footers.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement ephemeral PostgreSQL 18 test fixture.
- [ ] Add concurrent invoicing race-condition test suite.
- [ ] Add programmatic PDF layout assertion tests.
