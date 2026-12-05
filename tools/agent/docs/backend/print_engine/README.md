# Backend Print Engine

## Purpose
The `print_engine/` directory provides unified server-side PDF generation capabilities using the `reportlab` library. It acts as a standardized template engine replacing earlier disjointed scripts, implementing auto-scaling logic, reusable document components (tables, banners), and a registry system for expanding print layouts.

## Text Autofit Algorithm (Binary Search)
When generating variable-length documents (like invoices with many items), the engine utilizes a **Binary Search Text Autofit Algorithm** located in `compile_pdf_with_autofit`.
1. The engine designates a scale boundary parameter, typically `[0.72, 0.99]`.
2. It attempts to build the PDF document `story` using a `scale` multiplier set directly in the middle.
3. The engine measures if the resulting table dimensions and text blocks overflow the strict boundaries of a single A4 page.
4. If it overflows, it reduces the upper bound and loops again. If there is excess room, it increases the lower bound. 
5. Over exactly 6 iterations, the scale value converges geometrically to the optimal float scaling multiplier that forces the content to natively fit on the page without breaking into a second page (where possible).

---

## File Breakdown

### `base_engine.py`
**Description**: The central canvas and scaling coordinator handling document scaffolding and background assets.
- **Classes**:
  - `CustomCanvas`: Inherits `reportlab.pdfgen.canvas.Canvas`. Tracks page counts and applies a full-page background underlay via `_draw_bg()`.
- **Functions**:
  - `get_canvas_class(bg_path=None)`: Factory function returning the `CustomCanvas`.
  - `compile_pdf_with_autofit(context: dict, story_builder_fn, output_filename: str, doctype: str) -> Path`: Executes the 6-iteration binary search loop to finalize scale, then writes the PDF bytes to the filesystem (defaulting to `VyavasthaData/output`).
- **Page Setup**: Enforces an `A4` paper format and uses mm-to-pt margin conversion rules. 

### `components.py`
**Description**: A collection of reusable ReportLab Flowable and Canvas building functions to enforce aesthetic consistency.
- **Functions**:
  - `esc(s) -> str`: HTML string escaper that also handles Rupee ("₹") conversions.
  - `format_flt(v) -> str`: Normalizes numerical values to strict two decimal floats.
  - `build_party_info_block(...) -> Paragraph`: Emits styled text blocks for bill-to/ship-to boxes.
  - `build_item_table(...) -> Table`: Computes strict percentage-based column widths (`[0.06, 0.42, 0.08, 0.08, 0.18, 0.18]`), applies zebra striping (`#f8fafc`), and anchors table properties.
  - `build_totals_table(...) -> Table`: Creates the right-aligned subtotal/tax/grand-total summary block.
- **⚠️ Known Bug**: Contains a missing import for `typing.Optional` in the `build_party_info_block` signature, which will trigger a `NameError` if dynamically evaluated or enforced during execution in newer Python environments.

### `registry.py`
**Description**: Simplifies and abstracts how specific templates are accessed.
- **Functions**:
  - `register_template(doctype: str, template_name: str, engine_fn: Callable)`: Saves the `engine_fn` under a composite dictionary key (`doctype:template_name`) in the `_TEMPLATE_REGISTRY`.
  - `get_template(doctype: str, template_name: str) -> Callable`: Look-up for executing templates.

---

## How to Add a New PDF Template
1. Create a new python file in `services/print_engine/templates/` (e.g., `my_invoice.py`).
2. Define a "story builder" function `def build_my_invoice_story(context, scale=1.0)` that yields a list of `reportlab` flowables using helpers from `components.py`.
3. In `__init__.py` or the registry initialization, call `register_template("SalesInvoice", "my_invoice", build_my_invoice_story)`.
4. The generation API endpoint can now pass `"my_invoice"` into the `compile_pdf_with_autofit` caller.
