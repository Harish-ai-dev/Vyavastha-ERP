from __future__ import annotations
import os
import sys
import html
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import Paragraph, Table, TableStyle, BaseDocTemplate, PageTemplate, Frame, KeepTogether
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing

def _flt(v) -> float:
    try: return float(str(v).replace(',', ''))
    except: return 0.0

def _esc(s) -> str:
    return html.escape(str(s or "")).replace("\n", "<br/>")

def generate_pdf(context: dict, template_config: dict = None) -> Path:
    def get_val(key, default=""):
        return context.get(key) or default

    inv_no = str(get_val("invoice_no", "DRAFT"))
    
    if getattr(sys, "frozen", False):
        app_dir = Path(os.getenv("APPDATA", ".")) / "Vyavastha"
    else:
        app_dir = Path(__file__).parent.parent.parent.parent.parent.parent

    import re
    from core.storage import resolve_company_output_file, get_dedicated_temp_file, mirror_to_root_output
    tc = template_config or {}
    safe_company = str(context.get("company_name", "Enterprise")).strip()
    custom_out = tc.get("output_path")
    if custom_out:
        pdf_path = Path(str(custom_out)).resolve()
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        out_dir = pdf_path.parent
    else:
        pdf_path = resolve_company_output_file(safe_company, "Sales", f"{inv_no.replace('/', '_')}.pdf")
        out_dir = pdf_path.parent

    # Pre-calculate totals for the onPage callback
    items = context.get("items", [])
    total_qty = sum(_flt(it.get("qty") or it.get("quantity") or 0) for it in items)
    subtotal = _flt(context.get("subtotal", 0))
    cgst_total = _flt(context.get("cgst_amount", 0))
    sgst_total = _flt(context.get("sgst_amount", 0))
    igst_total = _flt(context.get("igst_amount", 0))
    total_tax = cgst_total + sgst_total + igst_total
    gross = _flt(context.get("grand_total") or context.get("gross_total", 0))
    if gross == 0:
        gross = subtotal + total_tax
    round_off_val = round(gross) - gross
    grand_rounded = subtotal + total_tax + round_off_val
    tax_type_ctx = context.get("tax_type", "CGST_SGST")

    # Styles Setup
    styles = getSampleStyleSheet()
    p_norm = ParagraphStyle('Norm', parent=styles['Normal'], fontName='Helvetica', fontSize=10.5, leading=13)
    p_norm_b = ParagraphStyle('NormB', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=10.5, leading=13)
    p_norm_c = ParagraphStyle('NormC', parent=styles['Normal'], fontName='Helvetica', fontSize=10.5, leading=13, alignment=TA_CENTER)
    p_norm_cb = ParagraphStyle('NormCB', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=10.5, leading=13, alignment=TA_CENTER)
    p_norm_r = ParagraphStyle('NormR', parent=styles['Normal'], fontName='Helvetica', fontSize=10.5, leading=13, alignment=TA_RIGHT)
    p_norm_rb = ParagraphStyle('NormRB', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=10.5, leading=13, alignment=TA_RIGHT)
    p_h2 = ParagraphStyle('H2', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=16, leading=19, alignment=TA_CENTER)
    p_small = ParagraphStyle('Small', parent=styles['Normal'], fontName='Helvetica', fontSize=9, leading=11)
    p_small_b = ParagraphStyle('SmallB', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=9, leading=11)

    def draw_cell(c, text: str, style: ParagraphStyle, x: float, y: float, w: float, h: float, valign="top", pad=4):
        p = Paragraph(text, style)
        pw, ph = p.wrap(w - 2*pad, h - 2*pad)
        if valign == "top":
            draw_y = y + h - ph - pad
        elif valign == "middle":
            draw_y = y + (h - ph) / 2
        else:
            draw_y = y + pad
        p.drawOn(c, x + pad, draw_y)

    def _on_page(c, doc):
        c.saveState()
        c.setStrokeColor(colors.black)
        c.setLineWidth(0.75)
        
        # Draw horizontal lines
        h_lines = [
            (28.35, 813.54, 566.93),
            (28.35, 755.2, 566.93),
            (28.35, 615.01, 566.93),
            (28.35, 596.38, 566.93),
            (28.35, 567.21, 566.93),
            (28.35, 297.37, 566.93),
            (28.35, 275.49, 566.93),
            (378.63, 188.79, 566.93),
            (28.35, 160.43, 566.93),
            (104.15, 105.33, 566.93),
            (28.35, 89.12, 566.93),
            (28.35, 28.35, 566.93)
        ]
        for x1, y, x2 in h_lines:
            c.line(x1, y, x2, y)
            
        # Draw vertical lines
        v_lines = [
            (28.35, 28.35, 813.54),
            (55.48, 275.49, 596.38),
            (104.15, 89.12, 160.43),
            (144.04, 160.43, 275.49),
            (199.9, 275.49, 596.38),
            (239.79, 275.49, 596.38),
            (278.09, 275.49, 596.38),
            (315.59, 275.49, 596.38),
            (326.76, 615.01, 755.2),
            (361.87, 275.49, 596.38),
            (378.63, 755.2, 813.54),
            (378.63, 160.43, 275.49),
            (378.63, 28.35, 89.12),
            (400.17, 275.49, 596.38),
            (452.83, 275.49, 596.38),
            (502.3, 275.49, 596.38),
            (566.93, 28.35, 813.54)
        ]
        for x, y1, y2 in v_lines:
            c.line(x, y1, x, y2)

        # 1. Header (Row 1)
        company_name = _esc(get_val("company_name", ""))
        company_addr = _esc(get_val("company_address", ""))
        company_phone = _esc(get_val("company_phone", ""))
        company_email = _esc(get_val("company_email", ""))
        company_gstin = _esc(get_val("company_gstin", ""))
        company_st = _esc(get_val("company_state_code", ""))
        company_pan = _esc(get_val("company_pan", ""))
        
        left_header = f'''<font color="#CC0000" size="14"><b>{company_name}</b></font><br/>
<font size="9">{company_addr}<br/>
Tel.: {company_phone} | Email: {company_email}<br/>
<b>GSTIN: {company_gstin} | State Code: {company_st} | PAN: {company_pan}</b></font>'''
        
        copy_display = _esc(get_val("copy_type", "Original for Recipient"))
        right_header = f'''<b>{context.get("doc_title", "TAX INVOICE")}</b><br/>
<font size="10"><i>({copy_display})</i></font>'''
        
        draw_cell(c, left_header, p_norm, 28.35, 755.2, 350.28, 58.34, "middle")
        draw_cell(c, right_header, p_h2, 378.63, 755.2, 188.3, 58.34, "middle")

        # 2. Party Details & Invoice Details (Row 2)
        party_name = _esc(context.get("buyer_name") or context.get("client_name") or "Name Missing")
        party_addr = _esc(context.get("buyer_address") or context.get("client_address") or "")
        party_st = _esc(context.get("buyer_state_code") or context.get("client_state_code") or "")
        party_gst = _esc(context.get("buyer_gstin") or context.get("client_gst_no") or "")
        
        party_details = f'''<b>Party Details (Billed To)</b><br/><br/>
<b>{party_name}</b><br/>
{party_addr}<br/><br/>
<b>State Code:</b> {party_st}<br/>
<b>GSTIN/UIN:</b> {party_gst}'''
        
        draw_cell(c, party_details, p_norm, 28.35, 615.01, 298.41, 140.19, "top")
        
        inv_date = _esc(get_val("date", ""))
        pos = _esc(get_val("place_of_supply", ""))
        rc = _esc(get_val("reverse_charge", "N"))
        trans = _esc(get_val("transport", ""))
        veh = _esc(get_val("vehicle_no", ""))
        eway = _esc(get_val("eway_bill_no", ""))
        mode = _esc(get_val("mode_of_payment", ""))
        
        inv_details = [
            [Paragraph(f'<b>{context.get("doc_no_label", "Invoice No.")}</b>', p_norm), Paragraph(':', p_norm), Paragraph(inv_no, p_norm)],
            [Paragraph('<b>Dated</b>', p_norm), Paragraph(':', p_norm), Paragraph(inv_date, p_norm)],
            [Paragraph('<b>Place of Supply</b>', p_norm), Paragraph(':', p_norm), Paragraph(pos, p_norm)],
            [Paragraph('<b>Reverse Charge</b>', p_norm), Paragraph(':', p_norm), Paragraph(rc, p_norm)],
            [Paragraph('<b>Transport</b>', p_norm), Paragraph(':', p_norm), Paragraph(trans, p_norm)],
            [Paragraph('<b>Vehicle No.</b>', p_norm), Paragraph(':', p_norm), Paragraph(veh, p_norm)],
            [Paragraph('<b>E-Way Bill No.</b>', p_norm), Paragraph(':', p_norm), Paragraph(eway, p_norm)],
            [Paragraph('<b>Mode Of Payment</b>', p_norm), Paragraph(':', p_norm), Paragraph(mode, p_norm)],
        ]
        t_inv_det = Table(inv_details, colWidths=[105, 10, 120])
        t_inv_det.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 1),
            ('TOPPADDING', (0,0), (-1,-1), 1),
            ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0),
        ]))
        t_inv_det.wrap(230, 130)
        t_inv_det.drawOn(c, 331.76, 620.01)

        # 3. IRN Bar (Row 3)
        irn = _esc(get_val("irn", ""))
        ack_no = _esc(get_val("ack_no", ""))
        ack_date = _esc(get_val("ack_date", ""))
        if irn or ack_no:
            irn_text = f'''<b>IRN :</b> {irn} | <b>Ack No. :</b> {ack_no} | <b>Ack Date :</b> {ack_date}'''
            draw_cell(c, irn_text, p_small, 28.35, 596.38, 538.58, 18.63, "middle")

        # 4. Table Header (Row 4)
        cols = [28.35, 55.48, 199.9, 239.79, 278.09, 315.59, 361.87, 400.17, 452.83, 502.3, 566.93]
        if tax_type_ctx == "CGST_SGST":
            headers = [
                ('<b>S.N.</b>', p_norm_cb),
                ('<b>Description of Goods</b>', p_norm_b),
                ('<b>HSN/SAC</b>', p_norm_cb),
                ('<b>Qty.</b>', p_norm_cb),
                ('<b>Unit</b>', p_norm_cb),
                ('<b>Price</b>', p_norm_rb),
                ('<b>CGST Rate</b>', p_norm_cb),
                ('<b>CGST Amount</b>', p_norm_rb),
                ('<b>SGST Rate</b>', p_norm_cb),
                ('<b>SGST Amount</b>', p_norm_rb)
            ]
        else:
            headers = [
                ('<b>S.N.</b>', p_norm_cb),
                ('<b>Description of Goods</b>', p_norm_b),
                ('<b>HSN/SAC</b>', p_norm_cb),
                ('<b>Qty.</b>', p_norm_cb),
                ('<b>Unit</b>', p_norm_cb),
                ('<b>Price</b>', p_norm_rb),
                ('<b>IGST Rate</b>', p_norm_cb),
                ('<b>IGST Amount</b>', p_norm_rb),
                ('', p_norm_cb),
                ('', p_norm_rb)
            ]
        for idx, (lbl, style) in enumerate(headers):
            draw_cell(c, lbl, style, cols[idx], 567.21, cols[idx+1] - cols[idx], 29.17, "middle", pad=2)

        # 6. Total Row (Row 6)
        draw_cell(c, '<b>Total</b>', p_norm_b, cols[1], 275.49, cols[2] - cols[1], 21.88, "middle", pad=2)
        draw_cell(c, f"<b>{total_qty:.2f}</b>", p_norm_rb, cols[3], 275.49, cols[4] - cols[3], 21.88, "middle", pad=2)
        if tax_type_ctx == "CGST_SGST":
            draw_cell(c, f"<b>{cgst_total:,.2f}</b>", p_norm_rb, cols[7], 275.49, cols[8] - cols[7], 21.88, "middle", pad=2)
            draw_cell(c, f"<b>{sgst_total:,.2f}</b>", p_norm_rb, cols[9], 275.49, cols[10] - cols[9], 21.88, "middle", pad=2)
        else:
            draw_cell(c, f"<b>{igst_total:,.2f}</b>", p_norm_rb, cols[7], 275.49, cols[8] - cols[7], 21.88, "middle", pad=2)

        # 7. Summary Row (Row 7)
        # Left Column: e-Invoice QR code
        qr_data = get_val("signed_qr_code", "")
        if qr_data:
            draw_cell(c, "<b>E-Invoice QR</b>", p_norm_b, 28.35, 160.43, 115.69, 115.06, "top", pad=4)
            qr_code1 = qr.QrCodeWidget(qr_data)
            qr_code1.barWidth = 28*mm
            qr_code1.barHeight = 28*mm
            qr_drawing1 = Drawing(28*mm, 28*mm)
            qr_drawing1.add(qr_code1)
            qr_drawing1.wrap(80, 80)
            qr_drawing1.drawOn(c, 46.0, 165.43)
            
        # Middle Column: Bank Details
        banks_ctx = context.get("banks", [])
        if not banks_ctx:
            b_name_c = context.get("company_bank_name", "") or context.get("bank_name", "")
            b_acc_c  = context.get("company_account_number", "") or context.get("account_number", "")
            b_ifsc_c = context.get("company_ifsc", "") or context.get("ifsc", "")
            if b_name_c or b_acc_c or b_ifsc_c:
                banks_ctx = [{"bank_name": b_name_c, "account_number": b_acc_c, "ifsc": b_ifsc_c}]
        if banks_ctx:
            bank_lines = f"<b>Bank Details :</b><br/>"
            for b in banks_ctx:
                bn  = _esc(b.get("bank_name", ""))
                bac = _esc(b.get("account_number", ""))
                bif = _esc(b.get("ifsc", ""))
                bank_lines += f"<b>Bank :</b> {bn}<br/><b>Acc No :</b> {bac}<br/><b>IFSC Code :</b> {bif}<br/><br/>"
        else:
            bank_lines = "<b>Bank Details :</b><br/>(Not configured)"
        draw_cell(c, bank_lines, p_norm, 144.04, 160.43, 234.59, 115.06, "top")
        
        # Tax Summary (Right Column)
        cgst_rate_disp = round((cgst_total / subtotal * 100), 2) if subtotal > 0 and cgst_total > 0 else 9.0
        sgst_rate_disp = round((sgst_total / subtotal * 100), 2) if subtotal > 0 and sgst_total > 0 else 9.0
        igst_rate_disp = round((igst_total / subtotal * 100), 2) if subtotal > 0 and igst_total > 0 else 18.0
        
        if tax_type_ctx == "CGST_SGST":
            tax_rows = [
                [Paragraph('Taxable Amount', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{subtotal:,.2f}", p_norm_r)],
                [Paragraph(f'Add @ CGST {cgst_rate_disp:.2f} %', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{cgst_total:,.2f}", p_norm_r)],
                [Paragraph(f'Add @ SGST {sgst_rate_disp:.2f} %', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{sgst_total:,.2f}", p_norm_r)],
                [Paragraph(f'Round Off', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{round_off_val:+.2f}", p_norm_r)],
            ]
        else:
            tax_rows = [
                [Paragraph('Taxable Amount', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{subtotal:,.2f}", p_norm_r)],
                [Paragraph(f'Add @ IGST {igst_rate_disp:.2f} %', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{igst_total:,.2f}", p_norm_r)],
                [Paragraph(f'Round Off', p_norm_r), Paragraph(':', p_norm_c), Paragraph(f"{round_off_val:+.2f}", p_norm_r)],
            ]
        t_tax_summary = Table(tax_rows, colWidths=[110, 8, 60])
        t_tax_summary.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 1),
            ('TOPPADDING', (0,0), (-1,-1), 1),
            ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0),
        ]))
        t_tax_summary.wrap(180, 80)
        t_tax_summary.drawOn(c, 382.63, 192.79)
        
        # Tax Summary Grand Total Box (Below internal line)
        draw_cell(c, f"<b>Grand Total : &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; {grand_rounded:,.2f}</b>", p_norm_rb, 378.63, 160.43, 188.3, 28.36, "middle")

        # 8. HSN block & Amount in words (Row 8 & 9)
        upi_url = get_val("upi_qr_code")
        if upi_url:
            draw_cell(c, "<b>Pay using UPI</b>", p_small_b, 28.35, 89.12, 75.8, 71.31, "top", pad=2)
            qr_code2 = qr.QrCodeWidget(upi_url)
            qr_code2.barWidth = 18*mm
            qr_code2.barHeight = 18*mm
            qr_drawing2 = Drawing(18*mm, 18*mm)
            qr_drawing2.add(qr_code2)
            qr_drawing2.wrap(51, 51)
            qr_drawing2.drawOn(c, 40.75, 93.12)

        # Right Column: HSN Table
        hsn_headers = [
            ('<b>Hsn Code</b>', p_norm_cb),
            ('<b>Tax Rate</b>', p_norm_cb),
            ('<b>Qty</b>', p_norm_cb),
            ('<b>Unit</b>', p_norm_cb),
            ('<b>Taxable Amount</b>', p_norm_cb),
            ('<b>CGST Amount</b>', p_norm_cb),
            ('<b>SGST Amount</b>', p_norm_cb),
            ('<b>Total Amount</b>', p_norm_cb)
        ]
        hsn_cols = [50.85, 50.0, 50.0, 50.0, 65.0, 65.0, 65.0, 66.93] 
        t_hsn = Table([ [Paragraph(lbl, style) for lbl, style in hsn_headers] ], colWidths=hsn_cols)
        t_hsn.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('ALIGN', (0,0), (-1,-1), 'CENTER'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 1),
            ('TOPPADDING', (0,0), (-1,-1), 1),
            ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0),
        ]))
        t_hsn.wrap(462.78, 55.10)
        t_hsn.drawOn(c, 104.15, 105.33)

        # 9. Amount in Words Row (Y: 89.12 to 105.33 inside HSN area right part)
        words = _esc(get_val("amount_in_words", ""))
        draw_cell(c, f"<b>Amount in Words : </b> {words}", p_norm, 104.15, 89.12, 462.78, 16.21, "middle")

        # 10. Footer Block (Row 10, Y: 28.35 to 89.12)
        tc_raw_v = str(context.get("terms_conditions", "")).strip()
        terms_html = "<b>Terms &amp; Conditions</b><br/>"
        if tc_raw_v:
            b_idx = 1
            for line in [l.strip() for l in tc_raw_v.split('\n') if l.strip()]:
                if "print settings" in line.lower() or "show_bank_details" in line.lower() or (line.startswith("{") and "}" in line):
                    continue
                clean_l = line[1:].strip() if line.startswith('-') else line
                terms_html += f"{b_idx}. {_esc(clean_l)}<br/>"
                b_idx += 1
        else:
            terms_html += "1. Goods once sold will not be taken back.<br/>2. Subject to local Jurisdiction."
        sig_text = f"<b>For {_esc(str(context.get('company_name', 'Company')).upper())}</b>"
        
        draw_cell(c, terms_html, p_norm, 28.35, 28.35, 350.28, 60.77, "top")
        draw_cell(c, "<b>Customer Sign :</b>", p_norm, 28.35, 28.35, 350.28, 20, "bottom")
        
        draw_cell(c, sig_text, p_norm_c, 378.63, 28.35, 188.3, 60.77, "top")
        draw_cell(c, "<b>Autharity Signature</b>", p_norm_c, 378.63, 28.35, 188.3, 20, "bottom")
    import uuid, shutil
    temp_final = get_dedicated_temp_file(prefix="vyav_std_", suffix=".pdf")

    doc = BaseDocTemplate(str(temp_final), pagesize=A4, leftMargin=0, rightMargin=0, topMargin=0, bottomMargin=0)
    
    # Items Frame bounds: X=28.35, Y=297.37, W=538.58, H=269.84 (567.21 - 297.37)
    # The grid draws down to 275.49, but row 6 (totals) starts at 275.49 and is 21.88 high (so goes up to 297.37).
    # Thus items should only draw between 297.37 and 567.21
    frame = Frame(28.35, 297.37, 538.58, 269.84, id='items_frame', leftPadding=0, bottomPadding=0, rightPadding=0, topPadding=0)
    template = PageTemplate(id='Main', frames=[frame], onPage=_on_page)
    doc.addPageTemplates([template])
    
    story = []
    
    cols = [28.35, 55.48, 199.9, 239.79, 278.09, 315.59, 361.87, 400.17, 452.83, 502.3, 566.93]
    col_w = [cols[i+1] - cols[i] for i in range(10)]
    
    grid_data = []
    for idx, it in enumerate(items, 1):
        qty = _flt(it.get("qty") or it.get("quantity") or 0)
        prc = _flt(it.get('rate') or it.get('unit_price') or 0)
        item_taxable = prc * qty
        cgst_val = _flt(it.get("cgst_amount") or 0)
        sgst_val = _flt(it.get("sgst_amount") or 0)
        igst_val = _flt(it.get("igst_amount") or 0)
        
        cgst_rate = round((cgst_val / item_taxable * 100), 2) if item_taxable > 0 and cgst_val > 0 else 9.0
        sgst_rate = round((sgst_val / item_taxable * 100), 2) if item_taxable > 0 and sgst_val > 0 else 9.0
        igst_rate = round((igst_val / item_taxable * 100), 2) if item_taxable > 0 and igst_val > 0 else 18.0
        
        r_sn = Paragraph(str(idx), p_norm_c)
        r_desc = Paragraph(_esc(it.get("description", "")), p_norm)
        r_hsn = Paragraph(_esc(it.get("hsn") or it.get("hsn_sac") or ""), p_norm_c)
        r_qty = Paragraph(f"{qty:.3f}", p_norm_rb)
        r_unit = Paragraph(_esc(it.get("unit", "")), p_norm_c)
        r_prc = Paragraph(f"{prc:,.2f}", p_norm_rb)
        
        if tax_type_ctx == "CGST_SGST":
            r_tr1 = Paragraph(f"{cgst_rate:g}%", p_norm_cb)
            r_ta1 = Paragraph(f"{cgst_val:,.2f}", p_norm_rb)
            r_tr2 = Paragraph(f"{sgst_rate:g}%", p_norm_cb)
            r_ta2 = Paragraph(f"{sgst_val:,.2f}", p_norm_rb)
        else:
            r_tr1 = Paragraph(f"{igst_rate:g}%", p_norm_cb)
            r_ta1 = Paragraph(f"{igst_val:,.2f}", p_norm_rb)
            r_tr2 = Paragraph("", p_norm_cb)
            r_ta2 = Paragraph("", p_norm_rb)
            
        grid_data.append([r_sn, r_desc, r_hsn, r_qty, r_unit, r_prc, r_tr1, r_ta1, r_tr2, r_ta2])
    
    if not grid_data:
        grid_data.append([Paragraph("1", p_norm_c), Paragraph("No Items", p_norm), Paragraph("", p_norm_c), Paragraph("0.000", p_norm_rb), Paragraph("Nos", p_norm_c), Paragraph("0.00", p_norm_rb), Paragraph("0%", p_norm_cb), Paragraph("0.00", p_norm_rb), Paragraph("0%", p_norm_cb), Paragraph("0.00", p_norm_rb)])
        
    t_items = Table(grid_data, colWidths=col_w)
    t_items.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('LEFTPADDING', (0,0), (-1,-1), 2),
        ('RIGHTPADDING', (0,0), (-1,-1), 2),
        ('TOPPADDING', (0,0), (-1,-1), 2),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2),
        # Remove inner grid lines because they are already drawn statically by the canvas!
    ]))
    story.append(t_items)

    doc.build(story)

    final_target = pdf_path
    try:
        shutil.copy2(str(temp_final), str(final_target))
    except (PermissionError, OSError):
        from datetime import datetime
        rev_stamp = datetime.now().strftime("%H%M%S")
        final_target = out_dir / f"{inv_no.replace('/', '_')}_{rev_stamp}.pdf"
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
