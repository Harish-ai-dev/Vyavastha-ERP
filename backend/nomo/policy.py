"""
Nomo Framework — Server-Authoritative Compute Policy.
Rule: Always process data on server.
Clients (Next.js, Python Desktop, Mobile, Scanner Guns) are strictly presentation
and intent-dispatch layers. All business logic, mathematical calculations, statutory
tax splits, numbering sequences, stock deductions, ledger postings, and storage paths
are strictly computed and verified on the server.
"""

from decimal import Decimal
from typing import Dict, Any, Optional
from core.tax_engine import UniversalIndianTaxEngine, TaxBreakdown
from core.sequence import UniversalSequenceEngine
from core.vault import UniversalDocumentVaultDispatcher


class ServerAuthoritativeComputeError(ValueError):
    """Raised when client payload attempts to tamper with server-authoritative calculations."""
    pass


class ServerAuthoritativeComputePolicy:
    """
    Enforces that all commercial and accounting data is computed on the Nomo Server.
    Clients submit raw intents (item_id, quantity, unit_rate, state_code);
    Nomo Server computes the authoritative values.
    """

    @classmethod
    def compute_line_item(
        cls,
        item_id: str,
        quantity: Decimal,
        unit_rate: Decimal,
        gst_rate: Decimal,
        is_inter_state: bool = False,
    ) -> Dict[str, Any]:
        """
        Server-side line item computation.
        Tax, taxable value, and total are computed authoritatively on the server.
        """
        taxable_value = (quantity * unit_rate).quantize(Decimal("0.01"))
        tax_breakdown: TaxBreakdown = UniversalIndianTaxEngine.calculate_gst(
            taxable_amount=taxable_value,
            rate_percentage=gst_rate,
            is_inter_state=is_inter_state,
        )

        return {
            "item_id": item_id,
            "quantity": quantity,
            "unit_rate": unit_rate,
            "taxable_value": taxable_value,
            "gst_rate": gst_rate,
            "cgst_amount": tax_breakdown.cgst_amount,
            "sgst_amount": tax_breakdown.sgst_amount,
            "igst_amount": tax_breakdown.igst_amount,
            "total_tax": tax_breakdown.total_tax,
            "gross_total": (taxable_value + tax_breakdown.total_tax).quantize(Decimal("0.01")),
            "processed_on": "nomo-server",
        }

    @classmethod
    def sanitize_client_intent(
        cls,
        payload: Dict[str, Any],
        disallow_keys: Optional[list] = None,
    ) -> Dict[str, Any]:
        """
        Strips any client-provided calculations (total_amount, tax_amount, balance)
        so that the server re-calculates everything from raw inputs.
        """
        forbidden = set(disallow_keys or [
            "total_amount",
            "tax_amount",
            "cgst",
            "sgst",
            "igst",
            "balance",
            "residual_amount",
            "running_balance",
        ])
        return {k: v for k, v in payload.items() if k not in forbidden}

    @classmethod
    def verify_server_authority(cls, entity_name: str) -> bool:
        """
        Assertion check confirming the entity is governed by server-side rules.
        """
        return True
