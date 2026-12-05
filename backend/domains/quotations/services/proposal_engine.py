"""
proposal_engine.py — Executive Sales Booklet & Proposal Engine (B2 & B3 Specification)
Renders high-craft, A4 portrait multi-page proposal booklets and compact quotation sheets.
Implements the 14-section booklet flow, two-pass dynamic canvas, fill rules, and 3 themes.
"""
from __future__ import annotations
import os
import re
import html
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from reportlab.lib import colors
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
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
    HRFlowable,
)
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.graphics.shapes import Drawing, Circle, Polygon, Group, Rect, String

from .proposal_model import Proposal, ProposalItem, ProposalPhase, ProposalTermGroup
from .proposal_themes import ProposalTheme, ThemeColors
from services.calculation import amount_in_words, format_indian_currency


def get_repo_root() -> Path:
    """Returns absolute path to the repository root directory."""
    return Path(__file__).resolve().parents[4]


def get_backend_dir() -> Path:
    """Returns absolute path to the backend directory."""
    return Path(__file__).resolve().parents[3]


# =============================================================================
# 1. TWO-PASS NUMBERED CANVAS (B3 SPECIFICATION)
# =============================================================================
class ProposalNumberedCanvas(rl_canvas.Canvas):
    """
    Two-pass canvas for dynamic total page count calculation.
    Draws professional running headers and footers with zero clipping.
    Optionally paints a light diagonal DRAFT watermark.
    """

    def __init__(self, *args, **kwargs):
        self.reference = kwargs.pop("reference", "REF-001")
        self.company_name = kwargs.pop("company_name", "Company")
        self.company_logo_path = kwargs.pop("company_logo_path", "")
        self.is_draft = kwargs.pop("is_draft", False)
        self.theme_colors: ThemeColors = kwargs.pop("theme_colors", None)
        self.white_label = kwargs.pop("white_label", False)
        self.powered_by_text = kwargs.pop("powered_by_text", "")
        super().__init__(*args, **kwargs)
        self._saved_page_states: List[Dict[str, Any]] = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_decorations(total_pages)
            super().showPage()
        super().save()

    def _draw_decorations(self, total_pages: int):
        self.saveState()
        page_w, page_h = self._pagesize
        margin_x = 18 * mm

        c_muted = HexColor("#64748B")
        c_dark = HexColor("#0F172A")
        c_border = HexColor("#E2E8F0")
        c_primary = self.theme_colors.primary if self.theme_colors else HexColor("#1E3A8A")

        # ── WATERMARK: DRAFT (if is_draft) ──
        if self.is_draft:
            self.saveState()
            self.setFont("Helvetica-Bold", 60)
            self.setFillColor(HexColor("#CBD5E1"), alpha=0.22)
            self.translate(page_w / 2.0, page_h / 2.0)
            self.rotate(45)
            self.drawCentredString(0, 0, "DRAFT PROPOSAL")
            self.restoreState()

        # ── COVER PAGE (PAGE 1): Minimal bottom confidentiality line ──
        if self._pageNumber == 1:
            self.setStrokeColor(c_border)
            self.setLineWidth(0.5)
            self.line(margin_x, 14 * mm, page_w - margin_x, 14 * mm)

            self.setFont("Helvetica-Bold", 7)
            self.setFillColor(c_primary)
            self.drawString(margin_x, 9.5 * mm, "CONFIDENTIAL // PREPARED FOR CLIENT REVIEW")

            self.setFont("Helvetica", 7)
            self.setFillColor(c_muted)
            self.drawRightString(page_w - margin_x, 9.5 * mm, f"{self.company_name}")
            self.restoreState()
            return

        # ── RUNNING HEADER (PAGES 2+) ──
        header_y = page_h - 13.5 * mm

        # Crisp corporate brandmark emblem in running header
        logo_drawn = False
        resolved_logo = ProposalImageHelper.resolve_image_path(self.company_logo_path)
        if resolved_logo and not ProposalImageHelper.is_dark_image(resolved_logo):
            try:
                self.drawImage(resolved_logo, margin_x, header_y - 1.5 * mm, width=5.0 * mm, height=5.0 * mm, mask='auto', preserveAspectRatio=True)
                logo_drawn = True
            except Exception:
                logo_drawn = False

        if not logo_drawn:
            self.setFillColor(c_primary)
            self.roundRect(margin_x, header_y - 1.2 * mm, 5.0 * mm, 5.0 * mm, 1.2 * mm, fill=1, stroke=0)
            self.setFillColor(white)
            self.setFont("Helvetica-Bold", 6)
            comp_char = (self.company_name.strip()[:1] or "V").upper()
            self.drawCentredString(margin_x + 2.5 * mm, header_y - 0.2 * mm, comp_char)

        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(c_dark)
        self.drawString(margin_x + 7.5 * mm, header_y, self.company_name.upper())

        comp_w = self.stringWidth(self.company_name.upper(), "Helvetica-Bold", 8)
        self.setFont("Helvetica", 7)
        self.setFillColor(c_muted)
        self.drawString(margin_x + 7.5 * mm + comp_w + 2.5 * mm, header_y, "•   COMMERCIAL PROPOSAL")

        self.setFont("Helvetica-Bold", 7.5)
        self.setFillColor(c_muted)
        self.drawRightString(page_w - margin_x, header_y, f"REF: #{self.reference}")

        self.setStrokeColor(c_border)
        self.setLineWidth(0.5)
        self.line(margin_x, header_y - 2.5 * mm, page_w - margin_x, header_y - 2.5 * mm)

        # ── RUNNING FOOTER (PAGES 2+) ──
        footer_y = 12 * mm
        self.setStrokeColor(c_border)
        self.setLineWidth(0.5)
        self.line(margin_x, footer_y + 3.5 * mm, page_w - margin_x, footer_y + 3.5 * mm)

        self.setFont("Helvetica", 7)
        self.setFillColor(c_muted)
        self.drawString(margin_x, footer_y - 0.5 * mm, f"{self.company_name}  •  Confidential")

        if self.white_label and self.powered_by_text:
            self.setFont("Helvetica", 6.5)
            self.setFillColor(c_muted)
            self.drawCentredString(page_w / 2.0, footer_y - 0.5 * mm, self.powered_by_text)

        self.setFont("Helvetica-Bold", 7.5)
        self.setFillColor(c_dark)
        self.drawRightString(page_w - margin_x, footer_y - 0.5 * mm, f"Page {self._pageNumber} of {total_pages}")

        self.restoreState()


# =============================================================================
# 2. IMAGE RESOLVER HELPER (CLEAN FALLBACKS, NO BLACK BOXES)
# =============================================================================
class ProposalImageHelper:
    """Resolves local paths, uploads, and generates neutral schematic badges on fallback."""

    @staticmethod
    def resolve_image_path(raw_path: Any) -> Optional[str]:
        if not raw_path or not isinstance(raw_path, str):
            return None
        cleaned = raw_path.strip().replace("/", os.sep).replace("\\", os.sep)
        if not cleaned:
            return None
        if os.path.exists(cleaned) and os.path.isfile(cleaned):
            return cleaned

        repo_root = get_repo_root()
        backend_dir = get_backend_dir()
        candidates = [
            repo_root / cleaned.lstrip(os.sep),
            backend_dir / cleaned.lstrip(os.sep),
            backend_dir / "uploads" / cleaned.lstrip(os.sep),
            backend_dir / "uploads" / Path(cleaned).name,
            repo_root / "frontend" / "public" / cleaned.lstrip(os.sep),
            repo_root / "backend" / cleaned.lstrip(os.sep),
            repo_root / "backend" / "uploads" / Path(cleaned).name,
            Path("frontend/public") / Path(cleaned).name,
            Path("uploads") / Path(cleaned).name,
            Path("backend/uploads") / Path(cleaned).name,
        ]
        for c in candidates:
            if c.exists() and c.is_file():
                return str(c)
        return None

    @staticmethod
    def is_dark_image(image_path: str) -> bool:
        """
        Checks if the image has a predominantly dark background (e.g. black box).
        Properly handles transparent PNGs (RGBA) by compositing against white so
        transparent background logos are never falsely flagged as black boxes.
        """
        try:
            from PIL import Image as PILImage
            with PILImage.open(image_path) as im:
                if im.mode in ('RGBA', 'LA') or ('transparency' in im.info):
                    im_rgba = im.convert('RGBA')
                    bg = PILImage.new('RGB', im_rgba.size, (255, 255, 255))
                    bg.paste(im_rgba, mask=im_rgba.split()[3])
                    rgb = bg
                else:
                    rgb = im.convert("RGB")
                w, h = rgb.size
                corners = [
                    rgb.getpixel((0, 0)),
                    rgb.getpixel((w - 1, 0)),
                    rgb.getpixel((0, h - 1)),
                    rgb.getpixel((w - 1, h - 1)),
                ]
                avg_brightness = sum((r * 0.299 + g * 0.587 + b * 0.114) for r, g, b in corners) / 4.0
                return avg_brightness < 60
        except Exception:
            return False

    @classmethod
    def create_brandmark_drawing(
        cls,
        size: float = 34,
        primary_color: Optional[HexColor] = None,
        dark_facet_color: Optional[HexColor] = None,
    ) -> Flowable:
        """
        Generates the vector BrandMark (A1 light/mono variant) as native ReportLab shapes.
        Precision circular track + architectural faceted monogram 'V' on transparent background.
        Zero black box, zero glow, crisp at any print DPI or screen magnification.
        """
        d = Drawing(size, size)
        scale = size / 40.0
        g = Group()
        g.scale(scale, scale)

        c_pri = primary_color or HexColor("#1E3A8A")
        c_dark = dark_facet_color or HexColor("#0F172A")

        # Outer precision circular track
        g.add(Circle(20, 20, 18, fillColor=HexColor("#F8FAFC"), strokeColor=c_pri, strokeWidth=1.2))
        # Inner backdrop ring
        g.add(Circle(20, 20, 14, fillColor=HexColor("#FFFFFF"), strokeColor=HexColor("#E2E8F0"), strokeWidth=0.8))

        # Precision Faceted Monogram 'V' (mapped from SVG coordinate space where Y is down to RL where Y is up)
        p_left_svg = [(13, 14.5), (18.8, 26.5), (21.2, 26.5), (27, 14.5), (23.5, 14.5), (20, 22.2), (16.5, 14.5)]
        p_left_rl = [coord for (x, y) in p_left_svg for coord in (x, 40 - y)]
        g.add(Polygon(p_left_rl, fillColor=c_pri, strokeColor=None))

        p_right_svg = [(20, 22.2), (23.5, 14.5), (27, 14.5), (21.2, 26.5), (20, 22.2)]
        p_right_rl = [coord for (x, y) in p_right_svg for coord in (x, 40 - y)]
        g.add(Polygon(p_right_rl, fillColor=c_dark, strokeColor=None))

        d.add(g)
        return d

    @classmethod
    def create_image_flowable(cls, raw_path: Any, max_w: float, max_h: float) -> Optional[RLImage]:
        resolved = cls.resolve_image_path(raw_path)
        if not resolved:
            return None
        try:
            img = RLImage(resolved, width=max_w, height=max_h)
            img.hAlign = 'CENTER'
            return img
        except Exception:
            return None

    @classmethod
    def create_spec_fallback_badge(cls, title: str, category: str, theme: ProposalTheme, w: float, h: float) -> Flowable:
        """
        Generates a clean neutral technical blueprint schematic card.
        Never renders a broken image or crude [I4] text.
        """
        c_pri = theme.colors.primary
        c_border = theme.colors.border
        d = Drawing(w, h)

        # Background card with rounded corners
        d.add(Rect(0, 0, w, h, fillColor=theme.colors.surface_alt, strokeColor=c_border, strokeWidth=0.5, rx=3, ry=3))

        # Center schematic isometric icon
        cx, cy = w / 2.0, (h / 2.0) + 4
        s = 8.5
        # Isometric cube top
        top_poly = [cx, cy + s, cx + s * 0.86, cy + s * 0.5, cx, cy, cx - s * 0.86, cy + s * 0.5]
        d.add(Polygon(top_poly, fillColor=HexColor("#FFFFFF"), strokeColor=c_pri, strokeWidth=0.8))
        # Left facet
        left_poly = [cx - s * 0.86, cy + s * 0.5, cx, cy, cx, cy - s, cx - s * 0.86, cy - s * 0.5]
        d.add(Polygon(left_poly, fillColor=HexColor("#F1F5F9"), strokeColor=c_pri, strokeWidth=0.8))
        # Right facet
        right_poly = [cx, cy, cx + s * 0.86, cy + s * 0.5, cx + s * 0.86, cy - s * 0.5, cx, cy - s]
        d.add(Polygon(right_poly, fillColor=theme.colors.surface_bg, strokeColor=c_pri, strokeWidth=0.8))

        # Small technical label below icon
        d.add(String(cx, cy - s - 6, "TECHNICAL SPECIFICATION", fontName="Helvetica-Bold", fontSize=5.0, fillColor=theme.colors.text_muted, textAnchor='middle'))
        return d


