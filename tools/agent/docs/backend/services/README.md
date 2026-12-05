# Backend Services

## Purpose
The `services/` directory contains the application's core business logic layer. These modules encapsulate pure data processing, mathematical computations, third-party API mockups, and cryptographic generation outside of the HTTP transport layers.

---

### `tax_engine.py`
**Business Logic**: Calculates GST distribution. It determines whether a transaction should be charged Inter-state tax (IGST only) or Intra-state tax (split evenly into CGST and SGST) by comparing the seller's home state with the place of supply.
**Functions**:
- `calculate_gst(base_amount: float, tax_rate: float, home_state: str, place_of_supply: str) -> Dict[str, float]`

### `calculation.py`
**Business Logic**: Decimal-safe computational engine handling financial mathematics. Calculates line item values (qty * unit price), implements secure standard rounding (`ROUND_HALF_UP`), and accurately translates numeric totals into localized Indian English wording ("Rupees ... and ... Paise Only"). Includes comprehensive quote totals.
**Functions**:
- `round_currency(value: Decimal) -> Decimal`
- `calculate_line_total(qty: Decimal, unit_price: Decimal) -> Decimal`
- `amount_in_words(amount: float) -> str`
- `format_indian_currency(amount: float) -> str`
- `calculate_quote_totals(items: List[Dict[str, Any]], gst_rate: Decimal, company_state_code: str = "", client_state_code: str = "") -> Dict[str, Any]`
- `generate_next_ref_no(existing_refs: List[str], ...) -> str`

### `einvoice_service.py`
**Business Logic**: A mockup service simulating interactions with the NIC/ClearTax E-Invoicing APIs. Simulates generating Invoice Reference Numbers (IRN), signed QR codes, and E-Way bills complete with mock artificial latency (`time.sleep`).
**Functions**:
- `generate_irn(invoice, settings) -> dict`
- `generate_eway_bill(invoice, settings, distance_km: int = 50) -> dict`

### `license_service.py`
**Business Logic**: Handles the creation and verification of cryptographic software license keys using an embedded secret key. It applies HMAC SHA-256 for tampering detection and maps tier types ("ENTERPRISE") to duration codes to ensure strict expiration constraints.
**Functions**:
- `generate_key_string(duration_code: str = "1M", tier: str = "ENTERPRISE") -> str`
- `activate_license(db: Session, key_str: str, username: str) -> Tuple[bool, str, Optional[LicenseKey]]`
- `validate_license(db: Session, key_str: str, username: str) -> Tuple[bool, str]`

### `quotation_engine_backup_1286.py`
**Business Logic**: A standalone (legacy/backup) implementation of quote-to-PDF compilation using ReportLab. Translates raw quotation metrics into formatted two-page premium document objects dynamically rendering colors and font configurations on the layout.
**Functions**:
- `generate_pdf(context: dict, template_config: dict = None) -> Path`
*(Includes multiple private ReportLab Flowable subclasses like `RedAccentParagraph`, `SubjectBanner`, etc.)*
