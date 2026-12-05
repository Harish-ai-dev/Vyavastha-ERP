from pathlib import Path
from typing import Any, Dict
from .tax_invoice import generate_pdf as generate_tax_invoice
from .nexa_classic import generate_pdf as generate_nexa_classic
from .vyavastha_standard import generate_pdf as generate_vyavastha_standard
from .thermal_80mm import generate_pdf as generate_thermal_80mm


def get_sales_template_engine(template_type: str = "tax_invoice"):
    t = str(template_type or "").lower().strip()
    if t in ("thermal_80mm", "thermal", "pos", "80mm", "receipt"):
        return generate_thermal_80mm
    if t in ("nexa", "nexa_classic", "corporate", "classic"):
        return generate_nexa_classic
    elif t in ("vyavastha", "vyavastha_standard", "minimal"):
        return generate_vyavastha_standard
    return generate_tax_invoice


def generate_sales_pdf(
    context: Dict[str, Any],
    template_config: Dict[str, Any] = None,
    template_type: str = "tax_invoice",
) -> Path:
    engine = get_sales_template_engine(template_type)
    res = engine(context, template_config)
    return Path(res)


__all__ = [
    "get_sales_template_engine",
    "generate_sales_pdf",
    "generate_tax_invoice",
    "generate_nexa_classic",
    "generate_vyavastha_standard",
    "generate_thermal_80mm",
]
