# System Architecture: Pure Class & Object-Based Architecture (COBA)

> **Document**: `docs/architecture/PURE_CLASS_AND_OBJECT_ARCHITECTURE.md`  
> **Status**: **STRATEGIC BLUEPRINT (Awaiting User Finalization — No Execution)**  
> **Directive**: Universal Class and Object System across all software components and files.

---

## 1. Executive Architecture Directive
Per user requirement:
> *"i propse whole softwre all files and ecah is class and obj based system tht a single thing ok"*

Vyavastha ERP will transition from mixed procedural scripts and top-level functions into a **Pure Class and Object-Based Architecture (COBA)**. Every file across the entire repository encapsulates a single responsibility represented by a dedicated, strongly-typed class or object. 

This architectural standard enforces strict Single Responsibility Principle (SRP), explicit constructor dependency injection, typed domain exception boundaries, and high modularity, providing the foundation to scale seamlessly to **1,000,000+ concurrent users**.

```mermaid
graph TD
    subgraph Presentation ["Presentation Layer"]
        Ctrl["Class: *Controller<br/>(HTTP Routing & Status Codes)"]
    end
    
    subgraph Validation ["Validation Boundary"]
        Val["Class: *Validator<br/>(Invariants & Business Rules)"]
    end
    
    subgraph Business ["Domain Logic Layer"]
        Svc["Class: *Service<br/>(State Transitions & Workflows)"]
        Coord["Class: *Coordinator<br/>(Cross-Domain Transactions)"]
    end
    
    subgraph Persistence ["Persistence & I/O Layer"]
        Repo["Class: *Repository<br/>(Tenant-Scoped Data Queries)"]
        Exp["Class: *Exporter / Resolver<br/>(PDF / Barcode / Storage I/O)"]
    end
    
    Ctrl --> Val
    Ctrl --> Svc
    Svc --> Coord
    Svc --> Repo
    Svc --> Exp
    
    Val -.->|Raises| DomainExc["Class: DomainException<br/>(Typed Domain Error)"]
    DomainExc --> RFC7807["Class: GlobalErrorFilter<br/>(RFC 7807 Serialization)"]
```

---

## 2. Universal Layered Class Taxonomy
Every subsystem file is mapped to one of the following canonical class archetypes:

| Archetype | Naming Convention | Responsibilities | Dependencies Allowed |
| :--- | :--- | :--- | :--- |
| **Controller** | `*Controller` | HTTP routing, request parsing, status codes, OpenAPI metadata. | Service, Validator. |
| **Validator** | `*Validator` | Pure business rule validation, range checks, invariant verification. | Domain models, Schemas. |
| **Service** | `*Service` | Core workflow logic, state machine transitions, entity coordination. | Repository, Coordinator, Exporter. |
| **Coordinator**| `*Coordinator` | Atomic multi-entity transactions, ledger balance invariants. | Database Session, Repositories. |
| **Repository** | `*Repository` | SQLModel / SQLAlchemy queries with strict tenant RLS isolation. | Database Session. |
| **Exporter** | `*Exporter` | Binary / document serialization (PDF, CSV, JSON, Barcode). | Models, File System Vault. |
| **Resolver** | `*Resolver` | File paths, theme tokens, hardware identifiers, font mappings. | OS APIs, Environment. |
| **Adapter** | `*Adapter` | Data transformation between external formats and internal models. | External Schemas, Internal DTOs. |

---

## 3. Subsystem Class Deconstruction Matrix

### 3.1 Backend Routers (`backend/routers/`)
Instead of monolithic files containing loose router endpoints:
* `routers/quotations/`:
  - `controller.py` $\rightarrow$ `class QuotationController`
  - `validator.py` $\rightarrow$ `class QuotationValidator`
  - `schemas.py` $\rightarrow$ `class QuotationCreateSchema`, `class QuotationResponseSchema`
