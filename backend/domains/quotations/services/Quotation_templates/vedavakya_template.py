"""
Vedavakya Original PDF Engine — Professional, full-A4 PDF quotation generator using ReportLab.
Perfectly synced to the client's original layout design and alignment rules.
"""
import os
import sys
import html
from pathlib import Path
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    Image, HRFlowable, KeepTogether, PageBreak
)
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

import os

FONT_REGULAR = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
FONT_ITALIC = "Helvetica-Oblique"
FONT_BOLD_ITALIC = "Helvetica-BoldOblique"

try:
    windir = os.environ.get("WINDIR", "C:\\Windows")
    base_font_dir = os.path.join(windir, "Fonts")
    if os.path.exists(os.path.join(base_font_dir, "LFAX.TTF")):
        pdfmetrics.registerFont(TTFont("Lucida Fax", os.path.join(base_font_dir, "LFAX.TTF")))
        pdfmetrics.registerFont(TTFont("Lucida Fax-Bold", os.path.join(base_font_dir, "LFAXD.TTF")))
        pdfmetrics.registerFont(TTFont("Lucida Fax-Italic", os.path.join(base_font_dir, "LFAXI.TTF")))
        pdfmetrics.registerFont(TTFont("Lucida Fax-BoldItalic", os.path.join(base_font_dir, "LFAXDI.TTF")))
        
        registerFontFamily(
            "Lucida Fax",
            normal="Lucida Fax",
            bold="Lucida Fax-Bold",
            italic="Lucida Fax-Italic",
            boldItalic="Lucida Fax-BoldItalic"
        )
        FONT_REGULAR = "Lucida Fax"
        FONT_BOLD = "Lucida Fax-Bold"
        FONT_ITALIC = "Lucida Fax-Italic"
        FONT_BOLD_ITALIC = "Lucida Fax-BoldItalic"
        print("Lucida Fax registered successfully!")
except Exception as e:
    print(f"Error registering Lucida Fax: {e}")

PAGE_W, PAGE_H = A4  # 595.27 x 841.89 points


class CountingCanvas(canvas.Canvas):
    last_page_count = 1
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []
        
    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()
        
    def save(self):
        num_pages = len(self._saved_page_states)
        CountingCanvas.last_page_count = num_pages
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_page_number(num_pages)
            super().showPage()
        super().save()

    def _draw_page_number(self, page_count):
        if page_count > 1:
            self.saveState()
            pw, ph = self._pagesize
            self.setFont("Helvetica", 8.5)
            self.setFillColor(HexColor("#94a3b8"))
            page_str = f"Page {self._pageNumber} of {page_count}"
            self.drawRightString(pw - 14*mm, 7.5*mm, page_str)
            self.restoreState()


def _hex(hex_str: str):
    try:
        return HexColor(hex_str)
    except Exception:
        return HexColor("#312E81")  # Default Deep Indigo


def _fmt_date(date_str: str, fmt: str) -> str:
    """Format an ISO date string (YYYY-MM-DD) to the requested display format."""
    try:
        dt = datetime.strptime(str(date_str), "%Y-%m-%d")
        mapping = {
            "DD-MM-YYYY": "%d-%m-%Y",
            "DD/MM/YYYY": "%d/%m/%Y",
            "MM/DD/YYYY": "%m/%d/%Y",
            "DD MMM YYYY": "%d %b %Y",
            "D MMMM YYYY": "%d %B %Y",
            "YYYY-MM-DD":  "%Y-%m-%d",
        }
        return dt.strftime(mapping.get(fmt, "%d-%m-%Y"))
    except Exception:
        return str(date_str) if date_str else ""


