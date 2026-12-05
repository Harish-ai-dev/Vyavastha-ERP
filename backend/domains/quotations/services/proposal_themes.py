"""
proposal_themes.py — Design Tokens & Typography Scale (B3 Specification)
Provides 3 switchable themes ("Classic Corporate", "Modern Minimal", "Bold Tender")
operating over the single unified Proposal data shape.
"""
from dataclasses import dataclass
from typing import Dict, Any, Optional
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT, TA_JUSTIFY


@dataclass
class ThemeColors:
    primary: HexColor          # Main brand accent
    primary_dark: HexColor     # Dark contrast accent
    primary_tint: HexColor     # Very light background wash
    primary_line: HexColor     # Light border accent
    text_dark: HexColor        # Near-black body and heading text
    text_muted: HexColor       # Crisp secondary label gray
    surface_bg: HexColor       # Paper sheet background (#FFFFFF)
    surface_alt: HexColor      # Subtle zebra background
    border: HexColor           # Hairline divider and table grid
    border_subtle: HexColor    # Very light divider


# ── THEME PALETTES ──────────────────────────────────────────────────────────

CLASSIC_CORPORATE_COLORS = ThemeColors(
    primary=HexColor("#1E3A8A"),         # Deep Royal Navy
    primary_dark=HexColor("#172554"),    # Navy 950
    primary_tint=HexColor("#F8FAFC"),    # Crisp slate wash
    primary_line=HexColor("#BFDBFE"),    # Light Blue 200
    text_dark=HexColor("#0F172A"),       # Obsidian Slate 900
    text_muted=HexColor("#64748B"),      # Slate 500
    surface_bg=white,
    surface_alt=HexColor("#F8FAFC"),     # Slate 50
    border=HexColor("#E2E8F0"),          # Hairline Slate 200
    border_subtle=HexColor("#F1F5F9"),   # Hairline Slate 100
)

MODERN_MINIMAL_COLORS = ThemeColors(
    primary=HexColor("#18181B"),         # Modern Charcoal
    primary_dark=HexColor("#09090B"),    # Zinc 950
    primary_tint=HexColor("#FAFAFA"),    # Light Zinc wash
    primary_line=HexColor("#E4E4E7"),    # Zinc 200
    text_dark=HexColor("#18181B"),       # High contrast near-black
    text_muted=HexColor("#71717A"),      # Neutral Zinc 500
    surface_bg=white,
    surface_alt=HexColor("#FAFAFA"),     # Zinc 50
    border=HexColor("#E4E4E7"),          # Zinc 200
    border_subtle=HexColor("#F4F4F5"),   # Zinc 100
)

BOLD_TENDER_COLORS = ThemeColors(
    primary=HexColor("#065F46"),         # Deep Tender Emerald
    primary_dark=HexColor("#022C22"),    # Deep Forest
    primary_tint=HexColor("#F0FDF4"),    # Emerald 50
    primary_line=HexColor("#A7F3D0"),    # Emerald 200
    text_dark=HexColor("#111827"),       # Deep Gray 900
    text_muted=HexColor("#4B5563"),      # Gray 600
    surface_bg=white,
    surface_alt=HexColor("#F9FAFB"),     # Gray 50
    border=HexColor("#D1D5DB"),          # Gray 300
    border_subtle=HexColor("#E5E7EB"),   # Gray 200
)


