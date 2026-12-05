from pathlib import Path
from domains.quotations.services.Quotation_templates import get_template_engine

def generate_pdf(context: dict, template_config: dict = None, template_type: str = "vyavastha", paper_size: str = "A4") -> Path:
    """
    Router for PDF Generation.
    Routes to the correct template engine based on `template_type`.
    """
    if paper_size:
        context["paper_size"] = paper_size
        if template_config is not None:
            template_config["paper_size"] = paper_size
    engine = get_template_engine(template_type)
    return engine(context, template_config)
