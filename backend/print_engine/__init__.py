"""
Print Trust & Shared Document Engine
Centralized, high-performance ReportLab + PyMuPDF document rendering & verification platform.
Strict /ponytail discipline: minimal, standard library first, zero bloat, Python 3.14 compatible.
"""

from .canvas import UniversalNumberedCanvas
from .autofit import calculate_column_widths, fit_invoice_columns, wrap_text
from .themes import PrintTheme, get_theme, THEME_STANDARD, THEME_CLASSIC, THEME_MINIMAL
from .renderer import render_document_pdf
from .esign.seal import apply_seal_overlay
from .estamp.generator import create_estamp_cover
from .esign.qr import generate_verification_qr, compute_pdf_sha256
from .pipeline import (
    DocumentPrintPipeline,
    DigitalSignatureProvider,
    NoOpSignatureProvider,
    set_signature_provider,
)

__all__ = [
    "UniversalNumberedCanvas",
    "calculate_column_widths",
    "fit_invoice_columns",
    "wrap_text",
    "PrintTheme",
    "get_theme",
    "THEME_STANDARD",
    "THEME_CLASSIC",
    "THEME_MINIMAL",
    "render_document_pdf",
    "apply_seal_overlay",
    "create_estamp_cover",
    "generate_verification_qr",
    "compute_pdf_sha256",
    "DocumentPrintPipeline",
    "DigitalSignatureProvider",
    "NoOpSignatureProvider",
    "set_signature_provider",
]
