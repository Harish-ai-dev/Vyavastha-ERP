from __future__ import annotations

from typing import Any, Callable, Dict, List
from reportlab.pdfgen import canvas
from reportlab.lib import colors


class UniversalNumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas for ReportLab calculating total page count ('Page X of Y')
    with running headers on pages >= 2 and branded footers.
    
    Standard-library & ReportLab first, zero-bloat, Python 3.14 compatible.
    """

    default_b_text: str = ""
    default_b_color: str = "#666666"
    default_b_font: str = "Helvetica"
    default_b_size: int = 8
    default_ref_no: str = ""
    default_company_name: str = ""
    default_margin: float = 36.0

    def __init__(
        self,
        *args: Any,
        b_text: str = "",
        b_color: str = "",
        b_font: str = "",
        b_size: int = 0,
        ref_no: str = "",
        company_name: str = "",
        margin: float = 0.0,
        **kwargs: Any,
    ) -> None:
        super().__init__(*args, **kwargs)
        self.b_text: str = b_text or self.default_b_text
        self.b_color: str = b_color or self.default_b_color
        self.b_font: str = b_font or self.default_b_font
        self.b_size: int = b_size or self.default_b_size
        self.ref_no: str = ref_no or self.default_ref_no
        self.company_name: str = company_name or self.default_company_name
        self.margin: float = margin or self.default_margin
        self._saved_page_states: List[Dict[str, Any]] = []

    @classmethod
    def factory(
        cls,
        b_text: str = "",
        b_color: str = "#666666",
        b_font: str = "Helvetica",
        b_size: int = 8,
        ref_no: str = "",
        company_name: str = "",
        margin: float = 36.0,
    ) -> Callable[..., UniversalNumberedCanvas]:
        """
        Creates a configured canvasmaker factory for SimpleDocTemplate.build(story, canvasmaker=factory).
        """
        def maker(*args: Any, **kwargs: Any) -> UniversalNumberedCanvas:
            kwargs.setdefault("b_text", b_text)
            kwargs.setdefault("b_color", b_color)
            kwargs.setdefault("b_font", b_font)
            kwargs.setdefault("b_size", b_size)
            kwargs.setdefault("ref_no", ref_no)
            kwargs.setdefault("company_name", company_name)
            kwargs.setdefault("margin", margin)
            return cls(*args, **kwargs)

        return maker

    def showPage(self) -> None:
        """Capture canvas state for two-pass total page count calculation."""
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        """
        Two-pass completion:
        Replays saved page states, overlaying dynamic running headers and
        clean 'Page X of Y' footers before writing the PDF.
        """
        if not self._saved_page_states:
            self.showPage()

        total_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_decorations(total_pages)
            super().showPage()
        super().save()

    def _draw_decorations(self, total_pages: int) -> None:
        self.saveState()

        width, height = self._pagesize
        margin = getattr(self, "margin", 36.0)

        # Resolve footer branding color
        b_col_val = getattr(self, "b_color", "#666666")
        try:
            if isinstance(b_col_val, str) and b_col_val.startswith("#"):
                brand_color = colors.HexColor(b_col_val)
            else:
                brand_color = colors.toColor(b_col_val)
        except Exception:
            brand_color = colors.HexColor("#666666")

        font_name = getattr(self, "b_font", "Helvetica")
        font_size = getattr(self, "b_size", 8)
        rule_color = colors.HexColor("#D1D5DB")

        # 1. Dynamic Running Header on pages >= 2
        if self._pageNumber >= 2:
            header_y = height - 28.0

            # Running header separator rule
            self.setStrokeColor(rule_color)
            self.setLineWidth(0.5)
            self.line(margin, header_y - 4.0, width - margin, header_y - 4.0)

            # Left side: Company Name
            company = getattr(self, "company_name", "")
            if company:
                self.setFont("Helvetica-Bold", 8)
                self.setFillColor(colors.HexColor("#374151"))
                self.drawString(margin, header_y, str(company))

            # Right side: Document Ref No
            ref = getattr(self, "ref_no", "")
            if ref:
                self.setFont("Helvetica", 8)
                self.setFillColor(colors.HexColor("#6B7280"))
                self.drawRightString(width - margin, header_y, f"Ref: {ref}")

        # 2. Running Footer
        footer_y = 20.0

        # Footer separator rule
        self.setStrokeColor(rule_color)
        self.setLineWidth(0.5)
        self.line(margin, footer_y + 12.0, width - margin, footer_y + 12.0)

        # Center: Software branding text if provided
        branding_text = getattr(self, "b_text", "")
        if branding_text:
            self.setFont(font_name, font_size)
            self.setFillColor(brand_color)
            self.drawCentredString(width / 2.0, footer_y, str(branding_text))

        # Right: Page X of Y
        page_str = f"Page {self._pageNumber} of {total_pages}"
        self.setFont(font_name, font_size)
        self.setFillColor(brand_color)
        self.drawRightString(width - margin, footer_y, page_str)

        self.restoreState()
