"""
Universal Indian Tax & Currency Formatting Engine.
Single, authoritative implementation of Indian GST statutory calculations (CGST/SGST/IGST),
Indian Lakhs/Crores monetary notation, and legal number-to-words representations.
"""

import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional, Protocol, Tuple, Union
from pydantic import BaseModel, Field


class TaxableItemProtocol(Protocol):
    rate: Decimal
    quantity: Decimal
    discount: Decimal
    gst_rate: Decimal


class TaxCalculationSummary(BaseModel):
    total_taxable: Decimal = Field(default=Decimal("0.00"))
    total_cgst: Decimal = Field(default=Decimal("0.00"))
    total_sgst: Decimal = Field(default=Decimal("0.00"))
    total_igst: Decimal = Field(default=Decimal("0.00"))
    total_tax: Decimal = Field(default=Decimal("0.00"))
    round_off: Decimal = Field(default=Decimal("0.00"))
    grand_total: Decimal = Field(default=Decimal("0.00"))
    formatted_grand_total: str = ""
    amount_in_words: str = ""
    is_intra_state: bool = True

    # Property aliases for convenience
    @property
    def cgst_amount(self) -> Decimal:
        return self.total_cgst

    @property
    def sgst_amount(self) -> Decimal:
        return self.total_sgst

    @property
    def igst_amount(self) -> Decimal:
        return self.total_igst


# Canonical type alias
TaxBreakdown = TaxCalculationSummary


