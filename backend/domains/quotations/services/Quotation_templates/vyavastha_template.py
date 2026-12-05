"""
quotation_engine.py — Vyavastha
Minimalist Luxury Layout (Content-First).
"""
from __future__ import annotations
import os
import re
import html
import sys
from datetime import datetime
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, A5
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (
    SimpleDocTemplate,
    BaseDocTemplate,
    PageTemplate,
    Frame,
    NextPageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Flowable,
    KeepTogether,
    PageBreak,
)

# ---------------------------------------------------------------------------
# Colors & Typography - Minimalist Luxury Palette
# ---------------------------------------------------------------------------
PAGE_W, PAGE_H = A4

C_DARK    = HexColor("#111827")   # Deep Charcoal (Almost Black)
C_TEXT    = HexColor("#374151")   # Slate 700 - Body copy
C_SUBTEXT = HexColor("#9ca3af")   # Slate 400 - Very subtle labels
C_LINE    = HexColor("#f3f4f6")   # Slate 100 - Barely visible horizontal lines
C_LINE_S  = HexColor("#e5e7eb")   # Slate 200 - Slightly stronger lines for headers
C_WHITE   = colors.white

# Using primary color very sparingly (e.g., only for the "GRAND TOTAL" number)
# to draw the eye, but keeping the layout monochromatic.

FONT_REG  = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
FONT_ITA  = "Helvetica-Oblique"

def _flt(v) -> float:
    if isinstance(v, (int, float)): return float(v)
    try: return float(re.sub(r"[^\d.]", "", str(v)))
    except Exception: return 0.0

def _date(s: str) -> str:
    try: return datetime.strptime(str(s), "%Y-%m-%d").strftime("%d %b %Y")
    except Exception: return str(s) if s else ""

def _esc(s) -> str:
    return html.escape(str(s or "")).replace("₹", "Rs. ")

def _nl(s: str) -> str:
    import re
    text = _esc(s)
    # Replace **text** with <b>text</b>
    text = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', text)
    # Restore basic HTML tags that ReportLab supports
    text = re.sub(r'&lt;(b|i|u|strong|br\s*/?)&gt;', r'<\1>', text, flags=re.IGNORECASE)
    text = re.sub(r'&lt;/(b|i|u|strong)&gt;', r'</\1>', text, flags=re.IGNORECASE)
    # Convert strong to b for ReportLab
    text = re.sub(r'<strong[^>]*>', '<b>', text, flags=re.IGNORECASE)
    text = re.sub(r'</strong>', '</b>', text, flags=re.IGNORECASE)
    return text.replace("\n", "<br/>")

# ---------------------------------------------------------------------------
# Page Canvas Callback with Two-Pass Page Numbering ("Page X of Y")
# ---------------------------------------------------------------------------
def get_canvas_class(bg_path=None):
    class CustomCanvas(rl_canvas.Canvas):
        last_page_count = 1
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self._saved_page_states = []

        def showPage(self):
            self._saved_page_states.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            num_pages = len(self._saved_page_states)
            CustomCanvas.last_page_count = num_pages
            for state in self._saved_page_states:
                self.__dict__.update(state)
                self._draw_bg()
                self._draw_page_number(num_pages)
                super().showPage()
            super().save()

        def _draw_bg(self):
            if bg_path and os.path.exists(bg_path):
                self.saveState()
                try:
                    pw, ph = self._pagesize
                    self.drawImage(bg_path, 0, 0, width=pw, height=ph, preserveAspectRatio=False)
                except Exception:
                    pass
                self.restoreState()

        def _draw_page_number(self, page_count):
            if page_count > 1:
                self.saveState()
                pw, ph = self._pagesize
                self.setFont(FONT_REG, 8.5)
                self.setFillColor(HexColor("#94a3b8"))
                page_str = f"Page {self._pageNumber} of {page_count}"
                self.drawRightString(pw - 14*mm, 7.5*mm, page_str)
                self.restoreState()

    return CustomCanvas

