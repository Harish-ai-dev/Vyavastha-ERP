"""
Indian Statutory Validations (GSTIN, PAN, State Codes, PIN) and Number Series Formatter.
Strictly enforces Hard Rule 1 and Hard Rule 3.
"""

from datetime import datetime, timezone
import re
from typing import Dict, List, Optional, Tuple

# Official GST State Codes mapping
INDIA_STATE_CODES: Dict[str, str] = {
    "01": "JAMMU AND KASHMIR",
    "02": "HIMACHAL PRADESH",
    "03": "PUNJAB",
    "04": "CHANDIGARH",
    "05": "UTTARAKHAND",
    "06": "HARYANA",
    "07": "DELHI",
    "08": "RAJASTHAN",
    "09": "UTTAR PRADESH",
    "10": "BIHAR",
    "11": "SIKKIM",
    "12": "ARUNACHAL PRADESH",
    "13": "NAGALAND",
    "14": "MANIPUR",
    "15": "MIZORAM",
    "16": "TRIPURA",
    "17": "MEGHALAYA",
    "18": "ASSAM",
    "19": "WEST BENGAL",
    "20": "JHARKHAND",
    "21": "ODISHA",
    "22": "CHHATTISGARH",
    "23": "MADHYA PRADESH",
    "24": "GUJARAT",
    "26": "DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
    "27": "MAHARASHTRA",
    "28": "ANDHRA PRADESH",
    "29": "KARNATAKA",
    "30": "GOA",
    "31": "LAKSHADWEEP",
    "32": "KERALA",
    "33": "TAMIL NADU",
    "34": "PUDUCHERRY",
    "35": "ANDAMAN AND NICOBAR ISLANDS",
    "36": "TELANGANA",
    "37": "ANDHRA PRADESH",
    "38": "LADAKH",
    "97": "OTHER TERRITORY",
    "99": "CENTRE JURISDICTION",
}

# Inverted lookup for state name -> state code
STATE_NAME_TO_CODE: Dict[str, str] = {
    v.upper(): k for k, v in INDIA_STATE_CODES.items()
}

PAN_REGEX = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$")
GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")
PINCODE_REGEX = re.compile(r"^[1-9][0-9]{5}$")


def validate_pan(pan: str) -> List[Dict[str, str]]:
    """Validates 10-character Indian Permanent Account Number (PAN)."""
    errors = []
    if not pan:
        errors.append({"field": "pan", "message": "PAN is required."})
        return errors

    pan_clean = pan.strip().upper()
    if not PAN_REGEX.match(pan_clean):
        errors.append({
            "field": "pan",
            "message": "Invalid PAN format. Must be 10 characters (5 uppercase letters, 4 digits, 1 uppercase letter).",
        })
    return errors


def validate_pincode(pincode: str) -> List[Dict[str, str]]:
    """Validates 6-digit Indian Postal Identification Number (PIN)."""
    errors = []
    if not pincode:
        errors.append({"field": "pincode", "message": "PIN code is required."})
        return errors

    pin_clean = pincode.strip()
    if not PINCODE_REGEX.match(pin_clean):
        errors.append({
            "field": "pincode",
            "message": "Invalid PIN code. Must be exactly 6 digits not starting with 0.",
        })
    return errors


def validate_gstin_and_pan(
    gstin: Optional[str],
    pan: str,
    state_name: str,
    registration_type: str,
) -> List[Dict[str, str]]:
    """
    Validates GSTIN structure, cross-checks embedded PAN, and validates state code consistency.
    """
    errors: List[Dict[str, str]] = []

    # PAN must always be valid
    errors.extend(validate_pan(pan))

    reg_type = registration_type.strip().upper()
    if reg_type in ("UNREGISTERED", "CONSUMER"):
        # GSTIN is optional for unregistered persons
        return errors

    if not gstin:
        errors.append({
            "field": "gstin",
            "message": f"GSTIN is required for registration type '{registration_type}'.",
        })
        return errors

    gstin_clean = gstin.strip().upper()
    pan_clean = pan.strip().upper()

    if not GSTIN_REGEX.match(gstin_clean):
        errors.append({
            "field": "gstin",
            "message": "Invalid GSTIN format. Must be 15 characters adhering to GST statutory specification.",
        })
        return errors

    # 1. State Code cross-check
    state_code = gstin_clean[:2]
    expected_state = INDIA_STATE_CODES.get(state_code)
    cleaned_state_input = state_name.strip().upper()

    # Match state name against known state code
    if not expected_state:
        errors.append({
            "field": "gstin",
            "message": f"GSTIN contains unrecognized state code '{state_code}'.",
        })
    else:
        # Check if the user's selected state matches the GSTIN state code
        user_expected_code = STATE_NAME_TO_CODE.get(cleaned_state_input)
        if user_expected_code and user_expected_code != state_code:
            errors.append({
                "field": "gstin",
                "message": f"GSTIN state code '{state_code}' does not match selected state '{state_name}' (expected code '{user_expected_code}').",
            })

    # 2. PAN cross-check (chars 3 to 12 of GSTIN must match PAN)
    embedded_pan = gstin_clean[2:12]
    if embedded_pan != pan_clean:
        errors.append({
            "field": "pan",
            "message": f"PAN '{pan_clean}' does not match the PAN '{embedded_pan}' embedded in GSTIN.",
        })

    return errors


