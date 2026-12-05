"""
Credit Note Rebalancer.
Coordinates autonomous credit note balance offsets and payment status rebalancing.
"""

from decimal import Decimal
from typing import Dict, Optional, Tuple
from sqlalchemy.orm import Session


class CreditNoteRebalancer:
    """
    Autonomously adjusts sales invoice residuals when credit notes or debit reversals occur.
    """

    @classmethod
    def rebalance(
        cls,
        current_grand_total: Decimal,
        current_residual: Decimal,
        credit_amount: Decimal
    ) -> Tuple[Decimal, str]:
        """
        Computes new amount_residual and payment_status.
        Returns: (new_residual, new_status).
        """
        credit = abs(Decimal(str(credit_amount)))
        residual = Decimal(str(current_residual))
        grand_total = Decimal(str(current_grand_total))

        new_residual = (residual - credit).quantize(Decimal("0.01"))
        if new_residual <= Decimal("0.00"):
            new_residual = Decimal("0.00")
            new_status = "PAID"
        elif new_residual < grand_total:
            new_status = "PARTIALLY_PAID"
        else:
            new_status = "UNPAID"

        return new_residual, new_status


__all__ = ["CreditNoteRebalancer"]
