"""
Quotation templates registry.
Supports the Quotation field's dedicated multi-template suite:
1. vyavastha         — Vyavastha Minimalist Luxury Layout (A4 / A5)
2. vedavakya         — Vedavakya Classic Corporate Layout (A4 / A5)
3. nexa              — Nexa Enterprise Format (Executive Proposal Dossier Booklet, A4)
4. proposal_booklet  — 14-Section Executive Sales Proposal Booklet (A4)
"""
from pathlib import Path
from typing import Dict, Any, Optional

from .vyavastha_template import generate_pdf as generate_vyavastha
from .vedavakya_template import generate_pdf as generate_vedavakya
from .nexa_template import generate_pdf as generate_nexa


def generate_proposal_booklet(context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None) -> Path:
    """Adapter invoking the 14-section Executive Sales Proposal Booklet engine cleanly."""
    from domains.quotations.services.proposal_adapter import context_to_proposal
    from domains.quotations.services.proposal_engine import generate_proposal_pdf

    tc = template_config or {}
    proposal = context_to_proposal(context, tc)
    out_raw = tc.get("output_path")
    out_path = Path(str(out_raw)).resolve() if out_raw else None
    return generate_proposal_pdf(proposal, output_path=out_path)


__all__ = [
    "get_template_engine",
    "generate_nexa",
    "generate_vedavakya",
    "generate_vyavastha",
    "generate_proposal_booklet",
]


def get_template_engine(template_type: str):
    """
    Returns the generator function for the requested quotation field template.
    """
    t = str(template_type or "").lower().strip()
    if t in ["proposal_booklet", "booklet", "proposal", "sales_booklet"]:
        return generate_proposal_booklet
    if t in ["nexa", "nexa_classic", "nexa_enterprise", "professional", "minimal"]:
        return generate_nexa
    elif t in ["vedavakya", "vedavakya_classic", "modern", "classic"]:
        return generate_vedavakya
    return generate_vyavastha