def generate_pdf(context: dict, template_config: dict = None) -> Path:
    """
    Generate a professional A4 PDF quotation using ReportLab.
    Matches the clean centered layout from the original pdf_service.py.
    """
    import re
    tc = template_config or {}

    # — Theme Colors —
    primary_hex = "#312E81" # Deep Indigo ALWAYS for QUOTATION and BOQ
    accent_hex = tc.get("accent_color", "#1E1B4B")
    PC = _hex(primary_hex)
    AC = _hex(accent_hex)

    # — Section Toggles & Formats —
    show_logo = bool(tc.get("show_logo", False))
    show_salutation = tc.get("show_salutation", True)
    show_intro = tc.get("show_introduction", True)
    show_scope = tc.get("show_scope_of_work", True)
    show_bank = tc.get("show_bank_details", False)
    show_sig = tc.get("show_signature_block", True)
    footer_text = tc.get("footer_text", "Thank you for your business!")
    date_fmt = tc.get("date_format", "DD/MM/YYYY")

    theme_name = tc.get("theme_name", "professional")
    
    # Theme Structural Overrides
    if theme_name == "minimal":
        tc["show_top_border"] = False
        tc["show_page_border"] = False
        tc["header_style"] = "centered"
        tc["table_header_size"] = 10.0
    elif theme_name == "bold":
        tc["show_top_border"] = True
        tc["show_page_border"] = True
        tc["header_style"] = "classic_left_right"
        tc["table_header_size"] = 11.0
        tc["company_name_bold"] = True
    elif theme_name == "corporate":
        tc["show_top_border"] = False
        tc["show_page_border"] = True
        tc["header_style"] = "classic_left_right"
        tc["subject_size"] = 12.0
    elif theme_name == "classic":
        tc["show_top_border"] = True
        tc["show_page_border"] = False
        tc["header_style"] = "centered"
    else:
        # professional
        pass

    # Output directory setup
    from core.storage import resolve_company_output_file, get_dedicated_temp_file, mirror_to_root_output
    ref_no = context.get("ref_no", "DRAFT")

    # Build PDF filename: PartyName_Last4DigitsOfRefNo
    raw_party = context.get("client_name", "Enterprise") or "Enterprise"
    safe_party = re.sub(r"[^\w\s]", "", raw_party).strip()
    safe_party = re.sub(r"\s+", "_", safe_party)
    
    # Get Company Name for the folder
    raw_company = context.get("company_name", "Enterprise") or "Enterprise"

    # Last 4 digits of ref_no (strip non-digits first)
    ref_digits = re.sub(r"\D", "", ref_no)
    last4 = ref_digits[-4:] if len(ref_digits) >= 4 else ref_digits.zfill(4)
    pdf_filename = f"{safe_party}_{last4}.pdf"
    
    custom_out = tc.get("output_path")
    if custom_out:
        pdf_path = Path(str(custom_out)).resolve()
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        client_output_dir = pdf_path.parent
    else:
        # Store per company name (Scalable to 1M+ tenants)
        pdf_path = resolve_company_output_file(raw_company, "Quotations", pdf_filename)
        client_output_dir = pdf_path.parent

    # Save original user preferences for auto-scaling base
    body_text_size_base = float(tc.get("body_text_size", 9.0))
    table_cell_size_base = float(tc.get("table_cell_size", 8.5))
    table_header_size_base = float(tc.get("table_header_size", 9.0))
    
    subject_size_base = float(tc.get("subject_size", 11.0))
    scope_heading_size_base = float(tc.get("scope_heading_size", 10.5))
    heading_size_base = float(tc.get("heading_size", 10.5))

    # Inner render function
    def build_pdf_attempt(scale_factor: float, target_pdf_path: str, include_multi_blocks: bool = True) -> int:
        p_size = A5 if str(tc.get("paper_size", "A4")).upper() == "A5" else A4
        doc = SimpleDocTemplate(
            target_pdf_path,
            pagesize=p_size,
            topMargin=10.0 * mm if p_size == A5 else 12.7 * mm,
            bottomMargin=16.0 * mm if p_size == A5 else 22.0 * mm,
            leftMargin=10.0 * mm if p_size == A5 else 12.7 * mm,
            rightMargin=10.0 * mm if p_size == A5 else 12.7 * mm,
            title=f"Quotation {ref_no}",
            pageCompression=1,
        )

        # — Advanced Styling Settings (Scaled dynamically) —
        header_style = tc.get("header_style", "classic_left_right")
        
        comp_name_color = tc.get("comp_name_color", "#E50914") # Red company color
        comp_name_font = tc.get("comp_name_font", FONT_BOLD)
        comp_name_size = float(tc.get("comp_name_size", 19.0)) # Company name size remains prominent, doesn't need scaling
        
        # Font scaling factor is capped between 0.8 and 1.33 relative to 9.0pt base
        font_scale = min(1.33, max(0.8, scale_factor))
        
        subject_color = tc.get("subject_color", "#0f172a")
        subject_font = tc.get("subject_font", FONT_BOLD)
        subject_size = max(11.0, min(15.0, subject_size_base * font_scale))
        
        scope_heading_color = tc.get("scope_heading_color", "#0f172a")
        scope_heading_font = tc.get("scope_heading_font", FONT_BOLD)
        scope_heading_size = max(10.0, min(14.0, scope_heading_size_base * font_scale))
        
        heading_color = tc.get("heading_color", "#0f172a")
        heading_font = tc.get("heading_font", FONT_BOLD)
        heading_size = max(10.0, min(14.0, heading_size_base * font_scale))

        # Auto-adjust bounds: stay within user's target range 9-12 for body and cells
        body_text_size = max(9.0, min(12.0, body_text_size_base * font_scale))
        table_cell_size = max(8.5, min(11.5, table_cell_size_base * font_scale))
        table_header_size = max(9.0, min(12.0, table_header_size_base * font_scale))

        usable_w = PAGE_W - 25.4 * mm # 12.7mm margins on each side
        
        # ReportLab Stylesheet Setup
        base_styles = getSampleStyleSheet()
        styles = {}
        styles["Normal"] = base_styles["Normal"]
        
        styles["CompName"] = ParagraphStyle(
            "CompName",
            parent=styles["Normal"],
            fontName=comp_name_font,
            fontSize=comp_name_size,
            leading=comp_name_size + 4,
            textColor=_hex(comp_name_color),
            alignment=TA_CENTER if header_style == "centered" else TA_LEFT,
            spaceAfter=3,
        )
        
        styles["CompAddr"] = ParagraphStyle(
            "CompAddr",
            parent=styles["Normal"],
            fontName=FONT_REGULAR,
            fontSize=8,
            leading=11,
            textColor=HexColor("#475569"),
            alignment=TA_CENTER if header_style == "centered" else TA_LEFT,
            spaceAfter=2,
        )
        
        styles["CompGST"] = ParagraphStyle(
            "CompGST",
            parent=styles["Normal"],
            fontName=FONT_BOLD,
            fontSize=8.5,
            leading=11,
            textColor=HexColor("#1e293b"),
            alignment=TA_CENTER if header_style == "centered" else TA_LEFT,
            spaceAfter=4,
        )
        
        styles["ClientTo"] = ParagraphStyle(
            "ClientTo",
            parent=styles["Normal"],
            fontName=FONT_REGULAR,
            fontSize=body_text_size,
            leading=body_text_size + 4,
            textColor=HexColor("#0f172a"),
        )
        
        styles["SubjectSub"] = ParagraphStyle(
            "SubjectSub",
            parent=styles["Normal"],
            fontName=subject_font,
            fontSize=subject_size,
            leading=subject_size + 4,
            textColor=_hex(subject_color),
            spaceAfter=3,
        )
        
        styles["BodyTextCustom"] = ParagraphStyle(
            "BodyTextCustom",
            parent=styles["Normal"],
            fontName=FONT_REGULAR,
            fontSize=body_text_size,
            leading=body_text_size + 3.5,
            textColor=HexColor("#1e293b"),
        )
        
        styles["BulletItem"] = ParagraphStyle(
            "BulletItem",
            parent=styles["BodyTextCustom"],
            leftIndent=15,
            firstLineIndent=-15,
        )
        
        styles["BodyBoldCustom"] = ParagraphStyle(
            "BodyBoldCustom",
            parent=styles["BodyTextCustom"],
            fontName=FONT_BOLD,
        )
        
        styles["TblHdrC"] = ParagraphStyle("TblHdrC", fontName=FONT_BOLD, fontSize=table_header_size, leading=table_header_size + 2, textColor=colors.white, alignment=TA_CENTER)
        styles["TblHdrL"] = ParagraphStyle("TblHdrL", fontName=FONT_BOLD, fontSize=table_header_size, leading=table_header_size + 2, textColor=colors.white, alignment=TA_LEFT)
        styles["TblHdrR"] = ParagraphStyle("TblHdrR", fontName=FONT_BOLD, fontSize=table_header_size, leading=table_header_size + 2, textColor=colors.white, alignment=TA_RIGHT)

        styles["TblCellC"] = ParagraphStyle("TblCellC", fontName=FONT_REGULAR, fontSize=table_cell_size, leading=table_cell_size + 2, textColor=HexColor("#1e293b"), alignment=TA_CENTER)
        styles["TblCellL"] = ParagraphStyle("TblCellL", fontName=FONT_REGULAR, fontSize=table_cell_size, leading=table_cell_size + 2, textColor=HexColor("#1e293b"), alignment=TA_LEFT)
        styles["TblCellR"] = ParagraphStyle("TblCellR", fontName=FONT_REGULAR, fontSize=table_cell_size, leading=table_cell_size + 2, textColor=HexColor("#1e293b"), alignment=TA_RIGHT)
        styles["TblCellBoldR"] = ParagraphStyle("TblCellBoldR", fontName=FONT_BOLD, fontSize=table_cell_size, leading=table_cell_size + 2, textColor=HexColor("#0f172a"), alignment=TA_RIGHT)
        
        styles["ScopeSecHeading"] = ParagraphStyle(
            "ScopeSecHeading",
            parent=styles["Normal"],
            fontName=scope_heading_font,
            fontSize=scope_heading_size,
            leading=scope_heading_size + 4,
            textColor=_hex(scope_heading_color),
            spaceAfter=4,
            keepWithNext=True,
        )
        
        styles["GeneralSecHeading"] = ParagraphStyle(
            "GeneralSecHeading",
            parent=styles["Normal"],
            fontName=heading_font,
            fontSize=heading_size,
            leading=heading_size + 4,
            textColor=_hex(heading_color),
            spaceAfter=4,
            keepWithNext=True,
        )
        
        styles["TermsItem"] = ParagraphStyle(
            "TermsItem",
            parent=styles["Normal"],
            fontName=FONT_REGULAR,
            fontSize=body_text_size - 0.5,
            leading=body_text_size + 3,
            textColor=HexColor("#334155"),
            leftIndent=15,
            firstLineIndent=-15,
            spaceAfter=3,
        )

        story = []

        # ══════════════════════════════════════════════════════
        # 1. HEADER (Centered or Classic Left/Right Layout)
        # ══════════════════════════════════════════════════════
        logo_path = context.get("company_logo_path")
        quote_date = _fmt_date(context.get("date", ""), date_fmt)

        if header_style == "classic_left_right":
            left_flowables = []
            if show_logo and logo_path and os.path.exists(str(logo_path)):
                try:
                    img = Image(str(logo_path), width=120, height=35)
                    img.hAlign = "LEFT"
                    left_flowables.append(img)
                    left_flowables.append(Spacer(1, 2))
                except Exception:
                    pass
            
            if not (show_logo and logo_path and os.path.exists(str(logo_path))):
                left_flowables.append(Paragraph(context.get("company_name", "Vedavakya"), styles["CompName"]))
            
            addr_parts = []
            if context.get("company_address"):
                addr_parts.append(context["company_address"])
            if context.get("company_city"):
                addr_parts.append(context["company_city"])
            phone_line = str(context.get("company_mobile") or "").strip()
            if phone_line:
                addr_parts.append(f"Ph: {phone_line}")
            if context.get("company_email"):
                addr_parts.append(f"Email: {context['company_email']}")
                
            if addr_parts:
                left_flowables.append(Paragraph("<br/>".join(addr_parts), styles["CompAddr"]))
                
            if context.get("company_gst"):
                left_flowables.append(Paragraph(f"GSTIN: {context['company_gst']}", styles["CompGST"]))

            right_flowables = []
            q_style = ParagraphStyle(
                "QStyle",
                parent=styles["Normal"],
                fontName=FONT_BOLD,
                fontSize=22,
                leading=26,
                textColor=PC,
                alignment=TA_RIGHT,
                spaceAfter=6,
            )
            right_flowables.append(Paragraph("QUOTATION", q_style))
            
            meta_parts = []
            meta_parts.append(f"<b>Ref No:</b> {ref_no}")
            meta_parts.append(f"<b>Date:</b> {quote_date}")
                
            meta_style = ParagraphStyle(
                "MetaStyle",
                parent=styles["Normal"],
                fontName=FONT_REGULAR,
                fontSize=9.5,
                leading=13.5,
                textColor=HexColor("#334155"),
                alignment=TA_RIGHT,
            )
            right_flowables.append(Paragraph("<br/>".join(meta_parts), meta_style))

            header_table_data = [[left_flowables, right_flowables]]
            header_table = Table(header_table_data, colWidths=[usable_w * 0.58, usable_w * 0.42])
            header_table.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
            ]))
            story.append(header_table)
        else:
            if show_logo and logo_path and os.path.exists(str(logo_path)):
                try:
                    img = Image(str(logo_path), width=usable_w, height=25 * mm)
                    img.hAlign = "CENTER"
                    story.append(img)
                except Exception:
                    pass
            else:
                story.append(Paragraph(context.get("company_name", "Vedavakya"), styles["CompName"]))
                
                addr_parts = []
                if context.get("company_address"):
                    addr_parts.append(context["company_address"])
                if context.get("company_city"):
                    addr_parts.append(context["company_city"])
                phone_line = str(context.get("company_mobile") or "").strip()
                if phone_line:
                    addr_parts.append(f"Ph: {phone_line}")
                if context.get("company_email"):
                    addr_parts.append(f"Email: {context['company_email']}")
                    
                if addr_parts:
                    story.append(Paragraph(" | ".join(addr_parts), styles["CompAddr"]))
                    
                if context.get("company_gst"):
                    story.append(Paragraph(f"GSTIN: {context['company_gst']}", styles["CompGST"]))

        # Spacing adjustment: 1 line gap above the horizontal line
        story.append(Spacer(1, 4.0 * mm * font_scale))

        # ══════════════════════════════════════════════════════
        # 2. HORIZONTAL LINE
        # ══════════════════════════════════════════════════════
        story.append(HRFlowable(width="100%", thickness=0.8, color=PC))
        
        # Spacing adjustment: 1 line gap below the horizontal line
        story.append(Spacer(1, 1.5 * mm * font_scale))

        # ══════════════════════════════════════════════════════
        # 3. QUOTE METADATA (Ref No, Date - Only for centered layout)
        # ══════════════════════════════════════════════════════
        if header_style != "classic_left_right":
            meta_data = [
                [f"Ref No: {ref_no}", f"Date: {quote_date}"],
            ]
            col_w_meta = [usable_w / len(meta_data[0])] * len(meta_data[0])
            
            meta_table = Table(meta_data, colWidths=col_w_meta)
            meta_table.setStyle(TableStyle([
                ("FONTSIZE", (0, 0), (-1, -1), 10 * scale_factor),
                ("FONTNAME", (0, 0), (-1, -1), FONT_BOLD),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4 * scale_factor),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]))
            story.append(meta_table)
            story.append(Spacer(1, 1 * mm * font_scale))

        # ══════════════════════════════════════════════════════
        # 4. CLIENT INFO ("To" Block)
        # ══════════════════════════════════════════════════════
        to_parts = []
        
        # Calculate dynamic font sizes
        c_name_size = body_text_size
        c_addr_size = body_text_size - 2
        
        if context.get('client_name'):
            to_parts.append(f"<font size={c_name_size}><b>{html.escape(context.get('client_name'))}</b></font>")
        if context.get("client_contact_person"):
            to_parts.append(f"<font size={c_name_size}>Attn: {html.escape(context['client_contact_person'])}</font>")
            
        addr_line = context.get("client_address", "")
        city = context.get("client_city", "")
        state_name = context.get("client_state_name", "")
        state_code = context.get("client_state_code", "")
        location = []
        if city:
            location.append(city)
        if state_name:
            if state_code:
                location.append(f"{state_name} ({state_code})")
            else:
                location.append(state_name)
        
        # Format the address line and preserve user's newlines (limit to max 4 lines)
        if addr_line:
            # First split by explicit newlines
            raw_lines = [l.strip() for l in addr_line.replace('\\n', '\n').split('\n') if l.strip()]
            
            # If still just one long line, try splitting by commas
            if len(raw_lines) == 1 and ',' in addr_line:
                parts = [p.strip() for p in addr_line.split(',') if p.strip()]
                raw_lines = []
                temp_line = ""
                for p in parts:
                    if len(temp_line) + len(p) > 35:
                        if temp_line: raw_lines.append(temp_line)
                        temp_line = p
                        
                    else:
                        temp_line = f"{temp_line}, {p}" if temp_line else p
                if temp_line:
                    raw_lines.append(temp_line)
                    
            addr_line = "<br/>&nbsp;&nbsp;".join([html.escape(l) for l in raw_lines])
            if location:
                addr_line += f"<br/>&nbsp;&nbsp;{', '.join(location)}"
        elif location:
            addr_line = ", ".join(location)
            
        if addr_line:
            to_parts.append(f"<font size={c_addr_size}>{addr_line}</font>")
            
        if context.get("client_gst_no"):
            to_parts.append(f"<font size={c_addr_size}>GSTIN: {html.escape(context['client_gst_no'])}</font>")
            
        to_text = f"<font size={c_name_size + 1}><b>To:</b></font>"
        for part in to_parts:
            to_text += f"<br/>&nbsp;&nbsp;{part}"

        # Spacing adjustment: 1 line spacer gap above ClientTo block
        story.append(Spacer(1, 2.5 * mm * font_scale))
        story.append(Paragraph(to_text, styles["ClientTo"]))
        story.append(Spacer(1, 3 * mm * font_scale))

        # ══════════════════════════════════════════════════════
        # 5. SUBJECT
        # ══════════════════════════════════════════════════════
        if context.get("subject"):
            story.append(Paragraph(f"<b>Subject:</b> {context['subject']}", styles["SubjectSub"]))
            story.append(Spacer(1, 3 * mm * scale_factor))

        # ══════════════════════════════════════════════════════
        # 6. SALUTATION & INTRODUCTION
        # ══════════════════════════════════════════════════════
        if show_salutation and context.get("salutation"):
            story.append(Paragraph(context["salutation"], styles["BodyTextCustom"]))
            story.append(Spacer(1, 1.5 * mm * scale_factor))

        if show_intro and context.get("introduction"):
            story.append(Paragraph(context["introduction"], styles["BodyTextCustom"]))
            story.append(Spacer(1, 4 * mm * scale_factor))

        # ══════════════════════════════════════════════════════
        # 7. BILL OF MATERIALS / BOQ TABLE (NO SCOPE IN BOQ)
        # ══════════════════════════════════════════════════════
        boq_items = context.get("boq_items", [])
        
        # Filter out any accidentally saved blank rows and re-index serial numbers
        boq_items = [item for item in boq_items if str(item.get("particulars") or "").strip() or str(item.get("description") or "").strip()]
        for i, item in enumerate(boq_items):
            item["s_no"] = i + 1

        # ══════════════════════════════════════════════════════
        # 7. BILL OF MATERIALS / BOQ TABLE
        # ══════════════════════════════════════════════════════
        story.append(Paragraph("<b>Bill of Materials:</b>", styles["GeneralSecHeading"]))

        # Beautiful 6 columns spanning exactly 510.27 points
        headers = ["Sr", "Description", "Unit", "Qty", "Unit Price (Rs.)", "Amount (Rs.)"]
        col_widths = [25, 225, 40, 40, 95, 85]

        h_row = [
            Paragraph("Sr", styles["TblHdrC"]),
            Paragraph("Description", styles["TblHdrL"]),
            Paragraph("Unit", styles["TblHdrC"]),
            Paragraph("Qty", styles["TblHdrR"]),
            Paragraph("Unit Price (Rs.)", styles["TblHdrR"]),
            Paragraph("Amount (Rs.)", styles["TblHdrR"])
        ]

        boq_data = [h_row]
        for item in boq_items:
            title = str(item.get("particulars") or "").strip()
            desc = str(item.get("description") or "").strip()
            if not title:
                title = desc
                desc = ""
            elif desc and desc == title:
                desc = ""
                
            desc_html = f"<b>{html.escape(title)}</b>"
            if desc:
                desc_html += f"<br/><font color='#4b5563'>{html.escape(desc).replace(chr(10), '<br/>')}</font>"
                
            row = [
                Paragraph(str(item.get("s_no", "")), styles["TblCellC"]),
                Paragraph(desc_html, styles["TblCellL"]),
                Paragraph(str(item.get("unit", "")), styles["TblCellC"]),
                Paragraph(str(item.get("qty", "")), styles["TblCellR"]),
                Paragraph(str(item.get("unit_price", "")).replace("Rs. ", ""), styles["TblCellR"]),
                Paragraph(str(item.get("total_price", "")).replace("Rs. ", ""), styles["TblCellBoldR"]),
            ]
            boq_data.append(row)

        padding_val = max(4.0, min(8.0, 4.0 * scale_factor))

        boq_tbl = Table(boq_data, colWidths=col_widths, repeatRows=1)
        boq_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), PC),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), table_header_size),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), padding_val),
            ("BOTTOMPADDING", (0, 0), (-1, -1), padding_val),
        ]))
        story.append(boq_tbl)
        story.append(Spacer(1, 3 * mm * scale_factor))

        # ══════════════════════════════════════════════════════
        # 8. PRICING SUMMARY / TOTALS
        # ══════════════════════════════════════════════════════
        tax_type = context.get("tax_type", "IGST")
        tax_rate = context.get("tax_rate", context.get("gst_rate", 0))
        try:
            rate_val = float(str(tax_rate).replace("%", "").strip())
        except (ValueError, AttributeError, TypeError):
            rate_val = 0.0

        gst_amount_val = context.get("gst_amount", 0)
        try:
            gst_amt_float = float(str(gst_amount_val).replace("Rs.", "").replace(",", "").strip())
        except (ValueError, AttributeError, TypeError):
            gst_amt_float = 0.0
            
        subtotal_val = context.get("subtotal", 0)
        try:
            subtotal_float = float(str(subtotal_val).replace("Rs.", "").replace(",", "").strip())
        except (ValueError, AttributeError, TypeError):
            subtotal_float = 0.0
            
        gross_total_val = context.get("gross_total", 0)
        try:
            gross_total_float = float(str(gross_total_val).replace("Rs.", "").replace(",", "").strip())
        except (ValueError, AttributeError, TypeError):
            gross_total_float = 0.0

        totals_rows = [
            ["Subtotal:", f"Rs. {subtotal_float:,.2f}"],
        ]

        # Only show GST row if amount > 0 AND rate > 0
        if gst_amt_float > 0 and rate_val > 0:
            if "CGST" in str(tax_type).upper() or "SGST" in str(tax_type).upper():
                half_rate = rate_val / 2.0
                rate_label = f"{int(half_rate) if float(half_rate) == int(float(half_rate)) else half_rate:.1f}"
                half_amt = gst_amt_float / 2.0
                totals_rows.append([f"CGST ({rate_label}%):", f"Rs. {half_amt:,.2f}"])
                totals_rows.append([f"SGST ({rate_label}%):", f"Rs. {half_amt:,.2f}"])
            else:
                rate_label = f"{int(rate_val) if float(rate_val) == int(float(rate_val)) else rate_val}"
                gst_str = f"Rs. {gst_amt_float:,.2f}"
                totals_rows.append([f"GST ({rate_label}%):", gst_str])

        totals_rows.append(["Grand Total:", f"Rs. {gross_total_float:,.2f}"])

        # Determine optimal widths for Column 0 (labels) and Column 1 (values) dynamically
        max_label_w = 0
        max_val_w = 0
        gap = 12 * font_scale
        
        for i, row in enumerate(totals_rows):
            lbl_str = str(row[0])
            val_str = str(row[1])
            is_grand_total = (i == len(totals_rows) - 1)
            
            # Label font details - making them almost same size
            lbl_font = FONT_BOLD if is_grand_total else FONT_REGULAR
            lbl_size = (11.0 * font_scale) if is_grand_total else (10.0 * font_scale)
            
            # Value font details
            val_font = FONT_BOLD
            val_size = (12.0 * font_scale) if is_grand_total else (11.0 * font_scale)
            
            try:
                lbl_w = pdfmetrics.stringWidth(lbl_str, lbl_font, lbl_size)
            except Exception:
                lbl_w = len(lbl_str) * lbl_size * 0.55
                
            try:
                val_w = pdfmetrics.stringWidth(val_str, val_font, val_size)
            except Exception:
                val_w = len(val_str) * val_size * 0.55
                
            if lbl_w > max_label_w:
                max_label_w = lbl_w
            if val_w > max_val_w:
                max_val_w = val_w
        
        col0_w = max(90.0 * font_scale, max_label_w + 5)
        col1_w = max(110.0 * font_scale, max_val_w + gap)

        totals_table = Table(totals_rows, colWidths=[col0_w, col1_w])
        totals_table.hAlign = "RIGHT"
        totals_table.setStyle(TableStyle([
            ("ALIGN", (0, 0), (0, -1), "LEFT"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            # Fonts and sizes for Subtotal and Tax rows (values bold!)
            ("FONTNAME", (0, 0), (0, -2), FONT_REGULAR),
            ("FONTSIZE", (0, 0), (0, -2), 10.0 * font_scale),
            ("FONTNAME", (1, 0), (1, -2), FONT_BOLD),
            ("FONTSIZE", (1, 0), (1, -2), 11.0 * font_scale),
            ("TEXTCOLOR", (0, 0), (-1, -2), HexColor("#0f172a")),
            ("BOTTOMPADDING", (0, 0), (-1, -2), 4 * font_scale),
            ("TOPPADDING", (0, 0), (-1, -2), 4 * font_scale),
            ("BOTTOMPADDING", (0, -2), (-1, -2), 10 * font_scale),
            
            # Fonts, sizes, and colors for Grand Total row
            ("FONTNAME", (0, -1), (-1, -1), FONT_BOLD),
            ("FONTSIZE", (0, -1), (0, -1), 11.0 * font_scale),
            ("FONTSIZE", (1, -1), (1, -1), 12.0 * font_scale),
            ("TEXTCOLOR", (0, -1), (-1, -1), PC),
            ("BOTTOMPADDING", (0, -1), (-1, -1), 8 * font_scale),
            ("TOPPADDING", (0, -1), (-1, -1), 10 * font_scale),
            
            # Line above Grand Total row (primary color theme line!)
            ("LINEABOVE", (0, -1), (-1, -1), 1.5, PC),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ]))
        story.append(totals_table)

        words = context.get("amount_in_words")
        if words:
            story.append(Spacer(1, 2 * mm * font_scale))
            story.append(Paragraph(f"<font color='#475569'><b>Amount in Words:</b> {html.escape(words)}</font>", styles["BodyTextCustom"]))

        # ══════════════════════════════════════════════════════
        # 11. TERMS & CONDITIONS
        # ══════════════════════════════════════════════════════
        terms = (context.get("terms_conditions") or "").strip()
        if terms:
            story.append(Spacer(1, 4 * mm * font_scale))
            story.append(KeepTogether([
                Paragraph("<b>Terms &amp; Conditions:</b>", styles["GeneralSecHeading"]),
            ]))
            
            term_lines = []
            for line in terms.split("\n"):
                line = line.strip()
                if line and "print settings" not in line.lower() and "show_bank_details" not in line.lower() and not (line.startswith("{") and "}" in line):
                    s_line = line
                    s_line = re.sub(r'^\d+[\.\)\-]\s*', '', s_line).strip()
                    for marker in ["•", "-", "*", "bullet"]:
                        if s_line.startswith(marker):
                            s_line = s_line[len(marker):].strip()
                            break
                    term_lines.append(s_line)
                    
            for line in term_lines:
                safe_line = f"&bull;  {html.escape(line)}"
                story.append(Paragraph(safe_line, styles["TermsItem"]))

        # ══════════════════════════════════════════════════════
        # 12. BANK DETAILS
        # ══════════════════════════════════════════════════════
        b_name = tc.get("bank_name") or context.get("bank_name", "")
        b_ac = tc.get("bank_account_no") or context.get("bank_account_no", "")
        b_ifsc = tc.get("bank_ifsc") or context.get("bank_ifsc", "")
        b_branch = tc.get("bank_branch") or context.get("bank_branch", "")
        if (show_bank or context.get("show_bank_details")) and (b_name or b_ac):
            story.append(Spacer(1, 4 * mm * scale_factor))
            story.append(KeepTogether([
                Paragraph("<b>Bank Details:</b>", styles["GeneralSecHeading"]),
                Paragraph(
                    f"Bank: <b>{b_name}</b> | Account No: {b_ac}<br/>"
                    f"IFSC: {b_ifsc} | Branch: {b_branch}",
                    styles["BodyTextCustom"]
                ),
            ]))

        # ══════════════════════════════════════════════════════
        # 13. AUTHORIZED SIGNATORY (Professional right-aligned)
        # ══════════════════════════════════════════════════════
        if show_sig:
            story.append(Spacer(1, 4 * mm * font_scale))
            comp_name = context.get("company_name") or ""
            person_name = str(context.get("company_contact_person") or "").strip() or "Authorized Signatory"
            phone_line = str(context.get("company_mobile") or "").strip()
            
            sig_style_title = ParagraphStyle(
                "SigTitle",
                parent=styles["Normal"],
                fontName=FONT_BOLD,
                fontSize=max(12.0, min(14.5, 13.0 * font_scale)),
                leading=max(16.0, min(18.5, 17.0 * font_scale)),
                textColor=HexColor("#334155"),
                alignment=TA_LEFT,
                spaceAfter=3,
            )
            
            sig_style_comp = ParagraphStyle(
                "SigComp",
                parent=styles["Normal"],
                fontName=FONT_BOLD,
                fontSize=max(13.5, min(16.5, 14.5 * font_scale)),
                leading=max(17.5, min(20.5, 19.0 * font_scale)),
                textColor=_hex(comp_name_color),
                alignment=TA_LEFT,
                spaceAfter=4,
            )
            
            sig_style_person = ParagraphStyle(
                "SigPerson",
                parent=styles["Normal"],
                fontName=FONT_BOLD,
                fontSize=max(12.0, min(14.5, 13.0 * font_scale)),
                leading=max(16.0, min(18.5, 17.0 * font_scale)),
                textColor=HexColor("#0f172a"),
                alignment=TA_LEFT,
            )
            
            sig_style_details = ParagraphStyle(
                "SigDetails",
                parent=styles["Normal"],
                fontName=FONT_BOLD,
                fontSize=max(11.0, min(13.0, 11.5 * font_scale)),
                leading=max(14.5, min(16.5, 15.0 * font_scale)),
                textColor=HexColor("#475569"),
                alignment=TA_LEFT,
            )

            sig_flowables = [
                Paragraph("Thanks &amp; Regards", sig_style_title),
                Paragraph(comp_name, sig_style_comp),
                Spacer(1, 6 * mm * font_scale),  # Slightly larger premium signature space
                Paragraph(person_name, sig_style_person),
            ]
            
            if phone_line:
                sig_flowables.append(Paragraph(phone_line, sig_style_details))
                
            story.append(KeepTogether(sig_flowables))

        # ══════════════════════════════════════════════════════
        # 14. MULTI-PAGE SECTIONS: SCOPE OF WORK & MULTIPLE BLOCKS (PAGE 2+)
        # ══════════════════════════════════════════════════════
        if include_multi_blocks:
            scope_lines = list(context.get("scope_lines", []))
            custom_scope = str(context.get("custom_scope_of_work") or context.get("scope_of_work") or "").strip()
            extra_sections = context.get("extra_sections", [])
            has_multi = bool(show_scope and (scope_lines or custom_scope)) or bool(extra_sections)
            
            if has_multi:
                story.append(PageBreak())
                story.append(Spacer(1, 4 * mm))
                
                if show_scope and (scope_lines or custom_scope):
                    story.append(Paragraph("<b>Scope of Work</b>", styles["GeneralSecHeading"]))
                    story.append(Spacer(1, 2 * mm))
                    if custom_scope:
                        for line in custom_scope.split('\n'):
                            if line.strip():
                                story.append(Paragraph(html.escape(line.strip()), styles["BodyTextCustom"]))
                                story.append(Spacer(1, 1.5 * mm))
                    if scope_lines:
                        for line in scope_lines:
                            if line.strip():
                                clean_text = line.strip().lstrip('-*• ')
                                story.append(Paragraph(f"&bull;  {html.escape(clean_text)}", styles["TermsItem"]))
                    story.append(Spacer(1, 6 * mm))
                    
                if extra_sections:
                    for sec in extra_sections:
                        sec_title = str(sec.get("title") or "").strip()
                        sec_content = str(sec.get("content") or "").strip()
                        if sec_title and sec_content:
                            story.append(Paragraph(f"<b>{html.escape(sec_title)}</b>", styles["GeneralSecHeading"]))
                            story.append(Spacer(1, 2 * mm))
                            for line in sec_content.split('\n'):
                                if line.strip():
                                    clean_text = line.strip().lstrip('-*• ')
                                    story.append(Paragraph(f"&bull;  {html.escape(clean_text)}", styles["TermsItem"]))
                            story.append(Spacer(1, 6 * mm))
        def _draw_page_footer(c, doc):
            c.saveState()
            
            b_text = str(context.get("b_text") or "Powered by Vyavastha").strip()
            b_text = b_text.replace("Vyavastha", "Vyavastha")
            if "Vyavastha" in b_text:
                parts = b_text.split("Vyavastha", 1)
                text1 = parts[0]
                text2 = "Vyavastha" + parts[1]
            else:
                text1 = b_text
                text2 = ""
            
            f_size = 10 * min(1.1, scale_factor)
            
            w1 = 0
            if text1:
                c.setFont(FONT_REGULAR, f_size)
                w1 = c.stringWidth(text1, FONT_REGULAR, f_size)
                
            w2 = 0
            if text2:
                c.setFont(FONT_BOLD, f_size)
                w2 = c.stringWidth(text2, FONT_BOLD, f_size)
            
            has_text = bool(text1 or text2)
            bolt_w = 3.5*mm if has_text else 0
            total_w = bolt_w + w1 + w2 + (2*mm if has_text else 0)
            
            pill_w = total_w + 10*mm if has_text else 0
            pill_h = 6.5*mm
            pill_x = (PAGE_W - pill_w) / 2
            pill_y = 6*mm
            
            # Main Pill
            c.setFillColor(colors.white)
            c.setStrokeColor(HexColor("#E2E8F0"))
            c.setLineWidth(0.5)
            c.roundRect(pill_x, pill_y, pill_w, pill_h, radius=pill_h/2, fill=1, stroke=1)
            
            # Draw Lightning Bolt Icon
            c.saveState()
            bolt_x = pill_x + 4*mm
            bolt_y = pill_y + 1.2*mm
            c.translate(bolt_x, bolt_y)
            c.scale(0.85, 0.85)
            p = c.beginPath()
            p.moveTo(2.5*mm, 4.5*mm)
            p.lineTo(0.5*mm, 2*mm)
            p.lineTo(1.8*mm, 2*mm)
            p.lineTo(1*mm, 0)
            p.lineTo(3.5*mm, 2.5*mm)
            p.lineTo(2.2*mm, 2.5*mm)
            p.close()
            c.setFillColor(HexColor('#8B5CF6'))
            c.drawPath(p, fill=1, stroke=0)
            c.restoreState()
            
            # Draw Text
            if text1 or text2:
                text_y = pill_y + 1.8*mm
                if text1:
                    c.setFillColor(HexColor("#000000"))
                    c.setFont(FONT_REGULAR, f_size)
                    c.drawString(bolt_x + 4.5*mm, text_y, text1)
                    
                if text2:
                    c.setFillColor(HexColor("#E2E8F0"))
                    c.setFont(FONT_BOLD, f_size)
                    c.drawString(bolt_x + 4.5*mm + w1, text_y, text2)
            
            c.restoreState()


        doc.build(story, onFirstPage=_draw_page_footer, onLaterPages=_draw_page_footer, canvasmaker=CountingCanvas)
        return CountingCanvas.last_page_count

    # ══════════════════════════════════════════════════════
    # DYNAMIC MULTI-PASS AUTO-FIT ALGORITHM
    # ══════════════════════════════════════════════════════
    # Sanitize ref_no for use in temp filename — slashes in ref nos like JC/QC/2026-1270
    # would create subdirectory paths that don't exist, breaking the auto-fit algorithm.
    import re as _re
    safe_ref_no = _re.sub(r"[^\w\-]", "_", ref_no)
    temp_pdf_path = get_dedicated_temp_file(prefix=f"{safe_ref_no}_", suffix=".pdf")
    try:
        # ── AUTO-FIT: ENSURE ALL QUOTATION FIELDS TILL AUTH SIGN FIT ON PAGE 1 ──
        scale_candidates = [
            1.00,
            0.96,
            0.92,
            0.88,
            0.84,
            0.80,
            0.75,
            0.70,
        ]
        optimal_scale = 1.0
        quote_fits_page_1 = False
        
        for test_s in scale_candidates:
            try:
                q_pages = build_pdf_attempt(test_s, str(temp_pdf_path), include_multi_blocks=False)
                if q_pages <= 1:
                    optimal_scale = test_s
                    quote_fits_page_1 = True
                    print(f"  [auto-fit vedavakya] Quotation section fits on Page 1 at scale {test_s:.2f}")
                    break
            except Exception:
                pass
                
        if not quote_fits_page_1:
            print("  [auto-fit vedavakya] Multi-page quotation section, using scale 0.95")
            optimal_scale = 0.95
            
    except Exception as e:
        print(f"Auto-fit failed, using default scale: {e}")
        optimal_scale = 1.0
    finally:
        if temp_pdf_path.exists():
            try:
                os.remove(str(temp_pdf_path))
            except Exception:
                pass

    print(f"Rendering final PDF with optimal scale factor: {optimal_scale:.2f}")
    import uuid, shutil
    temp_final = get_dedicated_temp_file(prefix="vedavakya_", suffix=".pdf")

    build_pdf_attempt(optimal_scale, str(temp_final), include_multi_blocks=True)

    final_target = pdf_path
    try:
        shutil.copy2(str(temp_final), str(final_target))
    except (PermissionError, OSError):
        rev_stamp = datetime.now().strftime("%H%M%S")
        final_target = client_output_dir / f"{safe_party}_{last4}_{rev_stamp}.pdf"
        try:
            shutil.copy2(str(temp_final), str(final_target))
        except Exception:
            final_target = temp_final

    if not custom_out:
        try:
            mirror_to_root_output(final_target, raw_company, "Quotations")
        except Exception:
            pass

    if temp_final.exists() and Path(final_target) != Path(temp_final):
        try:
            temp_final.unlink()
        except Exception:
            pass

    return final_target
