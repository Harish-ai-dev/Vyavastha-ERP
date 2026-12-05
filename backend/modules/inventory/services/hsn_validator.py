"""
Statutory Indian GST HSN & SAC Code Validator.
Enforces statutory compliance for Harmonized System of Nomenclature (HSN)
and Services Accounting Code (SAC).
"""

import re
from typing import Optional, Tuple
from core.exceptions import ERPException


class InvalidHsnCodeError(ERPException):
    def __init__(self, detail: str):
        super().__init__(
            title="Invalid HSN/SAC Code",
            detail=detail,
            status_code=422,
            error_code="INVALID_HSN_SAC_CODE"
        )


class HsnCodeValidator:
    """
    Statutory Indian GST HSN/SAC Validator.
    Verifies code structure according to Central Board of Indirect Taxes and Customs (CBIC) rules:
    - 4 digits: Micro/Small enterprises with turnover <= ₹5 Cr
    - 6 digits: Standard corporate B2B requirement (turnover > ₹5 Cr)
    - 8 digits: Precision engineering, chemicals, exports/imports
    - SAC: 6 digits starting with '99'
    """

    VALID_LENGTHS = (4, 6, 8)

    @classmethod
    def clean(cls, code: Optional[str]) -> str:
        """Strips formatting spaces, dots, and hyphens."""
        if not code:
            return ""
        return re.sub(r'[^0-9]', '', str(code)).strip()

    @classmethod
    def is_sac_code(cls, clean_code: str) -> bool:
        """Checks if code represents Services Accounting Code (starts with 99)."""
        return len(clean_code) == 6 and clean_code.startswith("99")

    @classmethod
    def validate(cls, hsn_sac: Optional[str], raise_exception: bool = True) -> Tuple[bool, str]:
        """
        Validates statutory correctness.
        Returns (is_valid, cleaned_code).
        """
        clean = cls.clean(hsn_sac)
        if not clean:
            if raise_exception:
                raise InvalidHsnCodeError("HSN/SAC code cannot be empty.")
            return False, ""

        if len(clean) not in cls.VALID_LENGTHS:
            msg = f"Statutory HSN/SAC code must be exactly 4, 6, or 8 digits. Received {len(clean)} digits ('{clean}')."
            if raise_exception:
                raise InvalidHsnCodeError(msg)
            return False, clean

        # Chapter validation: Chapter must be 01 to 99
        chapter = int(clean[:2])
        if chapter < 1 or chapter > 99:
            msg = f"HSN chapter code '{clean[:2]}' is out of statutory range (01 to 99)."
            if raise_exception:
                raise InvalidHsnCodeError(msg)
            return False, clean

        return True, clean


__all__ = ["HsnCodeValidator", "InvalidHsnCodeError"]
