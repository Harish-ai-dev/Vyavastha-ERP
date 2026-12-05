"""
Bill Sundry & Invoice Surcharge Engine.
Inspired by ERPNext Sales Taxes & Charges and Desktop Accounting Bill Sundries.
Allows applying Freight, Packaging, Insurance, Trade Discounts, and Round-Off.
"""

from decimal import Decimal, ROUND_HALF_UP
from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel


class SundryCalculationType(str, Enum):
    PERCENT_OF_SUBTOTAL = "PERCENT_OF_SUBTOTAL"
    PERCENT_OF_TAXABLE = "PERCENT_OF_TAXABLE"
    FLAT_AMOUNT = "FLAT_AMOUNT"
    ROUND_OFF = "ROUND_OFF"


class BillSundryItem(BaseModel):
    name: str                                  # e.g. "Freight & Forwarding", "Round Off (+/-)"
    calculation_type: SundryCalculationType   # Formula type
    rate: Decimal = Decimal("0.00")            # Rate in % (or 0 for flat/round)
    amount: Decimal = Decimal("0.00")          # Calculated or fixed value in INR
    is_additive: bool = True                   # True = Addition to total, False = Deduction (Discount)
    tax_applicable: bool = False               # Whether surcharge itself attracts GST
    gst_rate: Decimal = Decimal("18.00")       # GST rate if applicable
    gl_role: str = "other_income"              # Role in AccountRoleMapping (e.g. freight_income, round_off)


class BillSundryEngine:
    @staticmethod
    def calculate_sundries(
        subtotal: Decimal,
        taxable_amount: Decimal,
        sundries: List[BillSundryItem],
    ) -> List[BillSundryItem]:
        """
        Calculates exact monetary amounts for all requested bill sundries.
        """
        calculated = []
        for s in sundries:
            item_copy = s.model_copy()
            if s.calculation_type == SundryCalculationType.PERCENT_OF_SUBTOTAL:
                amt = (subtotal * (s.rate / Decimal("100.00"))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                item_copy.amount = amt
            elif s.calculation_type == SundryCalculationType.PERCENT_OF_TAXABLE:
                amt = (taxable_amount * (s.rate / Decimal("100.00"))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                item_copy.amount = amt
            elif s.calculation_type == SundryCalculationType.FLAT_AMOUNT:
                item_copy.amount = s.amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            
            calculated.append(item_copy)
        return calculated

    @staticmethod
    def compute_round_off(grand_total: Decimal) -> Decimal:
        """
        Computes the standard Indian accounting round-off adjustment (+/-)
        to round the invoice grand total to the nearest integer rupee.
        """
        rounded = grand_total.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        diff = (rounded - grand_total).quantize(Decimal("0.01"))
        return diff