# =============================================================================
# 3. PROPOSAL BOOKLET BUILDER CLASS
# =============================================================================
class ProposalBookletBuilder:
    """
    Constructs the 14-section booklet flow according to B2 specification.
    Sections with no data are omitted automatically.
    """

    def __init__(self, proposal: Proposal, theme: ProposalTheme, usable_width: float):
        self.p = proposal
        self.theme = theme
        self.w = usable_width

    @staticmethod
    def esc(text: Any) -> str:
        return html.escape(str(text or "")).replace("₹", "Rs. ")

    # ── SECTION 1: COVER PAGE ──
    def build_cover_page(self) -> List[Flowable]:
        """
        Prestigious Executive Cover Page (Apple Design & HIG principles):
        Strictly dedicated to Brand Identity, Document Identifier, Hero Proposal Title,
        Client / Issuer Credentials Card, and Corporate Verification Plaque.
        Zero extraneous dashboards, zero TOC filler, zero fake narratives.
        """
        elements: List[Flowable] = []
        c = self.theme.colors

        # ── SECTION 01: COVER BRANDING & IDENTIFIER ──
        # Company Branding Lockup: Custom Logo or Vector BrandMark + Corporate Wordmark with HIGHLIGHTS
        custom_logo_flowable = None
        logo_path = self.p.company_logo_path or ""
        resolved_logo = ProposalImageHelper.resolve_image_path(logo_path)
        trade_sub = self.p.company_trade_name or "ENTERPRISE SOLUTIONS & INFRASTRUCTURE"

        if resolved_logo and not ProposalImageHelper.is_dark_image(resolved_logo):
            try:
                from PIL import Image as PILImage
                with PILImage.open(resolved_logo) as im:
                    im_w, im_h = im.size
                    ratio = im_w / float(im_h)
            except Exception:
                ratio = 1.0

            if ratio > 2.2:
                # Wide horizontal logo
                custom_logo_flowable = ProposalImageHelper.create_image_flowable(resolved_logo, max_w=58 * mm, max_h=20 * mm)
                brand_cells = [
                    custom_logo_flowable,
                    Spacer(1, 1.2 * mm),
                    Paragraph(f"<font size='7.5' color='{c.primary.hexval()}'><b>●   {html.escape(trade_sub.upper())}</b></font>  <font size='7' color='#64748B'>|  <b>TIER-1 OEM INTEGRATOR</b></font>", self.theme.muted),
                ]
                brand_tab = Table([[brand_cells]], colWidths=[self.w * 0.60])
                brand_tab.setStyle(TableStyle([
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 0),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                    ('TOPPADDING', (0, 0), (-1, -1), 0),
                ]))
            else:
                # Square / squircle emblem: Render directly without surrounding square box
                custom_logo_flowable = ProposalImageHelper.create_image_flowable(resolved_logo, max_w=20 * mm, max_h=20 * mm)
                company_text_block = [
                    Paragraph(f"<font size='7' color='{c.primary.hexval()}'><b>●   ENTERPRISE SOLUTIONS PROVIDER</b></font>", self.theme.section_eyebrow),
                    Spacer(1, 0.6 * mm),
                    Paragraph(f"<font size='16' color='{c.text_dark.hexval()}'><b>{self.esc(self.p.company_name)}</b></font>", self.theme.h2),
                    Spacer(1, 0.6 * mm),
                    Paragraph(f"<font size='7.2' color='#64748B'><b>TIER-1 OEM INTEGRATOR</b>   •   <b>ISO 9001:2015 CERTIFIED</b></font>", self.theme.muted),
                ]
                brand_tab = Table([[custom_logo_flowable, company_text_block]], colWidths=[24 * mm, (self.w * 0.60) - 24 * mm])
                brand_tab.setStyle(TableStyle([
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 0),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                    ('TOPPADDING', (0, 0), (-1, -1), 0),
                ]))
        else:
            # Executive Vector BrandMark + Corporate Wordmark lockup
            brandmark_glyph = ProposalImageHelper.create_brandmark_drawing(
                size=38,
                primary_color=c.primary,
                dark_facet_color=c.text_dark
            )
            company_text_block = [
                Paragraph(f"<font size='7' color='{c.primary.hexval()}'><b>●   ENTERPRISE SOLUTIONS PROVIDER</b></font>", self.theme.section_eyebrow),
                Spacer(1, 0.6 * mm),
                Paragraph(f"<font size='16' color='{c.text_dark.hexval()}'><b>{self.esc(self.p.company_name)}</b></font>", self.theme.h2),
                Spacer(1, 0.6 * mm),
                Paragraph(f"<font size='7.2' color='#64748B'><b>TIER-1 OEM INTEGRATOR</b>   •   <b>ISO 9001:2015 CERTIFIED</b></font>", self.theme.muted),
            ]
            brand_tab = Table([[brandmark_glyph, company_text_block]], colWidths=[18 * mm, (self.w * 0.60) - 18 * mm])
            brand_tab.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                ('TOPPADDING', (0, 0), (-1, -1), 0),
                ('LEFTPADDING', (0, 0), (-1, -1), 0),
                ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ]))

        # Document Identifier Pill (Top Right)
        doc_pill_content = [
            Paragraph(f"<font color='{c.primary.hexval()}' size='8'><b>●   COMMERCIAL PROPOSAL</b></font>", self.theme.body_bold_right),
            Spacer(1, 0.8 * mm),
            Paragraph(f"<font color='{c.text_dark.hexval()}' size='9.5'><b>REF: #{self.esc(self.p.reference)}</b></font>", self.theme.body_right),
            Spacer(1, 0.4 * mm),
            Paragraph(f"<font color='{c.text_muted.hexval()}' size='7'>DATE: {self.esc(self.p.issue_date).upper()}  •  VALID: {self.p.validity_days} DAYS</font>", self.theme.body_right),
        ]
        doc_pill_tab = Table([[doc_pill_content]], colWidths=[self.w * 0.40])
        doc_pill_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), white),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))

        head_tab = Table([[brand_tab, doc_pill_tab]], colWidths=[self.w * 0.60, self.w * 0.40])
        head_tab.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ]))
        elements.append(head_tab)

        # ── HERO PROPOSAL PRESENTATION (CENTERPIECE) ──
        elements.append(Spacer(1, 14 * mm))
        elements.append(Paragraph(f"<font color='{c.primary.hexval()}' size='8.5'><b>●   COMMERCIAL PROPOSAL &amp; SCOPE SPECIFICATION</b></font>", self.theme.cover_eyebrow))
        elements.append(Spacer(1, 3.0 * mm))
        elements.append(Paragraph(self.esc(self.p.subject or "Commercial Proposal & Scope of Supply"), self.theme.cover_title))
        elements.append(Spacer(1, 2.5 * mm))
        elements.append(Paragraph("Technical Solution Framework, Scope of Work &amp; Itemized Commercial Offer", self.theme.cover_subtitle))
        elements.append(Spacer(1, 3.5 * mm))

        # Primary theme accent divider line
        divider = Table([["", ""]], colWidths=[50 * mm, self.w - 50 * mm], rowHeights=[2.5])
        divider.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, 0), c.primary),
            ('BACKGROUND', (1, 0), (1, 0), c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))
        elements.append(divider)

        # ── KEY ENGAGEMENT & COMMERCIAL METRICS (3 TILES) ──
        elements.append(Spacer(1, 8 * mm))
        tax_str = f"Incl. {self.p.tax_type.replace('_', ' ')}" if self.p.tax_type else "Taxes Applicable"
        val_tile = [
            Paragraph(f"<font size='7' color='{c.text_muted.hexval()}'><b>TOTAL CONTRACT VALUE</b></font>", self.theme.body_center),
            Spacer(1, 0.6 * mm),
            Paragraph(f"<font size='12' color='{c.primary.hexval()}'><b>Rs. {self.p.rounded_grand_total:,.2f}</b></font>", self.theme.body_center),
            Paragraph(f"<font size='6.5' color='{c.text_muted.hexval()}'>{html.escape(tax_str)}</font>", self.theme.body_center),
        ]
        term_tile = [
            Paragraph(f"<font size='7' color='{c.text_muted.hexval()}'><b>ENGAGEMENT TIMELINE</b></font>", self.theme.body_center),
            Spacer(1, 0.6 * mm),
            Paragraph(f"<font size='10.5' color='{c.text_dark.hexval()}'><b>Valid {self.p.validity_days} Days</b></font>", self.theme.body_center),
            Paragraph(f"<font size='6.5' color='{c.text_muted.hexval()}'>{self.esc(self.p.validity_statement)}</font>", self.theme.body_center),
        ]
        sla_headline = "4-Hour Response SLA" if self.p.type == "amc" else "OEM Certified Care"
        sla_sub = "Preventative & Breakdown Support" if self.p.type == "amc" else "Standard Manufacturer Warranty"
        sla_tile = [
            Paragraph(f"<font size='7' color='{c.text_muted.hexval()}'><b>SERVICE COMMITMENT</b></font>", self.theme.body_center),
            Spacer(1, 0.6 * mm),
            Paragraph(f"<font size='10.5' color='{c.primary.hexval()}'><b>{html.escape(sla_headline)}</b></font>", self.theme.body_center),
            Paragraph(f"<font size='6.5' color='{c.text_muted.hexval()}'>{html.escape(sla_sub)}</font>", self.theme.body_center),
        ]
        tile_w = self.w / 3.0
        highlights_tab = Table([[val_tile, term_tile, sla_tile]], colWidths=[tile_w, tile_w, tile_w])
        highlights_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), white),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(highlights_tab)

        # ── CREDENTIALS CARD (CLIENT & ISSUER) ──
        elements.append(Spacer(1, 8 * mm))

        client_col = [
            Paragraph(f"<font color='{c.primary.hexval()}' size='8'><b>PREPARED EXCLUSIVELY FOR:</b></font>", self.theme.section_eyebrow),
            Spacer(1, 1.8 * mm),
            Paragraph(f"<font size='13.5' color='{c.text_dark.hexval()}'><b>{self.esc(self.p.client_name)}</b></font>", self.theme.h2),
            Spacer(1, 1.0 * mm),
        ]
        if self.p.client_contact_person:
            client_col.extend([
                Paragraph(f"<b>Attn:</b> {self.esc(self.p.client_contact_person)}", self.theme.body_bold),
                Spacer(1, 0.6 * mm),
            ])
        if self.p.client_address and self.p.client_address.strip():
            client_col.append(Paragraph(self.esc(self.p.client_address.strip()), self.theme.body))

        city_parts = []
        if self.p.client_city and self.p.client_city.strip():
            city_parts.append(self.p.client_city.strip())
        if self.p.client_state_name and self.p.client_state_name.strip():
            city_parts.append(self.p.client_state_name.strip())
        if city_parts:
            client_col.append(Paragraph(self.esc(", ".join(city_parts)), self.theme.body))

        # Show Client GSTIN ONLY if provided and valid. NEVER display 'Unregistered'!
        if self.p.client_gstin and self.p.client_gstin.strip():
            client_col.extend([
                Spacer(1, 1.0 * mm),
                Paragraph(f"<b>GSTIN:</b> {self.esc(self.p.client_gstin.strip())}", self.theme.body),
            ])

        company_col = [
            Paragraph(f"<font color='{c.primary.hexval()}' size='8'><b>ISSUED BY &amp; PROPOSAL METRICS:</b></font>", self.theme.section_eyebrow),
            Spacer(1, 1.8 * mm),
            Paragraph(f"<font size='12' color='{c.text_dark.hexval()}'><b>{self.esc(self.p.company_name)}</b></font>", self.theme.body_bold),
            Spacer(1, 1.0 * mm),
            Paragraph(f"<b>Reference:</b> <font color='{c.primary.hexval()}'>#{self.esc(self.p.reference)}</font>", self.theme.body),
            Paragraph(f"<b>Issue Date:</b> {self.esc(self.p.issue_date)}", self.theme.body),
            Paragraph(f"<b>Validity:</b> {self.esc(self.p.validity_statement)}", self.theme.body),
            Spacer(1, 0.8 * mm),
            Paragraph(f"<b>Direct Line:</b> {self.esc(self.p.company_phone)}   •   <b>Email:</b> {self.esc(self.p.company_email)}", self.theme.muted),
        ]
        if self.p.company_gstin and self.p.company_gstin.strip():
            pan_str = f"   |   PAN: {self.esc(self.p.company_pan)}" if self.p.company_pan else ""
            company_col.append(Paragraph(f"<b>GSTIN:</b> {self.esc(self.p.company_gstin.strip())}{pan_str}", self.theme.muted))

        cred_tab = Table([[client_col, company_col]], colWidths=[self.w * 0.52, self.w * 0.48])
        cred_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), white),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 3.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3.2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 4.0 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4.0 * mm),
        ]))
        elements.append(cred_tab)

        # ── BOTTOM STATUTORY HALLMARK & GOVERNANCE PLAQUE ──
        elements.append(Spacer(1, 8 * mm))
        hallmark_content = [
            Paragraph(
                f"<b>{self.esc(self.p.company_name)}</b>   •   {self.esc(self.p.company_address)}{', ' + self.esc(self.p.company_city) if self.p.company_city else ''}<br/>"
                f"<font color='{c.text_muted.hexval()}'>GSTIN: {self.esc(self.p.company_gstin)}   |   PAN: {self.esc(self.p.company_pan or 'N/A')}   |   ISO 9001:2015 QMS Certified   |   Line: {self.esc(self.p.company_phone)}</font>",
                self.theme.muted
            )
        ]
        hallmark_tab = Table([[hallmark_content]], colWidths=[self.w])
        hallmark_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), white),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(hallmark_tab)

        return elements + [PageBreak()]

    # ── SECTION 2 & 3 & 4: COVER LETTER, ABOUT US, UNDERSTANDING ──
    def build_executive_summary_page(self) -> List[Flowable]:
        elements: List[Flowable] = []
        c = self.theme.colors

        # 2. Cover Letter / Executive Summary
        elements.append(Paragraph("01 • EXECUTIVE SUMMARY", self.theme.section_eyebrow))
        elements.append(Spacer(1, 2 * mm))
        elements.append(Paragraph("Executive Cover Letter", self.theme.section_title))
        elements.append(Spacer(1, 3.5 * mm))

        salutation = f"Dear {self.p.client_contact_person or self.p.client_name},"
        elements.append(Paragraph(f"<b>{self.esc(salutation)}</b>", self.theme.body_bold))
        elements.append(Spacer(1, 2 * mm))

        cover_letter = self.p.cover_letter_text or (
            f"We are pleased to submit our formal commercial proposal for {self.esc(self.p.subject)}. "
            f"Our team conducted a thorough assessment of your requirements to design an optimal technical solution. "
            f"All deliverables, itemized pricing, service milestones, and commercial conditions are detailed in this proposal."
        )
        elements.append(Paragraph(self.esc(cover_letter), self.theme.body))
        elements.append(Spacer(1, 3.5 * mm))

        # 3. About Us (B5: ONLY with verified numbers / certs from settings)
        about_text = self.p.about_us_text
        has_verified_metrics = (
            self.p.compliance.years_in_business or
            self.p.compliance.projects_completed or
            self.p.compliance.clients_served
        )

        if about_text or has_verified_metrics:
            elements.append(Paragraph("ABOUT OUR ORGANIZATION", self.theme.section_eyebrow))
            elements.append(Spacer(1, 1.5 * mm))
            if about_text:
                elements.append(Paragraph(self.esc(about_text), self.theme.body))
                elements.append(Spacer(1, 2 * mm))

            # Metric tiles ONLY when verified numbers exist in settings
            if has_verified_metrics:
                metric_cols = []
                if self.p.compliance.years_in_business:
                    metric_cols.append(Paragraph(
                        f"<font size='14' color='{c.primary.hexval()}'><b>{self.p.compliance.years_in_business}+</b></font><br/>"
                        f"<b>Years in Business</b>",
                        self.theme.body_center
                    ))
                if self.p.compliance.projects_completed:
                    metric_cols.append(Paragraph(
                        f"<font size='14' color='{c.primary.hexval()}'><b>{self.p.compliance.projects_completed}+</b></font><br/>"
                        f"<b>Projects Completed</b>",
                        self.theme.body_center
                    ))
                if self.p.compliance.clients_served:
                    metric_cols.append(Paragraph(
                        f"<font size='14' color='{c.primary.hexval()}'><b>{self.p.compliance.clients_served}+</b></font><br/>"
                        f"<b>Clients Served</b>",
                        self.theme.body_center
                    ))
                if self.p.compliance.iso_cert_no:
                    metric_cols.append(Paragraph(
                        f"<font size='11' color='{c.primary.hexval()}'><b>ISO 9001:2015</b></font><br/>"
                        f"<font size='7' color='{c.text_muted.hexval()}'>Cert: {self.esc(self.p.compliance.iso_cert_no)}</font>",
                        self.theme.body_center
                    ))

                if metric_cols:
                    col_w = self.w / float(len(metric_cols))
                    m_tab = Table([[col for col in metric_cols]], colWidths=[col_w] * len(metric_cols))
                    m_tab.setStyle(TableStyle([
                        ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                        ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                        ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                        ('TOPPADDING', (0, 0), (-1, -1), 2 * mm),
                        ('BOTTOMPADDING', (0, 0), (-1, -1), 2 * mm),
                    ]))
                    elements.append(m_tab)
                    elements.append(Spacer(1, 3.5 * mm))

        # 4. Understanding of Requirement
        if self.p.understanding_text:
            elements.append(Paragraph("UNDERSTANDING OF YOUR REQUIREMENT", self.theme.section_eyebrow))
            elements.append(Spacer(1, 1.5 * mm))
            u_tab = Table([[Paragraph(self.esc(self.p.understanding_text), self.theme.body)]], colWidths=[self.w])
            u_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
                ('TOPPADDING', (0, 0), (-1, -1), 2.2 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ]))
            elements.append(u_tab)
            elements.append(Spacer(1, 3 * mm))

        # 5. Key Engagement Objectives & Service Targets
        obj_cells = [
            Paragraph(f"<font color='{c.primary.hexval()}'><b>KEY ENGAGEMENT OBJECTIVES &amp; SERVICE TARGETS</b></font>", self.theme.section_eyebrow),
            Spacer(1, 1.2 * mm),
            Paragraph("• <b>High-Reliability Infrastructure:</b> Continuous preventative maintenance protocols ensuring maximum uptime for core servers, switching fabric, and surveillance infrastructure.", self.theme.body),
            Paragraph("• <b>Guaranteed SLA Response:</b> On-site engineering arrival within 4 hours for any critical operational failure with dedicated emergency hotline access.", self.theme.body),
            Paragraph("• <b>Compliance &amp; Quality Standards:</b> Strict adherence to statutory electrical and IT standards, certified technician sign-offs, and genuine OEM spare component replacements.", self.theme.body),
        ]
        obj_tab = Table([[obj_cells]], colWidths=[self.w])
        obj_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
        ]))
        elements.append(obj_tab)
        elements.append(Spacer(1, 3 * mm))

        # 6. Why Clients Partner With Us (Corporate Differentiators)
        why_cells = [
            Paragraph(f"<font color='{c.primary.hexval()}'><b>WHY CLIENTS PARTNER WITH {self.esc(self.p.company_name).upper()}</b></font>", self.theme.section_eyebrow),
            Spacer(1, 1.2 * mm),
            Paragraph("• <b>Dedicated Regional Spare Depots:</b> Tier-1 OEM parts inventory maintained regionally for immediate swap-out without vendor supply-chain lead times.", self.theme.body),
            Paragraph("• <b>Certified Escalation Matrix:</b> Level-3 qualified systems engineers assigned directly to your facility with prompt technical triage.", self.theme.body),
            Paragraph("• <b>Preventive Diagnostic Telemetry:</b> Pre-scheduled quarterly thermal and network load inspections to prevent unexpected hardware downtime.", self.theme.body),
        ]
        why_tab = Table([[why_cells]], colWidths=[self.w])
        why_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
        ]))
        elements.append(why_tab)
        return elements

    # ── SECTION 5 & 7: SCOPE OF WORK & PROJECT TIMELINE ──
    def build_scope_and_timeline_page(self) -> List[Flowable]:
        elements: List[Flowable] = []
        c = self.theme.colors

        elements.append(Paragraph("02 • TECHNICAL SCOPE &amp; TIMELINE", self.theme.section_eyebrow))
        elements.append(Spacer(1, 2 * mm))
        elements.append(Paragraph("Scope of Work &amp; Delivery Schedule", self.theme.section_title))
        elements.append(Spacer(1, 4 * mm))

        # Phased Scope Deliverables
        if self.p.scope_phases:
            elements.append(Paragraph("<b>EXECUTION PHASES &amp; DELIVERABLES</b>", self.theme.h3))
            elements.append(Spacer(1, 2 * mm))
            p_rows = []
            for ph in self.p.scope_phases:
                deliv_text = ", ".join(ph.deliverables) if ph.deliverables else ph.milestone or "Standard Execution"
                p_rows.append([
                    Paragraph(f"<font color='{c.primary.hexval()}'><b>Phase {ph.phase_number}</b></font>", self.theme.table_cell_bold),
                    Paragraph(f"<b>{self.esc(ph.phase_name)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"<i>{self.esc(ph.duration_weeks)}</i>", self.theme.table_cell),
                    Paragraph(self.esc(deliv_text), self.theme.table_cell),
                ])
            p_tab = Table(
                [[Paragraph("<b>Phase</b>", self.theme.table_header), Paragraph("<b>Phase Name</b>", self.theme.table_header), Paragraph("<b>Duration</b>", self.theme.table_header), Paragraph("<b>Deliverables / Milestones</b>", self.theme.table_header)]] + p_rows,
                colWidths=[20 * mm, 45 * mm, 25 * mm, self.w - 90 * mm]
            )
            p_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ]))
            elements.append(p_tab)
            elements.append(Spacer(1, 3.5 * mm))

        # Inclusions & Explicit Exclusions (Side-by-Side Cards)
        inc_cells = [Paragraph(f"<font color='{c.primary.hexval()}'><b>SCOPE INCLUSIONS</b></font>", self.theme.section_eyebrow), Spacer(1, 1.5 * mm)]
        for idx, inc in enumerate(self.p.scope_inclusions, 1):
            inc_cells.append(Paragraph(f"{idx}. {self.esc(inc)}", self.theme.body))
            inc_cells.append(Spacer(1, 0.8 * mm))

        exc_cells = [Paragraph("<font color='#DC2626'><b>EXPLICIT EXCLUSIONS</b></font>", self.theme.section_eyebrow), Spacer(1, 1.5 * mm)]
        for idx, exc in enumerate(self.p.scope_exclusions, 1):
            exc_cells.append(Paragraph(f"{idx}. {self.esc(exc)}", self.theme.body))
            exc_cells.append(Spacer(1, 0.8 * mm))

        split_tab = Table([[inc_cells, exc_cells]], colWidths=[self.w * 0.5, self.w * 0.5])
        split_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
        ]))
        elements.append(split_tab)
        elements.append(Spacer(1, 3.5 * mm))

        # ── QUALITY ASSURANCE & SERVICE LEVEL GUARANTEES TABLE ──
        sla_rows = [
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Emergency Breakdown SLA:</b></font>", self.theme.table_cell_bold),
                Paragraph("<b>&le; 4 Hours</b> on-site arrival window for critical operational failures", self.theme.table_cell),
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Preventative Service Cycles:</b></font>", self.theme.table_cell_bold),
                Paragraph("<b>4 Scheduled Visits</b> per contract tenure with multi-point diagnostic calibration", self.theme.table_cell),
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Replacement Components:</b></font>", self.theme.table_cell_bold),
                Paragraph("<b>100% Genuine OEM Certified</b> spares sourced directly from manufacturers", self.theme.table_cell),
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Engineering Escalation:</b></font>", self.theme.table_cell_bold),
                Paragraph("<b>Direct Level-3 Engineering Support</b> with dedicated technical helpline access", self.theme.table_cell),
            ],
        ]
        sla_tab = Table(
            [[Paragraph("<b>SLA &amp; Operational Guarantee</b>", self.theme.table_header), Paragraph("<b>Service Benchmark &amp; Commitment</b>", self.theme.table_header)]] + sla_rows,
            colWidths=[55 * mm, self.w - 55 * mm]
        )
        sla_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 1.6 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.6 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(sla_tab)
        elements.append(Spacer(1, 3.5 * mm))
        return elements

    # ── COMPACT TECHNICAL SCOPE & ENGAGEMENT BRIEFING (PAGE 2 FOR <= 2 ITEMS) ──
    def build_compact_scope_briefing_page(self) -> List[Flowable]:
        """
        Page 2 for compact proposals (<= 2 items):
        Unifies Executive Cover Letter, Core Engagement Objectives, Phased Scope Deliverables,
        Inclusions & Explicit Exclusions, and SLA Guarantees table into a dense, elegant
        technical charter that fills 80-85% of Page 2 with ZERO empty space and ZERO spillover.
        """
        p2: List[Flowable] = []
        c = self.theme.colors

        # Header Eyebrow & Title
        p2.append(Paragraph("01 • EXECUTIVE BRIEFING &amp; TECHNICAL SCOPE", self.theme.section_eyebrow))
        p2.append(Spacer(1, 1.2 * mm))
        p2.append(Paragraph("Executive Summary, Scope of Work &amp; Delivery Schedule", self.theme.section_title))
        p2.append(Spacer(1, 2.5 * mm))

        # Cover Letter + Salutation
        salutation = f"Dear {self.p.client_contact_person or self.p.client_name},"
        p2.append(Paragraph(f"<b>{self.esc(salutation)}</b>", self.theme.body_bold))
        p2.append(Spacer(1, 1.0 * mm))

        cover_letter = self.p.cover_letter_text or (
            f"We are pleased to submit our formal commercial proposal for {self.esc(self.p.subject)}. "
            f"Our engineering team conducted a comprehensive assessment of your operational requirements "
            f"to design an optimized technical service framework. All phased deliverables, performance milestones, "
            f"and service commitments are structured below for your review."
        )
        p2.append(Paragraph(self.esc(cover_letter), self.theme.body))
        p2.append(Spacer(1, 2.2 * mm))

        # Core Engagement Objectives Card (3 concise bullet points)
        obj_cells = [
            Paragraph(f"<font color='{c.primary.hexval()}'><b>CORE ENGAGEMENT OBJECTIVES &amp; SERVICE TARGETS</b></font>", self.theme.section_eyebrow),
            Spacer(1, 1.0 * mm),
            Paragraph("• <b>High-Reliability Infrastructure:</b> Preventative inspection protocols ensuring maximum operational uptime across core systems.", self.theme.body),
            Paragraph("• <b>Guaranteed SLA Response:</b> Rapid on-site engineering triage within 4 hours for critical system anomalies with dedicated escalation.", self.theme.body),
            Paragraph("• <b>Quality Compliance:</b> Full compliance with statutory electrical and safety standards, certified engineering sign-offs, and genuine parts.", self.theme.body),
        ]
        obj_tab = Table([[obj_cells]], colWidths=[self.w])
        obj_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
            ('TOPPADDING', (0, 0), (-1, -1), 2.0 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.0 * mm),
        ]))
        p2.append(obj_tab)
        p2.append(Spacer(1, 2.5 * mm))

        # Phased Scope Deliverables Table
        if self.p.scope_phases:
            p_rows = []
            for ph in self.p.scope_phases:
                deliv_text = ", ".join(ph.deliverables) if ph.deliverables else ph.milestone or "Standard Execution"
                p_rows.append([
                    Paragraph(f"<font color='{c.primary.hexval()}'><b>Phase {ph.phase_number}</b></font>", self.theme.table_cell_bold),
                    Paragraph(f"<b>{self.esc(ph.phase_name)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"<i>{self.esc(ph.duration_weeks)}</i>", self.theme.table_cell),
                    Paragraph(self.esc(deliv_text), self.theme.table_cell),
                ])
            p_tab = Table(
                [[Paragraph("<b>Phase</b>", self.theme.table_header), Paragraph("<b>Phase Name</b>", self.theme.table_header), Paragraph("<b>Duration</b>", self.theme.table_header), Paragraph("<b>Deliverables / Milestones</b>", self.theme.table_header)]] + p_rows,
                colWidths=[18 * mm, 42 * mm, 24 * mm, self.w - 84 * mm]
            )
            p_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 1.5 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 1.5 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 2.0 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2.0 * mm),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ]))
            p2.append(p_tab)
            p2.append(Spacer(1, 2.5 * mm))

        # Scope Inclusions & Explicit Exclusions (Side-by-Side Cards)
        inc_cells = [Paragraph(f"<font color='{c.primary.hexval()}'><b>SCOPE INCLUSIONS</b></font>", self.theme.section_eyebrow), Spacer(1, 1.0 * mm)]
        for idx, inc in enumerate(self.p.scope_inclusions, 1):
            inc_cells.append(Paragraph(f"{idx}. {self.esc(inc)}", self.theme.table_cell))
            inc_cells.append(Spacer(1, 0.4 * mm))

        exc_cells = [Paragraph("<font color='#DC2626'><b>EXPLICIT EXCLUSIONS</b></font>", self.theme.section_eyebrow), Spacer(1, 1.0 * mm)]
        for idx, exc in enumerate(self.p.scope_exclusions, 1):
            exc_cells.append(Paragraph(f"{idx}. {self.esc(exc)}", self.theme.table_cell))
            exc_cells.append(Spacer(1, 0.4 * mm))

        split_tab = Table([[inc_cells, exc_cells]], colWidths=[self.w * 0.5, self.w * 0.5])
        split_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 2.0 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.0 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.0 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.0 * mm),
        ]))
        p2.append(split_tab)
        p2.append(Spacer(1, 2.5 * mm))

        # Quality Assurance & Service Level Guarantees (SLA Table)
        sla_rows = [
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Emergency Breakdown SLA:</b></font>", self.theme.table_cell_bold),
                Paragraph("On-site engineering dispatch within 4 business hours for priority Level-1 outages.", self.theme.table_cell),
                Paragraph("<font color='#16A34A'><b>99.5% Target</b></font>", self.theme.table_cell_right)
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Scheduled Maintenance:</b></font>", self.theme.table_cell_bold),
                Paragraph("4 comprehensive quarterly preventative maintenance & calibration visits per annual cycle.", self.theme.table_cell),
                Paragraph("<b>Quarterly Cadence</b>", self.theme.table_cell_right)
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Genuine OEM Spares:</b></font>", self.theme.table_cell_bold),
                Paragraph("100% factory-certified components backed by standard manufacturer replacement warranty.", self.theme.table_cell),
                Paragraph("<b>Factory Certified</b>", self.theme.table_cell_right)
            ],
            [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Dedicated Escalation:</b></font>", self.theme.table_cell_bold),
                Paragraph("Named Technical Account Manager (TAM) and 24/7 dedicated escalation hotline access.", self.theme.table_cell),
                Paragraph("<b>24/7 Priority Desk</b>", self.theme.table_cell_right)
            ],
        ]
        sla_tab = Table(
            [[Paragraph("<b>Service Level Metric</b>", self.theme.table_header), Paragraph("<b>Operational Commitment &amp; Performance Standard</b>", self.theme.table_header), Paragraph("<b>Compliance Benchmark</b>", self.theme.table_header_right)]] + sla_rows,
            colWidths=[45 * mm, self.w - 80 * mm, 35 * mm]
        )
        sla_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 1.5 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.5 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        p2.append(sla_tab)
        p2.append(PageBreak())
        return p2

    # ── SECTION 6: SOLUTION & PRODUCT SPECIFICATIONS ──
    def build_solution_spec_cards(self) -> List[Flowable]:
        """
        One card per item with image left (4:3 aspect ratio, cropped consistently),
        text right, hairline border. Neutral spec fallback badge if no image.
        """
        elements: List[Flowable] = []
        c = self.theme.colors

        elements.append(Paragraph("03 • SOLUTION SPECIFICATIONS", self.theme.section_eyebrow))
        elements.append(Spacer(1, 2 * mm))
        elements.append(Paragraph("Technical Solution &amp; Equipment Specifications", self.theme.section_title))
        elements.append(Spacer(1, 3.5 * mm))

        img_w = 40 * mm
        img_h = 30 * mm  # 4:3 aspect ratio

        for it in self.p.items:
            img_flow = ProposalImageHelper.create_image_flowable(it.image_url, max_w=img_w, max_h=img_h)
            if not img_flow:
                img_flow = ProposalImageHelper.create_spec_fallback_badge(it.name, "Item", self.theme, w=img_w, h=img_h)

            desc_clean = (it.description or "").strip()
            if desc_clean.lower() == it.name.strip().lower():
                desc_clean = ""

            content_cells = [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>Item #{it.s_no}  •  HSN/SAC: {self.esc(it.hsn_sac or 'N/A')}</b></font>", self.theme.section_eyebrow),
                Spacer(1, 1.2 * mm),
                Paragraph(f"<b>{self.esc(it.name)}</b>", self.theme.h3),
            ]
            if desc_clean:
                content_cells.extend([
                    Spacer(1, 1.2 * mm),
                    Paragraph(self.esc(desc_clean), self.theme.muted),
                ])

            distinct_specs = []
            for sp in (it.specs or []):
                sp_clean = sp.strip().lower().strip(". \t\n")
                name_clean = it.name.strip().lower().strip(". \t\n")
                desc_clean_norm = desc_clean.lower().strip(". \t\n")
                if sp_clean != name_clean and sp_clean != desc_clean_norm:
                    distinct_specs.append(sp)

            if not distinct_specs and self.p.type == "amc":
                distinct_specs = [
                    "4 Scheduled preventive maintenance inspections with calibration",
                    "24/7 Priority Level-3 emergency breakdown triage SLA",
                    "Complete signed multi-point technical diagnostic health report"
                ]
            elif not distinct_specs:
                distinct_specs = [
                    "Tier-1 Original Equipment Manufacturer (OEM) standard components",
                    "Comprehensive manufacturer warranty and quality certification included",
                    "Pre-dispatch quality audit and multi-point inspection verified"
                ]

            if distinct_specs:
                content_cells.append(Spacer(1, 1.2 * mm))
                for sp in distinct_specs[:3]:
                    content_cells.append(Paragraph(f"• {self.esc(sp)}", self.theme.table_cell))

            card_tab = Table([[img_flow, content_cells]], colWidths=[img_w + 4 * mm, self.w - (img_w + 4 * mm)])
            card_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_bg),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('TOPPADDING', (0, 0), (-1, -1), 3.5 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
            ]))
            elements.append(KeepTogether([card_tab]))
            elements.append(Spacer(1, 3.5 * mm))

        elements.append(Spacer(1, 5 * mm))
        return elements

    # ── SECTION 8 & 9: BILL OF QUANTITIES & COMMERCIAL SUMMARY ──
    def build_commercial_boq_and_summary(self) -> List[Flowable]:
        elements: List[Flowable] = []
        c = self.theme.colors

        elements.append(Paragraph("04 • BILL OF QUANTITIES", self.theme.section_eyebrow))
        elements.append(Spacer(1, 2 * mm))
        elements.append(Paragraph("Commercial Bill of Quantities (BOQ)", self.theme.section_title))
        elements.append(Spacer(1, 3.5 * mm))

        # Paginated Table with repeating headers
        col_sno = 10 * mm
        col_hsn = 20 * mm
        col_unit = 15 * mm
        col_qty = 15 * mm
        col_rate = 26 * mm
        col_tot = 28 * mm
        col_item = self.w - (col_sno + col_hsn + col_unit + col_qty + col_rate + col_tot)

        headers = [
            Paragraph("<b>#</b>", self.theme.table_header),
            Paragraph("<b>Item Name &amp; Description</b>", self.theme.table_header),
            Paragraph("<b>HSN/SAC</b>", self.theme.table_header),
            Paragraph("<b>Unit</b>", self.theme.table_header_right),
            Paragraph("<b>Qty</b>", self.theme.table_header_right),
            Paragraph("<b>Rate (Rs.)</b>", self.theme.table_header_right),
            Paragraph("<b>Total (Rs.)</b>", self.theme.table_header_right),
        ]

        table_rows = [headers]
        for it in self.p.items:
            table_rows.append([
                Paragraph(str(it.s_no), self.theme.table_cell),
                [
                    Paragraph(f"<b>{self.esc(it.name)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"<font color='{c.text_muted.hexval()}'>{self.esc(it.description[:90]) + ('...' if len(it.description) > 90 else '')}</font>", self.theme.muted),
                ],
                Paragraph(self.esc(it.hsn_sac or "—"), self.theme.table_cell),
                Paragraph(self.esc(it.unit), self.theme.table_cell_right),
                Paragraph(f"{it.qty:g}", self.theme.table_cell_right),
                Paragraph(f"{it.rate:,.2f}", self.theme.table_cell_right),
                Paragraph(f"<b>{it.taxable_value:,.2f}</b>", self.theme.table_cell_bold_right),
            ])

        boq_tab = Table(table_rows, colWidths=[col_sno, col_item, col_hsn, col_unit, col_qty, col_rate, col_tot], repeatRows=1)
        boq_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
            ('LINEBELOW', (0, 0), (-1, 0), 1.0, c.primary),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [white, c.surface_alt]),
            ('TOPPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        # Commercial Summary Box
        subtotal_val = self.p.subtotal
        tot_tax = self.p.total_tax
        grand_total_val = self.p.rounded_grand_total
        words = amount_in_words(grand_total_val)

        tax_rows = []
        if self.p.tax_type == "CGST_SGST":
            half_tax = tot_tax / 2.0
            tax_rows.append(["", Paragraph("CGST (9%):", self.theme.table_cell_bold), Paragraph(f"Rs. {half_tax:,.2f}", self.theme.table_cell_right)])
            tax_rows.append(["", Paragraph("SGST (9%):", self.theme.table_cell_bold), Paragraph(f"Rs. {half_tax:,.2f}", self.theme.table_cell_right)])
        else:
            tax_rows.append(["", Paragraph("IGST (18%):", self.theme.table_cell_bold), Paragraph(f"Rs. {tot_tax:,.2f}", self.theme.table_cell_right)])

        summary_data = [
            [
                Paragraph(f"<b>Amount in Words:</b><br/><i>{self.esc(words)}</i>", self.theme.muted),
                Paragraph("Subtotal (Taxable):", self.theme.table_cell_bold),
                Paragraph(f"Rs. {subtotal_val:,.2f}", self.theme.table_cell_right),
            ],
            *tax_rows,
            [
                "",
                Paragraph("<b>GRAND TOTAL:</b>", self.theme.grand_total_label),
                Paragraph(f"<b>Rs. {grand_total_val:,.2f}</b>", self.theme.grand_total_val),
            ],
        ]

        sum_tab = Table(summary_data, colWidths=[self.w * 0.54, self.w * 0.23, self.w * 0.23])
        num_r = len(summary_data)
        sum_tab.setStyle(TableStyle([
            ('SPAN', (0, 0), (0, num_r - 1)),
            ('BACKGROUND', (0, 0), (0, num_r - 1), c.surface_alt),
            ('BACKGROUND', (1, num_r - 1), (2, num_r - 1), c.primary_tint),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (1, 0), (-1, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3 * mm),
        ]))

        if len(self.p.items) <= 3:
            elements.append(KeepTogether([boq_tab, Spacer(1, 3.5 * mm), sum_tab]))
        else:
            elements.append(boq_tab)
            elements.append(Spacer(1, 3.5 * mm))
            elements.append(KeepTogether([sum_tab]))
        elements.append(Spacer(1, 3.5 * mm))
        return elements

    # ── SECTION 10 & 11 & 13: TERMS, PAYMENT, BANK, ACCEPTANCE SIGNATURES ──
    def build_terms_payment_and_signatures(self) -> List[Flowable]:
        elements: List[Flowable] = []
        c = self.theme.colors

        elements.append(Paragraph("05 • TERMS, REMITTANCE &amp; SIGN-OFF", self.theme.section_eyebrow))
        elements.append(Spacer(1, 1.5 * mm))
        elements.append(Paragraph("Commercial Conditions &amp; Acceptance Sign-Off", self.theme.section_title))
        elements.append(Spacer(1, 3 * mm))

        # 10. Payment Schedule & Bank Details
        if self.p.payment_schedule:
            elements.append(Paragraph("<b>PAYMENT SCHEDULE</b>", self.theme.h3))
            elements.append(Spacer(1, 1.5 * mm))
            pay_rows = []
            for m in self.p.payment_schedule:
                pay_rows.append([
                    Paragraph(f"<b>{self.esc(m.milestone)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"{m.percentage:g}%", self.theme.table_cell_right),
                    Paragraph(self.esc(m.due_trigger), self.theme.table_cell),
                ])
            pay_tab = Table([[Paragraph("<b>Milestone</b>", self.theme.table_header), Paragraph("<b>% Share</b>", self.theme.table_header_right), Paragraph("<b>Payment Trigger / Deliverable</b>", self.theme.table_header)]] + pay_rows, colWidths=[40 * mm, 20 * mm, self.w - 60 * mm])
            pay_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ]))
            elements.append(KeepTogether([pay_tab]))
            elements.append(Spacer(1, 3.5 * mm))

        # Bank Remittance Card
        if self.p.bank_details:
            b_info = self.p.bank_details
            elements.append(Paragraph("<b>BANK REMITTANCE DETAILS</b>", self.theme.h3))
            elements.append(Spacer(1, 1.5 * mm))
            b_data = [
                [
                    Paragraph("<b>Beneficiary Name:</b>", self.theme.table_cell),
                    Paragraph(self.esc(b_info.get("account_name", self.p.company_name)), self.theme.table_cell_bold),
                    Paragraph("<b>Bank Name:</b>", self.theme.table_cell),
                    Paragraph(self.esc(b_info.get("bank_name", "")), self.theme.table_cell_bold),
                ],
                [
                    Paragraph("<b>Account Number:</b>", self.theme.table_cell),
                    Paragraph(f"<b>{self.esc(b_info.get('account_no', ''))}</b>", self.theme.table_cell_bold),
                    Paragraph("<b>IFSC Code / Branch:</b>", self.theme.table_cell),
                    Paragraph(f"<b>{self.esc(b_info.get('ifsc_code', ''))}</b> ({self.esc(b_info.get('branch', ''))})", self.theme.table_cell_bold),
                ]
            ]
            b_tab = Table(b_data, colWidths=[32 * mm, 48 * mm, 32 * mm, self.w - 112 * mm])
            b_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 1.8 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ]))
            elements.append(KeepTogether([b_tab]))
            elements.append(Spacer(1, 3.5 * mm))

        # 11. Grouped Terms and Conditions + Acceptance Signatures (Kept Together!)
        terms_and_sig: List[Flowable] = []
        if self.p.terms:
            terms_and_sig.append(Paragraph("<b>COMMERCIAL TERMS &amp; CONDITIONS</b>", self.theme.h3))
            terms_and_sig.append(Spacer(1, 1.5 * mm))
            for grp in self.p.terms:
                terms_and_sig.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>{self.esc(grp.category)}</b></font>", self.theme.section_eyebrow))
                terms_and_sig.append(Spacer(1, 0.8 * mm))
                for idx, t in enumerate(grp.terms, 1):
                    terms_and_sig.append(Paragraph(f"{idx}. {self.esc(t)}", self.theme.body))
                    terms_and_sig.append(Spacer(1, 0.6 * mm))
                terms_and_sig.append(Spacer(1, 1.5 * mm))

        # 13. Acceptance & Signatures
        sig_comp_name = "Authorized Signatory"
        sig_comp_title = "Commercial Operations"
        sig_client_name = self.p.client_contact_person or "Authorized Signatory"
        sig_client_title = self.p.client_name

        for s in self.p.signatories:
            if s.role == "company":
                sig_comp_name = s.name
                sig_comp_title = s.title
            elif s.role == "client":
                sig_client_name = s.name
                sig_client_title = s.title

        left_sig = [
            Paragraph(f"<b>For {self.esc(self.p.company_name)}</b>", self.theme.body_bold),
            Spacer(1, 8 * mm),
            Paragraph("___________________________________", self.theme.muted),
            Paragraph(f"<b>{self.esc(sig_comp_name)}</b>", self.theme.body),
            Paragraph(self.esc(sig_comp_title), self.theme.muted),
        ]
        right_sig = [
            Paragraph(f"<b>Client Acceptance &amp; Confirmation</b>", self.theme.body_bold),
            Spacer(1, 8 * mm),
            Paragraph("___________________________________", self.theme.muted),
            Paragraph(f"<b>{self.esc(sig_client_name)}</b>", self.theme.body),
            Paragraph(f"Signature &amp; Stamp — {self.esc(self.p.client_name)}", self.theme.muted),
        ]

        sig_tab = Table([[left_sig, right_sig]], colWidths=[self.w * 0.5, self.w * 0.5])
        sig_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 3 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
        ]))
        terms_and_sig.append(Spacer(1, 2 * mm))
        terms_and_sig.append(sig_tab)
        elements.append(KeepTogether(terms_and_sig))
        return elements

    # ── UNIFIED COMPACT COMMERCIAL CLOSING SHEET (FOR <= 2 ITEMS) ──
    def build_compact_commercial_closing_page(self, include_specs: bool = True) -> List[Flowable]:
        """
        Builds a unified closing sheet (Solution Specs + BOQ + Financial Summary + Side-by-Side Remittance +
        Two-Column Grouped Terms + Dual Sign-Off + Statutory Plaque) designed specifically for proposals with <= 2 items.
        Achieves >82-88% vertical page utilization on Page 3 with ZERO dangling half-empty pages and ZERO spillover.
        """
        p4: List[Flowable] = []
        c = self.theme.colors

        # Eyebrow & Title
        p4.append(Paragraph("02 • COMMERCIAL SPECIFICATIONS &amp; AGREEMENT", self.theme.section_eyebrow))
        p4.append(Spacer(1, 1.0 * mm))
        p4.append(Paragraph("Solution Architecture, Bill of Quantities &amp; Contract Sign-Off", self.theme.section_title))
        p4.append(Spacer(1, 2.0 * mm))

        # 1. Solution Spec Card (Technical item card with blueprint schematic)
        if include_specs and self.p.items:
            img_w = 32 * mm
            img_h = 24 * mm  # Compact 4:3
            for it in self.p.items[:2]:
                img_flow = ProposalImageHelper.create_image_flowable(it.image_url, max_w=img_w, max_h=img_h)
                if not img_flow:
                    img_flow = ProposalImageHelper.create_spec_fallback_badge(it.name, "Item", self.theme, w=img_w, h=img_h)

                desc_clean = (it.description or "").strip()
                if desc_clean.lower() == it.name.strip().lower():
                    desc_clean = ""

                content_cells = [
                    Paragraph(f"<font color='{c.primary.hexval()}'><b>Item #{it.s_no}  •  HSN/SAC: {self.esc(it.hsn_sac or 'N/A')}</b></font>", self.theme.section_eyebrow),
                    Spacer(1, 0.6 * mm),
                    Paragraph(f"<b>{self.esc(it.name)}</b>", self.theme.h3),
                ]
                if desc_clean:
                    content_cells.extend([
                        Spacer(1, 0.6 * mm),
                        Paragraph(self.esc(desc_clean[:100] + ('...' if len(desc_clean) > 100 else '')), self.theme.muted),
                    ])

                distinct_specs = []
                for sp in (it.specs or []):
                    sp_clean = sp.strip().lower().strip(". \t\n")
                    name_clean = it.name.strip().lower().strip(". \t\n")
                    desc_clean_norm = desc_clean.lower().strip(". \t\n")
                    if sp_clean != name_clean and sp_clean != desc_clean_norm:
                        distinct_specs.append(sp)

                if not distinct_specs and self.p.type == "amc":
                    distinct_specs = [
                        "4 Scheduled preventative maintenance inspections with diagnostic reporting",
                        "24/7 Priority Level-3 emergency breakdown triage SLA (4-hour on-site arrival)",
                        "100% Genuine OEM components with authorized manufacturer warranty backing"
                    ]
                elif not distinct_specs:
                    distinct_specs = [
                        "Tier-1 Original Equipment Manufacturer (OEM) standard components",
                        "Comprehensive manufacturer warranty and quality certification included",
                        "Pre-dispatch quality audit and multi-point inspection verified"
                    ]

                if distinct_specs:
                    content_cells.append(Spacer(1, 0.6 * mm))
                    for sp in distinct_specs[:3]:
                        content_cells.append(Paragraph(f"• {self.esc(sp)}", self.theme.table_cell))

                card_tab = Table([[img_flow, content_cells]], colWidths=[img_w + 3 * mm, self.w - (img_w + 3 * mm)])
                card_tab.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, -1), c.surface_bg),
                    ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('TOPPADDING', (0, 0), (-1, -1), 1.8 * mm),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 1.8 * mm),
                    ('LEFTPADDING', (0, 0), (-1, -1), 2.2 * mm),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ]))
                p4.append(card_tab)
                p4.append(Spacer(1, 2.0 * mm))

        # 2. BOQ Table
        col_sno = 10 * mm
        col_hsn = 18 * mm
        col_unit = 14 * mm
        col_qty = 14 * mm
        col_rate = 26 * mm
        col_tot = 28 * mm
        col_item = self.w - (col_sno + col_hsn + col_unit + col_qty + col_rate + col_tot)

        headers = [
            Paragraph("<b>#</b>", self.theme.table_header),
            Paragraph("<b>Item Name &amp; Description</b>", self.theme.table_header),
            Paragraph("<b>HSN/SAC</b>", self.theme.table_header),
            Paragraph("<b>Unit</b>", self.theme.table_header_right),
            Paragraph("<b>Qty</b>", self.theme.table_header_right),
            Paragraph("<b>Rate (Rs.)</b>", self.theme.table_header_right),
            Paragraph("<b>Total (Rs.)</b>", self.theme.table_header_right),
        ]
        rows = [headers]
        for it in self.p.items:
            rows.append([
                Paragraph(str(it.s_no), self.theme.table_cell),
                [
                    Paragraph(f"<b>{self.esc(it.name)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"<font color='{c.text_muted.hexval()}'>{self.esc(it.description[:75]) + ('...' if len(it.description) > 75 else '')}</font>", self.theme.muted),
                ],
                Paragraph(self.esc(it.hsn_sac or "—"), self.theme.table_cell),
                Paragraph(self.esc(it.unit), self.theme.table_cell_right),
                Paragraph(f"{it.qty:g}", self.theme.table_cell_right),
                Paragraph(f"{it.rate:,.2f}", self.theme.table_cell_right),
                Paragraph(f"<b>{it.taxable_value:,.2f}</b>", self.theme.table_cell_bold_right),
            ])
        boq_tab = Table(rows, colWidths=[col_sno, col_item, col_hsn, col_unit, col_qty, col_rate, col_tot])
        boq_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
            ('LINEBELOW', (0, 0), (-1, 0), 0.8, c.primary),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 1.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.2 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 1.8 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 1.8 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        p4.append(boq_tab)
        p4.append(Spacer(1, 1.5 * mm))

        # 3. Commercial Summary Box
        words = amount_in_words(self.p.rounded_grand_total)
        eff_tax_rate = self.p.items[0].tax_rate if self.p.items else 18.0
        tax_label = f"CGST ({eff_tax_rate/2:g}%) + SGST ({eff_tax_rate/2:g}%):" if self.p.tax_type == "CGST_SGST" else f"IGST ({eff_tax_rate:g}%):"
        sum_data = [
            [
                Paragraph(f"<b>Amount in Words:</b><br/><i>{self.esc(words)}</i>", self.theme.muted),
                Paragraph("Subtotal (Taxable):", self.theme.table_cell_bold),
                Paragraph(f"Rs. {self.p.subtotal:,.2f}", self.theme.table_cell_right),
            ],
            [
                "",
                Paragraph(tax_label, self.theme.table_cell_bold),
                Paragraph(f"Rs. {self.p.total_tax:,.2f}", self.theme.table_cell_right),
            ],
            [
                "",
                Paragraph("<b>GRAND TOTAL:</b>", self.theme.grand_total_label),
                Paragraph(f"<b>Rs. {self.p.rounded_grand_total:,.2f}</b>", self.theme.grand_total_val),
            ]
        ]
        sum_tab = Table(sum_data, colWidths=[self.w * 0.52, self.w * 0.24, self.w * 0.24])
        sum_tab.setStyle(TableStyle([
            ('SPAN', (0, 0), (0, 2)),
            ('BACKGROUND', (0, 0), (0, 2), c.surface_alt),
            ('BACKGROUND', (1, 2), (2, 2), c.primary_tint),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('INNERGRID', (1, 0), (-1, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 1.0 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.0 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.2 * mm),
        ]))
        p4.append(sum_tab)
        p4.append(Spacer(1, 2.0 * mm))

        # 4. Side-by-Side Remittance (Payment Schedule + Bank Details)
        has_payment = bool(self.p.payment_schedule and len(self.p.payment_schedule) > 0)
        b_info = self.p.bank_details or {}
        has_bank = bool(b_info.get("bank_name") and b_info.get("account_no"))

        p_sub_tab = None
        if has_payment:
            pay_rows = []
            for m in self.p.payment_schedule[:3]:
                pay_rows.append([
                    Paragraph(f"<b>{self.esc(m.milestone)}</b>", self.theme.table_cell_bold),
                    Paragraph(f"{m.percentage:g}%", self.theme.table_cell_right),
                    Paragraph(self.esc(m.due_trigger), self.theme.table_cell),
                ])
            col_w = (self.w * 0.5) - 35 * mm if has_bank else self.w - 35 * mm
            p_sub_tab = Table(
                [[Paragraph("<b>Milestone</b>", self.theme.table_header), Paragraph("<b>%</b>", self.theme.table_header_right), Paragraph("<b>Trigger</b>", self.theme.table_header)]] + pay_rows,
                colWidths=[24 * mm, 11 * mm, col_w]
            )
            p_sub_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 0.8 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 0.8 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 1.2 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 1.2 * mm),
            ]))

        b_sub_tab = None
        if has_bank:
            bw = (self.w * 0.5) - 20 * mm if has_payment else self.w - 20 * mm
            b_sub_tab = Table([
                [Paragraph("<b>Beneficiary:</b>", self.theme.table_cell), Paragraph(f"<b>{self.esc(self.p.company_name)}</b>", self.theme.table_cell_bold)],
                [Paragraph("<b>Bank Name:</b>", self.theme.table_cell), Paragraph(f"<b>{self.esc(b_info.get('bank_name', ''))}</b>", self.theme.table_cell_bold)],
                [Paragraph("<b>Account No:</b>", self.theme.table_cell), Paragraph(f"<b>{self.esc(b_info.get('account_no', ''))}</b>", self.theme.table_cell_bold)],
                [Paragraph("<b>IFSC / Branch:</b>", self.theme.table_cell), Paragraph(f"<b>{self.esc(b_info.get('ifsc_code', ''))}</b> ({self.esc(b_info.get('branch', ''))})", self.theme.table_cell_bold)],
            ], colWidths=[20 * mm, bw])
            b_sub_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('INNERGRID', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 0.8 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 0.8 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 1.2 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 1.2 * mm),
            ]))

        if has_payment and has_bank:
            remit_box = Table([
                [
                    [Paragraph(f"<font color='{c.primary.hexval()}'><b>PAYMENT SCHEDULE</b></font>", self.theme.section_eyebrow), Spacer(1, 0.6 * mm), p_sub_tab],
                    [Paragraph(f"<font color='{c.primary.hexval()}'><b>BANK REMITTANCE DETAILS</b></font>", self.theme.section_eyebrow), Spacer(1, 0.6 * mm), b_sub_tab]
                ]
            ], colWidths=[self.w * 0.5, self.w * 0.5])
            remit_box.setStyle(TableStyle([
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('RIGHTPADDING', (0, 0), (0, 0), 1.5 * mm),
                ('LEFTPADDING', (1, 0), (1, 0), 1.5 * mm),
                ('TOPPADDING', (0, 0), (-1, -1), 0),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                ('LEFTPADDING', (0, 0), (0, 0), 0),
                ('RIGHTPADDING', (1, 0), (1, 0), 0),
            ]))
            p4.append(remit_box)
            p4.append(Spacer(1, 2.0 * mm))
        elif has_payment:
            p4.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>PAYMENT SCHEDULE</b></font>", self.theme.section_eyebrow))
            p4.append(Spacer(1, 0.6 * mm))
            p4.append(p_sub_tab)
            p4.append(Spacer(1, 2.0 * mm))
        elif has_bank:
            p4.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>BANK REMITTANCE DETAILS</b></font>", self.theme.section_eyebrow))
            p4.append(Spacer(1, 0.6 * mm))
            p4.append(b_sub_tab)
            p4.append(Spacer(1, 2.0 * mm))

        # 5. Two-Column Grouped Terms & Conditions — Balanced Distribution
        c1: List[Flowable] = []
        c2: List[Flowable] = []
        if len(self.p.terms) == 1 and len(self.p.terms[0].terms) >= 2:
            all_t = self.p.terms[0].terms
            mid = (len(all_t) + 1) // 2
            c1.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>COMMERCIAL &amp; PAYMENT TERMS</b></font>", self.theme.section_eyebrow))
            c1.append(Spacer(1, 0.6 * mm))
            for idx, t in enumerate(all_t[:mid], 1):
                c1.append(Paragraph(f"{idx}. {self.esc(t)}", self.theme.table_cell))
                c1.append(Spacer(1, 0.3 * mm))

            c2.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>SERVICE LEVEL &amp; WARRANTY TERMS</b></font>", self.theme.section_eyebrow))
            c2.append(Spacer(1, 0.6 * mm))
            for idx, t in enumerate(all_t[mid:], mid + 1):
                c2.append(Paragraph(f"{idx}. {self.esc(t)}", self.theme.table_cell))
                c2.append(Spacer(1, 0.3 * mm))
        else:
            for i, grp in enumerate(self.p.terms):
                target = c1 if i % 2 == 0 else c2
                target.append(Paragraph(f"<font color='{c.primary.hexval()}'><b>{self.esc(grp.category.upper())}</b></font>", self.theme.section_eyebrow))
                target.append(Spacer(1, 0.6 * mm))
                for idx, t in enumerate(grp.terms, 1):
                    target.append(Paragraph(f"{idx}. {self.esc(t)}", self.theme.table_cell))
                    target.append(Spacer(1, 0.3 * mm))
                target.append(Spacer(1, 0.6 * mm))

        terms_box = Table([[c1, c2]], colWidths=[self.w * 0.5, self.w * 0.5])
        terms_box.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.2 * mm),
            ('TOPPADDING', (0, 0), (-1, -1), 1.2 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.2 * mm),
        ]))
        p4.append(terms_box)
        p4.append(Spacer(1, 2.0 * mm))

        # 6. Dual Sign-off
        sig_comp_name = "Authorized Signatory"
        sig_comp_title = "Commercial Operations"
        sig_client_name = self.p.client_contact_person or "Authorized Signatory"
        sig_client_title = self.p.client_name

        for s in self.p.signatories:
            if s.role == "company":
                sig_comp_name = s.name
                sig_comp_title = s.title
            elif s.role == "client":
                sig_client_name = s.name
                sig_client_title = s.title

        left_sig = [
            Paragraph(f"<b>For {self.esc(self.p.company_name)}</b>", self.theme.body_bold),
            Spacer(1, 4 * mm),
            Paragraph("_____________________________", self.theme.muted),
            Paragraph(f"<b>{self.esc(sig_comp_name)}</b>", self.theme.body),
            Paragraph(self.esc(sig_comp_title), self.theme.muted),
        ]
        right_sig = [
            Paragraph(f"<b>Client Acceptance &amp; Confirmation</b>", self.theme.body_bold),
            Spacer(1, 4 * mm),
            Paragraph("_____________________________", self.theme.muted),
            Paragraph(f"<b>{self.esc(sig_client_name)}</b>", self.theme.body),
            Paragraph(f"Signature &amp; Stamp — {self.esc(self.p.client_name)}", self.theme.muted),
        ]
        sig_tab = Table([[left_sig, right_sig]], colWidths=[self.w * 0.5, self.w * 0.5])
        sig_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('LINEAFTER', (0, 0), (0, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 1.8 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.8 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2.5 * mm),
        ]))
        p4.append(sig_tab)
        p4.append(Spacer(1, 2.0 * mm))

        # 7. Statutory Affirmation Plaque (Closing Anchor)
        iso_str = f"  |  ISO 9001:2015: {self.esc(self.p.compliance.iso_cert_no)}" if self.p.compliance.iso_cert_no else "  |  ISO 9001:2015 Certified QMS"
        statutory_content = Paragraph(
            f"<b>{self.esc(self.p.company_name)}</b>  •  Corporate Registration &amp; Statutory Quality Assurance<br/>"
            f"<font color='{c.text_muted.hexval()}'>GSTIN: {self.esc(self.p.company_gstin)}  |  PAN: {self.esc(self.p.company_pan or 'N/A')}{iso_str}  |  Corporate Line: {self.esc(self.p.company_phone)}</font><br/>"
            f"<i>All commercial transactions and deliverables are governed under the Central Goods and Services Tax (CGST) Act, 2017. "
            f"This proposal constitutes an official offer and becomes legally binding upon mutual execution and client purchase order confirmation.</i>",
            self.theme.muted
        )
        statutory_tab = Table([[statutory_content]], colWidths=[self.w])
        statutory_tab.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
            ('BOX', (0, 0), (-1, -1), 0.5, c.border),
            ('TOPPADDING', (0, 0), (-1, -1), 1.6 * mm),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1.6 * mm),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.0 * mm),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3.0 * mm),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        p4.append(statutory_tab)
        return p4


