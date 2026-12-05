"""
nexa_template.py — Nexa Executive Format (Object-Oriented Architecture)
An executive-grade corporate proposal dossier and commercial quotation publication booklet.
Engineered with Apple HIG craftsmanship, Linear-style precision, and corporate editorial luxury:
- Executive Master Cover Dossier (frosted glass header, concentric ripples, ethereal carrier waves,
  dual specification cards, architectural framework, governance bar, and illuminated dual-pill footer)
- Dynamic multi-image product showcase & photo gallery support
- Optional line item photo thumbnails in the BOQ table
- Clean two-pass dynamic page numbering ("Page 1 of N")
- Complete statutory GST compliance, bank remittance & dual sign-off
"""
from __future__ import annotations
import os
import re
import html
import sys
import math
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    KeepTogether,
    Flowable,
    Image as RLImage,
)


# =============================================================================
# 1. DESIGN TOKENS & COLOR PALETTE CLASS (APPLE-GRADE CORPORATE)
# =============================================================================
class NexaPalette:
    """Encapsulates the Nexa design color tokens and dynamic corporate overrides."""

    def __init__(self, primary_hex: Optional[str] = None, accent_hex: Optional[str] = None):
        # Executive Azure & Brand Orange
        self.PRIMARY       = HexColor(primary_hex or "#0284C7")       # System Azure
        self.PRIMARY_DARK  = HexColor("#0369A1")                      # Sky 700
        self.PRIMARY_BG    = HexColor("#F0F9FF")                      # Sky 50 tint
        self.PRIMARY_LINE  = HexColor("#BAE6FD")                      # Sky 200

        self.ACCENT        = HexColor(accent_hex or "#EA580C")        # Brand Orange
        self.ACCENT_LIGHT  = HexColor("#F97316")                      # Orange 500
        self.ACCENT_BG     = HexColor("#FFF7ED")                      # Orange 50 tint
        self.ACCENT_LINE   = HexColor("#FED7AA")                      # Orange 200

        # Purple / Royal Branding Tokens
        self.PURPLE        = HexColor("#7C3AED")                      # Vyavastha Royal Purple
        self.PURPLE_BG     = HexColor("#F5F3FF")                      # Violet Soft Tint
        self.PURPLE_BORDER = HexColor("#DDD6FE")

        # Typography & Surface Tokens
        self.DARK          = HexColor("#0F172A")                      # Deep Midnight Slate
        self.DARK_CARD     = HexColor("#1E293B")                      # Slate 800
        self.TEXT          = HexColor("#1E293B")                      # Slate 800 (high contrast)
        self.BODY_TEXT     = HexColor("#334155")                      # Slate 700 (comfortable reading)
        self.MUTED         = HexColor("#64748B")                      # Slate 500 (crisp labels)
        self.MUTED_LIGHT   = HexColor("#94A3B8")                      # Slate 400
        self.LIGHT_BG      = HexColor("#F8FAFC")                      # Soft Backdrop
        self.CARD_BORDER   = HexColor("#E2E8F0")                      # Slate 200 retina hairline
        self.CARD_DIVIDER  = HexColor("#CBD5E1")                      # Slate 300
        self.GOLD          = HexColor("#D97706")                      # Amber 600
        self.GOLD_BG       = HexColor("#FFFBEB")                      # Amber 50
        self.WHITE         = colors.white

    @classmethod
    def default(cls) -> "NexaPalette":
        return cls()


# =============================================================================
# 2. TYPOGRAPHY & STYLE REGISTRY CLASS (APPLE HIG PROPORTIONS)
# =============================================================================
class NexaStyleRegistry:
    """Manages all ParagraphStyle objects and font metrics across the publication."""

    FONT_REG  = "Helvetica"
    FONT_BOLD = "Helvetica-Bold"
    FONT_ITA  = "Helvetica-Oblique"

    def __init__(self, palette: NexaPalette):
        self.palette = palette
        self._init_styles()

    def _init_styles(self):
        p = self.palette

        # Cover Typography
        self.cover_eyebrow = ParagraphStyle(
            'NexaCoverEyebrow',
            fontName=self.FONT_BOLD,
            fontSize=7.5,
            leading=9.5,
            textColor=p.PRIMARY,
        )
        self.cover_title = ParagraphStyle(
            'NexaCoverTitle',
            fontName=self.FONT_BOLD,
            fontSize=26,
            leading=30,
            textColor=p.DARK,
        )
        self.cover_subtitle = ParagraphStyle(
            'NexaCoverSubtitle',
            fontName=self.FONT_REG,
            fontSize=13,
            leading=16,
            textColor=p.PRIMARY,
        )
        self.cover_subdesc = ParagraphStyle(
            'NexaCoverSubdesc',
            fontName=self.FONT_REG,
            fontSize=8.8,
            leading=12,
            textColor=HexColor("#475569"),
        )

        # Section Headers
        self.sec_eyebrow = ParagraphStyle(
            'NexaSecEyebrow',
            fontName=self.FONT_BOLD,
            fontSize=7.5,
            leading=9.5,
            textColor=p.PRIMARY,
        )
        self.sec_title = ParagraphStyle(
            'NexaSecTitle',
            fontName=self.FONT_BOLD,
            fontSize=15,
            leading=18,
            textColor=p.DARK,
        )

        # Body & Text
        self.body = ParagraphStyle(
            'NexaBody',
            fontName=self.FONT_REG,
            fontSize=8.5,
            leading=12,
            textColor=p.BODY_TEXT,
        )
        self.body_bold = ParagraphStyle(
            'NexaBodyBold',
            fontName=self.FONT_BOLD,
            fontSize=8.5,
            leading=12,
            textColor=p.DARK,
        )
        self.body_right = ParagraphStyle(
            'NexaBodyRight',
            fontName=self.FONT_REG,
            fontSize=8.5,
            leading=12,
            alignment=TA_RIGHT,
            textColor=p.BODY_TEXT,
        )
        self.body_bold_right = ParagraphStyle(
            'NexaBodyBoldRight',
            fontName=self.FONT_BOLD,
            fontSize=8.5,
            leading=12,
            alignment=TA_RIGHT,
            textColor=p.DARK,
        )
        self.body_center = ParagraphStyle(
            'NexaBodyCenter',
            fontName=self.FONT_REG,
            fontSize=8.5,
            leading=12,
            alignment=TA_CENTER,
            textColor=p.BODY_TEXT,
        )
        self.muted = ParagraphStyle(
            'NexaMuted',
            fontName=self.FONT_REG,
            fontSize=7.5,
            leading=10,
            textColor=p.MUTED,
        )
        self.muted_center = ParagraphStyle(
            'NexaMutedCenter',
            fontName=self.FONT_REG,
            fontSize=7.5,
            leading=10,
            alignment=TA_CENTER,
            textColor=p.MUTED,
        )
        self.grand_total_label = ParagraphStyle(
            'NexaGrandTotalLabel',
            fontName=self.FONT_BOLD,
            fontSize=10,
            leading=13,
            textColor=p.PRIMARY_DARK,
        )
        self.grand_total_val = ParagraphStyle(
            'NexaGrandTotalVal',
            fontName=self.FONT_BOLD,
            fontSize=12,
            leading=15,
            alignment=TA_RIGHT,
            textColor=p.PRIMARY_DARK,
        )


