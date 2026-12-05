# Quotations & Proposal Engine Architecture

## 1. Executive Summary
The Quotation & Proposal subsystem is responsible for transforming raw Bill of Quantities (BOQ), commercial terms, technical specifications, and client details into publication-grade, print-ready PDF booklets. It operates entirely on Python's ReportLab Platypus framework with zero third-party cloud rendering or headless browser overhead.

---

## 2. End-to-End Quotation Generation Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User as Client / User Browser
    participant API as FastAPI Router (quotes.py)
    participant Ctx as Context Builder (prepare_context)
    participant Router as Template Registry
    participant Engine as Selected Engine (Nexa / Vedavakya / Vyavastha)
    participant AutoFit as Dynamic Multi-Pass Auto-Fit
    participant Storage as Storage Manager (core.storage)
    participant Disk as Tenant Sharded Vault (storage/output/)

    User->>API: GET /api/quotes/{id}/pdf?template={tpl}&paper_size=A4
    API->>Ctx: Fetch Quote, Items, Company, and Template Settings
    Ctx->>Ctx: Compute Line Taxes, HSNs, Discounts, and Grand Totals
    API->>Router: get_template_engine(template_type)
    Router-->>API: Returns Generator Function
    API->>Engine: execute(context, template_config)
    
    alt Multi-Pass Auto-Fit Enabled
        Engine->>AutoFit: Iterate scale candidates [1.00 down to 0.70]
        AutoFit->>Engine: Return optimal scale factor (fits Page 1 without orphan rows)
    end

    Engine->>Storage: resolve_company_output_file(company, "Quotations", filename)
    Storage->>Disk: Check boundary & ensure storage/output/{company}/Quotations/
    Engine->>Disk: Write PDF with ReportLab Platypus
    
    alt File Locked by Windows Process (e.g. Acrobat Reader)
        Engine->>Disk: Catch PermissionError -> Save as {filename}_{HHMMSS}.pdf
    end

    API-->>User: Return FileResponse (media_type="application/pdf", inline)
```

---

## 3. The Three Official Publication Templates

Vyavastha strictly standardizes three distinct executive quotation publication templates:

### A. Nexa Enterprise (`nexa_template.py`)
* **Design Philosophy**: High-stakes corporate executive proposal dossier.
* **Cover Page**: Paints an architectural diagonal accent band with soft background tinting (`#FAFCFF`), geometric dot-matrix repeats, and prominent company identity badge.
* **Document Structure**:
  1. Executive Cover Page with Proposal Metadata & Client Brief
  2. Company Introduction & Compliance Credentials
  3. Structured Scope of Work / Technical Specifications
  4. Multi-Column BOQ Item Table with alternating row tints
  5. Terms, Commercial Conditions & Banking Information
  6. Authorization Signatures & Digital Seal Area
* **Canvas Engine**: `NexaNumberedCanvas` (calculates total pages dynamically and renders running headers and page numbers "Page X of Y").

### B. Vedavakya Classic (`vedavakya_template.py`)
* **Design Philosophy**: Classic corporate business quotation with density-optimized layout.
* **Key Feature**: **Dynamic Multi-Pass Auto-Fit Algorithm**:
  * Evaluates scaling candidate factors: `[1.00, 0.96, 0.92, 0.88, 0.84, 0.80, 0.75, 0.70]`.
  * Renders trial builds against `CountingCanvas` to determine whether all items and authorization blocks can fit cleanly on a single page.
  * If the BOQ exceeds single-page limits, it scales to maximize Page 1 density and gracefully breaks Page 2 with table headers repeated.
* **Header Configurations**: Centered, Classic Left, or Minimalist Split.

### C. Vyavastha Standard (`vyavastha_template.py`)
* **Design Philosophy**: Minimalist luxury commercial quotation.
* **Typography**: Defaulted to `Lucida Fax` with graceful fallbacks to `Helvetica`.
* **Dynamic Marketing Engine**: Automatically scales promotional marketing blocks (`best_m_s = 0.92` or `0.88`) based on character length to maintain layout harmony.
* **Totals Grid**: High-contrast summary container highlighting Subtotal, CGST, SGST, IGST, and Rounded Grand Total in words and digits.

---

## 4. Technical Component Inventory

| Component | File Path | Core Responsibility |
|---|---|---|
| **FastAPI Router** | `backend/routers/quotes.py` | Handles `/api/quotes/{id}/pdf`, query aliases (`t`, `p`), permission checks |
| **Context Preparer** | `backend/routers/quotes.py` | Assembles un-truncated line items, tax aggregates, terms, and banking |
| **Template Registry** | `backend/domains/quotations/services/Quotation_templates/__init__.py` | Maps template slugs (`nexa`, `vedavakya`, `vyavastha`) to implementations |
| **Proposal Engine** | `backend/domains/quotations/services/proposal_engine.py` | Modular multi-page proposal assembler with `ProposalSpaceAllocator` |
| **Space Allocator** | `backend/domains/quotations/services/proposal_engine.py` | Calculates printable vertical space and balances flowable distributions |
| **Storage Governance** | `backend/core/storage.py` | Resolves tenant paths, enforces traversal security, and mirrors outputs |

---

## 5. Resilience & Edge-Case Handling

### 1. Windows NTFS File-Lock Resilience
* **Scenario**: A user views a quotation PDF in Adobe Acrobat Reader or a browser tab. While the file is open, Windows locks the file handle with exclusive write locks (`ERROR_SHARING_VIOLATION` / `PermissionError`).
* **Handling**:
  ```python
  try:
      shutil.copy2(str(temp_final), str(final_target))
  except (PermissionError, OSError):
      rev_stamp = datetime.now().strftime("%H%M%S")
      final_target = client_dir / f"{safe_client}_{safe_ref_suffix}_{rev_stamp}.pdf"
      shutil.copy2(str(temp_final), str(final_target))
  ```
  The system automatically generates a revision snapshot. PDF generation **never fails** due to viewer file locks.

### 2. High-Volume Bill of Quantities (BOQ)
* **Scenario**: A quotation contains 50 to 500 line items.
* **Handling**: The table utilizes Platypus `Table` with `repeatRows=1`. Headers automatically repeat on every subsequent page. Column widths are strictly bounded using millimetric proportions (`colWidths=[10*mm, 80*mm, 20*mm, 25*mm, 25*mm]`), ensuring zero horizontal overflow or clipping.

### 3. Missing Logo or Invalid Client Assets
* **Scenario**: Client uploads a corrupted PNG or references a non-existent logo file path.
* **Handling**: Image flowables verify `os.path.exists(path)` and run a pre-flight probe using PIL/Pillow. If invalid, the system automatically falls back to an SVG vector text emblem with zero runtime disruption.