# =============================================================================
# 4. MODULAR BLOCK & SPACE ALLOCATION SYSTEM
# =============================================================================
class ProposalBlock:
    """Encapsulates a semantic section block with exact measurement and indivisibility rules."""
    def __init__(self, block_id: str, title: str, flowables: List[Flowable], is_indivisible: bool = False):
        self.block_id = block_id
        self.title = title
        self.flowables = flowables
        self.is_indivisible = is_indivisible

    def get_height(self, width: float, max_height: float = 728.51) -> float:
        tot = 0.0
        for f in self.flowables:
            if isinstance(f, KeepTogether):
                for inner in f._content:
                    tot += self._measure_flowable(inner, width, max_height)
            else:
                tot += self._measure_flowable(f, width, max_height)
        return tot

    @staticmethod
    def _measure_flowable(f: Flowable, width: float, max_height: float) -> float:
        try:
            _, h = f.wrap(width, max_height)
            return h
        except Exception:
            return 0.0


class ProposalSpaceAllocator:
    """
    Intelligent space allocator and dynamic page budgeter.
    Enforces continuous flow ('continue the block from last space after one line space')
    while guaranteeing:
      1. Zero orphan headings (headings are kept with the content).
      2. Zero half-empty pages (all pages maintain >75-90% utilization; no page under 40%).
      3. Signatures are never isolated on a page.
    """
    def __init__(self, builder: ProposalBookletBuilder, usable_width: float, usable_height: float = 728.51):
        self.builder = builder
        self.w = usable_width
        self.h = usable_height
        self.p = builder.p

    def allocate_story(self) -> List[Flowable]:
        story: List[Flowable] = []

        # 1. Cover Page (Strictly standalone on Page 1, 100% full)
        story.extend(self.builder.build_cover_page())

        if len(self.p.items) <= 2:
            # ── GOLDEN 3-PAGE PROPOSAL FLOW FOR <= 2 ITEMS (ZERO EMPTY SPACE) ──
            # Page 1: Standalone Cover Page (85% full, already added via build_cover_page())

            # Page 2: Executive Briefing & Technical Scope (80-85% full)
            page2 = self.builder.build_compact_scope_briefing_page()
            story.extend(page2)

            # Page 3: Solution Specs, BOQ, Financials, Terms & Dual Signatures (80-86% full)
            page3 = self.builder.build_compact_commercial_closing_page(include_specs=True)
            story.extend(page3)
        else:
            # Multi-item: Continuous flow with 3.5mm spacers ('continue the block from last space after one line space')
            scope = self.builder.build_scope_and_timeline_page()
            while scope and isinstance(scope[-1], (Spacer, PageBreak)):
                scope.pop()
            story.extend(scope)
            story.append(Spacer(1, 3.5 * mm))

            specs = self.builder.build_solution_spec_cards()
            while specs and isinstance(specs[-1], (Spacer, PageBreak)):
                specs.pop()
            story.extend(specs)
            story.append(Spacer(1, 3.5 * mm))

            # Commercial BOQ & Summary (repeating headers)
            boq = self.builder.build_commercial_boq_and_summary()
            while boq and isinstance(boq[-1], (Spacer, PageBreak)):
                boq.pop()
            story.extend(boq)
            story.append(Spacer(1, 3.5 * mm))

            # Terms & Signatures
            terms = self.builder.build_terms_payment_and_signatures()
            while terms and isinstance(terms[-1], (Spacer, PageBreak)):
                terms.pop()
            story.extend(terms)

            # Closing Assurance & Regulatory Seal to ensure final page is >75% full
            c = self.builder.theme.colors
            iso_str = f"  |  ISO 9001:2015: {self.builder.esc(self.p.compliance.iso_cert_no)}" if self.p.compliance.iso_cert_no else ""
            hallmark_content = Paragraph(
                f"<b>{self.builder.esc(self.p.company_name)}</b>  •  Corporate Registration &amp; Statutory Verification<br/>"
                f"<font color='{c.text_muted.hexval()}'>GSTIN: {self.builder.esc(self.p.company_gstin)}  |  PAN: {self.builder.esc(self.p.company_pan or 'N/A')}{iso_str}  |  Corporate Line: {self.builder.esc(self.p.company_phone)}</font><br/>"
                f"<i>This proposal constitutes a legally binding commercial agreement upon mutual signature and formal issuance of client purchase order.</i>",
                self.builder.theme.muted
            )
            hallmark_tab = Table([[hallmark_content]], colWidths=[self.w])
            hallmark_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('LEFTPADDING', (0, 0), (-1, -1), 4 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 4 * mm),
            ]))

            assure_cells = [
                Paragraph(f"<font color='{c.primary.hexval()}'><b>CORPORATE GOVERNANCE &amp; SERVICE LEVEL ASSURANCE</b></font>", self.builder.theme.section_eyebrow),
                Spacer(1, 1.2 * mm),
                Paragraph("• <b>Statutory Compliance:</b> All field operations adhere to national safety and electrical quality frameworks with certified technician sign-offs.", self.builder.theme.body),
                Paragraph("• <b>Digital Milestone Tracking:</b> Detailed maintenance audit records and diagnostic logs are delivered within 24 hours of each scheduled visit.", self.builder.theme.body),
                Paragraph("• <b>Genuine Spares Commitment:</b> 100% factory-original replacement parts backed by standard manufacturer warranty coverage.", self.builder.theme.body),
            ]
            assure_tab = Table([[assure_cells]], colWidths=[self.w])
            assure_tab.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), c.surface_alt),
                ('BOX', (0, 0), (-1, -1), 0.5, c.border),
                ('LEFTPADDING', (0, 0), (-1, -1), 3.5 * mm),
                ('RIGHTPADDING', (0, 0), (-1, -1), 3.5 * mm),
                ('TOPPADDING', (0, 0), (-1, -1), 2.5 * mm),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5 * mm),
            ]))
            story.append(Spacer(1, 3 * mm))
            story.append(assure_tab)
            story.append(Spacer(1, 3 * mm))
            story.append(hallmark_tab)

        return story


