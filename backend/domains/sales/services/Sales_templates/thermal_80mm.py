"""
thermal_80mm.py — Dedicated 80mm Continuous-Roll POS GST Thermal Receipt Engine.
Belongs strictly to SalesInvoice domain. Designed specifically for 80mm thermal printers.
"""

from __future__ import annotations

import html
import re
import shutil
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

from reportlab.graphics.barcode import qr as rl_qr
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


THERMAL_W = 80 * mm  # 226.77 pt
MARGIN_X = 3.5 * mm
MARGIN_Y = 4.0 * mm
USABLE_W = THERMAL_W - (2 * MARGIN_X)


def _flt(v: Any) -> float:
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(re.sub(r"[^\d.-]", "", str(v)))
    except Exception:
        return 0.0


def _esc(v: Any) -> str:
    return html.escape(str(v or "")).replace("₹", "Rs.")


def _qr_flowable(url: str, size: float = 52.0) -> Optional[Drawing]:
    if not url:
        return None
    try:
        q = rl_qr.QrCodeWidget(url)
        b = q.getBounds()
        bw = max(1.0, b[2] - b[0])
        bh = max(1.0, b[3] - b[1])
        d = Drawing(size, size, transform=[size / bw, 0, 0, size / bh, 0, 0])
        d.add(q)
        return d
    except Exception:
        return None


