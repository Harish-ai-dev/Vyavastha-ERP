# Directory Scope & Strategic Plan: Quotations Domain (Pure Class-Based Architecture)

> **Directory**: `backend/domains/quotations/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Aria, Quinn)  
> **Pattern**: Pure Object-Oriented Single-Responsibility Classes (OOP)

---

## 1. Directory Purpose & Scope
The Quotations Domain encapsulates the commercial quotation lifecycle, Bill of Quantities (BOQ) compilation, technical specification assembly, and high-fidelity ReportLab Platypus PDF generation. Every file is strictly structured as single-responsibility, typed classes and objects with zero procedural scripts.

---

## 2. Universal Class & Object Inventory
In accordance with the software-wide class-and-object directive, every file encapsulates dedicated classes:

* `services/proposal_engine.py`:
  - `class ProposalEngine`: Orchestrates document assembly, section ordering, and Platypus flowable build pipelines.
  - `class ProposalSpaceAllocator`: Dynamic multi-pass geometry and pagination manager ensuring zero orphan headers.
* `services/proposal_adapter.py`:
  - `class ProposalAdapter`: Context transformer translating database `Quotation` ORM models into immutable proposal view objects (`ProposalContext`).
  - `class ProposalLineItemFormatter`: Handles line-item number formatting, multi-line engineering descriptions, and currency localization.
* `services/proposal_themes.py`:
  - `class ProposalThemeRegistry`: Central registry managing executive theme configurations (`NexaTheme`, `VedavakyaTheme`, `VyavasthaTheme`).
  - `class SafeFontNormalizer`: Pre-flight verification resolving fonts or safely falling back to bundled fonts (`Lucida Fax`, `Helvetica`).
* `services/proposal_defaults.py`:
  - `class StatutoryTermsProvider`: Enforces Indian commercial legal clauses, arbitration terms, and validity windows.
* `services/quotation_storage_resolver.py`:
  - `class QuotationStoragePathResolver`: Resolves standardized sharded output paths with Security Claw traversal protection:
    $$\text{Path} = \text{storage/output/} \parallel \{\text{company}\} \parallel \text{/quotation/} \parallel \{\text{client\_name}\}\text{ }\{\text{last4\_digits}\}\text{.pdf}$$
* `services/Quotation_templates/`:
  - `abstract class AbstractQuotationTemplate`: Defines uniform contract (`build_header()`, `build_boq_table()`, `build_terms()`, `compile()`).
  - `class NexaTemplate(AbstractQuotationTemplate)`: Executive dossier layout with full cover page and architectural repeats.
  - `class VedavakyaTemplate(AbstractQuotationTemplate)`: High-density corporate layout with dynamic auto-fit.
  - `class VyavasthaTemplate(AbstractQuotationTemplate)`: Minimalist luxury layout with Lucida Fax typography.

---

## 3. User Decisions & Design Directives
1. **Clean Print UI (No Watermark Toggle)**: Confirmed by user feedback (`"no Add digital watermark toggle ("CONFIDENTIAL", "DRAFT") from the print UI."`). Print UI and generation payload remain unencumbered by watermark toggles.
2. **Standardized Sharded Path & Filename**:
   - Directory: `storage/output/{company}/quotation/`
   - File Basename: `{client_name} {last4_digits}.pdf` (e.g. `L_and_T_Projects 0892.pdf`)
   - Example: `storage/output/tata_steel/quotation/L_and_T_Projects 0892.pdf`
3. **Pure Class Architecture**: All services and template builders refactored from loose procedural scripts into instantiated classes with typed signatures.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 4.1: `SafeFontNormalizer` Class Implementation
```python
class SafeFontNormalizer:
    """Encapsulates font validation and safe fallback resolution."""
    
    FALLBACK_FONTS = ("Lucida Fax", "Helvetica", "Times-Roman")
    
    @classmethod
    def resolve(cls, requested_font: str) -> str:
        registered = pdfmetrics.getRegisteredFontNames()
        if requested_font in registered:
            return requested_font
        for fallback in cls.FALLBACK_FONTS:
            if fallback in registered:
                return fallback
        return "Helvetica"
```

### Plan 4.2: `QuotationStoragePathResolver` Class Implementation
```python
class QuotationStoragePathResolver:
    """Constructs sanitized, canonical sharded storage paths for quotations."""
    
    @staticmethod
    def resolve(base_dir: Path, company_slug: str, client_name: str, ref_no: str) -> Path:
        safe_company = re.sub(r'[^a-zA-Z0-9_-]', '_', company_slug.strip().lower())
        safe_client = re.sub(r'[^a-zA-Z0-9_-]', '_', client_name.strip())
        digits = re.findall(r'\d+', ref_no)
        last4_str = digits[-1][-4:] if digits and len(digits[-1]) >= 4 else (digits[-1] if digits else "0000")
        
        target_dir = (base_dir / "output" / safe_company / "quotation").resolve()
        target_dir.mkdir(parents=True, exist_ok=True)
        filename = f"{safe_client} {last4_str}.pdf"
        final_path = (target_dir / filename).resolve()
        
        # Security Claw path-traversal guard
        if not str(final_path).startswith(str(target_dir)):
            raise SecurityClawViolationError("Path traversal detected in quotation path resolver")
        return final_path
```

### Plan 4.3: Asynchronous Proposal Job Engine for High-Density BOQs
* `class ProposalAsyncJobRunner`: Handles background compilation for large engineering proposals (> 50 items) via worker threads, streaming progress through Server-Sent Events (SSE).

---

## 5. Action Items (Awaiting Finalization)
- [ ] Refactor all quotation template generators into subclasses of `AbstractQuotationTemplate`.
- [ ] Implement `SafeFontNormalizer` in `proposal_themes.py`.
- [ ] Deploy `QuotationStoragePathResolver` enforcing `{company}/quotation/{client_name} {last4_digits}.pdf`.
- [ ] Integrate `ProposalAsyncJobRunner` for background generation.