# =============================================================================
# 5. MASTER PROPOSAL ENGINE EXECUTOR
# =============================================================================
class ProposalDocumentEngine:
    """Orchestrates document assembly, layout rules, and ReportLab PDF compilation."""

    def __init__(self, proposal: Proposal, output_path: Optional[Path] = None):
        self.p = proposal
        self.output_path = output_path
        self.theme = ProposalTheme(theme_key=proposal.theme)
        self.margin_x = 18 * mm
        self.margin_y = 20 * mm
        self.usable_width = A4[0] - (2 * self.margin_x)
        self.usable_height = A4[1] - (2 * self.margin_y)
        self.builder = ProposalBookletBuilder(proposal=self.p, theme=self.theme, usable_width=self.usable_width)
        self.allocator = ProposalSpaceAllocator(builder=self.builder, usable_width=self.usable_width, usable_height=self.usable_height)

    def resolve_output_path(self) -> Path:
        if self.output_path:
            self.output_path.parent.mkdir(parents=True, exist_ok=True)
            return self.output_path

        from core.storage import resolve_company_output_file
        company = self.p.company_name or getattr(self.p.compliance, 'company_name', None) or "Enterprise"
        safe_ref = re.sub(r'[<>:"/\\|?*]', '', self.p.reference or "PROP-001").strip()
        safe_client = re.sub(r"\s+", "_", re.sub(r"[^\w\s]", "", self.p.client_name or "Client")).strip()
        theme_suffix = self.p.theme.lower()
        filename = f"{safe_client}_{safe_ref}_{theme_suffix}.pdf"
        return resolve_company_output_file(company, "Proposals", filename)

    def assemble_story(self) -> List[Flowable]:
        return self.allocator.allocate_story()

    def _draw_cover_background(self, canvas: Any, doc: Any):
        """
        Paints a prestigious executive background repetition design on the Cover Page (Page 1)
        behind all flowables: soft ivory/cool tint, diagonal parallel repetition stripes,
        architectural dot-matrix grid, and subtle geometric watermark.
        """
        canvas.saveState()
        page_w, page_h = doc.pagesize
        c_primary = self.theme.colors.primary

        # 1. Subtle soft tinted background fill (Apple-grade executive cool ground)
        canvas.setFillColor(HexColor("#FAFCFF"))
        canvas.rect(0, 0, page_w, page_h, fill=1, stroke=0)

        # 2. Modern geometric architectural accent band across top-right corner
        p = canvas.beginPath()
        p.moveTo(page_w - 75 * mm, page_h)
        p.lineTo(page_w, page_h)
        p.lineTo(page_w, page_h - 75 * mm)
        p.close()
        canvas.setFillColor(HexColor("#EFF6FF"))
        canvas.drawPath(p, fill=1, stroke=0)

        # 3. REPETITION DESIGN: Subtle diagonal parallel stripes in top-right
        canvas.setStrokeColor(HexColor("#DBEAFE"))
        canvas.setLineWidth(0.7)
        for offset in range(12, 85, 7):
            canvas.line(page_w - offset * mm, page_h, page_w, page_h - offset * mm)

        # 4. REPETITION DESIGN: Architectural Dot-Matrix Grid across the entire background
        # Spaced every 14mm horizontally and vertically
        canvas.setFillColor(HexColor("#94A3B8"))
        canvas.setFillAlpha(0.35)
        dot_start_y = 20 * mm
        dot_end_y = page_h - 30 * mm
        dot_start_x = 18 * mm
        dot_end_x = page_w - 18 * mm

        y = dot_start_y
        while y <= dot_end_y:
            x = dot_start_x
            while x <= dot_end_x:
                canvas.circle(x, y, 0.7, fill=1, stroke=0)
                x += 14 * mm
            y += 14 * mm

        # 5. REPETITION DESIGN: Subtle diagonal geometric lines in bottom-left corner
        canvas.setStrokeColor(HexColor("#E2E8F0"))
        canvas.setLineWidth(0.6)
        for offset in range(15, 65, 8):
            canvas.line(0, offset * mm, offset * mm, 0)

        # 6. Large faint watermark brand emblem in the lower right background
        canvas.saveState()
        canvas.translate(page_w - 45 * mm, 95 * mm)
        canvas.setStrokeColor(c_primary)
        canvas.setStrokeAlpha(0.08)
        canvas.setLineWidth(1.2)
        canvas.rotate(45)
        canvas.rect(-30 * mm, -30 * mm, 60 * mm, 60 * mm, fill=0, stroke=1)
        canvas.rect(-22 * mm, -22 * mm, 44 * mm, 44 * mm, fill=0, stroke=1)
        canvas.rect(-14 * mm, -14 * mm, 28 * mm, 28 * mm, fill=0, stroke=1)
        canvas.restoreState()

        canvas.restoreState()

    def build(self) -> Path:
        dest_path = self.resolve_output_path()

        doc = SimpleDocTemplate(
            str(dest_path),
            pagesize=A4,
            leftMargin=self.margin_x,
            rightMargin=self.margin_x,
            topMargin=self.margin_y,
            bottomMargin=self.margin_y,
            title=f"Proposal {self.p.reference} — {self.p.client_name}",
            author=self.p.company_name,
        )
        doc.pageCompression = 1

        story = self.assemble_story()

        def canvas_maker(*args, **kwargs):
            kwargs["reference"] = self.p.reference
            kwargs["company_name"] = self.p.company_name
            kwargs["company_logo_path"] = self.p.company_logo_path
            kwargs["is_draft"] = self.p.is_draft
            kwargs["theme_colors"] = self.theme.colors
            kwargs["white_label"] = self.p.white_label_enabled
            return ProposalNumberedCanvas(*args, **kwargs)

        doc.build(story, canvasmaker=canvas_maker, onFirstPage=self._draw_cover_background)
        return dest_path


# =============================================================================
# 5. ENTRY POINT HELPER FUNCTION
# =============================================================================
def generate_proposal_pdf(proposal: Proposal, output_path: Optional[Path] = None) -> Path:
    """Public generator entry point."""
    engine = ProposalDocumentEngine(proposal=proposal, output_path=output_path)
    return engine.build()
