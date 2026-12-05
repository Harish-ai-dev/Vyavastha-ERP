import logging
from pathlib import Path
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)


def generate_pdf(context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None) -> Path:
    """
    Domain-scoped dispatcher forwarding sales invoice PDF requests to the
    Sales Invoice template suite (`tax_invoice`, `nexa_classic`, `vyavastha_standard`, `thermal_80mm`).
    """
    from domains.sales.services.Sales_templates import generate_sales_pdf

    tc = template_config or {}
    template_type = (
        tc.get("template_id")
        or tc.get("template_type")
        or context.get("template_type")
        or "tax_invoice"
    )
    return generate_sales_pdf(context, tc, template_type=str(template_type))

