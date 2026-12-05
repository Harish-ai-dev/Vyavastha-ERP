# Directory Scope & Strategic Plan: Backend Class-Based Router & Service Architecture

> **Directory**: `backend/routers/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Luna, Quinn, Rex)

---

## 1. Directory Purpose & Scope
`backend/routers/` defines the public and internal REST API controllers exposed by FastAPI on Port 20203. It handles HTTP request parsing, dependency injection, role-based authorization, typed error interception, and response serialization.

---

## 2. Component & File Inventory
* `auth.py`: Authentication, registration, login, logout, and license key renewal.
* `quotes.py`: Quotation management, pricing contexts, and ReportLab PDF booklet generation.
* `invoices.py`: Sales invoice CRUD, payment allocation, and Tax Invoice PDF generation.
* `dashboard.py`: Analytical metrics, revenue aggregates, and recent activity feeds.
* `clients.py`: Client / debtor management and balance tracking.
* `products.py`: Product / item master catalog.
* `template.py`: Visual print template customization settings.

---

## 3. Identified Problems & Technical Gaps
1. **Procedural Monolith Anti-Pattern**: Files like `quotes.py` (816 lines) mix endpoint definition, database querying, context aggregation, tax calculations, and ReportLab dispatch into loose top-level procedural functions.
2. **Coupled Error Handling**: Broad `try...except Exception as e` blocks catch all errors generically, obscuring the root cause and making fine-grained RFC 7807 Problem Details impossible.
3. **Difficult Unit Testing**: Procedural routers require mocking the entire FastAPI request/response lifecycle just to test a single pricing calculation or validation rule.
4. **Missing Streaming CSV/Excel Endpoints**: Secondary entity tables lack server-side streaming export endpoints, leaving the frontend with client-side or placeholder export behaviors.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 3.1: Multi-Class Decoupled Architecture (Controller-Service-Repository Pattern)
Per the architectural directive, restructure large router modules into distinct, cohesive classes with single responsibilities:

```mermaid
graph TD
    Client[HTTP Request] --> Controller["Class: QuotationController<br/>(HTTP Routing & Status Codes)"]
    Controller --> Validator["Class: QuotationValidator<br/>(Business Rule Validation & Boundary Checks)"]
    Controller --> Service["Class: QuotationService<br/>(Workflow & State Transitions)"]
    Service --> Repo["Class: QuotationRepository<br/>(Tenant-Scoped Data Queries)"]
    Service --> Exporter["Class: QuotationPdfExporter<br/>(ReportLab Context & Storage Vault)"]
    
    Validator -.->|Raises| CustomErr["Typed Exceptions<br/>(QuotationInvalidState, TaxMismatch)"]
    CustomErr --> RFC7807["RFC 7807 Error Filter"]
```

#### Class Breakdown Example for `quotations`:
1. **`QuotationController` (`routers/quotations/controller.py`)**:
   - Class decorated or instantiated with FastAPI router methods (`@router.get`, `@router.post`).
   - Delegates work directly to service methods; returns clean Pydantic response models.
2. **`QuotationService` (`domains/quotations/services/quotation_service.py`)**:
   - Encapsulates business actions: `create_draft()`, `confirm_quotation()`, `calculate_line_taxes()`, `archive_quotation()`.
   - Never directly manipulates raw HTTP objects.
3. **`QuotationValidator` (`domains/quotations/services/quotation_validator.py`)**:
   - Enforces business invariants: non-negative prices, valid customer tenant bindings, active item status.
   - Raises granular, typed exceptions: `QuotationZeroItemError`, `QuotationPartyMismatchError`.
4. **`QuotationPdfExporter` (`domains/quotations/services/quotation_exporter.py`)**:
   - Responsible for assembling ReportLab Platypus flowables and output path resolution.
5. **`QuotationRepository` (`domains/quotations/repositories/quotation_repository.py`)**:
   - Executes database queries with strict `app.tenant_id` session filtering.

### Plan 3.2: Granular Typed Error Handling
* Each class raises strictly typed domain exceptions rather than generic HTTP exceptions:
  ```python
  class QuotationLockedError(DomainException):
      """Raised when attempting to modify a quotation that has already been converted to an invoice."""
      code = "QUOTATION_ALREADY_LOCKED"
      status_code = 409
  ```
* Intercepted automatically by the global RFC 7807 error filter, producing standardized problem details.

### Plan 3.3: Universal Streaming CSV Export Endpoint Pattern
* Add a reusable streaming exporter class `CsvStreamExporter` in `routers/common/exporter.py` supporting chunked streaming for large data sets.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Refactor `quotes.py` into class-based architecture (`QuotationController`, `QuotationService`, `QuotationValidator`, `QuotationPdfExporter`, `QuotationRepository`).
- [ ] Refactor `invoices.py` into class-based architecture (`InvoiceController`, `InvoiceService`, `InvoiceValidator`, `InvoicePdfExporter`).
- [ ] Implement typed domain exceptions across all class boundaries.
- [ ] Add streaming CSV export endpoints using `CsvStreamExporter`.