class ProposalTheme:
    """Manages typographic scale, paragraph styles, and table palettes for a theme."""

    def __init__(self, theme_key: str = "classic_corporate"):
        self.theme_key = theme_key.lower().strip()
        if self.theme_key in ("modern_minimal", "minimal"):
            self.colors = MODERN_MINIMAL_COLORS
            self.name = "Modern Minimal"
        elif self.theme_key in ("bold_tender", "tender", "gem"):
            self.colors = BOLD_TENDER_COLORS
            self.name = "Bold Tender"
        else:
            self.colors = CLASSIC_CORPORATE_COLORS
            self.name = "Classic Corporate"

        self.font_reg = "Helvetica"
        self.font_bold = "Helvetica-Bold"
        self.font_ita = "Helvetica-Oblique"
        self._init_styles()

    def _init_styles(self):
        c = self.colors

        # Heading scale: 28 / 18 / 13 / 10.5
        self.cover_eyebrow = ParagraphStyle(
            'CoverEyebrow',
            fontName=self.font_bold,
            fontSize=8.5,
            leading=11.5,
            textColor=c.primary,
            textTransform='uppercase',
            spaceAfter=3,
        )
        self.cover_title = ParagraphStyle(
            'CoverTitle',
            fontName=self.font_bold,
            fontSize=26,
            leading=32,
            textColor=c.text_dark,
            spaceAfter=4,
        )
        self.cover_subtitle = ParagraphStyle(
            'CoverSubtitle',
            fontName=self.font_reg,
            fontSize=11,
            leading=15,
            textColor=c.text_muted,
            spaceAfter=10,
        )

        # Section Headings
        self.section_eyebrow = ParagraphStyle(
            'SecEyebrow',
            fontName=self.font_bold,
            fontSize=8,
            leading=11,
            textColor=c.primary,
            textTransform='uppercase',
            spaceAfter=2,
        )
        self.section_title = ParagraphStyle(
            'SecTitle',
            fontName=self.font_bold,
            fontSize=18,
            leading=23,
            textColor=c.text_dark,
            spaceAfter=5,
        )
        self.h2 = ParagraphStyle(
            'H2',
            fontName=self.font_bold,
            fontSize=13,
            leading=17,
            textColor=c.text_dark,
            spaceAfter=3,
        )
        self.h3 = ParagraphStyle(
            'H3',
            fontName=self.font_bold,
            fontSize=10.5,
            leading=14.5,
            textColor=c.text_dark,
            spaceAfter=2,
        )

        # Body: 10 to 10.5pt, line-height 1.5 (15pt leading)
        self.body = ParagraphStyle(
            'Body',
            fontName=self.font_reg,
            fontSize=10,
            leading=15,
            textColor=c.text_dark,
            alignment=TA_LEFT,
        )
        self.body_bold = ParagraphStyle(
            'BodyBold',
            fontName=self.font_bold,
            fontSize=10,
            leading=15,
            textColor=c.text_dark,
        )
        self.body_right = ParagraphStyle(
            'BodyRight',
            fontName=self.font_reg,
            fontSize=10,
            leading=15,
            textColor=c.text_dark,
            alignment=TA_RIGHT,
        )
        self.body_bold_right = ParagraphStyle(
            'BodyBoldRight',
            fontName=self.font_bold,
            fontSize=10,
            leading=15,
            textColor=c.text_dark,
            alignment=TA_RIGHT,
        )
        self.body_center = ParagraphStyle(
            'BodyCenter',
            fontName=self.font_reg,
            fontSize=10,
            leading=15,
            textColor=c.text_dark,
            alignment=TA_CENTER,
        )

        # Table & Muted Text Variants
        self.table_cell = ParagraphStyle(
            'TableCell',
            fontName=self.font_reg,
            fontSize=9,
            leading=12.5,
            textColor=c.text_dark,
        )
        self.table_cell_bold = ParagraphStyle(
            'TableCellBold',
            fontName=self.font_bold,
            fontSize=9,
            leading=12.5,
            textColor=c.text_dark,
        )
        self.table_cell_right = ParagraphStyle(
            'TableCellRight',
            fontName=self.font_reg,
            fontSize=9,
            leading=12.5,
            textColor=c.text_dark,
            alignment=TA_RIGHT,
        )
        self.table_cell_bold_right = ParagraphStyle(
            'TableCellBoldRight',
            fontName=self.font_bold,
            fontSize=9,
            leading=12.5,
            textColor=c.text_dark,
            alignment=TA_RIGHT,
        )
        self.table_header = ParagraphStyle(
            'TableHead',
            fontName=self.font_bold,
            fontSize=8.5,
            leading=11.5,
            textColor=c.primary if self.theme_key == "bold_tender" else c.text_dark,
            alignment=TA_LEFT,
        )
        self.table_header_right = ParagraphStyle(
            'TableHeadRight',
            fontName=self.font_bold,
            fontSize=8.5,
            leading=11.5,
            textColor=c.primary if self.theme_key == "bold_tender" else c.text_dark,
            alignment=TA_RIGHT,
        )
        self.muted = ParagraphStyle(
            'Muted',
            fontName=self.font_reg,
            fontSize=8.5,
            leading=12,
            textColor=c.text_muted,
        )
        self.muted_center = ParagraphStyle(
            'MutedCenter',
            fontName=self.font_reg,
            fontSize=8.5,
            leading=12,
            textColor=c.text_muted,
            alignment=TA_CENTER,
        )
        self.grand_total_label = ParagraphStyle(
            'GTLabel',
            fontName=self.font_bold,
            fontSize=11,
            leading=14,
            textColor=c.primary,
        )
        self.grand_total_val = ParagraphStyle(
            'GTVal',
            fontName=self.font_bold,
            fontSize=13,
            leading=16,
            textColor=c.primary,
            alignment=TA_RIGHT,
        )


class SafeFontNormalizer:
    """
    Encapsulates font validation and safe fallback resolution.
    Eliminates ReportLab canvas font crashes across various OS distributions.
    """
    FALLBACK_FONTS = ("Lucida Fax", "Helvetica", "Times-Roman")

    @classmethod
    def resolve(cls, requested_font: Optional[str]) -> str:
        if not requested_font:
            return "Helvetica"
        try:
            from reportlab.pdfbase import pdfmetrics
            registered = pdfmetrics.getRegisteredFontNames()
            if requested_font in registered:
                return requested_font
            for fallback in cls.FALLBACK_FONTS:
                if fallback in registered:
                    return fallback
        except Exception:
            pass
        return "Helvetica"

