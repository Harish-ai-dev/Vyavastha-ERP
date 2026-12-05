"""
PDF Engine — Professional, full-A4 PDF quotation generator using ReportLab.
Perfectly synced to the client's original layout design and alignment rules.
"""
import os
import html
from pathlib import Path
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    Image, HRFlowable, KeepTogether,
)
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

FONT_REGULAR = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
FONT_ITALIC = "Helvetica-Oblique"
FONT_BOLD_ITALIC = "Helvetica-BoldOblique"

try:
    if os.path.exists("C:/Windows/Fonts/LFAX.TTF"):
        pdfmetrics.registerFont(TTFont("Lucida Fax", "C:/Windows/Fonts/LFAX.TTF"))
        pdfmetrics.registerFont(TTFont("Lucida Fax-Bold", "C:/Windows/Fonts/LFAXD.TTF"))
        pdfmetrics.registerFont(TTFont("Lucida Fax-Italic", "C:/Windows/Fonts/LFAXI.TTF"))
        pdfmetrics.registerFont(TTFont("Lucida Fax-BoldItalic", "C:/Windows/Fonts/LFAXDI.TTF"))
        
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
        return HexColor("#2563eb")  # Default Royal Blue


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


def generate_pdf(context: dict, template_config: dict = None, open_on_server: bool = False, template_type: str = None) -> Path:
    """
    Generate a professional A4 PDF quotation using ReportLab.
    Matches the clean centered layout from the original pdf_service.py.
    """
    import re
    tc = template_config or {}

    # Support template_type from UniversalPrintModal (vyavastha, nexa, vedavakya)
    t_type = (template_type or tc.get("template_type") or context.get("template_type") or "").strip().lower()
    if t_type == "nexa":
        theme_name = "corporate"
        primary_hex = tc.get("primary_color") or "#059669"
        accent_hex = tc.get("accent_color") or "#047857"
    elif t_type == "vedavakya":
        theme_name = "minimal"
        primary_hex = tc.get("primary_color") or "#7c3aed"
        accent_hex = tc.get("accent_color") or "#6d28d9"
    elif t_type == "vyavastha":
        theme_name = "bold"
        primary_hex = tc.get("primary_color") or "#2563eb"
        accent_hex = tc.get("accent_color") or "#1d4ed8"
    else:
        theme_name = tc.get("theme_name", "professional")
        primary_hex = tc.get("primary_color", "#2563eb")
        accent_hex = tc.get("accent_color", "#1d4ed8")

    PC = _hex(primary_hex)
    AC = _hex(accent_hex)

    # — Section Toggles & Formats —
    show_logo = tc.get("show_logo", True)
    show_salutation = tc.get("show_salutation", True)
    show_intro = tc.get("show_introduction", True)
    show_scope = tc.get("show_scope_of_work", True)
    show_bank = tc.get("show_bank_details", False)
    show_sig = tc.get("show_signature_block", True)
    footer_text = tc.get("footer_text", "Thank you for your business!")
    date_fmt = tc.get("date_format", "DD/MM/YYYY")
    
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
        tc["show_top_border"] = True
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
    output_dir = Path(__file__).parent.parent / "output"
    output_dir.mkdir(parents=True, exist_ok=True)

    ref_no = context.get("ref_no", "DRAFT")

    # Build PDF filename: PartyName_Last4DigitsOfRefNo
    # e.g. "JogiCommunication_1307.pdf"
    raw_party = context.get("client_name", "Client") or "Client"
    # Sanitize: keep only alphanumeric + spaces, then collapse spaces
    safe_party = re.sub(r"[^\w\s]", "", raw_party).strip()
    safe_party = re.sub(r"\s+", "_", safe_party)
    # Last 4 digits of ref_no (strip non-digits first)
    ref_digits = re.sub(r"\D", "", ref_no)
    last4 = ref_digits[-4:] if len(ref_digits) >= 4 else ref_digits.zfill(4)
    pdf_filename = f"{safe_party}_{last4}.pdf"
    pdf_path = output_dir / pdf_filename

    # Save original user preferences for auto-scaling base
    body_text_size_base = float(tc.get("body_text_size", 9.0))
    table_cell_size_base = float(tc.get("table_cell_size", 8.5))
    table_header_size_base = float(tc.get("table_header_size", 9.0))
    
    subject_size_base = float(tc.get("subject_size", 11.0))
    scope_heading_size_base = float(tc.get("scope_heading_size", 10.5))
    heading_size_base = float(tc.get("heading_size", 10.5))

    # Inner render function
    def build_pdf_attempt(scale_factor: float, target_pdf_path: str) -> int:
        # Narrow margins: 1.27 cm (12.7 * mm) top, bottom, left, and right
        doc = SimpleDocTemplate(
            target_pdf_path,
            pagesize=A4,
            topMargin=12.7 * mm,
            bottomMargin=12.7 * mm,
            leftMargin=12.7 * mm,
            rightMargin=12.7 * mm,
            title=f"Quotation {ref_no}",
        )

        # — Advanced Styling Settings (Scaled dynamically) —
        header_style = tc.get("header_style", "classic_left_right")
        
        comp_name_color = tc.get("comp_name_color", "#2563eb")
        if comp_name_color == "#2563eb" and primary_hex != "#2563eb":
            comp_name_color = primary_hex
        comp_name_font = tc.get("comp_name_font", FONT_BOLD)
        comp_name_size = float(tc.get("comp_name_size", 24.0)) # Company name size remains prominent, doesn't need scaling
        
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
            mobile1 = str(context.get("company_mobile", "")).strip()
            mobile2 = str(context.get("company_mobile2", "")).strip()
            phone_line = " / ".join(filter(None, [mobile1, mobile2]))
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
                mobile1 = str(context.get("company_mobile", "")).strip()
                mobile2 = str(context.get("company_mobile2", "")).strip()
                phone_line = " / ".join(filter(None, [mobile1, mobile2]))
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
        if context.get('client_name'):
            to_parts.append(html.escape(context.get('client_name')))
        if context.get("client_contact_person"):
            to_parts.append(f"Attn: {html.escape(context['client_contact_person'])}")
            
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
        
        # Format the address line and preserve user's newlines
        if addr_line:
            # First safely escape HTML, then convert newlines to <br/>
            addr_line = html.escape(addr_line).replace("\n", "<br/>&nbsp;&nbsp;")
            if location:
                addr_line += f"<br/>&nbsp;&nbsp;{', '.join(location)}"
        elif location:
            addr_line = ", ".join(location)
            
        if addr_line:
            to_parts.append(addr_line)
            
        if context.get("client_gst_no"):
            to_parts.append(f"GSTIN: {html.escape(context['client_gst_no'])}")
            
        to_text = "<b>To:</b>"
        for part in to_parts:
            # We don't escape 'part' here because addr_line already has <br/> tags
            # We just append it directly. Note: client_name is not escaped, let's fix that too.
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
        # 10. SCOPE OF WORK — Moved BEFORE BOQ Table!
        # ══════════════════════════════════════════════════════
        scope_lines = context.get("scope_lines", [])
        custom_scope = context.get("custom_scope_of_work", "").strip()

        if show_scope and (scope_lines or custom_scope):
            story.append(Paragraph("<b>Scope of Work:</b>", styles["ScopeSecHeading"]))
            
            # Render each scope item cleanly with a bullet point
            for item in scope_lines:
                for line in item.splitlines():
                    if line.strip():
                        s_line = line.strip()
                        for marker in ["•", "-", "*", "bullet"]:
                            if s_line.startswith(marker):
                                s_line = s_line[len(marker):].strip()
                                break
                        story.append(Paragraph(f"&bull;  {html.escape(s_line)}", styles["BodyTextCustom"]))
            if custom_scope:
                for line in custom_scope.splitlines():
                    if line.strip():
                        s_line = line.strip()
                        # Strip any bullet markers already typed by the user to avoid double bullets
                        for marker in ["•", "-", "*", "bullet"]:
                            if s_line.startswith(marker):
                                s_line = s_line[len(marker):].strip()
                                break
                        story.append(Paragraph(f"&bull;  {html.escape(s_line)}", styles["BodyTextCustom"]))
                
            story.append(Spacer(1, 5 * mm * scale_factor))

        # ══════════════════════════════════════════════════════
        # 7. BILL OF MATERIALS / BOQ TABLE
        # ══════════════════════════════════════════════════════
        boq_items = context.get("boq_items", [])
        
        # Filter out any accidentally saved blank rows and re-index serial numbers
        boq_items = [item for item in boq_items if str(item.get("particulars", "")).strip() or str(item.get("description", "")).strip()]
        for i, item in enumerate(boq_items):
            item["s_no"] = i + 1
        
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
            title = str(item.get("particulars", "")).strip()
            desc = str(item.get("description", "")).strip()
            if not title:
                title = desc
                desc = ""
            elif desc and desc == title:
                desc = ""
            scope = str(item.get("scope_of_work", "")).strip()
            
            desc_html = f"<b>{html.escape(title)}</b>"
            if desc:
                desc_html += f"<br/><font color='#4b5563'>{html.escape(desc).replace(chr(10), '<br/>')}</font>"
            if scope:
                desc_html += f"<br/><font color='#6b7280'><i>Scope: {html.escape(scope).replace(chr(10), '<br/>')}</i></font>"
                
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
        gst_rate_str = str(context.get("gst_rate", "0%"))
        try:
            rate_val = float(gst_rate_str.replace("%", "").strip())
        except (ValueError, AttributeError):
            rate_val = 0.0

        totals_rows = [
            ["Subtotal:", context.get("subtotal", "Rs. 0.00")],
        ]

        gst_amount_val = context.get("gst_amount", "Rs. 0.00")
        try:
            gst_amt_float = float(str(gst_amount_val).replace("Rs.", "").replace(",", "").strip())
        except (ValueError, AttributeError, TypeError):
            gst_amt_float = 0.0

        if rate_val > 0 and gst_amt_float > 0:
            if "CGST" in str(tax_type).upper() or "SGST" in str(tax_type).upper():
                half_rate = rate_val / 2.0
                rate_label = f"{int(half_rate) if float(half_rate) == int(float(half_rate)) else half_rate:.1f}"
                half_amt = gst_amt_float / 2.0
                totals_rows.append([f"CGST ({rate_label}%):", f"Rs. {half_amt:,.2f}"])
                totals_rows.append([f"SGST ({rate_label}%):", f"Rs. {half_amt:,.2f}"])
            else:
                totals_rows.append([f"GST ({rate_val:g}%):", f"Rs. {gst_amt_float:,.2f}"])

        totals_rows.append(["Grand Total:", context.get("gross_total", "Rs. 0.00")])

        # Determine optimal widths for Column 0 (labels) and Column 1 (values) dynamically
        max_label_w = 0
        max_val_w = 0
        gap = 12 * font_scale
        
        for i, row in enumerate(totals_rows):
            lbl_str = str(row[0])
            val_str = str(row[1])
            is_grand_total = (i == len(totals_rows) - 1)
            
            # Label font details
            lbl_font = FONT_BOLD if is_grand_total else FONT_REGULAR
            lbl_size = (11.5 * font_scale) if is_grand_total else (9.5 * font_scale)
            
            # Value font details (all values in this table are bold to match the premium design)
            val_font = FONT_BOLD
            val_size = (11.5 * font_scale) if is_grand_total else (9.5 * font_scale)
            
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
        col1_w = max(80.0 * font_scale, max_val_w + gap)

        totals_table = Table(totals_rows, colWidths=[col0_w, col1_w])
        totals_table.hAlign = "RIGHT"
        totals_table.setStyle(TableStyle([
            ("ALIGN", (0, 0), (0, -1), "RIGHT"),
            ("ALIGN", (1, 0), (1, -1), "RIGHT"),
            # Fonts and sizes for Subtotal and Tax rows (values bold!)
            ("FONTNAME", (0, 0), (0, -2), FONT_REGULAR),
            ("FONTSIZE", (0, 0), (0, -2), 9.5 * font_scale),
            ("FONTNAME", (1, 0), (1, -2), FONT_BOLD),
            ("FONTSIZE", (1, 0), (1, -2), 9.5 * font_scale),
            # Fonts, sizes, and colors for Grand Total row
            ("FONTNAME", (0, -1), (-1, -1), FONT_BOLD),
            ("FONTSIZE", (0, -1), (-1, -1), 11.5 * font_scale),
            ("TEXTCOLOR", (0, -1), (-1, -1), PC),
            # Line above Grand Total row (primary color theme line!)
            ("LINEABOVE", (0, -1), (-1, -1), 1.0, PC),
            ("TOPPADDING", (0, 0), (-1, -1), 5 * font_scale),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5 * font_scale),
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
                if line:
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
        if show_bank and tc.get("bank_name"):
            story.append(Spacer(1, 5 * mm * scale_factor))
            story.append(KeepTogether([
                Paragraph("<b>Bank Details:</b>", styles["GeneralSecHeading"]),
                Paragraph(
                    f"Bank: <b>{tc.get('bank_name','')}</b><br/>"
                    f"Account No: {tc.get('bank_account_no','')}<br/>"
                    f"IFSC: {tc.get('bank_ifsc','')}<br/>"
                    f"Branch: {tc.get('bank_branch','')}",
                    styles["BodyTextCustom"]
                ),
            ]))

        # ══════════════════════════════════════════════════════
        # 13. AUTHORIZED SIGNATORY (Professional right-aligned)
        # ══════════════════════════════════════════════════════
        if show_sig:
            story.append(Spacer(1, 4 * mm * font_scale))
            comp_name = context.get("company_name", "")
            person_name = context.get("company_contact_person", "").strip() or "Authorized Signatory"
            mobile1 = context.get("company_mobile", "").strip()
            mobile2 = context.get("company_mobile2", "").strip()
            # Combine both phone numbers with " / " if both exist
            phone_line = " / ".join(filter(None, [mobile1, mobile2]))
            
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
        # 14. FOOTER & DRAW PAGE (On Every Page)
        # ══════════════════════════════════════════════════════
        def _draw_page_footer(canvas, doc):
            canvas.saveState()

            # Powered by branding — fully configurable via template context
            b_text = context.get("b_text") or "Powered by Vedavakya"
            b_size = context.get("b_size") or 6.5
            b_color = context.get("b_color") or "#94a3b8"
            b_align = context.get("b_align") or "right"

            # Map the font setting name to an actual registered ReportLab font
            b_font = context.get("b_font") or "Helvetica-Bold"
            _font_map = {
                "Helvetica-Bold":   FONT_BOLD,
                "Helvetica":        FONT_REGULAR,
                "Lucida Fax Bold":  FONT_BOLD,
                "Lucida Fax":       FONT_REGULAR,
            }
            font_name = _font_map.get(b_font, FONT_BOLD if 'bold' in b_font.lower() else FONT_REGULAR)

            canvas.setFont(font_name, float(b_size))
            try:
                canvas.setFillColor(colors.HexColor(b_color))
            except Exception:
                canvas.setFillColor(colors.HexColor("#94a3b8"))

            y_pos = 8 * mm
            if b_align == "center":
                canvas.drawCentredString(PAGE_W / 2, y_pos, b_text)
            elif b_align == "left":
                canvas.drawString(12.7 * mm, y_pos - 4 * mm, b_text)
            else:
                canvas.drawRightString(PAGE_W - 12.7 * mm, y_pos, b_text)

            # Left side: footer text
            if footer_text:
                canvas.setFont(FONT_REGULAR, 8)
                canvas.setFillColor(colors.HexColor("#94a3b8"))
                canvas.drawString(12.7 * mm, y_pos, footer_text)

            canvas.restoreState()

        doc.build(story, onFirstPage=_draw_page_footer, onLaterPages=_draw_page_footer, canvasmaker=CountingCanvas)
        return CountingCanvas.last_page_count

    # ══════════════════════════════════════════════════════
    # DYNAMIC MULTI-PASS AUTO-FIT ALGORITHM (THREAD-SAFE & LOCK-SAFE)
    # ══════════════════════════════════════════════════════
    import tempfile
    import uuid
    import shutil

    temp_dir = Path(tempfile.gettempdir())
    build_id = uuid.uuid4().hex[:8]
    temp_fit_path = temp_dir / f"fit_{build_id}.pdf"
    try:
        # 1. Baseline page count at base size (scale_factor = 1.0)
        base_pages = build_pdf_attempt(1.0, str(temp_fit_path))
        if base_pages <= 0:
            base_pages = 1
            
        target_pages = base_pages
        
        # 2. Check if we can shrink the layout to fit on fewer pages
        boq_items_count = len(context.get("boq_items", []))
        if boq_items_count <= 5:
            try:
                tight_pages = build_pdf_attempt(0.8, str(temp_fit_path))
                if tight_pages < base_pages and tight_pages > 0:
                    print(f"Squeezing detected! Squeezing from {base_pages} pages to {tight_pages} page(s).")
                    target_pages = tight_pages
            except Exception:
                pass
            
        optimal_scale = 1.0
        low = 0.8 if target_pages < base_pages else 1.0
        high = 1.15 if target_pages > 1 else 2.5
        
        for _ in range(6):  # 6 iterations gives ~0.02 precision
            mid = (low + high) / 2
            try:
                pages = build_pdf_attempt(mid, str(temp_fit_path))
                if pages <= target_pages:
                    optimal_scale = mid
                    low = mid
                else:
                    high = mid
            except Exception:
                high = mid
                
    except Exception as e:
        print(f"Auto-fit binary search failed, using default scale: {e}")
        optimal_scale = 1.0
    finally:
        if temp_fit_path.exists():
            try:
                os.remove(str(temp_fit_path))
            except Exception:
                pass

    # Render final PDF to a thread-safe temporary location first
    temp_final_path = temp_dir / f"render_{build_id}.pdf"
    print(f"Rendering final PDF with optimal scale factor: {optimal_scale:.2f}")
    build_pdf_attempt(optimal_scale, str(temp_final_path))

    # Atomically copy to output_dir / pdf_filename with Windows file-lock resilience
    try:
        shutil.copy2(str(temp_final_path), str(pdf_path))
    except (PermissionError, OSError) as lock_err:
        # If pdf_path is currently open/locked in another process (e.g. Acrobat/Edge),
        # save as a new revision so PDF generation never fails!
        timestamp_rev = datetime.now().strftime("%H%M%S")
        pdf_filename = f"{safe_party}_{last4}_{timestamp_rev}.pdf"
        pdf_path = output_dir / pdf_filename
        try:
            shutil.copy2(str(temp_final_path), str(pdf_path))
            print(f"[Notice] Previous PDF was locked by another process; saved revision: {pdf_path}")
        except Exception:
            pdf_path = temp_final_path

    # Automatically auto-save generated PDF to predefined Vyavastha directory hierarchy
    try:
        company_val = context.get("company_name") or "Vyavastha Enterprise"
        doc_type_val = context.get("doc_type") or context.get("document_type") or "quotations"
        safe_company = re.sub(r"[^\w\s-]", "", str(company_val)).strip().replace(" ", "_") or "Vyavastha_Enterprise"
        safe_doc_type = re.sub(r"[^\w\s-]", "", str(doc_type_val)).strip().replace(" ", "_") or "quotations"

        company_name_clean = str(company_val).strip()
        project_root = Path(__file__).parent.parent.parent.resolve()
        predefined_targets = [
            project_root / "Vyavastha" / "output" / company_name_clean / safe_doc_type,
            project_root / "Vyavastha" / "output" / safe_company / safe_doc_type,
            project_root / "output" / company_name_clean / safe_doc_type,
            project_root / "output" / safe_company / safe_doc_type,
            project_root / "output",
        ]

        try:
            docs_target = Path.home() / "Documents" / "Vyavastha" / "output" / safe_company / safe_doc_type
            predefined_targets.append(docs_target)
        except Exception:
            pass

        source_file = str(temp_final_path) if temp_final_path.exists() else str(pdf_path)

        for target_dir in predefined_targets:
            try:
                target_dir.mkdir(parents=True, exist_ok=True)
                dest = target_dir / pdf_filename
                shutil.copy2(source_file, str(dest))
                print(f"[Auto-Save] PDF automatically saved to: {dest}")
            except (PermissionError, OSError):
                try:
                    timestamp_rev = datetime.now().strftime("%H%M%S")
                    dest_alt = target_dir / f"{safe_party}_{last4}_{timestamp_rev}.pdf"
                    shutil.copy2(source_file, str(dest_alt))
                    print(f"[Auto-Save] Target was locked; saved revision to: {dest_alt}")
                except Exception:
                    pass
            except Exception as copy_err:
                print(f"[Auto-Save] Notice copying to {target_dir}: {copy_err}")
    except Exception as e:
        print(f"Failed to auto-archive PDF to Vyavastha directories: {e}")

    # Clean up temp_final_path if distinct
    try:
        if temp_final_path.exists() and temp_final_path != pdf_path:
            os.remove(str(temp_final_path))
    except Exception:
        pass

    if open_on_server:
        import webbrowser
        try:
            os.startfile(str(pdf_path))
        except Exception:
            try:
                webbrowser.open(str(pdf_path))
            except Exception:
                pass

    return pdf_path
