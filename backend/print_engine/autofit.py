"""
Autofit column calculation and layout geometry for ReportLab tables.
Strict /ponytail discipline: minimal, pure standard library and ReportLab, zero bloat.
"""

from typing import List, Sequence
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph


def calculate_column_widths(
    total_width: float,
    min_widths: Sequence[float],
    flex_indices: Sequence[int],
) -> List[float]:
    """
    Distributes available width among columns, ensuring fixed columns receive
    their required width while flexible columns (e.g. description) expand to fill
    the exact page width without clipping or overflowing.
    """
    total_min = sum(min_widths)
    if total_width <= total_min or not flex_indices:
        return list(min_widths)

    remaining_width = total_width - total_min
    extra_per_flex = remaining_width / len(flex_indices)

    widths = list(min_widths)
    for idx in flex_indices:
        widths[idx] += extra_per_flex

    return widths


def fit_invoice_columns(
    total_width: float = 523.0,
    has_discount: bool = True,
    is_intra_state: bool = True,
) -> List[float]:
    """
    Computes precise column widths for GST Rule 46 item BOQ tables.
    Total width matches exactly printable area (A4 width 595 - 2*36 margin = 523 pt).
    """
    if is_intra_state:
        # Columns: # (0), Description (1-flex), HSN (2), Qty (3), Unit (4), Rate (5),
        # Taxable (6), CGST (7), SGST (8), Line Total (9)
        base = [22.0, 125.0, 48.0, 38.0, 30.0, 52.0, 58.0, 45.0, 45.0, 60.0]
        flex = [1]
    else:
        # Columns: # (0), Description (1-flex), HSN (2), Qty (3), Unit (4), Rate (5),
        # Taxable (6), IGST (7), Line Total (8)
        base = [24.0, 135.0, 50.0, 40.0, 30.0, 54.0, 58.0, 56.0, 66.0]
        flex = [1]

    return calculate_column_widths(total_width, base, flex)


def wrap_text(text: str, style: ParagraphStyle) -> Paragraph:
    """Wraps text inside a Paragraph flowable for automatic line wrapping inside table cells."""
    clean = str(text or "").replace("\n", "<br/>")
    return Paragraph(clean, style)


__all__ = ["calculate_column_widths", "fit_invoice_columns", "wrap_text"]
