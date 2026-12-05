"""
Statutory GSTIN Modulo 36 Checksum Validator.
Enforces official GSTN (Goods and Services Tax Network) checksum algorithm:
- 15 characters: State Code (2) + PAN (10) + Entity (1) + 'Z' (1) + Checksum Digit (1).
- Modulo 36 calculation prevents typographical errors on customer & supplier onboarding.
"""

from typing import Tuple


class GstinChecksumValidator:
    """
    Validates the 15th check digit of an Indian GSTIN using GSTN Modulo 36.
    """

    CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    MOD = 36

    @classmethod
    def calculate_check_digit(cls, gstin_14: str) -> str:
        """
        Calculates the expected 15th character from the first 14 characters.
        """
        clean = gstin_14.strip().upper()
        if len(clean) < 14:
            raise ValueError(f"Requires at least 14 characters to calculate checksum. Got {len(clean)}.")

        total = 0
        for i in range(14):
            char = clean[i]
            if char not in cls.CHARS:
                raise ValueError(f"Invalid character '{char}' in GSTIN.")

            val = cls.CHARS.index(char)
            # Factor alternates between 1 and 2
            factor = 2 if (i % 2 == 1) else 1
            product = val * factor
            quotient = product // cls.MOD
            remainder = product % cls.MOD
            total += quotient + remainder

        remainder = total % cls.MOD
        check_idx = (cls.MOD - remainder) % cls.MOD
        return cls.CHARS[check_idx]

    @classmethod
    def verify(cls, gstin: str) -> Tuple[bool, str]:
        """
        Verifies 15-character GSTIN checksum.
        Returns (is_valid, reason).
        """
        clean = gstin.strip().upper()
        if len(clean) != 15:
            return False, f"GSTIN must be exactly 15 characters. Got {len(clean)}."

        expected_check = cls.calculate_check_digit(clean[:14])
        actual_check = clean[14]

        if expected_check != actual_check:
            return False, f"GSTIN Checksum mismatch: Expected '{expected_check}', got '{actual_check}'."

        return True, "Valid GSTN Modulo 36 checksum"
