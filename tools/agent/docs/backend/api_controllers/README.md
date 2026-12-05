# Backend API Controllers

## Purpose
The `api_controllers/` directory acts as a logical processing boundary managing core transaction pipelines and status transitions. Modeled heavily after ERPNext's controller design patterns, it houses centralized routines that operate on document dictionaries before they are saved to the database.

## File Breakdown

### 1. `__init__.py`
**File Size**: 3 lines
**Summary**: Initialization file for the controllers package. Exposes key functions by re-exporting them to make imports simpler for other modules.
**Exports**: 
- `calculate_taxes_and_totals`
- `validate_and_update_status`

### 2. `status_updater.py`
**File Size**: 19 lines
**Summary**: Implements the State Machine for Vyavastha status updates. It validates status transitions for Quotations and Sales Documents, acting as a guardrail against invalid document workflows.
**Configurations**: 
- `VALID_QUOTATION_STATUSES = ["DRAFT", "PENDING", "SENT", "ACCEPTED", "DECLINED", "CONVERTED"]`
**Functions**:
- `validate_and_update_status(current_status: str, target_status: str) -> str`: Standardizes the target status by converting to uppercase and stripping whitespace. Raises a `ValueError` if the transition is deemed invalid based on the allowed statuses.

### 3. `taxes_and_totals.py`
**File Size**: 115 lines
**Summary**: The Vyavastha Core Calculation Engine. It executes a comprehensive 15-step mathematical pipeline on incoming item data, computing everything from basic subtotals to complex pro-rata discount ratios, tax distributions, and final rounded gross totals.
**Configurations**:
- Defaults: `tax_rate = 18.0`, `discount = 0.0`, `home_state = "27"` (Maharashtra code).
**Functions**:
- `calculate_taxes_and_totals(items: List[Dict[str, Any]], tax_rate: float = 18.0, discount: float = 0.0, place_of_supply: Optional[str] = None, home_state: str = "27") -> Dict[str, Any]`: Iterates over the items list to extract quantities and unit prices safely. Identifies Intra-state vs Inter-state transactions by checking if the first two digits of `place_of_supply` match the `home_state`, assigning CGST/SGST or IGST accordingly.

## Internal APIs (`validation_router.py`)
Also documented from the `api` root directory:
**File Path**: `backend/api/validation_router.py`
**Purpose**: FastAPI router providing voucher validation endpoints (e.g. duplicate invoice checking).
**Endpoints**:
- `GET /check-voucher`: Triggers `check_voucher(type, series, voucher_no, db)`.
**Known Issues**:
- Uses dynamic model imports inside the endpoint logic to circumvent circular dependencies.
- Sequence gap logic is wrapped in a `try... except Exception: pass` block without logging, causing it to fail silently on sequence format errors.
- Hardcodes the lookup field strictly as `"invoice_number"` across all voucher types, which may incorrectly query documents like Purchase Orders.