* `routers/sales/`:
  - `controller.py` $\rightarrow$ `class InvoiceController`
  - `validator.py` $\rightarrow$ `class InvoiceValidator`
  - `schemas.py` $\rightarrow$ `class InvoiceCreateSchema`, `class InvoiceResponseSchema`
* `routers/auth/`:
  - `controller.py` $\rightarrow$ `class AuthController`
  - `validator.py` $\rightarrow$ `class AuthCredentialsValidator`
  - `token_manager.py` $\rightarrow$ `class SessionTokenManager`

### 3.2 Quotations Domain (`backend/domains/quotations/`)
* `proposal_engine.py` $\rightarrow$ `class ProposalEngine`
* `proposal_space_allocator.py` $\rightarrow$ `class ProposalSpaceAllocator`
* `proposal_adapter.py` $\rightarrow$ `class ProposalContextAdapter`
* `safe_font_normalizer.py` $\rightarrow$ `class SafeFontNormalizer`
* `quotation_storage_resolver.py` $\rightarrow$ `class QuotationStoragePathResolver`
* `templates/abstract_template.py` $\rightarrow$ `abstract class AbstractQuotationTemplate`
* `templates/nexa_template.py` $\rightarrow$ `class NexaQuotationTemplate`
* `templates/vedavakya_template.py` $\rightarrow$ `class VedavakyaQuotationTemplate`
* `templates/vyavastha_template.py` $\rightarrow$ `class VyavasthaQuotationTemplate`

### 3.3 Sales & Invoicing Domain (`backend/domains/sales/`)
* `invoice_service.py` $\rightarrow$ `class InvoiceService`
* `sales_order_service.py` $\rightarrow$ `class SalesOrderService`
* `indian_gst_calculator.py` $\rightarrow$ `class IndianGstCalculator`
* `indian_currency_formatter.py` $\rightarrow$ `class IndianCurrencyFormatter`
* `sundry_calculator.py` $\rightarrow$ `class SundryCalculator`
* `eway_bill_exporter.py` $\rightarrow$ `class EWayBillExporter`
* `credit_note_rebalancer.py` $\rightarrow$ `class CreditNoteRebalancer`
* `sales_storage_resolver.py` $\rightarrow$ `class SalesStoragePathResolver`
* `templates/tax_invoice_template.py` $\rightarrow$ `class TaxInvoiceTemplate`

### 3.4 Accounting Subsystem (`backend/modules/accounting/`)
* `posting_coordinator.py` $\rightarrow$ `class PostingCoordinator`
* `journal_entry_validator.py` $\rightarrow$ `class JournalEntryValidator`
* `incremental_balance_engine.py` $\rightarrow$ `class IncrementalBalanceEngine`
* `bank_statement_parser.py` $\rightarrow$ `class BankStatementParser`
* `fuzzy_bank_reconciler.py` $\rightarrow$ `class FuzzyBankReconciliationEngine`
* `financial_report_generator.py` $\rightarrow$ `class FinancialReportGenerator`
* `accounting_cache_manager.py` $\rightarrow$ `class AccountingCacheManager`

### 3.5 Inventory Subsystem (`backend/modules/inventory/`)
* `item_catalog_service.py` $\rightarrow$ `class ItemCatalogService`
* `hsn_code_validator.py` $\rightarrow$ `class HsnCodeValidator`
* `barcode_engine.py` $\rightarrow$ `class BarcodeEngine`
* `scanner_payload_parser.py` $\rightarrow$ `class ScannerPayloadParser`
* `stock_ledger_coordinator.py` $\rightarrow$ `class StockLedgerCoordinator`
* `multi_warehouse_tracker.py` $\rightarrow$ `class MultiWarehouseStockTracker`
* `item_image_vault.py` $\rightarrow$ `class ItemImageVault`

