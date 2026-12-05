"""
invoice_engine.py — Vyavastha
Minimalist Luxury Layout (Content-First) with E-Invoice Support.
Refactored into a Class-Based Architecture.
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
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import (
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
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import reportlab

# ---------------------------------------------------------------------------
# Colors & Typography - Minimalist Luxury Palette
# ---------------------------------------------------------------------------
PAGE_W, PAGE_H = A4

C_DARK    = HexColor("#111827")
C_TEXT    = HexColor("#374151")
C_SUBTEXT = HexColor("#9ca3af")
C_WHITE   = colors.white

def _flt(v) -> float:
    if isinstance(v, (int, float)): return float(v)
    try: return float(re.sub(r"[^\d.]", "", str(v)))
    except Exception: return 0.0

def _date(s: str) -> str:
    try: return datetime.strptime(str(s), "%Y-%m-%d").strftime("%d %b %Y")
    except Exception: return str(s) if s else ""

def _esc(s) -> str:
    return html.escape(str(s or "")).replace("₹", "Rs. ")

def _dedup_lines(s: str) -> str:
    if not s: return ""
    clean = str(s).replace("<br/>", "\n").replace("<br>", "\n").replace("<br />", "\n")
    lines = [line.strip() for line in clean.splitlines() if line.strip()]
    unique_lines = []
    for line in lines:
        if line not in unique_lines:
            unique_lines.append(line)
    return "<br/>".join(unique_lines)

# ---------------------------------------------------------------------------
# Page Canvas Callback
# ---------------------------------------------------------------------------
def get_canvas_class(bg_path=None):
    class CustomCanvas(rl_canvas.Canvas):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self.page_count = 0
            self._draw_bg()
            
        def showPage(self):
            self.page_count += 1
            super().showPage()
            self._draw_bg()
            
        def _draw_bg(self):
            if bg_path and os.path.exists(bg_path):
                self.saveState()
                try:
                    self.drawImage(bg_path, 0, 0, width=PAGE_W, height=PAGE_H, preserveAspectRatio=False)
                except Exception:
                    pass
                self.restoreState()
                
        def save(self):
            CustomCanvas.last_page_count = self.page_count
            super().save()
    return CustomCanvas

class NexaStyles:
    def __init__(self, context, scale=1.0):
        self.context = context
        self.s = scale
        self.p_set = context.get("print_settings") or {}
        self.base_f_size = float(self.p_set.get("global_base_font_size") or 8.5) * self.s
        self.l_c_dark = HexColor(self.p_set.get("global_heading_color") or "#111827")
        self.l_c_text = HexColor(self.p_set.get("global_text_color") or "#374151")
        self._register_fonts()
        self._build_styles()

    def _register_fonts(self):
        rl_fonts_dir = os.path.join(os.path.dirname(reportlab.__file__), 'fonts')
        vera_reg = os.path.join(rl_fonts_dir, 'Vera.ttf')
        vera_bold = os.path.join(rl_fonts_dir, 'VeraBd.ttf')
        
        if os.path.exists(vera_reg) and os.path.exists(vera_bold):
            pdfmetrics.registerFont(TTFont('Vera', vera_reg))
            pdfmetrics.registerFont(TTFont('Vera-Bold', vera_bold))
            from reportlab.lib.fonts import addMapping
            addMapping('Vera', 0, 0, 'Vera')
            addMapping('Vera', 1, 0, 'Vera-Bold')
            self.f_reg = "Vera"
            self.f_bold = "Vera-Bold"
        else:
            self.f_reg = "Helvetica"
            self.f_bold = "Helvetica-Bold"
        
        cooper_font_path = "C:/Windows/Fonts/COOPBL.TTF"
        if os.path.exists(cooper_font_path):
            pdfmetrics.registerFont(TTFont('CooperBlack', cooper_font_path))
            self.f_cooper = "CooperBlack"
        else:
            self.f_cooper = self.f_bold

    def _build_styles(self):
        def S(name, **kw):
            base = dict(fontName=self.f_reg, fontSize=self.base_f_size, leading=self.base_f_size + 4*self.s, textColor=self.l_c_text)
            base.update(kw)
            return ParagraphStyle(name, **base)

        self.s_body = S("body")
        self.s_bold = S("bold", fontName=self.f_bold, textColor=self.l_c_dark)
        self.s_desc = ParagraphStyle("Desc", parent=self.s_body, fontSize=8.5*self.s, leading=11*self.s)

class NexaHeader:
    def __init__(self, context, styles, usable_w, scale=1.0):
        self.ctx = context
        self.styles = styles
        self.usable_w = usable_w
        self.s = scale
        self.pw = PAGE_W
        self.ph = PAGE_H

    def draw_canvas(self, c, doc):
        pass # All logic moved to build_tables as flowables

    def build_tables(self):
        s = self.s
        s_body = self.styles.s_body
        party_w = self.usable_w * 0.5
        meta_w = self.usable_w * 0.5
        
        # --- COMPANY INFO
        card_margin = 10 * mm * s
        card_w = self.usable_w
        outer_top = self.ph - 5.7 * mm * s
        # Header zone: tight 26mm card height
        card_h = 26 * mm * s
        card_y = outer_top - card_h
        
        # Draw a box specifically encapsulating the header zone
        # c.setStrokeColor(colors.black)
        # c.setLineWidth(1)
        # c.rect(card_margin, card_y, card_w, card_h, fill=0, stroke=1)
        
        comp = self.ctx['company']
        c_name = _esc(comp['name'])
        c_addr = _esc(comp['address'])
        c_mob1 = _esc(comp['phone1'])
        c_mob2 = _esc(comp['phone2'])
        c_email = _esc(comp['email'])
        c_gst = _esc(comp['gstin'])
        
        gstin_text = f"GSTIN : {c_gst.upper().replace('GSTIN', '').replace(':', '').strip()}" if c_gst else ""
        
        t_top_labels = Table([
            [
                Paragraph(f"<font color='#000000' size={7.5*s}><b>{gstin_text}</b></font>", self.styles.s_body),
                Paragraph(f"<font color='#000000' size={7.5*s}><b>{_esc(self.ctx.get('other', {}).get('copy_type') or 'ORIGINAL COPY').upper()}</b></font>", ParagraphStyle("R", parent=self.styles.s_body, alignment=TA_RIGHT))
            ],
            [
                Paragraph(f"<font color='#000000' size={10*s}><b><u>TAX INVOICE</u></b></font>", ParagraphStyle("C", parent=self.styles.s_body, alignment=TA_CENTER)),
                ''
            ]
        ], colWidths=[self.usable_w*0.5, self.usable_w*0.5])
        t_top_labels.setStyle(TableStyle([
            ('SPAN', (0,1), (1,1)), # Tax invoice centered across both columns
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('LEFTPADDING', (0,0), (-1,-1), 1*mm*s),
            ('RIGHTPADDING', (0,0), (-1,-1), 1*mm*s),
            ('TOPPADDING', (0,0), (-1,-1), 1*mm*s),
            ('BOTTOMPADDING', (0,0), (-1,-1), 0)
        ]))

        contact_parts = []
        if c_mob1: contact_parts.append(c_mob1)
        if c_mob2: contact_parts.append(c_mob2)
        contact_str = f"<b>Tel :</b> {', '.join(contact_parts)}" if contact_parts else ""
        if c_email: 
            if contact_str: contact_str += " &nbsp;|&nbsp; "
            contact_str += f"<b>Email :</b> {c_email}"

        p_comp = Paragraph(f"<font size={23*s} color='#DC2626' name='{self.styles.f_cooper}'>{c_name.upper()}</font>", ParagraphStyle('CN', parent=self.styles.s_body, alignment=1, leading=26*s))
        p_addr = Paragraph(f"<font size={10.5*s} color='#000000'>{c_addr.upper().replace(chr(10), ' • ')}</font><br/><font size={8.5*s} color='#000000'>{contact_str}</font>", ParagraphStyle('CA', parent=self.styles.s_body, alignment=1, leading=12*s))
        
        t_company = Table([
            [t_top_labels],
            [p_comp],
            [p_addr],
            [Spacer(1, 8*s)]
        ], colWidths=[self.usable_w])
        t_company.setStyle(TableStyle([
            ('LEFTPADDING', (0,0), (-1,-1), 0), ('RIGHTPADDING', (0,0), (-1,-1), 0),
            ('TOPPADDING', (0,0), (-1,-1), 0), ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ]))
        
        # --- BILLED TO & META ---
        bt = self.ctx['billed_to']
        b_name = _esc(bt['name'])
        b_addr = _esc(bt['address'])
        b_gst = _esc(bt['gstin'])
        party_html_top = f"<font color='#000000' size={10*s}><b>Billed To:</b></font><br/><font color='#000000' size={11*s}><b>{b_name}</b></font><br/><font color='#000000'>{b_addr}</font>"
        party_html_bot = f"<font color='#000000' size={10*s}><b>GSTIN:</b> {b_gst}</font>"
        
        p_party_top = Paragraph(party_html_top, s_body)
        p_party_bot = Paragraph(party_html_bot, s_body)
        
        meta = self.ctx['meta']
        inv_date = _esc(meta['date'])
        inv_no_val = _esc(meta['invoice_no'])
        pos = _esc(meta['place_of_supply'])
        rev = _esc(meta['reverse_charge'])
        transport = _esc(meta['transport'])
        vehicle = _esc(meta['vehicle_no'])
        pay_mode = _esc(meta['payment_mode'])
        p_colon = Paragraph(f"<font color='#000000' size={10*s}><b>:</b></font>", ParagraphStyle("C", parent=s_body, alignment=TA_CENTER))

        doc_no_lbl = self.ctx.get('other', {}).get('doc_no_label', 'Invoice No.')
        # Helper to replace - with space to prevent ReportLab empty paragraph errors
        def cln(v): return '&nbsp;' if not v or str(v).strip() == '-' else v
        
        meta_data = [
            [Paragraph(f"<font color='#000000' size={10*s}><b>{doc_no_lbl}</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(inv_no_val)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Date</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(inv_date)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Place of Supply</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(pos)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Reverse Charge</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(rev)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Transport</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(transport)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Vehicle No</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(vehicle)}</font>", s_body)],
            [Paragraph(f"<font color='#000000' size={10*s}><b>Mode of Payment</b></font>", s_body), p_colon, Paragraph(f"<font color='#000000' size={10*s}>{cln(pay_mode)}</font>", s_body)]
        ]
        p_meta = Table(meta_data, colWidths=[meta_w*0.44, meta_w*0.06, meta_w*0.50])
        p_meta.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 0), ('RIGHTPADDING', (0,0), (-1,-1), 0), ('BOTTOMPADDING', (0,0), (-1,-1), 0), ('TOPPADDING', (0,0), (-1,-1), 0)]))
        
        # --- COMBINE INTO SINGLE HEADER TABLE ---
        combined_data = []
        combined_data.append([t_company, '']) # Span 2 cols
        combined_data.append([p_party_top, p_meta])
        combined_data.append([p_party_bot, '']) # Span 1, meta spans down
        
        t_styles = [
            ('SPAN', (0,0), (1,0)), # Company Info
            ('SPAN', (1,1), (1,2)), # Meta spans rows 1 and 2
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('VALIGN', (0,2), (0,2), 'BOTTOM'), # Align Client GSTIN to bottom
            ('LEFTPADDING', (0,0), (-1,-1), 2*mm*s), ('RIGHTPADDING', (0,0), (-1,-1), 2*mm*s),
            ('LEFTPADDING', (0,0), (1,0), 0), ('RIGHTPADDING', (0,0), (1,0), 0), # Fix overflow for row 0
            ('TOPPADDING', (0,0), (-1,-1), 1*mm*s), ('BOTTOMPADDING', (0,0), (-1,-1), 1*mm*s),
            ('TOPPADDING', (0,0), (1,0), 0), # Touch top for company info block
            ('BOX', (0,0), (-1,-1), 0.6, colors.black),
            ('LINEBELOW', (0,0), (1,0), 0.6, colors.black),
            ('LINEBEFORE', (1,1), (1,2), 0.6, colors.black),
        ]
        
        current_row = 3
        irn_d = self.ctx['irn']
        irn = _esc(irn_d['irn'])
        ack_no = _esc(irn_d['ack_no'])
        ack_date = _esc(irn_d['ack_date'])
        
        p_irn = Paragraph(f"<font color='#000000' size={9*s}><b>IRN :</b> {irn}</font>", s_body)
        p_ack_no = Paragraph(f"<font color='#000000' size={9*s}><b>Ack No :</b> {ack_no}</font>", ParagraphStyle('C', parent=s_body, alignment=TA_CENTER))
        p_ack_date = Paragraph(f"<font color='#000000' size={9*s}><b>Ack Date :</b> {ack_date}</font>", ParagraphStyle('R', parent=s_body, alignment=TA_RIGHT))
        t_irn = Table([[p_irn, p_ack_no, p_ack_date]], colWidths=[self.usable_w*0.4, self.usable_w*0.3, self.usable_w*0.3])
        t_irn.setStyle(TableStyle([
            ('LEFTPADDING', (0,0), (-1,-1), 2*mm*s), ('RIGHTPADDING', (0,0), (-1,-1), 2*mm*s),
            ('TOPPADDING', (0,0), (-1,-1), 0), ('BOTTOMPADDING', (0,0), (-1,-1), 0)
        ]))
        combined_data.append([t_irn, ''])
        t_styles.append(('SPAN', (0, current_row), (1, current_row)))
        t_styles.append(('LINEABOVE', (0, current_row), (1, current_row), 0.6, colors.black))
        t_styles.append(('LEFTPADDING', (0, current_row), (1, current_row), 0)) # let t_irn fill it
        t_styles.append(('RIGHTPADDING', (0, current_row), (1, current_row), 0))
        current_row += 1

        narration = self.ctx['other']['narration']
        if narration:
            narration_html = f"<font color='#000000' size={9*s}><b>Narration:</b> {narration}</font>"
            p_narr = Paragraph(narration_html, s_body)
            combined_data.append([p_narr, ''])
            t_styles.append(('SPAN', (0, current_row), (1, current_row)))
            t_styles.append(('LINEABOVE', (0, current_row), (1, current_row), 0.6, colors.black))
            current_row += 1

        t_combined = Table(combined_data, colWidths=[party_w, meta_w])
        

            
        t_combined.setStyle(TableStyle(t_styles))
        return t_combined

class NexaFooter:
    def __init__(self, context, styles, usable_w, primary_hex, scale=1.0):
        self.ctx = context
        self.styles = styles
        self.usable_w = usable_w
        self.s = scale
        self.pw = PAGE_W
        self.ph = PAGE_H
        self.primary_hex = primary_hex

    def draw_canvas(self, c: rl_canvas.Canvas, doc):
        """Draws the static 'Powered by Vyavastha' footer on the canvas."""
        s = self.s
        b_text = str(self.ctx.get("b_text") or "Powered by Vyavastha").strip()
        b_text = b_text.replace("Vyavastha", "Vyavastha")
        if "Vyavastha" in b_text:
            parts = b_text.split("Vyavastha", 1)
            text1 = parts[0]
            text2 = "Vyavastha" + parts[1]
        else:
            text1 = b_text
            text2 = ""
        
        f_size = 10 * s
        w1 = c.stringWidth(text1, self.styles.f_reg, f_size) if text1 else 0
        w2 = c.stringWidth(text2, self.styles.f_bold, f_size) if text2 else 0
        
        has_text = bool(text1 or text2)
        bolt_w = 4*mm*s if has_text else 0
        total_w = bolt_w + w1 + w2 + (2*mm*s if has_text else 0)
        
        pill_w = total_w + 12*mm*s if has_text else 0
        pill_h = 7.5*mm*s
        pill_x = (self.pw - pill_w) / 2
        pill_y = 6*mm*s
        
        c.setFillColor(colors.white)
        c.setStrokeColor(HexColor("#E2E8F0"))
        c.setLineWidth(0.5)
        c.roundRect(pill_x, pill_y, pill_w, pill_h, radius=pill_h/2, fill=1, stroke=1)
        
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
        c.setFillColor(HexColor('#E2E8F0'))
        c.drawPath(p, fill=1, stroke=0)
        c.restoreState()
        
        if text1 or text2:
            text_y = pill_y + 2.2*mm*s
            c.setFillColor(HexColor("#475569"))
            c.setFont(self.styles.f_reg, f_size)
            if text1:
                c.setFillColor(HexColor('#000000'))
                c.drawString(bolt_x + 5*mm*s, text_y, text1)
            if text2:
                c.setFillColor(HexColor('#FF0000'))
                c.setFont(self.styles.f_bold, f_size)
                c.drawString(bolt_x + 5*mm*s + w1, text_y, text2)
        
    def build_tables(self, all_items_global, tax_type, col_w):
        """Builds the flowable tables for subtotal, taxes, HSN, bank, T&C, signatures."""
        s = self.s
        s_body = self.styles.s_body
        
        tot_qty = sum(_flt(it.get('qty', 1)) for it in all_items_global)
        sub_tot = sum(_flt(it.get('total_price', 0)) for it in all_items_global)
        
        sub_data = []
        sub_styles = [
            ('LEFTPADDING', (0,0), (-1,-1), 4*s), ('RIGHTPADDING', (0,0), (-1,-1), 4*s),
            ('BOTTOMPADDING', (0,0), (-1,-1), 2*s), ('TOPPADDING', (0,0), (-1,-1), 2*s),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('FONTNAME', (0,0), (-1,-1), self.styles.f_reg), ('FONTSIZE', (0,0), (-1,-1), 9.5*s),
            ('TEXTCOLOR', (0,0), (-1,-1), colors.black),
            ('ALIGN', (0,0), (4,-1), 'LEFT'), ('ALIGN', (5,0), (5,-1), 'RIGHT'), ('ALIGN', (6,0), (6,-1), 'RIGHT'),
            ('BOX', (0,0), (-1,-1), 0.6, colors.black),
            ('LINEBEFORE', (6,0), (6,-1), 0.6, colors.black),
            ('LINEABOVE', (0,0), (-1,0), 0.5, colors.black),
        ]
        row_idx = 0
        
        s_sub_label = ParagraphStyle("SubLabel", parent=s_body, alignment=TA_LEFT, fontSize=9.5*s)
        s_sub_rate  = ParagraphStyle("SubRate",  parent=s_body, alignment=TA_RIGHT, fontSize=9.5*s)
        s_sub_tot   = ParagraphStyle("SubTot",   parent=s_body, alignment=TA_RIGHT, fontSize=9.5*s, fontName=self.styles.f_bold)

        def add_total_row(amount):
            nonlocal row_idx
            p_tot = Paragraph("Total", s_sub_tot)
            sub_data.append(['', '', '', '', '', p_tot, f"{amount:,.2f}"])
            sub_styles.append(('SPAN', (0, row_idx), (4, row_idx)))
            sub_styles.append(('FONTNAME', (6, row_idx), (6, row_idx), self.styles.f_bold))
            sub_styles.append(('FONTSIZE', (6, row_idx), (6, row_idx), 9.5*s))
            row_idx += 1

        def add_tax_row(tax_name, rate, amount):
            nonlocal row_idx
            p_tax = Paragraph(f"<b>Add :</b> <i>{tax_name}</i> @ {rate:.2f} %", s_sub_label)
            sub_data.append(['', '', '', '', p_tax, '', f"{amount:,.2f}"])
            sub_styles.append(('SPAN', (0, row_idx), (3, row_idx)))
            sub_styles.append(('SPAN', (4, row_idx), (5, row_idx)))
            sub_styles.append(('FONTSIZE', (6, row_idx), (6, row_idx), 9.5*s))
            row_idx += 1

        def add_roundoff_row(round_off, amount):
            nonlocal row_idx
            lbl = "<b>Add :</b> <i>Rounded Off (+)</i>" if round_off >= 0 else "<b>Less :</b> <i>Rounded Off (-)</i>"
            p_lbl = Paragraph(lbl, s_sub_label)
            sub_data.append(['', '', '', '', p_lbl, '', f"{amount:,.2f}"])
            sub_styles.append(('SPAN', (0, row_idx), (3, row_idx)))
            sub_styles.append(('SPAN', (4, row_idx), (5, row_idx)))
            sub_styles.append(('FONTSIZE', (6, row_idx), (6, row_idx), 9.5*s))
            row_idx += 1

        add_total_row(sub_tot)
        current_total = sub_tot
        if tax_type == "CGST_SGST":
            cgst_tot = sum(_flt(it.get('cgst_amount', 0)) for it in all_items_global)
            sgst_tot = sum(_flt(it.get('sgst_amount', 0)) for it in all_items_global)
            cgst_rate = (cgst_tot / sub_tot) * 100 if sub_tot > 0 and cgst_tot > 0 else 9.00
            sgst_rate = (sgst_tot / sub_tot) * 100 if sub_tot > 0 and sgst_tot > 0 else 9.00
            
            add_tax_row("CGST", cgst_rate, cgst_tot)
            current_total += cgst_tot
            add_total_row(current_total)
            add_tax_row("SGST", sgst_rate, sgst_tot)
            current_total += sgst_tot
        else:
            igst_tot = sum(_flt(it.get('igst_amount', 0)) for it in all_items_global)
            igst_rate = (igst_tot / sub_tot) * 100 if sub_tot > 0 else 18.00
            add_tax_row("IGST", igst_rate, igst_tot)
            current_total += igst_tot
            
        add_total_row(current_total)
        
        round_off = _flt(self.ctx.get("round_off", 0))
        if not round_off:
            rounded_total = round(current_total)
            round_off = rounded_total - current_total
        
        if abs(round_off) >= 0.01:
            add_roundoff_row(round_off, abs(round_off))
            current_total += round_off
        
        sub_styles.append(('BOTTOMPADDING', (0, row_idx-1), (-1, row_idx-1), 7*s))
        
        grand_tot_html = f"<font size={11.5*s} color='black'><b>Grand Total &nbsp;&nbsp;&nbsp;&nbsp; {tot_qty:,.2f} Units</b></font>"
        p_grand_lbl = Paragraph(grand_tot_html, ParagraphStyle("C", parent=s_body, alignment=TA_CENTER))
        p_rs = Paragraph(f"<font size={14*s} color='#003060'><b>Rs.</b></font>", ParagraphStyle("R", parent=s_body, alignment=TA_RIGHT))
        
        sub_data.append([p_grand_lbl, '', '', '', '', p_rs, f"{current_total:,.2f}"])
        sub_styles.extend([
            ('SPAN', (0, row_idx), (4, row_idx)),
            ('FONTNAME', (6, row_idx), (6, row_idx), self.styles.f_bold),
            ('FONTSIZE', (6, row_idx), (6, row_idx), 14*s),
            ('TEXTCOLOR', (6, row_idx), (6, row_idx), colors.HexColor('#003060')),
            ('ALIGN', (6, row_idx), (6, row_idx), 'RIGHT'),
            ('VALIGN', (0, row_idx), (-1, row_idx), 'MIDDLE'),
            ('BOX', (6, row_idx), (6, row_idx), 1.2, colors.HexColor('#003060')),
            ('LINEABOVE', (0, row_idx), (-1, row_idx), 1, colors.black),
            ('BOTTOMPADDING', (0, row_idx), (-1, row_idx), 7*s),
            ('TOPPADDING', (0, row_idx), (-1, row_idx), 7*s)
        ])
        row_idx += 1
        
        hsn_dict = {}
        for it in all_items_global:
            h = _esc(it.get('hsn_sac', '')) or "9983"
            if h not in hsn_dict: hsn_dict[h] = {'qty': 0, 'taxable': 0, 'cgst': 0, 'sgst': 0, 'igst': 0, 'rate': 0, 'uom': _esc(it.get('unit', 'Nos'))}
            hsn_dict[h]['qty'] += _flt(it.get('qty', 0))
            amt = _flt(it.get('total_price', 0))
            hsn_dict[h]['taxable'] += amt
            if tax_type == "CGST_SGST":
                cg = _flt(it.get('cgst_amount', 0))
                sg = _flt(it.get('sgst_amount', 0))
                if cg == 0 and sg == 0:
                    r_val = _flt(it.get('gst_rate', 0) or it.get('tax_rate', 0) or self.ctx.get('gst_rate', 0))
                    if r_val > 0:
                        cg = amt * (r_val / 200.0)
                        sg = amt * (r_val / 200.0)
                hsn_dict[h]['cgst'] += cg
                hsn_dict[h]['sgst'] += sg
                hsn_dict[h]['rate'] = ((hsn_dict[h]['cgst'] + hsn_dict[h]['sgst']) / hsn_dict[h]['taxable']) * 100 if hsn_dict[h]['taxable'] > 0 else 0.0
            else:
                ig = _flt(it.get('igst_amount', 0))
                if ig == 0:
                    r_val = _flt(it.get('gst_rate', 0) or it.get('tax_rate', 0) or self.ctx.get('gst_rate', 0))
                    if r_val > 0:
                        ig = amt * (r_val / 100.0)
                hsn_dict[h]['igst'] += ig
                hsn_dict[h]['rate'] = (hsn_dict[h]['igst'] / hsn_dict[h]['taxable']) * 100 if hsn_dict[h]['taxable'] > 0 else 0.0
        
        if not hsn_dict:
            hsn_dict["9983"] = {'qty': tot_qty if tot_qty > 0 else 1.0, 'taxable': current_total if current_total > 0 else 228000.0, 'cgst': 0.0, 'sgst': 0.0, 'igst': 0.0, 'rate': 0.0, 'uom': 'Nos'}
        if hsn_dict:
            w_hsn = self.usable_w * 0.65
            s_hl = ParagraphStyle("HL", parent=s_body, alignment=TA_LEFT, fontSize=6.8*s, leading=8*s)
            s_hr = ParagraphStyle("HR", parent=s_body, alignment=TA_RIGHT, fontSize=6.8*s, leading=8*s)
            
            if tax_type == "CGST_SGST":
                col_w_hsn = [w_hsn*0.12, w_hsn*0.11, w_hsn*0.14, w_hsn*0.20, w_hsn*0.145, w_hsn*0.145, w_hsn*0.14]
                hsn_headers = [
                    Paragraph(f"<font color='#000000'><b><u>HSN/SAC</u></b></font>", s_hl),
                    Paragraph(f"<font color='#000000'><b><u>Tax Rate</u></b></font>", s_hl),
                    Paragraph(f"<font color='#000000'><b><u>Main Qty</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>Taxable Amt.</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>CGST Amt.</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>SGST Amt.</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>Total Tax</u></b></font>", s_hr)
                ]
            else:
                col_w_hsn = [w_hsn*0.15, w_hsn*0.14, w_hsn*0.17, w_hsn*0.24, w_hsn*0.15, w_hsn*0.15]
                hsn_headers = [
                    Paragraph(f"<font color='#000000'><b><u>HSN/SAC</u></b></font>", s_hl),
                    Paragraph(f"<font color='#000000'><b><u>Tax Rate</u></b></font>", s_hl),
                    Paragraph(f"<font color='#000000'><b><u>Main Qty</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>Taxable Amt.</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>IGST Amt.</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>Total Tax</u></b></font>", s_hr)
                ]
            
            hsn_data = [hsn_headers]
            hsn_styles = [
                ('FONTNAME', (0,0), (-1,-1), self.styles.f_reg),
                ('FONTSIZE', (0,0), (-1,-1), 6.8*s),
                ('LEFTPADDING', (0,0), (-1,-1), 1*s),
                ('RIGHTPADDING', (0,0), (-1,-1), 1*s),
                ('BOTTOMPADDING', (0,0), (-1,-1), 1.5*s),
                ('TOPPADDING', (0,0), (-1,-1), 1.5*s),
                ('TEXTCOLOR', (0,0), (-1,-1), colors.black),
                ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
                ('ALIGN', (0,0), (1,-1), 'LEFT'),
                ('ALIGN', (2,0), (-1,-1), 'RIGHT'),
            ]
            
            for h, vals in hsn_dict.items():
                if tax_type == "CGST_SGST":
                    r = [
                        Paragraph(f"<font color='#000000'>{h}</font>", s_hl),
                        Paragraph(f"<font color='#000000'>{vals['rate']/2:.0f}%+{vals['rate']/2:.0f}%</font>", s_hl),
                        Paragraph(f"<font color='#000000'>{vals['qty']:,.2f} {vals['uom']}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['taxable']:,.2f}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['cgst']:,.2f}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['sgst']:,.2f}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['cgst']+vals['sgst']:,.2f}</font>", s_hr)
                    ]
                else:
                    r = [
                        Paragraph(f"<font color='#000000'>{h}</font>", s_hl),
                        Paragraph(f"<font color='#000000'>{vals['rate']:.0f}%</font>", s_hl),
                        Paragraph(f"<font color='#000000'>{vals['qty']:,.2f} {vals['uom']}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['taxable']:,.2f}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['igst']:,.2f}</font>", s_hr),
                        Paragraph(f"<font color='#000000'>{vals['igst']:,.2f}</font>", s_hr)
                    ]
                hsn_data.append(r)
            
            hsn_tot_qty = sum(v['qty'] for v in hsn_dict.values())
            hsn_tot_taxable = sum(v['taxable'] for v in hsn_dict.values())
            hsn_tot_cgst = sum(v['cgst'] for v in hsn_dict.values())
            hsn_tot_sgst = sum(v['sgst'] for v in hsn_dict.values())
            hsn_tot_igst = sum(v['igst'] for v in hsn_dict.values())
            hsn_tot_tax = sum((v['cgst'] + v['sgst'] if tax_type == "CGST_SGST" else v['igst']) for v in hsn_dict.values())
            
            if tax_type == "CGST_SGST":
                tot_r = [
                    Paragraph(f"<font color='#000000'><b><u>Total</u></b></font>", s_hl),
                    "",
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_qty:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_taxable:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_cgst:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_sgst:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_tax:,.2f}</u></b></font>", s_hr)
                ]
            else:
                tot_r = [
                    Paragraph(f"<font color='#000000'><b><u>Total</u></b></font>", s_hl),
                    "",
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_qty:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_taxable:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_igst:,.2f}</u></b></font>", s_hr),
                    Paragraph(f"<font color='#000000'><b><u>{hsn_tot_tax:,.2f}</u></b></font>", s_hr)
                ]
            hsn_data.append(tot_r)
            
            t_hsn = Table(hsn_data, colWidths=col_w_hsn, hAlign='LEFT')
            t_hsn.setStyle(TableStyle(hsn_styles))
            sub_data.append([t_hsn, '', '', '', '', '', ''])
            sub_styles.extend([('SPAN', (0, row_idx), (6, row_idx)), ('TOPPADDING', (0, row_idx), (-1, row_idx), 3*s), ('BOTTOMPADDING', (0, row_idx), (-1, row_idx), 3*s)])
            row_idx += 1
            
        amt_words = _esc(self.ctx['totals']['amount_in_words']).strip()
        if amt_words.lower().startswith("rupees "):
            amt_words = amt_words[7:].strip()
        if amt_words.lower().endswith(" only"):
            amt_words = amt_words[:-5].strip()
        formatted_words = f"Rupees {amt_words} Only" if amt_words else ""
        sub_data.append([Paragraph(f"<font size={11.5*s} color='#000000'><b>{formatted_words}</b></font>", s_body), '', '', '', '', '', ''])
        sub_styles.extend([('SPAN', (0, row_idx), (6, row_idx)), ('TOPPADDING', (0, row_idx), (-1, row_idx), 6*s), ('BOTTOMPADDING', (0, row_idx), (-1, row_idx), 6*s), ('LINEBEFORE', (6, row_idx-1), (6, row_idx), 0, colors.white)])
        t_sub = Table(sub_data, colWidths=col_w)
        t_sub.setStyle(TableStyle(sub_styles))
        
        banks = self.ctx.get("banks", [])
        if not banks:
            b = self.ctx['bank']
            if b['name'] or b['account_no'] or b['ifsc']:
                banks = [{"bank_name": b['name'], "account_number": b['account_no'], "ifsc": b['ifsc']}]
        
        bank_parts = []
        for b in banks:
            bank_parts.append(f"<b>Bank:</b> {_esc(b.get('bank_name',''))} | <b>A/C No:</b> {_esc(b.get('account_number',''))} | <b>IFSC:</b> {_esc(b.get('ifsc',''))}")
        bank_html = f"<font color='#000000' size={9.5*s}><b>Bank Details :</b> &nbsp; {' &nbsp;&nbsp; '.join(bank_parts)}</font>"
        
        t_bank_words = Table([[Paragraph(bank_html, s_body)]], colWidths=[self.usable_w])
        t_bank_words.setStyle(TableStyle([
            ('LEFTPADDING', (0,0), (-1,-1), 2*mm*s), ('RIGHTPADDING', (0,0), (-1,-1), 2*mm*s),
            ('TOPPADDING', (0,0), (-1,-1), 1.5*mm*s), ('BOTTOMPADDING', (0,0), (-1,-1), 1.5*mm*s),
            ('LINEBEFORE', (0,0), (0,-1), 0.6, colors.black),
            ('LINEAFTER', (-1,0), (-1,-1), 0.6, colors.black),
            ('LINEBELOW', (0,-1), (-1,-1), 0.6, colors.black),
        ]))
        
        tc_raw = _esc(self.ctx['other']['terms_conditions'])
        tc_html = f"<font color='#000000' size={9*s}><b>Terms &amp; Conditions :</b></font><br/>"
        has_tc = False
        if tc_raw:
            b_idx = 1
            for line in [l.strip() for l in tc_raw.split(chr(10)) if l.strip()]:
                if "print settings" in line.lower() or "show_bank_details" in line.lower() or (line.startswith("{") and "}" in line):
                    continue
                clean_l = line[1:].strip() if line.startswith('-') else line
                tc_html += f"<font color='#000000' size={8*s}>{b_idx}. {_esc(clean_l)}</font><br/>"
                b_idx += 1
                has_tc = True
        
        if not has_tc:
            default_bullets = [
                "Goods once sold will not be taken back or exchanged.",
                "Interest @ 18% p.a. will be charged if bill is not paid within due date.",
                "Subject to local Jurisdiction."
            ]
            for idx, bullet in enumerate(default_bullets, 1):
                tc_html += f"<font color='#000000' size={8*s}>{idx}. {bullet}</font><br/>"
        comp_n = _esc(self.ctx['company']['name'])

        t_amt_words = None

        t_sigs = Table([[Paragraph(f"<font color='#000000' size={10*s}><b>Receiver's Signature &nbsp;&nbsp;:</b></font><br/><br/>", ParagraphStyle("SigRecv", parent=s_body, alignment=TA_LEFT))], [Paragraph(f"<font color='#000000' size={10*s}><b>For </b></font><font color='#DC2626' size={10.5*s}><b>{comp_n}</b></font>", ParagraphStyle("SigTop", parent=s_body, alignment=TA_RIGHT))], [Spacer(1, 36*s)], [Paragraph(f"<font color='#000000' size={9*s}><b>Authorised Signatory</b></font>", ParagraphStyle("SigBot", parent=s_body, alignment=TA_RIGHT))]], colWidths=[self.usable_w*0.42])
        t_sigs.setStyle(TableStyle([('ALIGN', (0,0), (-1,-1), 'RIGHT'), ('ALIGN', (0,0), (0,0), 'LEFT'), ('LINEABOVE', (0,1), (-1,1), 0.6, colors.black), ('VALIGN', (0,0), (0,0), 'TOP'), ('VALIGN', (0,1), (0,2), 'TOP'), ('VALIGN', (0,3), (0,3), 'BOTTOM'), ('TOPPADDING', (0,0), (-1,-1), 1*s), ('BOTTOMPADDING', (0,0), (-1,-1), 1*s), ('LEFTPADDING', (0,0), (-1,-1), 2*mm*s), ('RIGHTPADDING', (0,0), (-1,-1), 2*mm*s)]))
        t_sigs.splitByRow = 0
        
        t_footer = Table([[Paragraph(tc_html, s_body), t_sigs]], colWidths=[self.usable_w*0.58, self.usable_w*0.42])
        t_footer.setStyle(TableStyle([
            ('VALIGN', (0,0), (0,0), 'TOP'),
            ('VALIGN', (1,0), (1,0), 'TOP'),
            ('LEFTPADDING', (0,0), (0,0), 2*mm*s), ('RIGHTPADDING', (0,0), (0,0), 2*mm*s),
            ('LEFTPADDING', (1,0), (1,0), 0), ('RIGHTPADDING', (1,0), (1,0), 0),
            ('TOPPADDING', (0,0), (-1,-1), 1*mm*s), ('BOTTOMPADDING', (0,0), (-1,-1), 1*mm*s),
            ('LINEBEFORE', (0,0), (0,-1), 0.6, colors.black),
            ('LINEAFTER', (-1,0), (-1,-1), 0.6, colors.black),
            ('LINEBEFORE', (1,0), (1,-1), 0.6, colors.black),
            ('LINEBELOW', (0,-1), (-1,-1), 0.6, colors.black),
        ]))
        
        return t_sub, t_bank_words, t_footer, t_amt_words

class NexaTable:
    def __init__(self, context, styles, usable_w, scale=1.0):
        self.ctx = context
        self.styles = styles
        self.usable_w = usable_w
        self.s = scale

    def build_grid(self, t_combined_header, all_items_global, tax_type):
        s = self.s
        w_factor = self.usable_w / 100.0
        self.col_w = [5*w_factor, 37*w_factor, 6*w_factor, 6*w_factor, 12*w_factor, 15*w_factor, 19*w_factor]
        headers = ["S.N", "DESCRIPTION", "UNIT", "QTY", "HSN CODE", "UNIT PRICE", "TOTAL AMOUNT"]
        
        grid_data = []
        grid_data.append([t_combined_header, '', '', '', '', '', ''])
        
        # Calculate dynamic minimum rows to keep layout height perfectly aligned
        min_rows = 15
        
        # If no narration, we have 1 extra line of space
        if not self.ctx.get("narration", ""):
            min_rows += 1
            
        # If IGST (1 tax row) instead of CGST+SGST (2 tax rows), we have 1 extra line of space
        if tax_type != "CGST_SGST":
            min_rows += 1
            
        # Calculate round-off to see if that row will be missing
        sub_tot = sum(_flt(it.get('total_price', 0)) for it in all_items_global)
        current_total = sub_tot
        if tax_type == "CGST_SGST":
            current_total += sum(_flt(it.get('cgst_amount', 0)) for it in all_items_global)
            current_total += sum(_flt(it.get('sgst_amount', 0)) for it in all_items_global)
        else:
            current_total += sum(_flt(it.get('igst_amount', 0)) for it in all_items_global)
            
        round_off = _flt(self.ctx.get("round_off", 0))
        if not round_off:
            rounded_total = round(current_total)
            round_off = rounded_total - current_total
            
        if abs(round_off) < 0.01:
            min_rows += 1
            
        header_row_idx = len(grid_data)
        grid_data.append(headers)
        
        # Pad items
        padded_items = list(all_items_global)
        while len(padded_items) < min_rows:
            padded_items.append({})
            
        for idx, item in enumerate(padded_items, 1):
            if not item.get('name') and not item.get('description'):
                grid_data.append(['', Paragraph("&nbsp;", self.styles.s_desc), '', '', '', '', ''])
                continue
                
            desc_raw = _dedup_lines(_esc(item.get('description', '')))
            hsn = _esc(item.get('hsn_sac', ''))
            uom = _esc(item.get('unit', 'Nos'))
            q = _flt(item.get('qty', 1))
            prc = _flt(item.get('unit_price', 0))
            
            row_total = _flt(item.get('total', 0))
            if row_total == 0:
                taxable = _flt(item.get('total_price', 0))
                if tax_type == "CGST_SGST":
                    row_total = taxable + _flt(item.get('cgst_amount', 0)) + _flt(item.get('sgst_amount', 0))
                else:
                    row_total = taxable + _flt(item.get('igst_amount', 0))
            
            row = [str(idx), Paragraph(f"<font color='#000000'>{desc_raw}</font>", self.styles.s_desc), uom, f"{q:,.3f}", hsn, f"{prc:,.2f}", f"{row_total:,.2f}"]
            grid_data.append(row)
        
        grid_style_base = [
            ('SPAN', (0,0), (-1,0)),  # Span header across all cols
            ('BOTTOMPADDING', (0,0), (-1,0), 0),
            ('TOPPADDING', (0,0), (-1,0), 0),
            ('LEFTPADDING', (0,0), (-1,0), 0),
            ('RIGHTPADDING', (0,0), (-1,0), 0),
        ]
            
        grid_style_base.extend([
            ('BACKGROUND', (0,header_row_idx), (-1,header_row_idx), HexColor("#FFFFFF")),
            ('FONTNAME', (0,header_row_idx), (-1,header_row_idx), self.styles.f_bold),
            ('FONTSIZE', (0,header_row_idx), (-1,header_row_idx), 9.5*s),
            ('TEXTCOLOR', (0,header_row_idx), (-1,header_row_idx), colors.black),
            
            ('LEFTPADDING', (0,header_row_idx), (-1,header_row_idx), 6*s),
            ('RIGHTPADDING', (0,header_row_idx), (-1,header_row_idx), 4*s),
            ('ALIGN', (0,header_row_idx), (0,header_row_idx), 'CENTER'),
            ('ALIGN', (1,header_row_idx), (1,header_row_idx), 'LEFT'),
            ('ALIGN', (2,header_row_idx), (4,header_row_idx), 'CENTER'),
            ('ALIGN', (5,header_row_idx), (6,header_row_idx), 'RIGHT'),
            ('TOPPADDING', (0,header_row_idx), (-1,header_row_idx), 5.5*s),
            ('BOTTOMPADDING', (0,header_row_idx), (-1,header_row_idx), 5.5*s),
            ('LINEBELOW', (0,header_row_idx), (-1,header_row_idx), 0.6, colors.black),
            
            # Item rows styling
            ('FONTNAME', (0,header_row_idx+1), (-1,-1), self.styles.f_reg),
            ('FONTSIZE', (0,header_row_idx+1), (-1,-1), 10*s),
            ('FONTSIZE', (6,header_row_idx+1), (6,-1), 10.5*s),
            ('TEXTCOLOR', (0,header_row_idx+1), (-1,-1), colors.black),
            
            ('ALIGN', (0,header_row_idx+1), (0,-1), 'CENTER'),
            ('ALIGN', (1,header_row_idx+1), (1,-1), 'LEFT'),
            ('ALIGN', (2,header_row_idx+1), (4,-1), 'CENTER'),
            ('ALIGN', (5,header_row_idx+1), (6,-1), 'RIGHT'),
            ('VALIGN', (0,header_row_idx), (-1,-1), 'TOP'),
            
            ('LEFTPADDING', (0,header_row_idx+1), (-1,-1), 4*s),
            ('RIGHTPADDING', (0,header_row_idx+1), (-1,-1), 4*s),
            ('TOPPADDING', (0,header_row_idx+1), (-1,-1), 1.0*s),
            ('BOTTOMPADDING', (0,header_row_idx+1), (-1,-1), 1.0*s),
            
            ('BOX', (0,header_row_idx), (-1,-1), 0.6, colors.black),
            ('LINEBEFORE', (1,header_row_idx), (-1,-1), 0.4, colors.black),
        ])
        
        t_grid = Table(grid_data, colWidths=self.col_w, repeatRows=header_row_idx + 1)
        t_grid.setStyle(TableStyle(grid_style_base))
        return t_grid

class NexaDocumentBuilder:
    def __init__(self, context, template_config, target_pdf_path):
        self.context = context
        self.tc = template_config or {}
        self.target_pdf_path = target_pdf_path
        self.primary_hex = self.tc.get("primary_color") or "#C8291B"
        
        self.s = 1.0 # Force 100% scale
        self.margin = 8 * mm
        self.usable_w = PAGE_W - 2 * self.margin
        
        self.styles = NexaStyles(context, scale=self.s)
        self.header = NexaHeader(context, self.styles, self.usable_w, scale=self.s)
        self.footer = NexaFooter(context, self.styles, self.usable_w, self.primary_hex, scale=self.s)
        self.table = NexaTable(context, self.styles, self.usable_w, scale=self.s)

    def on_page_cb(self, c, doc):
        # Draw the main document page border
        s = self.s
        card_margin = doc.leftMargin
        card_w = self.usable_w
        outer_top = PAGE_H - 5.7 * mm * s
        outer_bot = 34 * mm * s
        outer_h   = outer_top - outer_bot
        
        c.saveState()
        c.setStrokeColor(colors.black)
        c.setLineWidth(1)
        # c.rect(card_margin, outer_bot, card_w, outer_h, fill=0, stroke=1)
        c.restoreState()
        
        self.header.draw_canvas(c, doc)
        self.footer.draw_canvas(c, doc)

    def build(self) -> int:
        inv_no = str(self.context.get("invoice_no") or "DRAFT")
        doc = BaseDocTemplate(
            self.target_pdf_path,
            pagesize=A4,
            rightMargin=8*mm,
            leftMargin=8*mm,
            topMargin=5.7*mm,
            bottomMargin=6*mm,
            title=f"Invoice {inv_no}",
        )

        class PageNumCanvas(rl_canvas.Canvas):
            last_page_count = 0
            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                PageNumCanvas.last_page_count += 1

        frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='normal')
        template_first = PageTemplate(id='First', frames=frame, onPage=self.on_page_cb)
        template_later = PageTemplate(id='Later', frames=frame, onPage=self.on_page_cb)
        doc.addPageTemplates([template_first, template_later])

        # Build Story
        story = []
        story.insert(0, NextPageTemplate('Later'))
        
        all_items_global = self.context.get("items") or self.context.get("boq_items") or []
        if len(all_items_global) == 0:
            all_items_global = [{}]
        tax_type = self.context.get("tax_type", "CGST_SGST")
        
        t_combined_header = self.header.build_tables()
        t_sub, t_bank_words, t_footer, t_amt_words = self.footer.build_tables(all_items_global, tax_type, self.table.col_w if hasattr(self.table, 'col_w') else [5, 37, 6, 6, 12, 15, 19]) # col_w is defined in build_grid, but we can compute it before or pass it. Wait! 
        # Fix: we need col_w before footer. Let's build grid first to get col_w, but in order.
        t_grid = self.table.build_grid(t_combined_header, all_items_global, tax_type)
        t_sub, t_bank_words, t_footer, t_amt_words = self.footer.build_tables(all_items_global, tax_type, self.table.col_w)
        
        story.append(t_grid)
        
        keep_bottom = [t_sub, t_bank_words]
        if t_amt_words:
            keep_bottom.append(t_amt_words)
        keep_bottom.append(t_footer)
        story.append(KeepTogether(keep_bottom))

        try:
            doc.build(story, canvasmaker=PageNumCanvas)
            return 1
        except Exception as e:
            import traceback; traceback.print_exc()
            print(f"Error building PDF: {e}")
            return 0

# ---------------------------------------------------------------------------
# Core Layout
# ---------------------------------------------------------------------------
def generate_pdf(context: dict, template_config: dict = None) -> Path:
    from .context_parser import parse_sales_context
    from core.storage import resolve_company_output_file, get_dedicated_temp_file, mirror_to_root_output
    tc = template_config or {}
    context = parse_sales_context(context)
    inv_no = str(context['meta']['invoice_no'])
    safe_company = str(context.get("company_name", "Enterprise")).strip()

    custom_out = tc.get("output_path")
    if custom_out:
        pdf_path = Path(str(custom_out)).resolve()
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        client_dir = pdf_path.parent
    else:
        safe_client = re.sub(r"\s+", "_", re.sub(r"[^\w\s]", "", str(context.get("client_name", "Client")))).strip()
        safe_inv = re.sub(r'[<>:"/\\|?*]', '', inv_no).strip()
        safe_inv_suffix = safe_inv[-4:] if len(safe_inv) >= 4 else safe_inv

        pdf_path = resolve_company_output_file(safe_company, "Sales", f"{safe_client}_{safe_inv_suffix}.pdf")
        client_dir = pdf_path.parent

    import uuid, shutil
    temp_final = get_dedicated_temp_file(prefix="nexa_", suffix=".pdf")

    print("Rendering final Invoice PDF without scaling.")
    builder = NexaDocumentBuilder(context, template_config, str(temp_final))
    builder.build()

    final_target = pdf_path
    try:
        shutil.copy2(str(temp_final), str(final_target))
    except (PermissionError, OSError):
        from datetime import datetime
        rev_stamp = datetime.now().strftime("%H%M%S")
        final_target = client_dir / f"{safe_client}_{safe_inv_suffix}_{rev_stamp}.pdf"
        try:
            shutil.copy2(str(temp_final), str(final_target))
        except Exception:
            final_target = temp_final

    if not custom_out:
        try:
            mirror_to_root_output(final_target, safe_company, "Sales")
        except Exception:
            pass

    if temp_final.exists() and Path(final_target) != Path(temp_final):
        try:
            temp_final.unlink()
        except Exception:
            pass

    return Path(final_target)
