"""
Decimal-safe calculation engine for quotation math.
All financial values use Python's Decimal to prevent floating-point rounding errors.
"""

from decimal import Decimal, ROUND_HALF_UP
from typing import List, Dict, Any


TWO_PLACES = Decimal("0.01")


def round_currency(value: Decimal) -> Decimal:
    """Round a Decimal to 2 decimal places using banker's rounding."""
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_line_total(qty: Decimal, unit_price: Decimal) -> Decimal:
    """Calculate a single BOQ row total: qty × unit_price."""
    return round_currency(Decimal(str(qty)) * Decimal(str(unit_price)))


ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen"]
TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]


def _two_digits(n: int) -> str:
    if n < 20:
        return ONES[n]
    t, o = divmod(n, 10)
    return f"{TENS[t]} {ONES[o]}".strip()


def _three_digits(n: int) -> str:
    h, rest = divmod(n, 100)
    parts = []
    if h:
        parts.append(f"{ONES[h]} Hundred")
    if rest:
        parts.append(_two_digits(rest))
    return " ".join(parts)


def amount_in_words(amount: float) -> str:
    """Convert amount to Indian English words with Rupees/Paise."""
    if amount == 0:
        return "Rupees Zero Only"

    int_part = int(amount)
    paise = round((amount - int_part) * 100)

    if int_part == 0 and paise > 0:
        return f"Paise {_two_digits(paise)} Only"

    # Indian numbering system: Crore, Lakh, Thousand, Hundred
    crore, remainder = divmod(int_part, 10000000)
    lakh, remainder = divmod(remainder, 100000)
    thousand, remainder = divmod(remainder, 1000)
    hundred_part = remainder

    parts = []
    if crore:
        parts.append(f"{_three_digits(crore)} Crore")
    if lakh:
        parts.append(f"{_two_digits(lakh)} Lakh")
    if thousand:
        parts.append(f"{_two_digits(thousand)} Thousand")
    if hundred_part:
        parts.append(_three_digits(hundred_part))

    result = "Rupees " + " ".join(parts)

    if paise:
        result += f" and {_two_digits(paise)} Paise"

    result += " Only"
    return result


def format_indian_currency(amount: float) -> str:
    """Format amount in Indian numbering format: e.g. Rs. 1,23,456.00"""
    if amount < 0:
        return f"-Rs. {format_indian_currency(-amount)[4:]}"

    int_part = int(amount)
    dec_part = round(amount - int_part, 2)
    dec_str = f"{dec_part:.2f}"[1:]  # ".00"

    s = str(int_part)
    if len(s) <= 3:
        return f"Rs. {s}{dec_str}"

    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while rest:
        groups.insert(0, rest[-2:] if len(rest) >= 2 else rest)
        rest = rest[:-2]

    return f"Rs. {','.join(groups)},{last3}{dec_str}"


def calculate_quote_totals(
    items: List[Dict[str, Any]],
    gst_rate: Decimal,
    company_state_code: str = "",
    client_state_code: str = "",
) -> Dict[str, Any]:
    """
    Calculate the full pricing summary for a quotation with Indian GST split detection.

    Args:
        items: List of dicts with 'qty' and 'unit_price' keys.
        gst_rate: The GST percentage (e.g., 18.00 for 18%).
        company_state_code: State code of the seller.
        client_state_code: State code of the buyer.

    Returns:
        Dict with 'subtotal', 'gst_amount', 'gross_total', 'cgst_amount',
        'sgst_amount', 'igst_amount', 'tax_type', 'amount_in_words',
        and updated 'line_totals' list.
    """
    gst_rate = Decimal(str(gst_rate if gst_rate is not None else 18.0))
    line_totals = []
    subtotal = Decimal("0.00")

    for item in items:
        raw_qty = item.get("qty")
        raw_price = item.get("unit_price")
        qty = Decimal(str(raw_qty if raw_qty is not None and str(raw_qty).strip() != "" else 0))
        unit_price = Decimal(str(raw_price if raw_price is not None and str(raw_price).strip() != "" else 0))
        line_total = calculate_line_total(qty, unit_price)
        line_totals.append(line_total)
        subtotal += line_total

    subtotal = round_currency(subtotal)
    
    # Auto detect GST type (CGST+SGST vs IGST)
    company_state_code = str(company_state_code).strip()
    client_state_code = str(client_state_code).strip()
    
    if company_state_code and client_state_code and company_state_code == client_state_code:
        tax_type = "CGST_SGST"
        cgst_rate = gst_rate / Decimal("2")
        sgst_rate = gst_rate / Decimal("2")
        cgst_amount = round_currency(subtotal * cgst_rate / Decimal("100"))
        sgst_amount = round_currency(subtotal * sgst_rate / Decimal("100"))
        igst_amount = Decimal("0.00")
        gst_amount = cgst_amount + sgst_amount
    else:
        tax_type = "IGST"
        cgst_amount = Decimal("0.00")
        sgst_amount = Decimal("0.00")
        igst_amount = round_currency(subtotal * gst_rate / Decimal("100"))
        gst_amount = igst_amount

    # Round Grand Total to nearest whole integer using standard rounding:
    # Less than 0.50 is rounded down, 0.50 or greater is rounded up.
    gross_total = (subtotal + gst_amount).quantize(Decimal("1"), rounding=ROUND_HALF_UP)

    return {
        "subtotal": subtotal,
        "gst_amount": gst_amount,
        "gross_total": gross_total,
        "tax_type": tax_type,
        "cgst_amount": cgst_amount,
        "sgst_amount": sgst_amount,
        "igst_amount": igst_amount,
        "amount_in_words": amount_in_words(float(gross_total)),
        "line_totals": line_totals,
    }