### 3.6 Storage & Vault Subsystem (`storage/` & `backend/storage/`)
* `storage_vault_manager.py` $\rightarrow$ `class StorageVaultManager`
* `startup_backup_orchestrator.py` $\rightarrow$ `class StartupBackupOrchestrator`
* `secondary_drive_mirror_service.py` $\rightarrow$ `class SecondaryDriveMirrorService`
* `secure_path_resolver.py` $\rightarrow$ `class SecurePathResolver`
* `temp_cleaner_service.py` $\rightarrow$ `class TempCleanerService`

### 3.7 Core & Infrastructure (`backend/core/`)
* `database_session_manager.py` $\rightarrow$ `class DatabaseSessionManager`
* `tenant_context_manager.py` $\rightarrow$ `class TenantContextManager`
* `security_claw_guard.py` $\rightarrow$ `class SecurityClawGuard`
* `error_filter.py` $\rightarrow$ `class Rfc7807ErrorFilter`

### 3.8 Tooling & Utilities (`tools/`)
* `tools/keygen/generator.py` $\rightarrow$ `class LicenseKeyGenerator`
* `tools/keygen/hardware_fingerprint.py` $\rightarrow$ `class HardwareFingerprintResolver`
* `tools/tunnel/nomo_tunnel.py` $\rightarrow$ `class NomoTunnelSupervisor`
* `tools/skills/registry.py` $\rightarrow$ `class SkillsRegistryManager`
* `tools/agent/runner.py` $\rightarrow$ `class AgentFolioOrchestrator`

---

## 4. Architectural Rules of Class-Based Encapsulation

### Rule 1: One Class, One File, Single Responsibility (SRP)
Each source file contains exactly one primary class whose name strictly matches the module purpose. Helper classes or value objects must be tightly scoped to that file or extracted to a dedicated file.

### Rule 2: Explicit Dependency Injection
Classes must receive their dependencies via `__init__()` constructors rather than instantiating global state or relying on global singletons.
```python
# CORRECT:
class QuotationService:
    def __init__(
        self,
        repository: QuotationRepository,
        validator: QuotationValidator,
        exporter: QuotationStoragePathResolver
    ):
        self._repo = repository
        self._validator = validator
        self._exporter = exporter
```

### Rule 3: Typed Domain Exceptions
Classes never throw untyped strings or generic Python exceptions (`Exception`, `ValueError`). Every domain has a typed hierarchy derived from `DomainException`:
```python
class DomainException(Exception):
    code: str = "INTERNAL_DOMAIN_ERROR"
    status_code: int = 500
    message: str = "A domain rule was violated."

class InsufficientStockError(DomainException):
    code = "INSUFFICIENT_STOCK"
    status_code = 409
    
class InvalidHsnCodeError(DomainException):
    code = "INVALID_HSN_SAC_CODE"
    status_code = 422
```

### Rule 4: Stateless Services, Stateful Repositories & Sessions
Services and Calculators are completely stateless, making them safe for concurrent execution across thousands of worker threads. Stateful operations (transactions, unit-of-work) are isolated inside repository sessions managed by `DatabaseSessionManager`.

---

## 5. Benefits for 1,000,000-User Enterprise Scale
1. **Zero Global Mutex Contention**: With stateless classes and explicit session scoping, FastAPI worker threads operate in pure concurrency without cross-thread lock overhead.
2. **Deterministic Unit Testing**: Any component (e.g. `FuzzyBankReconciliationEngine`, `IndianGstCalculator`, `BarcodeEngine`) can be tested with 100% test coverage in milliseconds without starting Uvicorn or spinning up a database.
3. **Resilience & Fault Isolation**: An error in PDF export or bank fuzzy matching is caught within the class boundary, raising a typed domain error handled gracefully by `Rfc7807ErrorFilter`.
4. **AgentFolio Autonomous Agent Safety**: Because all system actions are mediated by well-defined class methods with typed inputs and preconditions, autonomous AI agents operating via AgentFolio tools can invoke services predictably with zero side-effect ambiguity.