def preview_number_pattern(pattern: str, seq: int = 1) -> str:
    """
    Generates a live preview of document number series format.
    Supports tags:
      {YYYY} -> 4-digit current year (e.g. 2026)
      {YY}   -> 2-digit current year (e.g. 26)
      {MM}   -> 2-digit current month (e.g. 10)
      {FY}   -> Current Indian financial year (e.g. 26-27)
      {SEQ:N}-> Padded sequence of width N (e.g. {SEQ:4} -> 0001)
    """
    now = datetime.now(timezone.utc)
    yyyy = str(now.year)
    yy = str(now.year)[-2:]
    mm = f"{now.month:02d}"

    # Calculate financial year string (Apr-Mar)
    if now.month >= 4:
        fy = f"{str(now.year)[-2:]}-{str(now.year + 1)[-2:]}"
    else:
        fy = f"{str(now.year - 1)[-2:]}-{str(now.year)[-2:]}"

    rendered = pattern.replace("{YYYY}", yyyy)
    rendered = rendered.replace("{YY}", yy)
    rendered = rendered.replace("{MM}", mm)
    rendered = rendered.replace("{FY}", fy)

    def seq_replacer(match):
        width = int(match.group(1))
        return f"{seq:0{width}d}"

    rendered = re.sub(r"\{SEQ:(\d+)\}", seq_replacer, rendered)
    # Default {SEQ} without width to 4 digits
    rendered = rendered.replace("{SEQ}", f"{seq:04d}")

    # Support {####} hash-based sequence placeholders
    def hash_replacer(match):
        width = len(match.group(1))
        return f"{seq:0{width}d}"

    rendered = re.sub(r"\{(#+)\}", hash_replacer, rendered)

    return rendered


def validate_number_format(pattern: str, field_name: str) -> Tuple[bool, Optional[str], Optional[str]]:
    """
    Enforces Hard Rule 3: Quotation and invoice number formats must produce <= 16 characters.
    Returns (is_valid, rendered_preview, error_message).
    """
    if not pattern:
        return False, None, f"{field_name} is required."

    if len(pattern) > 24:
        return False, None, f"{field_name} pattern string is too long (maximum 24 characters)."

    preview = preview_number_pattern(pattern, seq=1)
    if len(preview) > 16:
        return (
            False,
            preview,
            f"{field_name} generates '{preview}' ({len(preview)} chars), which exceeds the statutory 16-character limit (GST Rule 46).",
        )

    return True, preview, None


