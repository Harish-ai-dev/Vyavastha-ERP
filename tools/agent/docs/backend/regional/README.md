# Backend Regional (India)

## Purpose
The `regional/` directory, specifically the India module, contains localized logic essential for GST (Goods and Services Tax) compliance. It ensures validation of taxpayer data, implements Place of Supply tax split rules, and bridges the backend data architecture to the official JSON schemas mandated by the Government of India's NIC portals (e-Invoicing and e-Way Bills).

---

## File Breakdown

### `e_invoice_engine.py`
- **Purpose**: Generates the Invoice Reference Number (IRN) payload compliant with the NIC GST System E-Invoicing Schema 1.03.
- **Integration**: Creates a B2B payload JSON dictionary ready to be dispatched to ClearTax/NIC APIs, assembling fields like `DispDtls`, `ItemDtls`, `ValDtls`.
- **Functions**:
  - `build_e_invoice_payload(invoice_dict, seller_dict, buyer_dict)`

### `e_way_bill_engine.py`
- **Purpose**: Implements E-Way Bill generation rules. Generates the mandatory Part-A and Part-B payload when moving goods.
- **When Required**: Typically required for moving physical goods valuing > ₹50,000.
- **Functions**:
  - `build_e_way_bill_payload(invoice_dict, transporter_dict, distance_km)`

### `gstin_validator.py`
- **Purpose**: Provides algorithmic integrity checks on incoming GSTIN string inputs to prevent bad records.
- **Rules applied**:
  1. Regex Pattern check (`^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$`).
  2. Modulus 36 Checksum algorithmic verification.
- **Functions**:
  - `validate_gstin_checksum(gstin: str) -> bool`
  - `parse_and_validate_gstin(gstin: str) -> dict`
  - `get_state_name(state_code: str) -> str`

### `place_of_supply.py`
- **Purpose**: Centralized logic for determining whether a sale is Intra-State (same state, applies CGST + SGST) or Inter-State (different state, applies IGST).
- **Functions**:
  - `determine_place_of_supply(seller_gstin, buyer_gstin, pos_state_code)`: Extracts the first two digits of both GSTINs. If equal, returns `"INTRA"`.
  - `get_gst_rate_breakdown(tax_rate, tax_type)`: Divides the rate (e.g. 18%) by 2 if Intra-state.

### `router.py`
- **Purpose**: A FastAPI router exposing the underlying module's logic as web endpoints.
- **Endpoints**:
  - `POST /validate-gstin`: Validates a provided GSTIN format and checksum.
  - `GET /place-of-supply`: Returns Inter/Intra tax type calculation based on parameters.
  - `POST /generate-einvoice-payload`: Triggers `build_e_invoice_payload`.
  - `POST /generate-ewaybill-payload`: Triggers `build_e_way_bill_payload`.

---

## Reference Tables

### GST Tax Rate Slabs
Standard tax groupings handled by the engine:
- **0%** (Exempt)
- **5%**
- **12%**
- **18%**
- **28%**
- **+ CESS** (applicable on top of 28% for certain sin/luxury goods).

### Indian State Codes
Extracts from the `STATE_CODES` mapping table used by the GSTIN validator to translate the first two digits of a GSTIN into the place of supply:
| Code | State/UT |
|---|---|
| 01 | Jammu and Kashmir |
| 02 | Himachal Pradesh |
| 03 | Punjab |
| 04 | Chandigarh |
| 05 | Uttarakhand |
| 06 | Haryana |
| 07 | Delhi |
| 08 | Rajasthan |
| 09 | Uttar Pradesh |
| 10 | Bihar |
| 11 | Sikkim |
| 12 | Arunachal Pradesh |
| 13 | Nagaland |
| 14 | Manipur |
| 15 | Mizoram |
| 16 | Tripura |
| 17 | Meghalaya |
| 18 | Assam |
| 19 | West Bengal |
| 20 | Jharkhand |
| 21 | Odisha |
| 22 | Chhattisgarh |
| 23 | Madhya Pradesh |
| 24 | Gujarat |
| 25 | Daman and Diu |
| 26 | Dadra and Nagar Haveli |
| 27 | Maharashtra |
| 29 | Karnataka |
| 30 | Goa |
| 31 | Lakshadweep |
| 32 | Kerala |
| 33 | Tamil Nadu |
| 34 | Puducherry |
| 35 | Andaman and Nicobar Islands |
| 36 | Telangana |
| 37 | Andhra Pradesh |
*(Note: Code 38 is sometimes used for Ladakh in newer implementations).*