def generate_next_ref_no(
    existing_refs: List[str],
    prefix: str = "QT",
    year: int = None,
    digit_count: int = 3,
    include_year: bool = True,
    start_number: int = 1,
    numbering_type: str = "Automatic",
    renumber_frequency: str = "Never",
    embed_year: str = "no",
    year_separator: str = "-",
    year_position: str = "prefix",
    suffix: str = "",
    fix_length: bool = False,
    padding_char: str = "0",
) -> str:
    """
    Generate the next sequential reference number supporting advanced sequence settings:
    - Custom prefix/suffix
    - Year embedding (Calendar year 4-digit/2-digit, Financial Year)
    - Year separator and position
    - Sequence padding and custom padding character
    """
    from datetime import date
    if year is None:
        year = date.today().year

    # Backward compatibility logic for include_year
    if embed_year == "no" and include_year:
        embed_year = "calendar_4"
        year_separator = "-"
        year_position = "prefix"

    # 1. Format the year string
    year_str = ""
    if embed_year != "no":
        today = date.today()
        month_val = today.month
        if embed_year == "calendar_4":
            year_str = str(year)
        elif embed_year == "calendar_2":
            year_str = str(year)[-2:]
        elif embed_year == "fy":
            if month_val >= 4:
                y1 = year % 100
                y2 = (year + 1) % 100
            else:
                y1 = (year - 1) % 100
                y2 = year % 100
            year_str = f"{y1:02d}-{y2:02d}"

    # 2. Build lead_prefix and trail_suffix
    if embed_year != "no":
        if year_position == "prefix":
            lead_prefix = f"{prefix}{year_str}{year_separator}"
            trail_suffix = suffix
        else:
            lead_prefix = prefix
            trail_suffix = f"{year_separator}{year_str}{suffix}"
    else:
        lead_prefix = prefix
        trail_suffix = suffix

    max_num = start_number - 1

    # 3. Find the maximum sequential number matching prefix/suffix
    for ref in existing_refs:
        if not ref or not isinstance(ref, str):
            continue
        # Match lead_prefix and trail_suffix
        if ref.startswith(lead_prefix):
            # If trail_suffix is present, it must match at the end
            if trail_suffix and not ref.endswith(trail_suffix):
                continue
            
            # Extract numeric part
            num_part = ref[len(lead_prefix):]
            if trail_suffix:
                num_part = num_part[:-len(trail_suffix)]
            
            try:
                num = int(num_part)
                max_num = max(max_num, num)
            except ValueError:
                continue

    next_num = max(max_num + 1, start_number)

    # 4. Format/Pad the number part
    if fix_length or (digit_count and digit_count > 1):
        actual_digit_count = digit_count if digit_count else 3
        actual_pad_char = padding_char if padding_char else "0"
        
        # In Python, rjust pads with a single character
        if len(actual_pad_char) > 0:
            actual_pad_char = actual_pad_char[0]
        else:
            actual_pad_char = "0"
            
        padded = str(next_num).rjust(actual_digit_count, actual_pad_char)
    else:
        padded = str(next_num)

    return f"{lead_prefix}{padded}{trail_suffix}"