# =============================================================================
# 3. IMAGE & SCHEMATIC HELPER (MULTI-IMAGE & PRODUCT SHOWCASE)
# =============================================================================
class NexaImageHelper:
    """Safely resolves image paths, creates ReportLab Image flowables with aspect ratios."""

    @staticmethod
    def resolve_image_path(path_str: Optional[str]) -> Optional[Path]:
        if not path_str:
            return None
        raw = str(path_str).strip()
        if not raw or raw.lower() in ("none", "null", "false"):
            return None

        # Clean Windows / URI prefixes
        cleaned = raw.replace("file:///", "").replace("file://", "").replace("%20", " ")
        p = Path(cleaned)
        if p.exists() and p.is_file():
            return p

        # Check relative to backend and repo root
        try:
            repo_root = Path(__file__).resolve().parents[5]
            cand = repo_root / cleaned.lstrip("/\\")
            if cand.exists() and cand.is_file():
                return cand
        except Exception:
            pass
        return None

    @classmethod
    def create_image_flowable(cls, path_ref: Optional[str], max_w: float, max_h: float) -> Optional[RLImage]:
        resolved = cls.resolve_image_path(path_ref)
        if not resolved:
            return None
        try:
            from PIL import Image as PILImage
            with PILImage.open(resolved) as img:
                orig_w, orig_h = img.size

            if orig_w <= 0 or orig_h <= 0:
                return None

            scale = min(max_w / float(orig_w), max_h / float(orig_h))
            final_w = orig_w * scale
            final_h = orig_h * scale
            return RLImage(str(resolved), width=final_w, height=final_h)
        except Exception:
            return None

    @staticmethod
    def create_schematic_badge(title: str, category: str, palette: NexaPalette, w: float, h: float) -> Table:
        initials = "".join([w[0].upper() for w in title.split()[:2]]) or "HD"
        badge_p = Paragraph(f"<font size='14' color='#0284C7'><b>[{initials}]</b></font>", ParagraphStyle('BInit', alignment=TA_CENTER, fontName="Helvetica-Bold"))
        sub_p = Paragraph(f"<font size='6.5' color='#64748B'>{html.escape(category)}</font>", ParagraphStyle('BSub', alignment=TA_CENTER, fontName="Helvetica"))
        tab = Table([[badge_p], [sub_p]], colWidths=[w], rowHeights=[h * 0.65, h * 0.35])
        tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), HexColor("#F0F9FF")),
            ('BOX', (0, 0), (-1, -1), 0.5, HexColor("#BAE6FD")),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))
        return tab


# =============================================================================
# 4. COVER BACKGROUND RENDERER (ON FIRST PAGE CALLBACK)
# =============================================================================
def draw_nexa_cover_background(canvas: rl_canvas.Canvas, doc: Any):
    """
    Renders onFirstPage:
    1. Header backdrop band with concentric ripples & micro-dots (100% Brand Palette)
    2. Floating Frosted Glass Card with elevation drop-shadow and vertical brand indicator
    3. Harmonious copper/gold carrier waves sweeping down the right margin into the footer
    """
    canvas.saveState()
    pw, ph = doc.pagesize if hasattr(doc, 'pagesize') else A4
    masthead_h = 46 * mm
    masthead_y = ph - masthead_h

    # 1. INTEGRATED ARCHITECTURAL MASTHEAD BACKDROP (NO CLUMSY BUBBLE CARD!)
    # Soft luminous executive champagne gradient wash across top band
    canvas.setFillColor(HexColor("#FFFBF7"))
    canvas.rect(0, masthead_y, pw, masthead_h, fill=1, stroke=0)

    # Radiant champagne & amber aura flowing from top-left behind logo
    canvas.setFillColor(HexColor("#FFF7ED"))
    p_glow = canvas.beginPath()
    p_glow.moveTo(0, ph)
    p_glow.lineTo(pw * 0.70, ph)
    p_glow.lineTo(pw * 0.45, masthead_y)
    p_glow.lineTo(0, masthead_y)
    p_glow.close()
    canvas.drawPath(p_glow, fill=1, stroke=0)

    # Soft golden warmth secondary wash
    canvas.setFillColor(HexColor("#FEF3C7"), alpha=0.30)
    p_glow2 = canvas.beginPath()
    p_glow2.moveTo(0, ph)
    p_glow2.lineTo(pw * 0.42, ph)
    p_glow2.lineTo(pw * 0.20, masthead_y)
    p_glow2.lineTo(0, masthead_y)
    p_glow2.close()
    canvas.drawPath(p_glow2, fill=1, stroke=0)

    # Delicate Concentric Frequency Halo Radiating from Logo Center (100% Brand Colors)
    logo_cx = 27 * mm
    logo_cy = ph - 22 * mm

    for radius, alpha in [
        (15 * mm, 0.20),
        (25 * mm, 0.15),
        (37 * mm, 0.11),
        (50 * mm, 0.08),
        (66 * mm, 0.05),
        (84 * mm, 0.03)
    ]:
        canvas.setStrokeColor(HexColor("#E4430D"), alpha=alpha)
        canvas.setLineWidth(0.65)
        canvas.circle(logo_cx, logo_cy, radius, fill=0, stroke=1)

    for radius, alpha in [
        (20 * mm, 0.13),
        (31 * mm, 0.09),
        (43 * mm, 0.06),
        (58 * mm, 0.04)
    ]:
        canvas.setStrokeColor(HexColor("#F59E0B"), alpha=alpha)
        canvas.setLineWidth(0.50)
        canvas.circle(logo_cx, logo_cy, radius, fill=0, stroke=1)

    # Micro-dot coordinate matrix across header band (subtle architectural grid)
    canvas.setFillColor(HexColor("#94A3B8"), alpha=0.20)
    step = 7 * mm
    for dot_x in range(int(14 * mm), int(pw - 14 * mm), int(step)):
        for dot_y in range(int(masthead_y + 4 * mm), int(ph - 4 * mm), int(step)):
            canvas.circle(dot_x, dot_y, 0.45, fill=1, stroke=0)

    # Architectural Masthead Dividing Hairline (delicate dual-tone baseline)
    canvas.setStrokeColor(HexColor("#FED7AA"))
    canvas.setLineWidth(0.75)
    canvas.line(15 * mm, masthead_y, pw - 15 * mm, masthead_y)

    # Brand orange anchor pip on masthead divider line (under logo)
    canvas.setStrokeColor(HexColor("#E4430D"))
    canvas.setLineWidth(2.2)
    canvas.line(15 * mm, masthead_y, 48 * mm, masthead_y)

    # 2. HARMONIOUS TELECOM CARRIER WAVES (FLOWING DOWN RIGHT MARGIN)
    num_lines = 32
    for i in range(num_lines):
        ratio = i / float(num_lines)
        line_color = HexColor("#E4430D") if ratio > 0.55 else HexColor("#F59E0B")
        alpha = 0.04 + math.sin(ratio * math.pi) * 0.10
        canvas.setStrokeColor(line_color, alpha=alpha)
        canvas.setLineWidth(0.60)

        p = canvas.beginPath()
        start_x = pw * 0.70 + ratio * 80
        start_y = masthead_y - 2 * mm  # clean origin below masthead divider
        p.moveTo(start_x, start_y)

        cp1_x = pw * 0.90 + math.sin(ratio * 2.8) * 35
        cp1_y = ph * 0.58

        cp2_x = pw * 0.58 + math.cos(ratio * 2.4) * 45
        cp2_y = ph * 0.30

        end_x = pw * 0.92 + math.sin(ratio * 2.5) * 30
        end_y = -30

        p.curveTo(cp1_x, cp1_y, cp2_x, cp2_y, end_x, end_y)
        canvas.drawPath(p, fill=0, stroke=1)

    canvas.restoreState()