# ---------------------------------------------------------------------------
# Core Layout
# ---------------------------------------------------------------------------
def generate_pdf(context: dict, template_config: dict = None) -> Path:
    tc = template_config or {}
    primary_hex = tc.get("primary_color") or "#C8291B"
    C_PRIMARY = HexColor(primary_hex)
    ref_no = str(context.get("ref_no") or "DRAFT")

    from core.storage import resolve_company_output_file, get_dedicated_temp_file, mirror_to_root_output
    safe_company = str(context.get("company_name", "Enterprise")).strip()
    safe_client = re.sub(r"\s+", "_", re.sub(r"[^\w\s]", "", str(context.get("client_name", "Client")))).strip()
    safe_ref = re.sub(r'[<>:"/\\|?*]', '', ref_no).strip()
    safe_ref_suffix = safe_ref[-4:] if len(safe_ref) >= 4 else safe_ref
    
    custom_out = tc.get("output_path")
    if custom_out:
        pdf_path = Path(str(custom_out)).resolve()
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        client_dir = pdf_path.parent
    else:
        filename = f"{safe_client}_{safe_ref_suffix}.pdf"
        pdf_path = resolve_company_output_file(safe_company, "Quotations", filename)
        client_dir = pdf_path.parent

    logo_path = context.get("company_logo_path") or ""
    if not logo_path or not os.path.exists(str(logo_path)):
        logo_path = None

    def build_pdf_attempt(s: float, m_s: float, target_pdf, include_marketing=True, boq_f_size=13.0) -> int:
        """
        s: global scale factor (used for header, to, subject, terms)
        m_s: marketing scale factor
        boq_f_size: font size for the BOQ table (max 13, min 10)
        """
        p_set = context.get("print_settings") or {}
        
        # Parse Font Family
        custom_font = p_set.get("font_family") or "Lucida Fax"
        l_font_reg = custom_font if custom_font in ["Helvetica", "Times-Roman", "Courier", "Lucida Fax"] else "Lucida Fax"
        l_font_bold = "Helvetica-Bold"
        if l_font_reg == "Times-Roman": l_font_bold = "Times-Bold"
        elif l_font_reg == "Courier": l_font_bold = "Courier-Bold"
        elif l_font_reg == "Lucida Fax": 
            from reportlab.pdfbase import pdfmetrics
            from reportlab.pdfbase.ttfonts import TTFont
            import json
            import uuid
            import importlib
            import reportlab
            
            rl_fonts_dir = os.path.join(os.path.dirname(reportlab.__file__), 'fonts')
            vera_reg = os.path.join(rl_fonts_dir, 'Vera.ttf')
            vera_bold = os.path.join(rl_fonts_dir, 'VeraBd.ttf')
            
            if os.path.exists(vera_reg) and os.path.exists(vera_bold):
                pdfmetrics.registerFont(TTFont('Vera', vera_reg))
                pdfmetrics.registerFont(TTFont('Vera-Bold', vera_bold))
                
                from reportlab.lib.fonts import addMapping
                addMapping('Vera', 0, 0, 'Vera')
                addMapping('Vera', 1, 0, 'Vera-Bold')
                
                l_font_reg = "Vera"
                l_font_bold = "Vera-Bold"
            else:
                l_font_reg = "Helvetica"
                l_font_bold = "Helvetica-Bold"
        
        # Parse Colors
        l_c_dark = HexColor(p_set.get("global_heading_color") or "#111827")
        l_c_text = HexColor(p_set.get("global_text_color") or "#374151")
        
        # Minimal unified margins so text and tables align perfectly on left and right
        margin = 12 * mm
        usable_w = PAGE_W - 2 * margin
        s = max(0.5, min(1.85, s))
        m_s = max(0.5, min(1.85, m_s))
        
        # Parse Font Size
        base_f_size = float(p_set.get("global_base_font_size") or 12.5) * s

        # Shared flag: flipped to True by _SetProposalMode flowable when the
        # proposal/marketing section begins, so the canvas stops drawing the signature.
        in_proposal_mode = [False]

        p_size = A5 if str(context.get("paper_size", "A4")).upper() == "A5" else A4
        top_m = 42*mm if p_size == A5 else 58*mm
        doc = BaseDocTemplate(
            target_pdf,
            pagesize=p_size,
            rightMargin=margin,
            leftMargin=margin,
            topMargin=top_m,
            bottomMargin=12*mm,
            title=f"Quotation {ref_no}",
            pageCompression=1,
        )

        def S(name, **kw):
            base = dict(fontName=l_font_reg, fontSize=base_f_size, leading=base_f_size + 4.5*s, textColor=l_c_text)
            base.update(kw)
            return ParagraphStyle(name, **base)

        s_body    = S("body")
        s_bold    = S("bold",   fontName=l_font_bold, textColor=l_c_dark)
        s_lbl     = S("lbl",    fontSize=base_f_size-1.5*s, leading=base_f_size+1.5*s, fontName=l_font_bold, textColor=C_SUBTEXT, spaceAfter=2*s)
        
        # Table styles
        s_th      = S("th",     fontName=l_font_bold, textColor=C_SUBTEXT, fontSize=base_f_size-1.0*s)
        s_th_r    = S("thr",    fontName=l_font_bold, textColor=C_SUBTEXT, alignment=TA_RIGHT, fontSize=base_f_size-1.0*s)
        s_td      = S("td",     fontSize=base_f_size, textColor=l_c_dark)
        s_td_c    = S("tdc",    alignment=TA_CENTER, fontSize=base_f_size, textColor=l_c_dark)
        s_td_r    = S("tdr",    alignment=TA_RIGHT, fontSize=base_f_size, textColor=l_c_dark)

        def _nexa_header_footer_callback(ctx, logo_path, primary_hex, s, f_reg, f_bold, c_dark,
                                          proposal_flag=None, sig_info=None):
            def _draw(canvas_obj: rl_canvas.Canvas, doc):
                c = canvas_obj
                canvas_obj.saveState()
                pw, ph = PAGE_W, PAGE_H
                is_first_page = True # Force header on all pages
                p_set = ctx.get("print_settings") or {}
                
                if is_first_page:
                    # --- LIGHT HEADER BLOCK WITH DESIGN PATTERN ---
                    header_h = 75 * mm * s
                    bg_y = ph - header_h
                    
                    # Base white color instead of heavy dark color
                    canvas_obj.setFillColor(colors.white)
                    canvas_obj.rect(0, bg_y, pw, header_h, fill=1, stroke=0)
                    
                    # Abstract fringe design pattern (light grays)
                    canvas_obj.setFillColor(HexColor("#F8FAFC"))
                    p1 = canvas_obj.beginPath()
                    p1.moveTo(0, ph)
                    p1.lineTo(pw*0.6, ph)
                    p1.lineTo(pw*0.3, bg_y)
                    p1.lineTo(0, bg_y)
                    p1.close()
                    canvas_obj.drawPath(p1, fill=1, stroke=0)
                    
                    canvas_obj.setFillColor(HexColor("#F1F5F9"))
                    p2 = canvas_obj.beginPath()
                    p2.moveTo(pw*0.4, ph)
                    p2.lineTo(pw, ph)
                    p2.lineTo(pw, bg_y+20*mm*s)
                    p2.lineTo(pw*0.7, bg_y)
                    p2.close()
                    canvas_obj.drawPath(p2, fill=1, stroke=0)
                    
                    # ONE BIG BOX (Invisible border, just white background to block underlying design)
                    card_margin = 8 * mm * s
                    card_w = pw - 2*card_margin
                    card_h = 36 * mm * s
                    card_y = ph - 48 * mm * s
                    
                    # No solid fill, just a fringe frame design pattern
                    canvas_obj.setFillColor(HexColor("#FFFFFF")) # White inside
                    canvas_obj.setLineWidth(0)
                    canvas_obj.roundRect(card_margin, card_y, card_w, card_h, 4*mm*s, fill=1, stroke=0)
                    
                    
                    # Logo 
                    l_size = float(p_set.get("logo_size") or 30)
                    logo_w = l_size * mm * s 
                    logo_h = l_size * mm * s 
                    logo_x = card_margin + 2*mm*s
                    logo_y = card_y + (card_h - logo_h) / 2
                    
                    has_logo = False
                    if logo_path and os.path.exists(logo_path):
                        try:
                            canvas_obj.drawImage(logo_path, logo_x, logo_y, width=logo_w, height=logo_h, preserveAspectRatio=True, mask='auto')
                            has_logo = True
                        except Exception:
                            pass
                    
                    # Company Info
                    text_x = logo_x + logo_w + 3*mm*s if has_logo else card_margin + 4*mm*s
                    
                    # BIGGER Company Name (Dark text)
                    c_name = _esc(str(ctx.get("company_name", "")))
                    from reportlab.pdfbase.pdfmetrics import stringWidth
                    c_name_font_size = float(p_set.get("company_name_size") or 19) * s
                    while stringWidth(c_name, f_bold, c_name_font_size) > (card_w - logo_w - 55*mm*s) and c_name_font_size > 10*s:
                        c_name_font_size -= 1*s
                    
                    canvas_obj.setFillColor(HexColor(p_set.get("company_name_color") or "#E50914"))
                    canvas_obj.setFont(f_bold, c_name_font_size)
                    canvas_obj.drawString(text_x, card_y + card_h - 8*mm*s, c_name)
                    
                    # BIGGER Company Details with Icons
                    canvas_obj.setFont(f_bold, float(p_set.get("company_address_size") or 9) * s)
                    canvas_obj.setFillColor(HexColor(p_set.get("company_address_color") or "#475569"))
                    
                    line_spacing = 4.5*mm*s
                    line_y = card_y + card_h - 14*mm*s # Start right below the company name
                    
                    def draw_icon_row(icon_name, text):
                        nonlocal line_y
                        canvas_obj.saveState()
                        canvas_obj.translate(text_x, line_y - 0.5*mm) # Adjust icon baseline slightly for larger font
                        canvas_obj.scale(0.7*s, 0.7*s)
                        canvas_obj.setFillColor(HexColor("#FF6A00"))
                        canvas_obj.setStrokeColor(HexColor("#FF6A00"))
                        canvas_obj.setLineWidth(1)
                        if icon_name == 'loc':
                            canvas_obj.circle(1.5*mm, 3*mm, 1.5*mm, fill=1, stroke=0)
                            canvas_obj.line(1.5*mm, 3*mm, 1.5*mm, 0)
                        elif icon_name == 'phone':
                            canvas_obj.roundRect(0, 0, 3*mm, 5*mm, 1*mm, fill=1, stroke=0)
                        elif icon_name == 'email':
                            canvas_obj.rect(0, 1*mm, 4*mm, 3*mm, fill=0, stroke=1)
                            canvas_obj.line(0, 4*mm, 2*mm, 2*mm)
                            canvas_obj.line(4*mm, 4*mm, 2*mm, 2*mm)
                        elif icon_name == 'gst':
                            canvas_obj.rect(0.5*mm, 0, 3*mm, 3*mm, fill=1, stroke=0)
                            canvas_obj.line(0, 3*mm, 2*mm, 5*mm)
                            canvas_obj.line(4*mm, 3*mm, 2*mm, 5*mm)
                        canvas_obj.restoreState()
                        
                        canvas_obj.setFillColor(HexColor("#475569"))
                        if icon_name == 'gst':
                            clean_gstin = text.upper().replace("GSTIN", "").replace(":", "").strip()
                            canvas_obj.drawString(text_x + 5*mm*s, line_y, "GSTIN:")
                            canvas_obj.setFillColor(HexColor("#0f172a"))
                            canvas_obj.setFont(f_bold, 9.5*s)
                            canvas_obj.drawString(text_x + 20*mm*s, line_y, clean_gstin) 
                            canvas_obj.setFont(f_bold, 9.5*s)
                        else:
                            max_len = 45
                            lines = []
                            for p in text.split('\n'):
                                p = p.strip()
                                while len(p) > max_len:
                                    split_idx = p[:max_len].rfind(',')
                                    if split_idx == -1: split_idx = p[:max_len].rfind(' ')
                                    if split_idx == -1: split_idx = max_len
                                    lines.append(p[:split_idx+1].strip())
                                    p = p[split_idx+1:].strip()
                                if p: lines.append(p)
                            
                            for i, ln in enumerate(lines[:4]):
                                c.drawString(text_x + 5*mm*s, line_y, ln)
                                if i < len(lines[:4]) - 1:
                                    line_y -= line_spacing * 0.9
                        line_y -= line_spacing

                    c_addr = _esc(ctx.get("company_address", ""))
                    c_city = _esc(ctx.get("company_city", ""))
                    if c_addr or c_city:
                        draw_icon_row('loc', f"{c_addr}, {c_city}".strip(', '))
                        
                    c_mob = _esc(ctx.get("company_mobile", ""))
                    if c_mob:
                        draw_icon_row('phone', c_mob)
                        
                    c_email = _esc(ctx.get("company_email", ""))
                    if c_email:
                        draw_icon_row('email', c_email)
                    
                    c_gst = _esc(ctx.get("company_gst", ""))
                    if c_gst:
                        draw_icon_row('gst', c_gst)
                    
                    # Right Section: QUOTATION & DETAILS IN THE BOX
                    right_x = card_margin + card_w - 4*mm*s # Add padding back so it doesn't hit the border
                    
                    # Title
                    c.setFillColor(HexColor(p_set.get("doc_title_color") or "#0F172A"))
                    c.setFont(f_bold, 18*s) # Increased size
                    c.drawRightString(right_x, card_y + card_h - 8*mm*s, "QUOTATION")
                    
                    # Add a subtle line under QUOTATION
                    c.setStrokeColor(HexColor(p_set.get("header_line_color") or "#E2E8F0"))
                    c.setLineWidth(1)
                    c.line(right_x - 38*mm*s, card_y + card_h - 10.5*mm*s, right_x, card_y + card_h - 10.5*mm*s)
                    
                    # Quotation Details placed neatly below QUOTATION
                    q_line_y = card_y + card_h - 16*mm*s
                    q_spacing = 4.5*mm*s # Tighter spacing
                    
                    r_no = _esc(ctx.get("ref_no", ""))
                    r_date = _esc(_date(ctx.get("date", "")))
                    r_valid = _esc(_date(ctx.get("valid_until", "")))
                    
                    # Ref No
                    if r_no:
                        c.setFillColor(HexColor(p_set.get("doc_meta_color") or "#64748B"))
                        c.setFont(f_reg, 8.5*s)
                        c.drawRightString(right_x - 32*mm*s, q_line_y, "Ref No:")
                        c.setFillColor(HexColor(p_set.get("global_heading_color") or "#0F172A"))
                        c.setFont(f_bold, 8.5*s)
                        c.drawRightString(right_x, q_line_y, r_no)
                        q_line_y -= q_spacing
                    
                    # Date
                    if r_date:
                        c.setFillColor(HexColor(p_set.get("doc_meta_color") or "#64748B"))
                        c.setFont(f_reg, 8.5*s)
                        c.drawRightString(right_x - 32*mm*s, q_line_y, "Date:")
                        c.setFillColor(HexColor(p_set.get("global_heading_color") or "#0F172A"))
                        c.setFont(f_bold, 8.5*s)
                        c.drawRightString(right_x, q_line_y, r_date)
                        q_line_y -= q_spacing
                    
                    # Valid Till
                    if r_valid:
                        c.setFillColor(HexColor(p_set.get("doc_meta_color") or "#64748B"))
                        c.setFont(f_reg, 8.5*s)
                        c.drawRightString(right_x - 32*mm*s, q_line_y, "Valid Till:")
                        c.setFillColor(HexColor(p_set.get("global_heading_color") or "#0F172A"))
                        c.setFont(f_bold, 8.5*s)
                        c.drawRightString(right_x, q_line_y, r_valid)

                # --- HIGHLY DESIGNER FOOTER ---
                b_text = str(ctx.get("b_text") or "Powered by Vyavastha").strip()
                b_text = b_text.replace("Vyavastha", "Vyavastha")
                if "Vyavastha" in b_text:
                    parts = b_text.split("Vyavastha", 1)
                    text1 = parts[0]
                    text2 = "Vyavastha" + parts[1]
                else:
                    text1 = b_text
                    text2 = ""
                
                f_size = float(p_set.get("footer_font_size") or 9) * s
                
                w1 = 0
                if text1:
                    c.setFont(f_reg, f_size)
                    w1 = c.stringWidth(text1, f_reg, f_size)
                    
                w2 = 0
                if text2:
                    c.setFont(f_bold, f_size)
                    w2 = c.stringWidth(text2, f_bold, f_size)
                
                has_text = bool(text1 or text2)
                bolt_w = 4*mm*s if has_text else 0
                total_w = bolt_w + w1 + w2 + (2*mm*s if has_text else 0)
                
                pill_w = total_w + 12*mm*s if has_text else 0
                pill_h = 7.5*mm*s
                pill_x = (pw - pill_w) / 2
                pill_y = 6*mm*s  # Powered by Vyavastha is at the absolute bottom
                
                # Main Pill
                c.setFillColor(colors.white)
                c.setStrokeColor(HexColor("#E2E8F0"))
                c.setLineWidth(0.5)
                c.roundRect(pill_x, pill_y, pill_w, pill_h, radius=pill_h/2, fill=1, stroke=1)
                
                # Draw Lightning Bolt Icon
                c.saveState()
                bolt_x = pill_x + 5*mm*s
                bolt_y = pill_y + 1.2*mm*s
                c.translate(bolt_x, bolt_y)
                c.scale(s, s)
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
                    text_y = pill_y + 2.2*mm*s
                    c.setFillColor(HexColor("#000000"))
                    
                    if text1:
                        c.setFont(f_reg, f_size)
                        c.drawString(bolt_x + 5*mm*s, text_y, text1)
                        
                    if text2:
                        c.setFont(f_bold, f_size)
                        c.drawString(bolt_x + 5*mm*s + w1, text_y, text2)
                
                canvas_obj.restoreState()
            return _draw

        # ══════════════════════════════════════════════════════
        # BUILD CONTENT FLOWABLES (NEXA DARK LAYOUT)
        # ══════════════════════════════════════════════════════
        def _build_story():
            story = []
            
            # --- Space above 'To,' (Handled globally by topMargin=58mm) ---
            
            # --- Stacked Info (Client, Project) ---
            c_name = _esc(context.get("client_name", "Client Name"))
            
            raw_addr = context.get("client_address", "")
            if not raw_addr:
                c_addr = ""
            else:
                lines = [l.strip() for l in raw_addr.replace('\\n', '\n').split('\n') if l.strip()]
                if len(lines) == 1 and ',' in raw_addr:
                    parts = [p.strip() for p in raw_addr.split(',') if p.strip()]
                    lines = []
                    t = ""
                    for p in parts:
                        if len(t) + len(p) > 35:
                            if t: lines.append(t)
                            t = p
                        else:
                            t = f"{t}, {p}" if t else p
                    if t: lines.append(t)
                c_addr = "<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;".join([_esc(l) for l in lines])
            
            c_attn = _esc(context.get("client_contact_person", ""))
            c_city = _esc(context.get("client_city", ""))
            c_state_name = _esc(context.get("client_state_name", ""))
            c_state_code = _esc(context.get("client_state_code", ""))
            c_gst = _esc(context.get("client_gst_no", ""))
            
            subj = _esc(context.get("subject", ""))
            
            info_lines = [f"<font color='#000000' size={14*s}><b>To,</b></font>"]
            if c_name:
                info_lines.append(f"<font color='{p_set.get('client_name_color') or '#0f172a'}' size={13*s}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>{c_name}</b></font>")
            if c_attn:
                info_lines.append(f"<font color='#475569' size={10.5*s}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>Attn:</b> {c_attn}</font>")
            if c_addr:
                info_lines.append(f"<font color='{p_set.get('client_address_color') or '#0f172a'}' size={10.5*s}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{c_addr}</font>")
            
            loc_parts = []
            if c_city: loc_parts.append(c_city)
            if c_state_name:
                loc_parts.append(f"{c_state_name} (Code: {c_state_code})" if c_state_code else c_state_name)
            if loc_parts:
                info_lines.append(f"<font color='#475569' size={10*s}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{', '.join(loc_parts)}</font>")
                
            if c_gst:
                info_lines.append(f"<font color='#475569' size={10*s}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>GSTIN:</b> {c_gst}</font>")
            
            info_html = "<br/>".join(info_lines)
            if subj:
                info_html += f"<br/><br/><font color='#0f172a' size={14*s}><b>Subject: {subj}</b></font>"
                
            p_info = Paragraph(info_html, s_body)
            story.append(p_info)
            story.append(Spacer(1, 4*mm*s))
            
            salut = _esc(str(context.get("salutation", "Dear Sir/Madam,")).strip())
            intro = _esc(str(context.get("introduction", "")).strip())
            
            if salut:
                story.append(Paragraph(f"<font color='#334155' size={10.5*s}>{salut}</font>", s_body))
                story.append(Spacer(1, 2*mm*s))
                
            if intro:
                story.append(Paragraph(f"<font color='#334155' size={10.5*s}>{intro.replace(chr(10), '<br/>')}</font>", s_body))
                story.append(Spacer(1, 3*mm*s))
            else:
                story.append(Spacer(1, 2*mm*s))

            # --- BOQ Table ---
            theme_color = HexColor(p_set.get("table_header_bg") or "#2A2B6E")
            story.append(Paragraph(f"<font color='{theme_color.hexval()}' size={13*s}><b>Bill of Materials:</b></font>", s_body))
            story.append(Spacer(1, 2*mm*s))
            
            table_data = []
            
            h_size = boq_f_size
            # Reduce the size of the particulars/description column slightly so it fits more text and looks distinct
            p_size = max(8.0, boq_f_size - 1.0)
            s_boq = ParagraphStyle("boq", parent=s_body, fontSize=p_size, leading=p_size + 3.0*s)
            body_style_bold_right = ParagraphStyle("BBR", parent=s_boq, alignment=TA_RIGHT, fontName=l_font_bold)
            h_style = ParagraphStyle("H", parent=s_boq, alignment=TA_CENTER, fontName=l_font_bold, fontSize=h_size, leading=h_size*1.15, spaceBefore=0, spaceAfter=0, textColor=HexColor(p_set.get("table_header_text") or "#ffffff"))
            h_style_left = ParagraphStyle("HL", parent=h_style, alignment=TA_LEFT)
            h_style_right = ParagraphStyle("HR", parent=h_style, alignment=TA_RIGHT)
            
            table_data.append([
                Paragraph("<b>Sr</b>", h_style),
                Paragraph("<b>Description</b>", h_style_left),
                Paragraph("<b>Unit</b>", h_style),
                Paragraph("<b>Qty</b>", h_style),
                Paragraph("<b>Unit Price<br/>(Rs.)</b>", h_style_right),
                Paragraph("<b>Amount<br/>(Rs.)</b>", h_style_right)
            ])
            
            items = context.get("boq_items", [])
            for idx, item in enumerate(items, 1):
                raw_part = str(item.get('particulars') or '').strip()
                raw_desc = str(item.get('description') or '').strip()
                
                cell_flowables = []
                main_title = raw_part if raw_part else raw_desc
                if not main_title:
                    main_title = f"Item {idx}"

                cell_flowables.append(Paragraph(f"<font color='#0f172a'><b>{_nl(main_title)}</b></font>", s_boq))

                if raw_desc and raw_desc != raw_part:
                    desc_lines = raw_desc.split('\n')
                    if len(desc_lines) > 1:
                        cell_flowables.append(Spacer(1, 2))
                        s_point = ParagraphStyle("boq_point", parent=s_boq, textColor=HexColor('#334155'), leftIndent=8, bulletIndent=2)
                        for pt in desc_lines:
                            pt = pt.strip()
                            if pt:
                                import re
                                clean_pt = re.sub(r'^[•\-\*]\s*', '', pt)
                                cell_flowables.append(Paragraph(f"<bullet>&bull;</bullet>{_nl(clean_pt)}", s_point))
                    else:
                        cell_flowables.append(Paragraph(f"<font color='#475569'>{_nl(raw_desc)}</font>", s_boq))
                
                sno = str(item.get('s_no', idx))
                unit = str(item.get('unit', '')).strip()
                
                try:
                    q_val = float(item.get('qty', 1))
                    qty_str = f"{int(q_val)}" if q_val.is_integer() else f"{q_val}"
                except:
                    qty_str = str(item.get('qty', '1'))
                
                price = f"{_flt(item.get('unit_price')):,.2f}"
                amount = f"{_flt(item.get('total_price')):,.2f}"
                
                # We use plain strings instead of Paragraphs so they NEVER word-wrap
                table_data.append([sno, cell_flowables, unit, qty_str, price, amount])

            col_widths = [
                usable_w * 0.04,  # S.No
                usable_w * 0.46,  # Item Description (Massively Expanded)
                usable_w * 0.07,  # Unit (Expanded slightly to prevent wrapping)
                usable_w * 0.06,  # Qty
                usable_w * 0.17,  # Item Price
                usable_w * 0.20   # Total Amount
            ]
            t_boq = Table(table_data, colWidths=col_widths, repeatRows=1)
            
            t_boq_style = TableStyle([
                # Dynamic Header - Deep Blue like the image
                ('BACKGROUND', (0,0), (-1,0), HexColor(p_set.get("table_header_bg") or "#2A2B6E")),
                ('TEXTCOLOR', (0,0), (-1,0), HexColor(p_set.get("table_header_text") or "#ffffff")),
                ('FONTNAME', (0,0), (-1,0), l_font_bold),
                ('FONTSIZE', (0,0), (-1,0), boq_f_size),
                ('ALIGN', (0,0), (0,0), 'CENTER'),
                ('ALIGN', (1,0), (1,0), 'LEFT'),
                ('ALIGN', (2,0), (-1,0), 'CENTER'), # All other headers centered
                ('VALIGN', (0,0), (-1,0), 'MIDDLE'),
                ('VALIGN', (0,1), (-1,-1), 'TOP'),
                ('BOTTOMPADDING', (0,0), (-1,0), 4*s),
                ('TOPPADDING', (0,0), (-1,0), 4*s),
                # Reduce default left/right padding so text like 'Unit' doesn't get squished and forced to wrap
                ('LEFTPADDING', (0,0), (-1,-1), 2),
                ('RIGHTPADDING', (0,0), (-1,-1), 2),
                # White vertical lines inside the header
                ('INNERGRID', (0,0), (-1,0), 0.5, HexColor("#ffffff")),
                
                # Body Rows Font & General Color
                ('FONTNAME', (0,1), (-1,-1), l_font_reg),
                ('FONTSIZE', (0,1), (-1,-1), boq_f_size),
                ('TEXTCOLOR', (0,1), (-1,-1), HexColor("#334155")), # Default slate color
                ('BOTTOMPADDING', (0,1), (-1,-1), 2.5*s),
                ('TOPPADDING', (0,1), (-1,-1), 2.5*s),
                
                # Body Rows Alignments (since they are plain strings, TableStyle controls alignment)
                ('ALIGN', (0,1), (0,-1), 'CENTER'), # S.No
                ('ALIGN', (2,1), (3,-1), 'CENTER'), # Unit, Qty
                ('ALIGN', (4,1), (5,-1), 'RIGHT'),  # Price, Amount
                
                # Body Rows Specifics: Amount column is Bold and Darker
                ('FONTNAME', (5,1), (5,-1), l_font_bold),
                ('TEXTCOLOR', (5,1), (5,-1), HexColor("#0f172a")),
                
                # Zebra striping (alternating row backgrounds)
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [HexColor("#ffffff"), HexColor("#f8fafc")]),
                
                # Full grid lines to clearly separate columns (Nos | 1000 | 500.00)
                ('GRID', (0,0), (-1,-1), 0.5, HexColor(p_set.get("table_border_color") or "#E2E8F0")),
                # Re-apply header white inner lines to overwrite the gray grid in the header row
                ('INNERGRID', (0,0), (-1,0), 0.5, HexColor("#ffffff")),
            ])
            t_boq.setStyle(t_boq_style)
            story.append(t_boq)
            # Removed spacer so amounts are JUST after BOQ ends

            # --- Totals data — values consumed by the dynamic 3-col builder below ---
            shipping  = _flt(context.get("shipping_charges", 0))
            other     = _flt(context.get("other_charges", 0))
            round_off = _flt(context.get("round_off", 0))

            # --- Totals: 2-column dynamic-width table (label | amount) ---
            from reportlab.pdfbase import pdfmetrics as _pm
            _rows_raw = []  # (label, value_str, is_grand_total)
            if context.get("subtotal") is not None:
                _rows_raw.append(("Subtotal:", f"Rs. {_flt(context['subtotal']):,.2f}", False))
            if shipping:
                _rows_raw.append(("Shipping:", f"Rs. {shipping:,.2f}", False))
            if other:
                _rows_raw.append(("Other Charges:", f"Rs. {other:,.2f}", False))

            gst_amt = _flt(context.get("gst_amount", 0))
            tax_rate = _flt(context.get("tax_rate", 0))
            if not tax_rate and context.get("gst_rate"):
                tax_rate = _flt(context.get("gst_rate"))
            tax_type = str(context.get("tax_type", "IGST")).upper()

            if gst_amt > 0:
                if "CGST" in tax_type or "SGST" in tax_type:
                    half_rate = tax_rate / 2.0 if tax_rate > 0 else 9.0
                    half_amt = _flt(context.get("cgst_amount", gst_amt / 2.0))
                    half_sgst = _flt(context.get("sgst_amount", gst_amt / 2.0))
                    rate_label = f"{int(half_rate) if float(half_rate) == int(float(half_rate)) else half_rate:.1f}%"
                    _rows_raw.append((f"CGST ({rate_label}):", f"Rs. {half_amt:,.2f}", False))
                    _rows_raw.append((f"SGST ({rate_label}):", f"Rs. {half_sgst:,.2f}", False))
                else:
                    rate_label = f" ({int(tax_rate) if float(tax_rate) == int(float(tax_rate)) else tax_rate:.1f}%)" if tax_rate > 0 else ""
                    _rows_raw.append((f"IGST{rate_label}:", f"Rs. {gst_amt:,.2f}", False))
            elif tax_rate > 0:
                _rows_raw.append((f"GST ({tax_rate:.0f}%):", "Rs. 0.00", False))

            if round_off:
                _rows_raw.append(("Round Off:", f"Rs. {round_off:,.2f}", False))

            g_total_str = f"Rs. {_flt(context.get('gross_total', 0)):,.2f}"
            _rows_raw.append(("Grand Total:", g_total_str, True))

            # Font sizes - user requested larger sizes
            _f_norm  = boq_f_size + 1.5*s
            _f_grand = boq_f_size + 4.0*s
            
            # Mathematically perfect decimal alignment:
            # We compensate by applying a precise negative padding offset equal to the width difference.
            try:
                w_boq = _pm.stringWidth(".00", l_font_bold, boq_f_size)
                w_norm = _pm.stringWidth(".00", l_font_bold, _f_norm)
                w_grand = _pm.stringWidth(".00", l_font_bold, _f_grand)
            except:
                w_boq = 3 * boq_f_size * 0.6
                w_norm = 3 * _f_norm * 0.6
                w_grand = 3 * _f_grand * 0.6
                
            pad_norm = 2 + (w_boq - w_norm)
            pad_grand = 2 + (w_boq - w_grand)
            
            # Dynamically measure text width to prevent overlapping
            max_lbl_w = max_val_w = 0
            for lbl, val, is_gt in _rows_raw:
                fs = _f_grand if is_gt else _f_norm
                try:
                    lw = _pm.stringWidth(lbl, l_font_bold, fs)
                    vw = _pm.stringWidth(val, l_font_bold, fs)
                except Exception:
                    lw = len(lbl) * fs * 0.6
                    vw = len(val) * fs * 0.6
                max_lbl_w = max(max_lbl_w, lw)
                max_val_w = max(max_val_w, vw)
            
            # Allocate enough space for the value column so "Rs." has clear separation
            _col_val = max_val_w + 20
            
            # The label column takes the rest of the 50% width so the line starts at the center.
            # If the label absolutely needs more space, we allow it to push slightly left of center.
            _col_lbl = max(max_lbl_w + 10, (usable_w * 0.50) - _col_val)

            theme_color = HexColor(p_set.get("table_header_bg") or "#2A2B6E")
            totals_data = [[lbl, val] for lbl, val, _ in _rows_raw]
            t_sub = Table(totals_data, colWidths=[_col_lbl, _col_val])
            t_sub.hAlign = 'RIGHT'

            t_sub_style = [
                # All labels bold, right-aligned
                ('FONTNAME', (0,0), (0,-1), l_font_bold),
                ('ALIGN',    (0,0), (0,-1), 'RIGHT'),
                # All values bold, right-aligned
                ('FONTNAME', (1,0), (1,-1), l_font_bold),
                ('ALIGN',    (1,0), (1,-1), 'RIGHT'),
                
                # Normal rows
                ('FONTSIZE',   (0,0), (-1,-2), _f_norm),
                ('TEXTCOLOR',  (0,0), (-1,-2), HexColor(p_set.get("totals_color") or "#0f172a")),
                ('BOTTOMPADDING', (0,0), (-1,-2), 3*s),
                ('TOPPADDING',    (0,0), (-1,-2), 3*s),
                
                # Extra space right above the separator line
                ('BOTTOMPADDING', (0,-2), (-1,-2), 6*s),
                
                # Grand Total row (Halved gap above Grand Total)
                ('FONTSIZE',   (0,-1), (-1,-1), _f_grand),
                ('TEXTCOLOR',  (0,-1), (-1,-1), theme_color),
                ('TOPPADDING', (0,-1), (-1,-1), 4*s),
                ('BOTTOMPADDING', (0,-1), (-1,-1), 6*s),
                
                # The single ruled line separator above Grand Total (Slightly thicker)
                ('LINEABOVE', (0,-1), (-1,-1), 2.0, theme_color),
                
                # Cell padding
                ('LEFTPADDING',  (0,0), (-1,-1), 4),
                ('RIGHTPADDING', (0,0), (-1,-2), pad_norm),
                ('RIGHTPADDING', (0,-1), (-1,-1), pad_grand),
            ]
            t_sub.setStyle(TableStyle(t_sub_style))
            end_block = []
            
            end_block.append(t_sub)
            
            # --- Amount in Words ---
            words = context.get("amount_in_words")
            if words:
                end_block.append(Spacer(1, 2*mm*s))
                end_block.append(Paragraph(f"<font color='#475569' size={10*s}><b>Amount in Words:</b> {html.escape(words)}</font>", s_body))

            # --- Bank Details ---
            show_bank = context.get("show_bank_details", False)
            bank_name = context.get("bank_name", "")
            bank_ac = context.get("bank_account_no", "")
            bank_ifsc = context.get("bank_ifsc", "")
            bank_branch = context.get("bank_branch", "")
            if show_bank and (bank_name or bank_ac):
                end_block.append(Spacer(1, 3*mm*s))
                end_block.append(Paragraph(f"<font color='#0f172a' size={11*s}><b>Bank Details:</b></font>", s_body))
                b_lines = []
                if bank_name: b_lines.append(f"<b>Bank:</b> {_esc(bank_name)}")
                if bank_ac: b_lines.append(f"<b>A/C No:</b> {_esc(bank_ac)}")
                if bank_ifsc: b_lines.append(f"<b>IFSC:</b> {_esc(bank_ifsc)}")
                if bank_branch: b_lines.append(f"<b>Branch:</b> {_esc(bank_branch)}")
                end_block.append(Paragraph(f"<font color='#334155' size={9.5*s}>{' &nbsp;|&nbsp; '.join(b_lines)}</font>", s_body))
            
            end_block.append(Spacer(1, 2*mm*s))
            
            # --- Footer Info: Terms ---
            footer_content = []
            tc_raw = str(context.get("terms_conditions", ""))
            if tc_raw:
                # Increased heading size to 14
                footer_content.append(Paragraph(f"<font color='#0f172a' size={14*s}><b>Terms & Conditions:</b></font>", s_body))
                footer_content.append(Spacer(1, 2*mm*s))
                lines = [l.strip() for l in tc_raw.split('\n') if l.strip() and "print settings" not in l.lower() and "show_bank_details" not in l.lower() and not (l.strip().startswith("{") and "}" in l)]
                for line in lines:
                    clean_text = line.lstrip('-*• ')
                    
                    # Increased text size to 12.5
                    b_para = Paragraph(f"<font color='#334155' size={12.5*s}>&bull;</font>", s_body)
                    t_para = Paragraph(f"<font color='#334155' size={12.5*s}>{_esc(clean_text)}</font>", s_body)
                    t = Table([[b_para, t_para]], colWidths=[5*mm*s, usable_w - 5*mm*s])
                    t.setStyle(TableStyle([
                        ('VALIGN', (0,0), (-1,-1), 'TOP'),
                        ('LEFTPADDING', (0,0), (-1,-1), 0),
                        ('RIGHTPADDING', (0,0), (-1,-1), 0),
                        ('TOPPADDING', (0,0), (-1,-1), 0),
                        ('BOTTOMPADDING', (0,0), (-1,-1), 3*s), # Increased gap between bullets slightly
                    ]))
                    footer_content.append(t)
            
            if footer_content:
                for el in footer_content:
                    end_block.append(el)

            # --- Signature: right-aligned, below T&C with one line spacer ---
            end_block.append(Spacer(1, 2*mm*s))

            _comp_n  = _esc(str(context.get("company_name", "Company")).upper())
            _comp_c  = p_set.get("company_name_color") or "#E50914"
            _sig_top = f"<font color='#0f172a' size={13*s}><b>For </b></font><font color='{_comp_c}' size={13*s}><b>{_comp_n}</b></font>"
            _sig_bot = f"<font color='#64748B' size={11*s}><i>Authorized Signatory</i></font>"

            _p_sig_top = Paragraph(_sig_top, ParagraphStyle("SigT", fontName=l_font_bold, alignment=TA_RIGHT))
            _p_sig_bot = Paragraph(_sig_bot, ParagraphStyle("SigB", fontName=l_font_reg,  alignment=TA_RIGHT))

            from reportlab.platypus import Image as _RLImage
            _stamp_p = context.get("company_signature_path") or ""
            if not _stamp_p or not os.path.exists(_stamp_p):
                fallback_sig = os.path.join(str(Path(__file__).parent.parent.parent), "signature.png")
                if os.path.exists(fallback_sig):
                    _stamp_p = fallback_sig
            if _stamp_p and os.path.exists(_stamp_p):
                _stamp = _RLImage(_stamp_p, width=45*mm*s, height=12*mm*s)
                _stamp.hAlign = 'RIGHT'
            else:
                _stamp = Spacer(1, 10*mm*s)

            _sig_tbl = Table([[_p_sig_top], [_stamp], [_p_sig_bot]], hAlign='RIGHT')
            _sig_tbl.setStyle(TableStyle([
                ('ALIGN',          (0,0), (-1,-1), 'RIGHT'),
                ('LEFTPADDING',    (0,0), (-1,-1), 0),
                ('RIGHTPADDING',   (0,0), (-1,-1), 0),
                ('BOTTOMPADDING',  (0,0), (0,0), 6*s),   # Space below company name
                ('TOPPADDING',     (0,-1), (0,-1), 4*s), # Space above Authorized Signatory
            ]))
            end_block.append(_sig_tbl)
            
            # Add all end block elements directly to the story so they naturally flow right after the BOQ table
            # without forcing huge blank half-pages on the previous page
            for el in end_block:
                story.append(el)

            # --- Detailed Marketing Sections ---
            scope_of_work = context.get("scope_of_work")
            extra_sections = context.get("extra_sections", [])
            
            has_marketing = bool(scope_of_work) or bool(extra_sections)

            if has_marketing and include_marketing:
                story.append(PageBreak())
                
                # Removed 8mm top spacer; topMargin already provides perfect header spacing
                
                # Title
                story.append(Paragraph(f"<font color='#0f172a' size={24*m_s}><b>Project Details</b></font>", s_body))
                story.append(Spacer(1, 4*mm*m_s))
                
                def add_section(title, content):
                    if not content: return
                    t_str = str(title or "").strip().lower()
                    c_str = str(content or "").strip().lower()
                    if "print settings" in t_str or "print_settings" in t_str or "show_bank_details" in t_str or "show_signatures" in t_str or "hide_pricing" in t_str:
                        return
                    if "print settings" in c_str or "show_bank_details" in c_str or "show_signatures" in c_str or "hide_pricing" in c_str:
                        return
                    if c_str.startswith("{") and ("}" in c_str or ":" in c_str):
                        return
                    
                    # Markdown Parser and HTML restorer
                    def parse_markdown(text):
                        import re
                        text = _esc(text)
                        # Replace **text** with <b>text</b>
                        text = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', text)
                        # Restore basic HTML tags that ReportLab supports
                        text = re.sub(r'&lt;(b|i|u|strong|br\s*/?)&gt;', r'<\1>', text, flags=re.IGNORECASE)
                        text = re.sub(r'&lt;/(b|i|u|strong)&gt;', r'</\1>', text, flags=re.IGNORECASE)
                        # Convert strong to b for ReportLab
                        text = re.sub(r'<strong[^>]*>', '<b>', text, flags=re.IGNORECASE)
                        text = re.sub(r'</strong>', '</b>', text, flags=re.IGNORECASE)
                        return text

                    h_style = ParagraphStyle(
                        'SecH', 
                        parent=s_body, 
                        fontName=l_font_bold, 
                        fontSize=18*m_s, 
                        textColor=HexColor(p_set.get('table_header_bg') or "#2A2B6E")
                    )
                    
                    table_data = []
                    
                    # Row 0: Header
                    table_data.append([Paragraph(f"<b>{title.upper()}</b>", h_style)])
                    
                    # Parse content for bullet points and paragraphs
                    if not isinstance(content, str):
                        # extra_sections content may arrive as dict/list — flatten it
                        import json as _json
                        content = str(content) if not isinstance(content, (dict, list)) else _json.dumps(content)
                    for line in content.split('\n'):
                        stripped = line.strip()
                        if stripped:
                            if "print settings" in stripped.lower() or "show_bank_details" in stripped.lower() or (stripped.startswith("{") and "}" in stripped):
                                continue
                            clean_text = stripped.lstrip('-*• ')
                            parsed_text = parse_markdown(clean_text)
                            
                            # Standard bullet point
                            b_para = Paragraph(f"<font color='{p_set.get('table_header_bg') or '#2A2B6E'}' size={11*m_s}>&bull;</font>", s_body)
                            
                            # Custom tight style for the bullet point text (14.5 leading for line wrapping)
                            tight_s = ParagraphStyle('TightS', parent=s_body, leading=14.5*m_s)
                            t_para = Paragraph(f"<font color='#334155' size={11*m_s}>{parsed_text}</font>", tight_s)
                            
                            # Mini table for bullet indentation
                            t = Table([[b_para, t_para]], colWidths=[6*mm*m_s, usable_w - 6*mm*m_s])
                            t.setStyle(TableStyle([
                                ('VALIGN', (0,0), (-1,-1), 'TOP'),
                                ('LEFTPADDING', (0,0), (0,-1), 2*mm*m_s), # Minimal Indent the bullet
                                ('LEFTPADDING', (1,0), (1,-1), 0), # No padding for text
                                ('RIGHTPADDING', (0,0), (-1,-1), 0),
                                ('TOPPADDING', (0,0), (-1,-1), 0),
                                ('BOTTOMPADDING', (0,0), (-1,-1), 0), # Normal zero padding so multi-line text doesn't overlap
                            ]))
                            table_data.append([t])
                        else:
                            table_data.append([Spacer(1, 2*mm*m_s)])
                            
                    # Create Master Table with repeatRows=1 so the header repeats across page breaks!
                    master_table = Table(table_data, colWidths=[usable_w], repeatRows=1)
                    
                    # Style the Master Table
                    master_style = [
                        ('LEFTPADDING', (0,0), (-1,-1), 0),
                        ('RIGHTPADDING', (0,0), (-1,-1), 0),
                        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
                        ('TOPPADDING', (0,0), (-1,-1), 0),
                        ('BOTTOMPADDING', (0,0), (0,0), 6*m_s),  # Space below header
                        ('TOPPADDING', (0,0), (0,0), 12*m_s), # Space above header
                    ]
                    master_table.setStyle(TableStyle(master_style))
                    
                    story.append(master_table)
                    story.append(Spacer(1, 6*mm*m_s))
                    
                if scope_of_work:
                    add_section("Scope of Work", scope_of_work)
                    
                for sec in extra_sections:
                    add_section(sec.get("title", ""), sec.get("content", ""))
            
            story.insert(0, NextPageTemplate('Later'))

            frame_first = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='first')
            frame_later = frame_first

            _cb = _nexa_header_footer_callback(
                context, logo_path, primary_hex, 1.0, l_font_reg, l_font_bold, l_c_dark
            )
            pt_first = PageTemplate(id='First', frames=frame_first, onPage=_cb)
            pt_later = PageTemplate(id='Later', frames=frame_later, onPage=_cb)

            
            doc.addPageTemplates([pt_first, pt_later])
            
            CanvasClass = get_canvas_class(context.get("letterhead_bg_path"))
            
            # If target_pdf is a BytesIO object or a string path
            if hasattr(target_pdf, 'write'):
                doc.build(story, canvasmaker=CanvasClass)
            else:
                doc.build(story, filename=str(target_pdf), canvasmaker=CanvasClass)
                
            return CanvasClass.last_page_count

        return _build_story()

    # ══════════════════════════════════════════════════════
    # SMART AUTO-FIT WITH FAST PATH + DEDUP LOCK
    # ══════════════════════════════════════════════════════
    import io as _io
    import threading

    # Per-quotation lock: prevents duplicate concurrent PDF generation
    _pdf_locks: dict = generate_pdf.__dict__.setdefault('_locks', {})
    lock_key = str(ref_no)
    if lock_key not in _pdf_locks:
        _pdf_locks[lock_key] = threading.Lock()
    
    with _pdf_locks[lock_key]:
        # ── AUTO-FIT: ENSURE ALL QUOTATION FIELDS TILL AUTH SIGN FIT ON PAGE 1 ──
        n_items = len(context.get("boq_items", []))
        has_marketing = bool(context.get("scope_of_work")) or bool(context.get("extra_sections"))
        
        # Test candidate scales to fit the entire quotation section on Page 1
        scale_candidates = [
            (12.0, 1.00),
            (11.5, 0.98),
            (11.0, 0.95),
            (10.5, 0.92),
            (10.0, 0.88),
            (9.5, 0.85),
            (9.0, 0.80),
            (8.5, 0.75),
            (8.0, 0.70),
        ]
        
        best_boq_f_size = 11.5
        best_s = 1.0
        quote_fits_page_1 = False
        
        for (test_boq, test_s) in scale_candidates:
            _t_buf = _io.BytesIO()
            try:
                q_pages = build_pdf_attempt(test_s, 1.0, _t_buf, include_marketing=False, boq_f_size=test_boq)
                if q_pages <= 1:
                    print(f"  [auto-fit] Quotation section fits on Page 1: BOQ={test_boq}, S={test_s:.2f}")
                    best_boq_f_size = test_boq
                    best_s = test_s
                    quote_fits_page_1 = True
                    break
            except Exception:
                pass
                
        if not quote_fits_page_1:
            print(f"  [auto-fit] Multi-page quotation section ({n_items} items). Rendering standard flow.")
            best_boq_f_size = 11.0
            best_s = 0.95

        # ── MULTI-PAGE SECTIONS: SCOPE OF WORK & MULTIPLE BLOCKS (PAGE 2+) ──
        best_m_s = 1.0
        has_marketing = bool(context.get("scope_of_work")) or bool(context.get("extra_sections"))
        if has_marketing:
            marketing_text_len = len(context.get("scope_of_work") or "") + sum(
                len(str(sec.get("content", ""))) for sec in context.get("extra_sections", [])
            )
            if marketing_text_len > 800 and marketing_text_len <= 1800:
                best_m_s = 0.92
            elif marketing_text_len > 1800:
                best_m_s = 0.88

        print(f"Rendering final PDF -> BOQ={best_boq_f_size:.1f}, main scale={best_s:.2f}, marketing scale={best_m_s:.3f}")
        import uuid, shutil
        temp_final = get_dedicated_temp_file(prefix="vyavastha_", suffix=".pdf")

        build_pdf_attempt(best_s, best_m_s, str(temp_final), include_marketing=True, boq_f_size=best_boq_f_size)

        # Atomically copy to destination with Windows file-lock resilience
        final_target = pdf_path
        try:
            shutil.copy2(str(temp_final), str(final_target))
        except (PermissionError, OSError):
            # Target is locked by another process (e.g. browser viewer). Save as revision so print never fails.
            rev_stamp = datetime.now().strftime("%H%M%S")
            final_target = client_dir / f"{safe_client}_{safe_ref_suffix}_{rev_stamp}.pdf"
            try:
                shutil.copy2(str(temp_final), str(final_target))
            except Exception:
                final_target = temp_final

        if not custom_out:
            # Also auto-save to root Vyavastha / output mirror directories
            try:
                mirror_to_root_output(final_target, safe_company, "Quotations")
            except Exception:
                pass

        if temp_final.exists() and Path(final_target) != Path(temp_final):
            try:
                temp_final.unlink()
            except Exception:
                pass

        return final_target