class IndianCurrencyFormatter:
    """Formats numeric amounts into statutory Indian notation (Lakhs, Crores) and English words."""

    ONES = [
        "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen"
    ]
    TENS = [
        "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    ]

    @classmethod
    def format_inr(cls, amount: Union[Decimal, float, int]) -> str:
        """
        Formats numbers in standard Indian grouping:
        e.g., 1234567.89 -> '₹12,34,567.89'
        """
        if not isinstance(amount, Decimal):
            amount = Decimal(str(amount))
        
        d = amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        sign = "-" if d < 0 else ""
        abs_d = abs(d)
        
        s = f"{abs_d:.2f}"
        integer_part, decimal_part = s.split('.')
        
        if len(integer_part) <= 3:
            formatted_int = integer_part
        else:
            last3 = integer_part[-3:]
            remaining = integer_part[:-3]
            groups = []
            while len(remaining) > 2:
                groups.insert(0, remaining[-2:])
                remaining = remaining[:-2]
            if remaining:
                groups.insert(0, remaining)
            formatted_int = f"{','.join(groups)},{last3}"
            
        return f"{sign}₹{formatted_int}.{decimal_part}"

    @classmethod
    def _convert_hundreds(cls, n: int) -> str:
        words = []
        if n >= 100:
            words.append(cls.ONES[n // 100] + " Hundred")
            n %= 100
        if 0 < n < 20:
            words.append(cls.ONES[n])
        elif n >= 20:
            words.append(cls.TENS[n // 10])
            if n % 10 > 0:
                words.append(cls.ONES[n % 10])
        return " ".join(words)

    @classmethod
    def amount_to_words(cls, amount: Union[Decimal, float, int]) -> str:
        """
        Converts decimal amounts into statutory Indian Rupees words:
        e.g., 1234567.89 -> 'Rupees Twelve Lakhs Thirty-Four Thousand Five Hundred Sixty-Seven and Eighty-Nine Paise Only'
        """
        if not isinstance(amount, Decimal):
            amount = Decimal(str(amount))
            
        d = amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if d == Decimal("0.00"):
            return "Rupees Zero Only"
            
        integer_val = int(abs(d))
        paise_val = int(round((abs(d) - integer_val) * 100))
        
        crores = integer_val // 10000000
        remainder = integer_val % 10000000
        lakhs = remainder // 100000
        remainder %= 100000
        thousands = remainder // 1000
        hundreds = remainder % 1000
        
        words = ["Rupees"]
        if crores > 0:
            words.append(cls._convert_hundreds(crores) + " Crore" if crores == 1 else cls._convert_hundreds(crores) + " Crores")
        if lakhs > 0:
            words.append(cls._convert_hundreds(lakhs) + " Lakh" if lakhs == 1 else cls._convert_hundreds(lakhs) + " Lakhs")
        if thousands > 0:
            words.append(cls._convert_hundreds(thousands) + " Thousand")
        if hundreds > 0:
            words.append(cls._convert_hundreds(hundreds))
            
        if paise_val > 0:
            words.append("and " + cls._convert_hundreds(paise_val) + " Paise")
            
        words.append("Only")
        return " ".join(words)


class UniversalIndianTaxEngine:
    """
    Central Statutory Indian GST Calculation Engine.
    Reusable across Quotations, Sales Orders, Tax Invoices, Delivery Challans, and Credit Notes.
    """

    @classmethod
    def extract_state_code(cls, gstin_or_state: Optional[str]) -> str:
        """Extracts 2-digit state code from GSTIN or raw code string."""
        if not gstin_or_state:
            return "27"  # Default Maharashtra if unspecified
        clean = re_digits = "".join(filter(str.isdigit, str(gstin_or_state)))
        if len(clean) >= 2:
            return clean[:2]
        return gstin_or_state.strip().zfill(2)

    @classmethod
    def is_intra_state(cls, company_state: Optional[str], party_state: Optional[str]) -> bool:
        """Determines if transaction is Intra-State (CGST+SGST) or Inter-State (IGST)."""
        c_code = cls.extract_state_code(company_state)
        p_code = cls.extract_state_code(party_state)
        return c_code == p_code

    @classmethod
    def calculate(
        cls,
        company_state_code: Optional[str],
        party_state_code: Optional[str],
        items: List[Any],
        auto_round_off: bool = True
    ) -> TaxCalculationSummary:
        """
        Calculates exact statutory tax breakdown across line items.
        Items can be dictionaries or objects with:
        - rate / unit_price
        - quantity / qty
        - discount (amount)
        - gst_rate (percentage, e.g. 18 or 18.0)
        """
        intra = cls.is_intra_state(company_state_code, party_state_code)
        
        total_taxable = Decimal("0.00")
        total_cgst = Decimal("0.00")
        total_sgst = Decimal("0.00")
        total_igst = Decimal("0.00")
        
        for item in items:
            # Handle both dict and object attributes
            rate = Decimal(str(item.get("rate", item.get("unit_price", 0)) if isinstance(item, dict) else getattr(item, "rate", getattr(item, "unit_price", 0))))
            qty = Decimal(str(item.get("quantity", item.get("qty", 1)) if isinstance(item, dict) else getattr(item, "quantity", getattr(item, "qty", 1))))
            disc = Decimal(str(item.get("discount", 0) if isinstance(item, dict) else getattr(item, "discount", 0)))
            gst_pct = Decimal(str(item.get("gst_rate", 18) if isinstance(item, dict) else getattr(item, "gst_rate", 18)))
            
            line_taxable = ((rate * qty) - disc).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if line_taxable < Decimal("0.00"):
                line_taxable = Decimal("0.00")
            total_taxable += line_taxable
            
            gst_multiplier = gst_pct / Decimal("100.0")
            
            if intra:
                half_gst = gst_multiplier / Decimal("2.0")
                cgst = (line_taxable * half_gst).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                sgst = (line_taxable * half_gst).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                total_cgst += cgst
                total_sgst += sgst
            else:
                igst = (line_taxable * gst_multiplier).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                total_igst += igst
                
        total_tax = total_cgst + total_sgst + total_igst
        exact_grand_total = total_taxable + total_tax
        
        round_off = Decimal("0.00")
        grand_total = exact_grand_total
        
        if auto_round_off:
            rounded = exact_grand_total.quantize(Decimal("1.00"), rounding=ROUND_HALF_UP)
            round_off = (rounded - exact_grand_total).quantize(Decimal("0.01"))
            grand_total = rounded
            
        formatted_total = IndianCurrencyFormatter.format_inr(grand_total)
        words = IndianCurrencyFormatter.amount_to_words(grand_total)
        
        return TaxCalculationSummary(
            total_taxable=total_taxable,
            total_cgst=total_cgst,
            total_sgst=total_sgst,
            total_igst=total_igst,
            total_tax=total_tax,
            round_off=round_off,
            grand_total=grand_total,
            formatted_grand_total=formatted_total,
            amount_in_words=words,
            is_intra_state=intra
        )

    @classmethod
    def calculate_gst(
        cls,
        taxable_amount: Decimal,
        rate_percentage: Decimal,
        is_inter_state: bool = False,
    ) -> TaxCalculationSummary:
        """Convenience method for calculating GST on a single taxable amount."""
        c_state = "27"
        p_state = "29" if is_inter_state else "27"
        return cls.calculate(
            company_state_code=c_state,
            party_state_code=p_state,
            items=[{"rate": taxable_amount, "quantity": Decimal("1"), "discount": Decimal("0"), "gst_rate": rate_percentage}],
            auto_round_off=False,
        )


__all__ = [
    "UniversalIndianTaxEngine",
    "IndianCurrencyFormatter",
    "TaxCalculationSummary",
    "TaxBreakdown",
    "TaxableItemProtocol"
]