# =============================================================================
# 5. DYNAMIC NUMBERED CANVAS CLASS (TWO-PASS PAGE NUMBERING & DECORATIONS)
# =============================================================================
class NexaNumberedCanvas(rl_canvas.Canvas):
    """
    Two-pass canvas for dynamic total page count resolution ('Page 1 of N')
    and Apple-grade architectural backdrop decorations.
    """

    def __init__(self, *args, **kwargs):
        self.ref_no = kwargs.pop("ref_no", "DRAFT")
        self.company_name = kwargs.pop("company_name", "Nexa Enterprise")
        self.b_text = kwargs.pop("b_text", "")
        self.b_color = kwargs.pop("b_color", "#EA580C")
        self.b_font = kwargs.pop("b_font", "Helvetica-Bold")
        self.b_size = kwargs.pop("b_size", 7.5)
        super().__init__(*args, **kwargs)
        self._saved_page_states: List[Dict[str, Any]] = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_page_decorations(total_pages)
            super().showPage()
        super().save()

    def _draw_page_decorations(self, total_pages: int):
        self.saveState()
        page_w, page_h = self._pagesize

        # ── PAGE 1 (EXECUTIVE MASTER COVER) HIGHLIGHT FOOTER ──
        if self._pageNumber == 1:
            footer_bar_y = 8.5 * mm
            footer_bar_h = 8.5 * mm

            # Glowing divider line above footer with dual-tone pips
            line_y = footer_bar_y + footer_bar_h + 3.0 * mm  # 20.0 mm
            self.setStrokeColor(HexColor("#E2E8F0"))
            self.setLineWidth(0.6)
            self.line(15 * mm, line_y, page_w - 15 * mm, line_y)

            # Left brand orange glow pip (highlighting company/software branding)
            self.setStrokeColor(HexColor("#E4430D"))
            self.setLineWidth(2.2)
            self.line(15 * mm, line_y, 48 * mm, line_y)

            # Right amber glow pip (highlighting page number)
            self.setStrokeColor(HexColor("#F59E0B"))
            self.setLineWidth(2.2)
            self.line(page_w - 40 * mm, line_y, page_w - 15 * mm, line_y)

            # Left Pill Badge: "⚡ Powered by Vyavastha Enterprise"
            pill_l_x = 15 * mm
            pill_l_w = 64 * mm
            pill_h = 7.2 * mm
            pill_y = footer_bar_y + 0.6 * mm

            self.setFillColor(HexColor("#FFF7ED"), alpha=0.95)
            self.setStrokeColor(HexColor("#FED7AA"))
            self.setLineWidth(0.75)
            self.roundRect(pill_l_x, pill_y, pill_l_w, pill_h, radius=3.2 * mm, fill=1, stroke=1)

            # Orange accent indicator dot
            dot_cx = pill_l_x + 3.8 * mm
            dot_cy = pill_y + pill_h / 2.0
            self.setFillColor(HexColor("#E4430D"))
            self.circle(dot_cx, dot_cy, 1.4, fill=1, stroke=0)

            # Badge text
            branding = self.b_text or "Vyavastha Enterprise"
            self.setFont("Helvetica-Bold", 7.5)
            self.setFillColor(HexColor("#475569"))
            self.drawString(pill_l_x + 7.2 * mm, pill_y + 2.3 * mm, "Powered by ")

            tw_pw = self.stringWidth("Powered by ", "Helvetica-Bold", 7.5)
            self.setFont("Helvetica-Bold", 8)
            self.setFillColor(HexColor("#E4430D"))
            self.drawString(pill_l_x + 7.2 * mm + tw_pw, pill_y + 2.3 * mm, branding)

            # Right Pill Badge: "Page 1 of {total_pages}"
            pill_r_w = 28 * mm
            pill_r_x = page_w - 15 * mm - pill_r_w

            self.setFillColor(HexColor("#F8FAFC"), alpha=0.95)
            self.setStrokeColor(HexColor("#E2E8F0"))
            self.setLineWidth(0.75)
            self.roundRect(pill_r_x, pill_y, pill_r_w, pill_h, radius=3.2 * mm, fill=1, stroke=1)

            # Amber accent indicator dot
            dot_r_cx = pill_r_x + 3.8 * mm
            self.setFillColor(HexColor("#F59E0B"))
            self.circle(dot_r_cx, dot_cy, 1.4, fill=1, stroke=0)

            self.setFont("Helvetica-Bold", 7.8)
            self.setFillColor(HexColor("#0F172A"))
            self.drawString(pill_r_x + 6.8 * mm, pill_y + 2.3 * mm, f"Page 1 of {total_pages}")

            # Bottom Triple-Tone Accent Line (Harmonized Brand Gradient)
            bar_h = 3.5 * mm
            self.setFillColor(HexColor("#E4430D"))
            self.rect(0, 0, page_w * 0.50, bar_h, fill=1, stroke=0)
            self.setFillColor(HexColor("#F97316"))
            self.rect(page_w * 0.50, 0, page_w * 0.28, bar_h, fill=1, stroke=0)
            self.setFillColor(HexColor("#F59E0B"))
            self.rect(page_w * 0.78, 0, page_w * 0.22, bar_h, fill=1, stroke=0)

            self.restoreState()
            return

        # ── RUNNING HEADER (PAGES 2+) ──
        margin = 15 * mm
        header_y = page_h - 11.5 * mm
        self.setFont("Helvetica-Bold", 7)
        self.setFillColor(HexColor("#0284C7"))
        self.rect(margin, header_y - 0.5 * mm, 2.5 * mm, 2.5 * mm, fill=True, stroke=False)
        self.drawString(margin + 4 * mm, header_y, f"{self.company_name.upper()} • COMMERCIAL SPECIFICATIONS")

        self.setFont("Helvetica-Bold", 7)
        self.setFillColor(HexColor("#0F172A"))
        self.drawRightString(page_w - margin, header_y, f"REF: #{self.ref_no}")

        self.setStrokeColor(HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(margin, header_y - 2.5 * mm, page_w - margin, header_y - 2.5 * mm)

        # ── RUNNING FOOTER (PAGES 2+) ──
        footer_y = 11 * mm
        self.setStrokeColor(HexColor("#E2E8F0"))
        self.setLineWidth(0.5)
        self.line(margin, footer_y + 3 * mm, page_w - margin, footer_y + 3 * mm)

        self.setFont("Helvetica", 7)
        self.setFillColor(HexColor("#64748B"))
        self.drawString(margin, footer_y - 1 * mm, f"{self.company_name} • Verified Corporate Document")

        if self.b_text:
            self.setFont(self.b_font, self.b_size)
            try:
                b_hex = HexColor(self.b_color) if str(self.b_color).startswith("#") else HexColor(f"#{self.b_color}")
            except Exception:
                b_hex = HexColor("#7C3AED")
            self.setFillColor(b_hex)
            self.drawCentredString(page_w / 2.0, footer_y - 1 * mm, self.b_text)

        self.setFont("Helvetica-Bold", 7.5)
        self.setFillColor(HexColor("#0F172A"))
        self.drawRightString(page_w - margin, footer_y - 1 * mm, f"Page {self._pageNumber} of {total_pages}")

        self.restoreState()


# =============================================================================
# 6. MODULAR SECTION BUILDER CLASS (EXECUTIVE MASTER COVER & BLOCKS)
# =============================================================================
class NexaSectionBuilder:
    """
    Constructs high-craft, full-page sections for the Nexa Corporate Proposal Booklet.
    """

    def __init__(self, context: Dict[str, Any], palette: NexaPalette, styles: NexaStyleRegistry, usable_width: float):
        self.ctx = context
        self.palette = palette
        self.styles = styles
        self.w = usable_width

    # ── Formatting Helpers ──
    @staticmethod
    def escape(val: Any) -> str:
        return html.escape(str(val or "")).replace("₹", "Rs. ")

    @staticmethod
    def format_html(text: str) -> str:
        esc = html.escape(str(text or "")).replace("₹", "Rs. ")
        esc = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', esc)
        esc = re.sub(r'&lt;(b|i|u|strong|br\s*/?)&gt;', r'<\1>', esc, flags=re.IGNORECASE)
        esc = re.sub(r'&lt;/(b|i|u|strong)&gt;', r'</\1>', esc, flags=re.IGNORECASE)
        esc = re.sub(r'<strong[^>]*>', '<b>', esc, flags=re.IGNORECASE)
        esc = re.sub(r'</strong>', '</b>', esc, flags=re.IGNORECASE)
        return esc.replace("\n", "<br/>")

    @staticmethod
    def format_date(raw_date: Any) -> str:
        try:
            return datetime.strptime(str(raw_date), "%Y-%m-%d").strftime("%d %b %Y")
        except Exception:
            return str(raw_date) if raw_date else ""

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 01: FULL-PAGE EXECUTIVE COVER DOSSIER
    # ═════════════════════════════════════════════════════════════════════════
    def build_cover_page(self) -> List[Flowable]:
        elements: List[Flowable] = []

        # 1. HEADER: BRAND LOGO + OPEN AIRY ARCHITECTURAL MASTHEAD (100% Brand Palette)
        company_name = str(self.ctx.get("company_name") or "Jogi Communications")
        logo_path = self.ctx.get("company_logo_path") or ""

        if not logo_path or not NexaImageHelper.resolve_image_path(logo_path):
            repo_root = Path(__file__).resolve().parents[5]
            for fallback_candidate in [
                repo_root / "backend" / "assets" / "logo.png",
                repo_root / "frontend" / "public" / "logo.png",
                repo_root / "backend" / "uploads" / "logo.png",
            ]:
                if fallback_candidate.exists():
                    logo_path = str(fallback_candidate)
                    break

        logo_flowable = NexaImageHelper.create_image_flowable(logo_path, max_w=23 * mm, max_h=23 * mm)
        if not logo_flowable:
            logo_flowable = NexaImageHelper.create_schematic_badge("JC", "CORP", self.palette, w=23 * mm, h=23 * mm)

        stat_card_w = 52 * mm
        left_w = self.w - stat_card_w
        text_w = left_w - 26 * mm

        # Company address resolution
        addr_parts = [self.ctx.get("company_address")]
        if self.ctx.get("company_city"):
            addr_parts.append(self.ctx.get("company_city"))
        if self.ctx.get("company_state"):
            addr_parts.append(self.ctx.get("company_state"))
        if self.ctx.get("company_pincode"):
            addr_parts.append(str(self.ctx.get("company_pincode")))
        comp_addr_str = ", ".join([str(p).strip() for p in addr_parts if p]) or "75XG, Rishi Nagar, Haibowal, Ludhiana, Punjab - 141001"

        domain_desc = str(self.ctx.get("company_domain_desc") or self.ctx.get("company_trade_name") or "ENTERPRISE TELECOM · OPTICAL BACKBONE · SURVEILLANCE INFRASTRUCTURE")

        p_title = Paragraph(
            f"<font size='21' color='#0F172A'><b>{self.escape(company_name).upper()}</b></font>",
            ParagraphStyle("CoverHTitle", fontName=self.styles.FONT_BOLD, leading=23)
        )
        p_desc = Paragraph(
            f"<font size='7.2' color='#E4430D'><b>{self.escape(domain_desc)}</b></font>",
            ParagraphStyle("CoverHDesc", fontName=self.styles.FONT_BOLD, leading=9.5)
        )
        p_addr = Paragraph(
            f"<font size='7.5' color='#475569'>{self.escape(comp_addr_str)}</font>",
            ParagraphStyle("CoverHAddr", fontName=self.styles.FONT_REG, leading=10.0)
        )

        left_sub_tab = Table([[p_title], [p_desc], [p_addr]], colWidths=[text_w])
        left_sub_tab.setStyle(TableStyle([
            ('LEFTPADDING', (0, 0), (-1, -1), 2 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0.4 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0.4 * mm),
        ]))

        logo_left_tab = Table([[logo_flowable, left_sub_tab]], colWidths=[26 * mm, text_w])
        logo_left_tab.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        # Right Content: GSTIN Badge, PAN, Phone, Email
        comp_gst = str(self.ctx.get("company_gst") or self.ctx.get("company_gstin") or "03BWEPK7105B1Z7")
        comp_pan = str(self.ctx.get("company_pan") or "BWEPK7105B")
        comp_state_code = str(self.ctx.get("company_state_code") or "03 (PB)")
        comp_phone = str(self.ctx.get("company_mobile") or self.ctx.get("company_phone") or "+91 98884 47942")
        comp_email = str(self.ctx.get("company_email") or "jogicommunications@gmail.com")

        p_gst = Paragraph(
            f"<font size='6.8' color='#64748B'><b>GSTIN / TAX IDENTITY</b></font><br/>"
            f"<font size='9.2' color='#E4430D'><b>{self.escape(comp_gst)}</b></font>",
            ParagraphStyle("CoverHGst", fontName=self.styles.FONT_BOLD, alignment=TA_RIGHT, leading=10.5)
        )
        p_pan = Paragraph(
            f"<font size='7.0' color='#64748B'>PAN: </font><font size='7.2' color='#0F172A'><b>{self.escape(comp_pan)}</b></font>  ·  <font size='7.0' color='#64748B'>State: </font><font size='7.2' color='#0F172A'><b>{self.escape(comp_state_code)}</b></font>",
            ParagraphStyle("CoverHPan", fontName=self.styles.FONT_REG, alignment=TA_RIGHT, leading=9.0)
        )
        p_contact = Paragraph(
            f"<font size='7.0' color='#64748B'>Phone: </font><font size='7.4' color='#0F172A'><b>{self.escape(comp_phone)}</b></font><br/>"
            f"<font size='7.0' color='#64748B'>Email: </font><font size='7.4' color='#E4430D'><b>{self.escape(comp_email)}</b></font>",
            ParagraphStyle("CoverHContact", fontName=self.styles.FONT_REG, alignment=TA_RIGHT, leading=9.5)
        )

        right_sub_tab = Table([[p_gst], [p_pan], [p_contact]], colWidths=[stat_card_w])
        right_sub_tab.setStyle(TableStyle([
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0.4 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0.4 * mm),
        ]))

        header_tab = Table([[logo_left_tab, right_sub_tab]], colWidths=[left_w, stat_card_w])
        header_tab.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 1 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1 * mm),
        ]))
        elements.append(header_tab)

        # 4-5 BLANK LINES BREATHING SPACE AFTER MASTHEAD (33 mm)
        elements.append(Spacer(1, 33 * mm))

        # 2. EYEBROW BADGE & HERO PROPOSAL TITLE
        eyebrow = Paragraph(
            "<font size='7.5' color='#E4430D'><b>● OFFICIAL TECHNO-COMMERCIAL PROPOSAL DOSSIER</b></font>",
            ParagraphStyle("CoverEyebrow", fontName=self.styles.FONT_BOLD, leading=9.5)
        )
        elements.append(eyebrow)
        elements.append(Spacer(1, 4 * mm))

        title_p = Paragraph(
            "<font size='26' color='#0F172A'><b>Techno-Commercial Proposal</b></font>",
            ParagraphStyle("CoverHeroTitle", fontName=self.styles.FONT_BOLD, leading=30)
        )
        elements.append(title_p)
        elements.append(Spacer(1, 4 * mm))

        # 3. SUBTITLE: CCTV / SURVEILLANCE & ARCHITECTURE
        subject = str(self.ctx.get("subject") or "CCTV / Surveillance & VIDS Architecture")
        subject_desc = str(self.ctx.get("subject_desc") or self.ctx.get("project_name") or f"{subject} · Turnkey Optical Transmission Backbone & Central Server VIDS Architecture")
        subtitle_p = Paragraph(
            f"<font size='13' color='#E4430D'><b>{self.escape(subject)}</b></font><br/>"
            f"<font size='9.0' color='#475569'>{self.escape(subject_desc)}</font>",
            ParagraphStyle("CoverSubtitle", fontName=self.styles.FONT_REG, leading=15.0)
        )
        elements.append(subtitle_p)

        # Generous breathing space before Client Credentials (26 mm) - SCOPE BOX ELIMINATED!
        elements.append(Spacer(1, 26 * mm))

        # 4. CLIENT CREDENTIALS & PROPOSAL SPECIFICATIONS (Side-by-side)
        col_w = (self.w - 7 * mm) / 2.0

        client_name = str(self.ctx.get("client_name") or "Himachal Pradesh Infrastructure Corp.")
        client_contact = str(self.ctx.get("client_contact_person") or "Chief Engineer (Project Execution & Tenders)")
        client_addr = str(self.ctx.get("client_address") or "Tunnel Site Office, Solan - Shimla Highway, HP 171001")
        client_state = str(self.ctx.get("client_state_name") or self.ctx.get("client_state") or "HP (02)")
        client_gst = str(self.ctx.get("client_gst_no") or self.ctx.get("client_gst") or "02AAACH9876P1Z3")

        c_client = (
            f"<font size='7.8' color='#E4430D'><b>■ CLIENT CREDENTIALS (TO)</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>CLIENT ORGANIZATION</b></font><br/>"
            f"<font size='9.5' color='#0F172A'><b>{self.escape(client_name)}</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>ATTENTION / CONTACT PERSON</b></font><br/>"
            f"<font size='8.5' color='#334155'>{self.escape(client_contact)}</font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>PROJECT SITE ADDRESS</b></font><br/>"
            f"<font size='8.0' color='#475569'>{self.escape(client_addr)}</font><br/><br/>"
            f"<font size='7.5' color='#64748B'>STATE JURISDICTION: <font color='#0F172A'><b>{self.escape(client_state)}</b></font>   ·   GSTIN: <font color='#0F172A'><b>{self.escape(client_gst)}</b></font></font>"
        )
        p_client_box = Paragraph(c_client, ParagraphStyle("CoverClientBox", fontName=self.styles.FONT_REG, leading=13.8))

        ref_no = str(self.ctx.get("ref_no") or "JC-CCTV-2026-001")
        revision = str(self.ctx.get("revision") or "REV-02 (FINAL EXECUTIVE RELEASE)")
        date_str = self.format_date(self.ctx.get("date") or datetime.now().strftime("%Y-%m-%d"))
        valid_str = self.format_date(self.ctx.get("valid_until")) or "30 Days from Issue"
        prepared_by = f"{company_name} · Enterprise Systems"

        c_ref = (
            f"<font size='7.8' color='#0F172A'><b>■ PROPOSAL SPECIFICATIONS</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>REFERENCE NO:</b></font> <font size='9.2' color='#0F172A'><b>#{self.escape(ref_no)}</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>REVISION:</b></font> <font size='8.5' color='#334155'>{self.escape(revision)}</font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>QUOTATION DATE:</b></font> <font size='8.5' color='#0F172A'><b>{date_str}</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>VALIDITY PERIOD:</b></font> <font size='8.5' color='#0F172A'><b>{valid_str}</b></font><br/><br/>"
            f"<font size='7.0' color='#64748B'><b>PREPARED BY:</b></font> <font size='8.5' color='#0F172A'><b>{self.escape(prepared_by)}</b></font>"
        )
        p_ref_box = Paragraph(c_ref, ParagraphStyle("CoverRefBox", fontName=self.styles.FONT_REG, leading=13.8))

        details_tab = Table([[p_client_box, p_ref_box]], colWidths=[col_w, col_w])
        details_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, 0), HexColor("#FBFBFC")),
            ('BACKGROUND', (1, 0), (1, 0), HexColor("#FBFBFC")),
            ('BOX', (0, 0), (0, 0), 0.6, HexColor("#E2E8F0")),
            ('BOX', (1, 0), (1, 0), 0.6, HexColor("#E2E8F0")),
            ('LINEBEFORE', (0, 0), (0, 0), 2.5, HexColor("#E4430D")),
            ('LINEBEFORE', (1, 0), (1, 0), 2.5, HexColor("#0F172A")),
            ('TOPPADDING', (0, 0), (-1, -1), 6.0 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6.0 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 5.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 5.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        elements.append(details_tab)
        elements.append(Spacer(1, 14 * mm))

        # 5. ARCHITECTURAL PILLARS & COMPLIANCE FRAMEWORK
        p1 = Paragraph(
            "<font size='6.8' color='#64748B'><b>INFRASTRUCTURE STANDARD</b></font><br/>"
            "<font size='8.2' color='#0F172A'><b>ISO 9001:2015 &amp; NDMA Norms</b></font><br/>"
            "<font size='7.0' color='#475569'>Tunnel Safety &amp; Optical Backbone</font>",
            ParagraphStyle("CoverP1", fontName=self.styles.FONT_REG, leading=11.0)
        )
        p2 = Paragraph(
            "<font size='6.8' color='#64748B'><b>SLA &amp; SUPPORT PROTOCOL</b></font><br/>"
            "<font size='8.2' color='#0F172A'><b>24×7 Mission-Critical SLA</b></font><br/>"
            "<font size='7.0' color='#475569'>&lt;4-Hr MTTR · Certified Engineers</font>",
            ParagraphStyle("CoverP2", fontName=self.styles.FONT_REG, leading=11.0)
        )
        p3 = Paragraph(
            "<font size='6.8' color='#64748B'><b>DOCUMENT CLASSIFICATION</b></font><br/>"
            "<font size='8.2' color='#0F172A'><b>Commercial in Confidence</b></font><br/>"
            "<font size='7.0' color='#475569'>Official Authorized Quotation</font>",
            ParagraphStyle("CoverP3", fontName=self.styles.FONT_REG, leading=11.0)
        )

        pillar_w = self.w / 3.0
        pillars_tab = Table([[p1, p2, p3]], colWidths=[pillar_w, pillar_w, pillar_w])
        pillars_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), HexColor("#F8FAFC")),
            ('BOX', (0, 0), (-1, -1), 0.5, HexColor("#E2E8F0")),
            ('LINEBEFORE', (1, 0), (1, 0), 0.5, HexColor("#E2E8F0")),
            ('LINEBEFORE', (2, 0), (2, 0), 0.5, HexColor("#E2E8F0")),
            ('TOPPADDING', (0, 0), (-1, -1), 4.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4.5 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
        ]))
        elements.append(pillars_tab)
        elements.append(Spacer(1, 12 * mm))

        # 6. EXECUTIVE PROJECT GOVERNANCE & ISSUANCE BAR (Sits precisely 2-3 lines above footer line!)
        gov_left = Paragraph(
            f"<font size='6.8' color='#64748B'><b>OFFICIAL ISSUING ENTITY</b></font><br/>"
            f"<font size='8.0' color='#0F172A'><b>{self.escape(company_name)} · Enterprise Projects &amp; Tenders Division</b></font><br/>"
            f"<font size='6.8' color='#475569'>Registered Office: {self.escape(comp_addr_str)}</font>",
            ParagraphStyle("CoverGovLeft", fontName=self.styles.FONT_REG, leading=10.0)
        )
        gov_right = Paragraph(
            f"<font size='6.8' color='#64748B'><b>TENDER &amp; COMMERCIAL JURISDICTION</b></font><br/>"
            f"<font size='8.0' color='#0F172A'><b>Tender Ref: #{self.escape(ref_no)} · HP State Corridor</b></font><br/>"
            f"<font size='6.8' color='#E4430D'><b>Authorized Engineering &amp; Commercial Release</b></font>",
            ParagraphStyle("CoverGovRight", fontName=self.styles.FONT_REG, alignment=TA_RIGHT, leading=10.0)
        )
        gov_tab = Table([[gov_left, gov_right]], colWidths=[self.w * 0.58, self.w * 0.42])
        gov_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), HexColor("#F8FAFC")),
            ('BOX', (0, 0), (-1, -1), 0.5, HexColor("#E2E8F0")),
            ('LINEBEFORE', (0, 0), (0, 0), 2.5, HexColor("#E4430D")),
            ('TOPPADDING', (0, 0), (-1, -1), 4.0 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4.0 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(gov_tab)

        # Standalone Page 1 boundary
        elements.append(PageBreak())
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 02: SALUTATION & SCOPE OF WORK (CONTINUOUS FLOW)
    # ═════════════════════════════════════════════════════════════════════════
    def build_salutation_scope_block(self) -> List[Flowable]:
        elements: List[Flowable] = []
        salutation = self.ctx.get("salutation")
        introduction = self.ctx.get("introduction")
        show_scope = self.ctx.get("show_scope_of_work", True)
        scope_lines = self.ctx.get("scope_lines") or []

        elements.append(Paragraph("EXECUTIVE OVERVIEW", self.styles.sec_eyebrow))
        elements.append(Spacer(1, 3 * mm))

        if salutation:
            elements.append(Paragraph(f"<b>{self.escape(salutation)}</b>", self.styles.body_bold))
            elements.append(Spacer(1, 2 * mm))

        if introduction:
            elements.append(Paragraph(self.format_html(introduction), self.styles.body))
            elements.append(Spacer(1, 3.5 * mm))

        if show_scope and scope_lines:
            elements.append(Paragraph("<b>SCOPE OF WORK</b>", self.styles.body_bold))
            elements.append(Spacer(1, 2 * mm))
            for i, line in enumerate(scope_lines, 1):
                clean_line = str(line).strip()
                if re.match(r'^\d+[\.\)]\s*', clean_line):
                    prefix = ""
                else:
                    prefix = f"{i}. "
                elements.append(Paragraph(f"{prefix}{self.format_html(clean_line)}", self.styles.body))
                elements.append(Spacer(1, 1 * mm))
            elements.append(Spacer(1, 3 * mm))

        elements.append(Spacer(1, 4 * mm))
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 03: VISUAL PRODUCT SHOWCASE & GALLERY (OPTIONAL)
    # ═════════════════════════════════════════════════════════════════════════
    def build_visual_showcase_page(self) -> List[Flowable]:
        elements: List[Flowable] = []
        elements.append(Paragraph("PRODUCT ARCHITECTURE &amp; VISUAL SPECIFICATIONS", self.styles.sec_eyebrow))
        elements.append(Spacer(1, 2 * mm))
        elements.append(Paragraph("Technical Hardware &amp; Visual Specifications", self.styles.sec_title))
        elements.append(Spacer(1, 2.5 * mm))
        elements.append(Paragraph(
            "Every component included in this proposal is selected for industrial reliability, compliance, "
            "and long-term serviceability. The visual gallery below outlines key items and technical apparatus:",
            self.styles.body
        ))
        elements.append(Spacer(1, 4 * mm))

        items_list = self.ctx.get("boq_items") or []
        showcase_images = self.ctx.get("showcase_images") or []
        gallery_items: List[Dict[str, Any]] = []

        for idx, item in enumerate(items_list):
            img_ref = item.get("image_url") or item.get("photo") or item.get("image_path")
            gallery_items.append({
                "title": item.get("particulars") or item.get("description") or f"Item #{idx+1}",
                "desc": item.get("description") or "Commercial Grade Specification",
                "unit": item.get("unit") or "Nos",
                "qty": item.get("qty") or "1",
                "price": item.get("unit_price") or "—",
                "image_ref": img_ref,
                "category": f"Item #{idx+1}",
            })

        for s_img in showcase_images:
            if isinstance(s_img, dict):
                gallery_items.append({
                    "title": s_img.get("title", "Project Execution Unit"),
                    "desc": s_img.get("description", "Certified Deployment"),
                    "unit": "",
                    "qty": "",
                    "price": "",
                    "image_ref": s_img.get("image_url") or s_img.get("path"),
                    "category": "Showcase Gallery",
                })

        display_items = gallery_items[:6] if len(gallery_items) >= 5 else gallery_items[:4]
        if not display_items:
            display_items = [{
                "title": "Industrial Turnkey Equipment",
                "desc": "Standard Commercial Deployment Apparatus",
                "unit": "Units",
                "qty": "1",
                "price": "",
                "image_ref": self.ctx.get("company_logo_path"),
                "category": "Standard Assembly",
            }]

        col_w = (self.w - 6 * mm) / 2.0
        grid_rows = []
        current_row = []

        for item_data in display_items:
            img_flowable = NexaImageHelper.create_image_flowable(item_data.get("image_ref"), max_w=col_w - 8 * mm, max_h=34 * mm)
            if not img_flowable:
                img_flowable = NexaImageHelper.create_schematic_badge(
                    title=item_data["title"],
                    category=item_data["category"],
                    palette=self.palette,
                    w=col_w - 8 * mm,
                    h=34 * mm
                )

            card_content = [
                Paragraph(f"<font color='#0284C7'><b>{self.escape(item_data['category'])}</b></font>", self.styles.sec_eyebrow),
                Spacer(1, 1.5 * mm),
                Paragraph(f"<b>{self.escape(item_data['title'])}</b>", self.styles.body_bold),
                Spacer(1, 2 * mm),
                img_flowable,
                Spacer(1, 2 * mm),
                Paragraph(self.format_html(item_data['desc'][:110] + ('...' if len(item_data['desc']) > 110 else '')), self.styles.muted),
            ]
            if item_data.get("qty") and item_data.get("price"):
                card_content.extend([
                    Spacer(1, 1.5 * mm),
                    Paragraph(f"<b>Qty:</b> {self.escape(item_data['qty'])} {self.escape(item_data['unit'])} &nbsp;|&nbsp; <b>Rate:</b> {self.escape(item_data['price'])}", self.styles.body_bold),
                ])

            card_tab = Table([[card_content]], colWidths=[col_w])
            card_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), self.palette.LIGHT_BG),
                ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
                ('TOPPADDING', (0, 0), (-1, -1), 3 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 3 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ]))
            current_row.append(card_tab)
            if len(current_row) == 2:
                grid_rows.append(current_row)
                current_row = []

        if current_row:
            current_row.append("")
            grid_rows.append(current_row)

        gallery_table = Table(grid_rows, colWidths=[col_w, col_w])
        gallery_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3 * mm),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ]))
        elements.append(gallery_table)
        elements.append(Spacer(1, 4 * mm))
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 04: COMMERCIAL BOQ TABLE & FINANCIAL SUMMARY
    # ═════════════════════════════════════════════════════════════════════════
    def build_commercial_boq_page(self, show_item_images: bool = False) -> List[Flowable]:
        elements: List[Flowable] = []
        elements.append(Paragraph("COMMERCIAL SPECIFICATIONS", self.styles.sec_eyebrow))
        elements.append(Spacer(1, 1.5 * mm))
        elements.append(Paragraph("Bill of Quantities (BOQ) &amp; Item Particulars", self.styles.sec_title))
        elements.append(Spacer(1, 2 * mm))

        ref_no = str(self.ctx.get("ref_no") or "DRAFT")
        client_name = self.ctx.get("client_name") or "Valued Client"
        boq_info = f"<b>Proposal Ref:</b> #{self.escape(ref_no)} &nbsp;|&nbsp; <b>Client:</b> {self.escape(client_name)} &nbsp;|&nbsp; <b>Currency:</b> INR (Rs.)"
        elements.append(Paragraph(boq_info, self.styles.muted))
        elements.append(Spacer(1, 3 * mm))

        items_list = self.ctx.get("boq_items") or []

        has_any_item_image = show_item_images and any(
            bool(it.get("image_url") or it.get("photo") or it.get("image_path")) for it in items_list
        )

        if has_any_item_image:
            col_sno   = 8 * mm
            col_img   = 18 * mm
            col_qty   = 14 * mm
            col_unit  = 12 * mm
            col_rate  = 22 * mm
            col_total = 25 * mm
            col_part  = self.w - (col_sno + col_img + col_qty + col_unit + col_rate + col_total)

            boq_headers = [
                Paragraph("<b>#</b>", self.styles.body_bold),
                Paragraph("<b>Photo</b>", self.styles.body_bold),
                Paragraph("<b>Item Particulars &amp; Specifications</b>", self.styles.body_bold),
                Paragraph("<b>Unit</b>", self.styles.body_bold_right),
                Paragraph("<b>Qty</b>", self.styles.body_bold_right),
                Paragraph("<b>Rate (Rs.)</b>", self.styles.body_bold_right),
                Paragraph("<b>Total (Rs.)</b>", self.styles.body_bold_right),
            ]
            col_widths = [col_sno, col_img, col_part, col_unit, col_qty, col_rate, col_total]
        else:
            col_sno   = 10 * mm
            col_qty   = 15 * mm
            col_unit  = 14 * mm
            col_rate  = 24 * mm
            col_total = 27 * mm
            col_part  = self.w - (col_sno + col_qty + col_unit + col_rate + col_total)

            boq_headers = [
                Paragraph("<b>#</b>", self.styles.body_bold),
                Paragraph("<b>Item Particulars &amp; Specifications</b>", self.styles.body_bold),
                Paragraph("<b>Unit</b>", self.styles.body_bold_right),
                Paragraph("<b>Qty</b>", self.styles.body_bold_right),
                Paragraph("<b>Rate (Rs.)</b>", self.styles.body_bold_right),
                Paragraph("<b>Total (Rs.)</b>", self.styles.body_bold_right),
            ]
            col_widths = [col_sno, col_part, col_unit, col_qty, col_rate, col_total]

        table_rows = [boq_headers]

        for idx, item in enumerate(items_list):
            s_no = str(item.get("s_no", idx + 1))
            particulars = item.get("particulars") or item.get("description") or f"Item {idx + 1}"
            desc = item.get("description") or ""

            part_content = [Paragraph(f"<b>{self.escape(particulars)}</b>", self.styles.body)]
            if desc and desc.strip() != particulars.strip():
                part_content.append(Spacer(1, 1 * mm))
                part_content.append(Paragraph(f"<font color='#64748B'>{self.format_html(desc)}</font>", self.styles.muted))

            unit_str = str(item.get("unit", "Nos"))
            qty_str = str(item.get("qty", "1"))
            rate_str = str(item.get("unit_price", "0.00")).replace("Rs. ", "")
            tot_str = str(item.get("total_price", "0.00")).replace("Rs. ", "")

            if has_any_item_image:
                img_ref = item.get("image_url") or item.get("photo") or item.get("image_path")
                img_flowable = NexaImageHelper.create_image_flowable(img_ref, max_w=15 * mm, max_h=15 * mm)
                if not img_flowable:
                    img_flowable = Paragraph("<font color='#94a3b8' size='7'>N/A</font>", self.styles.muted_center)

                table_rows.append([
                    Paragraph(s_no, self.styles.body_center),
                    img_flowable,
                    part_content,
                    Paragraph(unit_str, self.styles.body_right),
                    Paragraph(qty_str, self.styles.body_right),
                    Paragraph(rate_str, self.styles.body_right),
                    Paragraph(f"<b>{tot_str}</b>", self.styles.body_bold_right),
                ])
            else:
                table_rows.append([
                    Paragraph(s_no, self.styles.body_center),
                    part_content,
                    Paragraph(unit_str, self.styles.body_right),
                    Paragraph(qty_str, self.styles.body_right),
                    Paragraph(rate_str, self.styles.body_right),
                    Paragraph(f"<b>{tot_str}</b>", self.styles.body_bold_right),
                ])

        boq_table = Table(table_rows, colWidths=col_widths, repeatRows=1)
        boq_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), self.palette.DARK),
            ('TEXTCOLOR', (0, 0), (-1, 0), self.palette.WHITE),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 2.5 * mm),
            ('TOPPADDING', (0, 0), (-1, 0), 2.5 * mm),
            ('LINEBELOW', (0, 0), (-1, 0), 2.0, self.palette.PRIMARY),
            ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [self.palette.WHITE, self.palette.LIGHT_BG]),
            ('TOPPADDING', (0, 1), (-1, -1), 2 * mm),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        elements.append(boq_table)
        elements.append(Spacer(1, 3.5 * mm))

        # Financial Totals Box
        subtotal = self.ctx.get("subtotal") or "Rs. 0.00"
        gst_rate = self.ctx.get("gst_rate") or "18%"
        gst_amt = self.ctx.get("gst_amount") or "Rs. 0.00"
        gross_total = self.ctx.get("gross_total") or "Rs. 0.00"
        words_total = self.ctx.get("amount_in_words") or ""
        tax_type = str(self.ctx.get("tax_type", "IGST")).upper()

        tax_rows = []
        if "CGST" in tax_type or "SGST" in tax_type:
            cgst_amt = self.ctx.get("cgst_amount", "")
            sgst_amt = self.ctx.get("sgst_amount", "")
            try:
                rate_val = float(str(gst_rate).replace("%", "").strip())
                half_rate = rate_val / 2.0
                rate_lbl = f"{int(half_rate) if float(half_rate) == int(float(half_rate)) else half_rate:.1f}%"
            except Exception:
                rate_lbl = "9%"
            tax_rows.append(["", Paragraph(f"CGST ({rate_lbl}):", self.styles.body), Paragraph(f"{self.escape(cgst_amt or gst_amt)}", self.styles.body_right)])
            tax_rows.append(["", Paragraph(f"SGST ({rate_lbl}):", self.styles.body), Paragraph(f"{self.escape(sgst_amt or gst_amt)}", self.styles.body_right)])
        else:
            tax_rows.append(["", Paragraph(f"GST ({self.escape(gst_rate)}):", self.styles.body), Paragraph(f"{self.escape(gst_amt)}", self.styles.body_right)])

        totals_data = [
            [
                Paragraph(f"<b>Amount in Words:</b><br/><i>{self.escape(words_total)}</i>", self.styles.muted),
                Paragraph("Subtotal:", self.styles.body_bold),
                Paragraph(f"{self.escape(subtotal)}", self.styles.body_right)
            ],
            *tax_rows,
            [
                "",
                Paragraph("<b>GRAND TOTAL:</b>", self.styles.grand_total_label),
                Paragraph(f"<b>{self.escape(gross_total)}</b>", self.styles.grand_total_val)
            ],
        ]

        totals_tab = Table(totals_data, colWidths=[self.w * 0.54, self.w * 0.23, self.w * 0.23])
        num_rows = len(totals_data)
        totals_tab.setStyle(TableStyle([
            ('SPAN', (0, 0), (0, num_rows - 1)),
            ('BACKGROUND', (0, 0), (0, num_rows - 1), self.palette.LIGHT_BG),
            ('BACKGROUND', (1, num_rows - 1), (2, num_rows - 1), self.palette.PRIMARY_BG),
            ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('INNERGRID', (1, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3 * mm),
        ]))

        elements.append(KeepTogether([totals_tab]))
        elements.append(Spacer(1, 4 * mm))
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 05: COMMERCIAL TERMS & CONDITIONS
    # ═════════════════════════════════════════════════════════════════════════
    def build_commercial_terms_block(self) -> List[Flowable]:
        elements: List[Flowable] = []
        terms_text = self.ctx.get("terms_conditions")
        valid_until = self.ctx.get("valid_until")

        if not terms_text:
            return []

        elements.append(Paragraph("COMMERCIAL TERMS &amp; CONDITIONS", self.styles.sec_eyebrow))
        elements.append(Spacer(1, 2 * mm))

        term_lines = [line.strip() for line in str(terms_text).split('\n') if line.strip()]
        term_content = []
        for line in term_lines:
            term_content.append(Paragraph(self.format_html(line), self.styles.body))
            term_content.append(Spacer(1, 1.2 * mm))

        if valid_until:
            term_content.append(Spacer(1, 1.5 * mm))
            term_content.append(Paragraph(f"<b>Validity Notice:</b> This quotation is valid until {self.format_date(valid_until)}", self.styles.muted))

        terms_tab = Table([[term_content]], colWidths=[self.w])
        terms_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), self.palette.LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('TOPPADDING', (0, 0), (-1, -1), 3 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
        ]))

        elements.append(terms_tab)
        elements.append(Spacer(1, 4 * mm))
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 06: BANK REMITTANCE DETAILS
    # ═════════════════════════════════════════════════════════════════════════
    def build_bank_remittance_block(self) -> List[Flowable]:
        elements: List[Flowable] = []
        show_bank = self.ctx.get("show_bank_details", True)
        b_name = self.ctx.get("bank_name")

        if not show_bank or not b_name:
            return []

        b_ac = self.ctx.get("bank_account_no") or ""
        b_ifsc = self.ctx.get("bank_ifsc") or ""
        b_branch = self.ctx.get("bank_branch") or ""
        company_name = self.ctx.get("company_name") or ""

        elements.append(Paragraph("BANK REMITTANCE DETAILS", self.styles.sec_eyebrow))
        elements.append(Spacer(1, 2 * mm))

        bank_data = [
            [
                Paragraph("<b>Account Name:</b>", self.styles.body),
                Paragraph(f"{self.escape(company_name)}", self.styles.body),
                Paragraph("<b>Bank:</b>", self.styles.body),
                Paragraph(f"{self.escape(b_name)}", self.styles.body),
            ],
            [
                Paragraph("<b>Account Number:</b>", self.styles.body),
                Paragraph(f"<b>{self.escape(b_ac)}</b>", self.styles.body_bold),
                Paragraph("<b>IFSC Code:</b>", self.styles.body),
                Paragraph(f"<b>{self.escape(b_ifsc)}</b> ({self.escape(b_branch)})", self.styles.body_bold),
            ]
        ]
        bank_tab = Table(bank_data, colWidths=[30 * mm, 50 * mm, 25 * mm, self.w - 105 * mm])
        bank_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), self.palette.LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
        ]))
        elements.append(bank_tab)
        elements.append(Spacer(1, 4 * mm))
        return elements

    # ═════════════════════════════════════════════════════════════════════════
    # SECTION 07: DUAL SIGN-OFF & CORPORATE COMMITMENT
    # ═════════════════════════════════════════════════════════════════════════
    def build_signoff_block(self) -> List[Flowable]:
        elements: List[Flowable] = []
        company_name = str(self.ctx.get("company_name") or "Nexa Enterprise")
        client_name = str(self.ctx.get("client_name") or "Valued Client")
        sign_path = self.ctx.get("company_signature_path") or ""
        sign_img = NexaImageHelper.create_image_flowable(sign_path, max_w=45 * mm, max_h=14 * mm)

        sign_left = [
            Paragraph(f"<b>For {self.escape(company_name)}</b>", self.styles.body_bold),
            Spacer(1, 2 * mm),
            sign_img if sign_img else Spacer(1, 12 * mm),
            Paragraph("___________________________________", self.styles.muted),
            Paragraph("<b>Authorized Signatory</b>", self.styles.body),
            Paragraph("Corporate Directorate / Engineering Release", self.styles.muted),
        ]
        sign_right = [
            Paragraph("<b>Client Acceptance &amp; Confirmation</b>", self.styles.body_bold),
            Spacer(1, 14 * mm),
            Paragraph("___________________________________", self.styles.muted),
            Paragraph(f"<b>Authorized Signatory: {self.escape(client_name)}</b>", self.styles.body),
            Paragraph("Signature, Name &amp; Company Stamp", self.styles.muted),
        ]

        sign_tab = Table([[sign_left, sign_right]], colWidths=[self.w * 0.5, self.w * 0.5])
        sign_tab.setStyle(TableStyle([
            ('BOX', (0, 0), (-1, -1), 0.5, self.palette.CARD_BORDER),
            ('BACKGROUND', (0, 0), (-1, -1), self.palette.LIGHT_BG),
            ('TOPPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 5 * mm),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, self.palette.CARD_BORDER),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        elements.append(sign_tab)
        return elements


# =============================================================================
# 7. DOCUMENT ENGINE ORCHESTRATOR CLASS
# =============================================================================
class NexaDocumentEngine:
    """
    Main orchestrator class for the Nexa Multi-Page Corporate Quotation Booklet.
    Coordinates palette customization, style initialization, output directory resolution,
    and document compilation using NexaNumberedCanvas and draw_nexa_cover_background.
    """

    def __init__(self, context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None):
        self.context = context
        self.template_config = template_config or {}
        self.margin = 15 * mm  # Exact 15mm margin matching approved master cover
        self.usable_width = A4[0] - (2 * self.margin)

        # Initialize subsystems
        primary_hex = self.template_config.get("primary_color") or self.context.get("primary_color") or "#0284C7"
        accent_hex = self.template_config.get("accent_color") or self.context.get("accent_color") or "#EA580C"
        self.palette = NexaPalette(primary_hex=primary_hex, accent_hex=accent_hex)
        self.styles = NexaStyleRegistry(palette=self.palette)
        self.builder = NexaSectionBuilder(
            context=self.context,
            palette=self.palette,
            styles=self.styles,
            usable_width=self.usable_width,
        )

    def resolve_output_path(self) -> Path:
        """Resolves target PDF path inside the enterprise storage/output directory tree."""
        custom_out = self.template_config.get("output_path")
        if custom_out:
            p = Path(str(custom_out)).resolve()
            p.parent.mkdir(parents=True, exist_ok=True)
            return p
        from core.storage import resolve_company_output_file
        company_name = str(self.context.get("company_name") or "Enterprise")
        safe_client = re.sub(r"\s+", "_", re.sub(r"[^\w\s]", "", str(self.context.get("client_name", "Client")))).strip() or "Client"
        ref_no = str(self.context.get("ref_no") or "DRAFT")
        safe_ref = re.sub(r'[<>:"/\\|?*]', '', ref_no).strip() or "Ref"
        safe_ref_suffix = safe_ref[-4:] if len(safe_ref) >= 4 else safe_ref
        filename = f"{safe_client}_{safe_ref_suffix}_nexa.pdf"
        return resolve_company_output_file(company_name, "Quotations", filename)

    def assemble_story(self) -> List[Flowable]:
        """Assembles all publication sections into an ordered ReportLab story."""
        story: List[Flowable] = []

        # 1. Executive Master Cover Dossier (Full Page 1 with PageBreak)
        story.extend(self.builder.build_cover_page())

        # 2. Executive Overview: Salutation + Introduction + Scope (Continuous)
        story.extend(self.builder.build_salutation_scope_block())

        # 3. Multi-Image Visual Product Showcase (Only if images/items available)
        show_images_opt = self.template_config.get("show_images", self.context.get("show_images", None))
        has_uploaded_images = bool(
            self.context.get("showcase_images") or
            any(bool(it.get("image_url") or it.get("photo") or it.get("image_path")) for it in (self.context.get("boq_items") or []))
        )
        has_any_items = bool(self.context.get("boq_items")) or bool(self.context.get("showcase_images"))

        if show_images_opt is False:
            should_show_gallery = False
        elif show_images_opt is True:
            should_show_gallery = has_any_items
        else:
            should_show_gallery = has_uploaded_images

        if should_show_gallery:
            story.extend(self.builder.build_visual_showcase_page())
            story.append(PageBreak())

        # 4. Commercial Specifications & BOQ Table
        show_boq_thumbnails = (show_images_opt is not False) and has_uploaded_images
        story.extend(self.builder.build_commercial_boq_page(show_item_images=show_boq_thumbnails))

        # 5. Commercial Terms (Continuous)
        terms_block = self.builder.build_commercial_terms_block()
        if terms_block:
            story.append(KeepTogether(terms_block))

        # 6. Bank Remittance (Continuous)
        bank_block = self.builder.build_bank_remittance_block()
        if bank_block:
            story.append(KeepTogether(bank_block))

        # 7. Dual Signature Sign-off Block (Continuous)
        signoff_block = self.builder.build_signoff_block()
        if signoff_block:
            story.append(KeepTogether(signoff_block))

        return story

    def build(self) -> Path:
        """Executes the document compilation process and writes the output file."""
        pdf_path = self.resolve_output_path()
        ref_no = str(self.context.get("ref_no") or "DRAFT")
        company_name = str(self.context.get("company_name") or "Nexa Enterprise")

        doc = SimpleDocTemplate(
            str(pdf_path),
            pagesize=A4,
            leftMargin=self.margin,
            rightMargin=self.margin,
            topMargin=12.0 * mm,
            bottomMargin=20 * mm,
            title=f"Quotation {ref_no} — Nexa Corporate Proposal",
            author=company_name,
        )
        doc.pageCompression = 1

        story = self.assemble_story()

        def canvas_maker(*args, **kwargs):
            kwargs["ref_no"] = ref_no
            kwargs["company_name"] = company_name
            kwargs["b_text"] = self.context.get("b_text", "")
            kwargs["b_color"] = self.context.get("b_color", "#7C3AED")
            kwargs["b_font"] = self.context.get("b_font", "Helvetica-Bold")
            kwargs["b_size"] = self.context.get("b_size", 7.5)
            return NexaNumberedCanvas(*args, **kwargs)

        doc.build(story, canvasmaker=canvas_maker, onFirstPage=draw_nexa_cover_background)

        if not self.template_config.get("output_path"):
            try:
                from core.storage import mirror_to_root_output
                mirror_to_root_output(pdf_path, company_name, "Quotations")
            except Exception:
                pass

        return pdf_path


# =============================================================================
# 8. PUBLIC ROUTER ENTRY POINT FUNCTION
# =============================================================================
def generate_pdf(context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None) -> Path:
    """
    Standard entry point for the quotation engine router.
    Instantiates and executes the class-based NexaDocumentEngine.
    """
    engine = NexaDocumentEngine(context=context, template_config=template_config)
    return engine.build()