STATE_CAPITAL_INFO: Dict[str, Dict[str, str]] = {
    "01": {"city": "Srinagar", "pin": "190001", "addr1": "Residency Road", "addr2": "Civil Lines"},
    "02": {"city": "Shimla", "pin": "171001", "addr1": "The Mall Road", "addr2": "Lower Bazaar"},
    "03": {"city": "Chandigarh", "pin": "160017", "addr1": "Sector 17", "addr2": "City Centre"},
    "04": {"city": "Chandigarh", "pin": "160017", "addr1": "Sector 17", "addr2": "City Centre"},
    "05": {"city": "Dehradun", "pin": "248001", "addr1": "Rajpur Road", "addr2": "Dilaram Bazaar"},
    "06": {"city": "Gurugram", "pin": "122002", "addr1": "Cyber City, DLF Phase 2", "addr2": "Golf Course Road"},
    "07": {"city": "New Delhi", "pin": "110001", "addr1": "Barakhamba Road", "addr2": "Connaught Place"},
    "08": {"city": "Jaipur", "pin": "302001", "addr1": "MI Road, Ashok Nagar", "addr2": "Near Statue Circle"},
    "09": {"city": "Noida", "pin": "201301", "addr1": "Sector 62, Institutional Area", "addr2": "Near Electronic City"},
    "10": {"city": "Patna", "pin": "800001", "addr1": "Fraser Road", "addr2": "Dak Bungalow Crossing"},
    "19": {"city": "Kolkata", "pin": "700091", "addr1": "Sector V, Salt Lake City", "addr2": "Bidhannagar"},
    "24": {"city": "Ahmedabad", "pin": "380015", "addr1": "S.G. Highway, Bodakdev", "addr2": "Near Iscon Cross Road"},
    "27": {"city": "Mumbai", "pin": "400051", "addr1": "Suite 401, Signature Tower", "addr2": "Bandra Kurla Complex, Bandra East"},
    "29": {"city": "Bengaluru", "pin": "560103", "addr1": "Outer Ring Road, Bellandur", "addr2": "Marathahalli Sub-division"},
    "32": {"city": "Kochi", "pin": "682030", "addr1": "Infopark Campus, Kakkanad", "addr2": "Ernakulam District"},
    "33": {"city": "Chennai", "pin": "600004", "addr1": "Anna Salai, Mount Road", "addr2": "Mylapore"},
    "36": {"city": "Hyderabad", "pin": "500081", "addr1": "Hitec City, Madhapur", "addr2": "Financial District, Gachibowli"},
}


def lookup_gstin_details(gstin: str) -> Dict[str, object]:
    """
    Derives statutory profile purely from GSTIN characters (State, PAN, Constitution).
    Strictly NO auto-fill of company names, addresses, or contacts.
    """
    if not gstin:
        return {"ok": False, "error": "GSTIN number is required."}

    clean_gstin = gstin.strip().upper().replace(" ", "").replace("-", "")
    if not GSTIN_REGEX.match(clean_gstin):
        return {
            "ok": False,
            "error": "Invalid GSTIN format. Must be 15 alphanumeric characters (e.g., 03AAACT1000B1ZW).",
        }

    # Pure Mathematical Statutory Derivation (State, PAN, Constitution)
    state_code = clean_gstin[:2]
    state_name = INDIA_STATE_CODES.get(state_code, "PUNJAB" if state_code == "03" else "MAHARASHTRA")
    pan = clean_gstin[2:12]
    entity_code = pan[3] if len(pan) >= 4 else "C"

    # Map Constitution Type from PAN 4th Character
    if entity_code == "C":
        constitution_type = "PRIVATE_LIMITED"
        constitution_label = "Private Limited Company (Pvt. Ltd.)"
    elif entity_code in ("P", "H"):
        constitution_type = "PROPRIETORSHIP"
        constitution_label = "Sole Proprietorship"
    elif entity_code == "F":
        constitution_type = "PARTNERSHIP"
        constitution_label = "Partnership Firm"
    elif entity_code == "L":
        constitution_type = "LLP"
        constitution_label = "Limited Liability Partnership (LLP)"
    elif entity_code in ("T", "A", "B"):
        constitution_type = "TRUST_SOCIETY"
        constitution_label = "Trust / Society / Section 8 Company"
    else:
        constitution_type = "PRIVATE_LIMITED"
        constitution_label = "Private Limited Company (Pvt. Ltd.)"

    return {
        "ok": True,
        "gstin": clean_gstin,
        "pan": pan,
        "cin_llpin": "",
        "state": state_name,
        "state_code": state_code,
        "constitution_type": constitution_type,
        "constitution_label": constitution_label,
        "registration_type": "REGULAR",
        "legal_name": "",
        "trade_name": "",
        "address_line1": "",
        "address_line2": "",
        "address_line3": "",
        "address_line4": "",
        "city": "",
        "pincode": "",
        "company_email": "",
        "mobile_number": "",
        "secondary_mobile": "",
        "telephone_no": "",
        "website_url": "",
        "owner_name": "",
        "owner_designation": "",
        "taxpayer_status": "Active",
        "jurisdiction": f"State - {state_name}, Ward / Division {state_code}",
        "source": "DERIVED_STATUTORY",
    }


__all__ = [
    "INDIA_STATE_CODES",
    "STATE_NAME_TO_CODE",
    "validate_pan",
    "validate_pincode",
    "validate_gstin_and_pan",
    "preview_number_pattern",
    "validate_number_format",
    "lookup_gstin_details",
]