def generate_pdf(context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None) -> Path:
    from core.storage import get_dedicated_temp_file, resolve_company_output_file

    tc = template_config or {}
    inv_no = str(context.get("invoice_no") or context.get("invoice_number") or "DRAFT")
    company_name = str(context.get("company_name") or "").strip()
    items = context.get("items") or []

    custom_out = tc.get("output_path")
    if custom_out:
        final_path = Path(str(custom_out)).resolve()
        final_path.parent.mkdir(parents=True, exist_ok=True)
    else:
        safe_inv = re.sub(r'[<>:"/\\|?*]', "_", inv_no)
        final_path = resolve_company_output_file(company_name or "Enterprise", "Sales", f"{safe_inv}_80mm.pdf")

    verify_url = str(context.get("verification_url") or "").strip()

    # Estimate required height cleanly and ensure generous dynamic canvas height
    estimated_h = (125 + max(1, len(items)) * 14 + (24 if verify_url else 0)) * mm
    page_h = max(165 * mm, estimated_h)

    s_title = ParagraphStyle("ThTitle", fontName="Helvetica-Bold", fontSize=10, leading=12, alignment=TA_CENTER, textColor=colors.black)
    s_sub = ParagraphStyle("ThSub", fontName="Helvetica", fontSize=7.2, leading=9.2, alignment=TA_CENTER, textColor=colors.black)
    s_bold_c = ParagraphStyle("ThBC", fontName="Helvetica-Bold", fontSize=8, leading=10, alignment=TA_CENTER, textColor=colors.black)
    s_norm = ParagraphStyle("ThN", fontName="Helvetica", fontSize=7.2, leading=9.0, alignment=TA_LEFT, textColor=colors.black)
    s_bold = ParagraphStyle("ThB", fontName="Helvetica-Bold", fontSize=7.2, leading=9.0, alignment=TA_LEFT, textColor=colors.black)
    s_r = ParagraphStyle("ThR", fontName="Helvetica", fontSize=7.2, leading=9.0, alignment=TA_RIGHT, textColor=colors.black)
    s_rb = ParagraphStyle("ThRB", fontName="Helvetica-Bold", fontSize=7.5, leading=9.5, alignment=TA_RIGHT, textColor=colors.black)
    s_tot = ParagraphStyle("ThTot", fontName="Helvetica-Bold", fontSize=9.5, leading=11.5, alignment=TA_RIGHT, textColor=colors.black)

    story = []
    if company_name:
        story.append(Paragraph(f"<b>{_esc(company_name.upper())}</b>", s_title))
    addr = str(context.get("company_address") or "").strip()
    if addr:
        story.append(Paragraph(_esc(addr), s_sub))
    tel = str(context.get("company_phone") or context.get("company_mobile") or "").strip()
    if tel:
        story.append(Paragraph(f"Tel: {_esc(tel)}", s_sub))
    gst = str(context.get("company_gstin") or context.get("company_gst") or "").strip()
    if gst:
        story.append(Paragraph(f"<b>GSTIN: {_esc(gst)}</b>", s_sub))

    story.append(Spacer(1, 2 * mm))
    story.append(HRFlowable(width="100%", thickness=0.8, dash=(2, 1.5), color=colors.black))
    story.append(Spacer(1, 1.5 * mm))

    copy_label = str(context.get("copy_type") or "Original for Recipient").strip()
    story.append(Paragraph("<b>TAX INVOICE</b>", s_bold_c))
    story.append(Paragraph(f"({ _esc(copy_label) })", s_sub))
    story.append(Spacer(1, 1.5 * mm))

    inv_date = str(context.get("date") or context.get("invoice_date") or "").strip()
    pos = str(context.get("place_of_supply") or "").strip()
    mode = str(context.get("mode_of_payment") or context.get("payment_mode") or "").strip()

    meta_rows = [
        [Paragraph(f"<b>Inv:</b> {_esc(inv_no)}", s_norm), Paragraph(f"<b>Dt:</b> {_esc(inv_date)}", s_r)],
    ]
    if pos:
        meta_rows.append([Paragraph(f"<b>POS:</b> {_esc(pos)}", s_norm), Paragraph(_esc(mode), s_r)])

    meta_tbl = Table(meta_rows, colWidths=[USABLE_W * 0.56, USABLE_W * 0.44])
    meta_tbl.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 1),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
    ]))
    story.append(meta_tbl)

    buyer_name = str(context.get("buyer_name") or context.get("client_name") or "").strip()
    buyer_gst = str(context.get("buyer_gstin") or context.get("client_gst_no") or "").strip()
    if buyer_name:
        story.append(Paragraph(f"<b>To:</b> {_esc(buyer_name)}", s_norm))
    if buyer_gst:
        story.append(Paragraph(f"<b>Buyer GSTIN:</b> {_esc(buyer_gst)}", s_norm))

    story.append(Spacer(1, 1.5 * mm))
    story.append(HRFlowable(width="100%", thickness=0.6, color=colors.black))

    item_rows = [[
        Paragraph("<b>Item / HSN</b>", s_bold),
        Paragraph("<b>Qty</b>", s_rb),
        Paragraph("<b>Rate</b>", s_rb),
        Paragraph("<b>Amt</b>", s_rb),
    ]]
    for idx, it in enumerate(items, 1):
        desc = str(it.get("description") or it.get("name") or f"Item {idx}")
        hsn = str(it.get("hsn_sac") or it.get("hsn") or "")
        qty = _flt(it.get("qty") if it.get("qty") is not None else it.get("quantity", 1))
        rate = _flt(it.get("rate") if it.get("rate") is not None else it.get("unit_price", 0))
        tot = _flt(it.get("total") if it.get("total") is not None else it.get("total_price", qty * rate))
        label = f"{idx}. {_esc(desc)}"
        if hsn:
            label += f"<br/><font size='6'>HSN:{_esc(hsn)}</font>"
        item_rows.append([
            Paragraph(label, s_norm),
            Paragraph(f"{qty:g}", s_r),
            Paragraph(f"{rate:,.2f}", s_r),
            Paragraph(f"{tot:,.2f}", s_r),
        ])

    item_tbl = Table(item_rows, colWidths=[USABLE_W * 0.44, USABLE_W * 0.14, USABLE_W * 0.20, USABLE_W * 0.22])
    item_tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.6, colors.black),
        ("LINEBELOW", (0, -1), (-1, -1), 0.6, colors.black),
        ("LEFTPADDING", (0, 0), (-1, -1), 1),
        ("RIGHTPADDING", (0, 0), (-1, -1), 1),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    story.append(item_tbl)
    story.append(Spacer(1, 1.5 * mm))

    taxable = _flt(context.get("taxable") or context.get("subtotal") or 0)
    cgst = _flt(context.get("cgst_amount") or 0)
    sgst = _flt(context.get("sgst_amount") or 0)
    igst = _flt(context.get("igst_amount") or 0)
    round_off = _flt(context.get("round_off") or 0)
    grand = _flt(context.get("grand_total") or context.get("gross_total") or (taxable + cgst + sgst + igst + round_off))

    sum_rows = [[Paragraph("Taxable Value:", s_norm), Paragraph(f"Rs.{taxable:,.2f}", s_r)]]
    if cgst > 0 or sgst > 0:
        sum_rows.append([Paragraph("CGST:", s_norm), Paragraph(f"Rs.{cgst:,.2f}", s_r)])
        sum_rows.append([Paragraph("SGST:", s_norm), Paragraph(f"Rs.{sgst:,.2f}", s_r)])
    if igst > 0:
        sum_rows.append([Paragraph("IGST:", s_norm), Paragraph(f"Rs.{igst:,.2f}", s_r)])
    if abs(round_off) > 0.001:
        sum_rows.append([Paragraph("Round Off:", s_norm), Paragraph(f"{round_off:+.2f}", s_r)])
    sum_rows.append([Paragraph("<b>TOTAL:</b>", s_bold), Paragraph(f"<b>Rs.{grand:,.2f}</b>", s_tot)])

    sum_tbl = Table(sum_rows, colWidths=[USABLE_W * 0.50, USABLE_W * 0.50])
    sum_tbl.setStyle(TableStyle([
        ("LINEABOVE", (0, -1), (-1, -1), 0.8, colors.black),
        ("LINEBELOW", (0, -1), (-1, -1), 0.8, colors.black),
        ("LEFTPADDING", (0, 0), (-1, -1), 1),
        ("RIGHTPADDING", (0, 0), (-1, -1), 1),
        ("TOPPADDING", (0, 0), (-1, -1), 1.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 1.5),
    ]))
    story.append(sum_tbl)

    amt_words = str(context.get("amount_in_words") or "").strip()
    if amt_words:
        story.append(Spacer(1, 1.5 * mm))
        story.append(Paragraph(f"<b>In Words:</b> {_esc(amt_words)}", s_norm))

    qr_flow = _qr_flowable(verify_url, size=48.0)
    if qr_flow:
        story.append(Spacer(1, 2.5 * mm))
        qr_tbl = Table([[qr_flow]], colWidths=[USABLE_W])
        qr_tbl.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER")]))
        story.append(qr_tbl)
        story.append(Paragraph("Scan QR to verify authentic invoice", s_sub))

    footer_note = str(tc.get("footer_text") or context.get("b_text") or "Thank you!").strip()
    story.append(Spacer(1, 2 * mm))
    story.append(HRFlowable(width="100%", thickness=0.6, dash=(2, 1.5), color=colors.black))
    story.append(Spacer(1, 1.5 * mm))
    if footer_note:
        story.append(Paragraph(_esc(footer_note), s_sub))

    tmp_file = get_dedicated_temp_file(prefix="thermal80_", suffix=".pdf")
    try:
        doc = SimpleDocTemplate(
            str(tmp_file),
            pagesize=(THERMAL_W, page_h),
            leftMargin=MARGIN_X,
            rightMargin=MARGIN_X,
            topMargin=MARGIN_Y,
            bottomMargin=MARGIN_Y,
            title=f"POS Receipt {inv_no}",
        )
        doc.build(story)
        shutil.copy2(str(tmp_file), str(final_path))
    finally:
        if tmp_file.exists():
            try:
                tmp_file.unlink()
            except Exception:
                pass

    return final_path
