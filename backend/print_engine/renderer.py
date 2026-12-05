"""
Document Print Renderer for Vyavastha / Nomo ERP.
Renders Tax Invoices (GST Rule 46) and Commercial Quotations adhering to:
- UniversalNumberedCanvas (two-pass, running headers, Page X of Y)
- Autofit dynamic table columns and text wrapping
- 3 Distinct themes (Standard, Classic, Minimal)
- Vector QR code linking to verification URL
- In-memory zero-disk streaming
"""

import io
from typing import Any, Dict, List
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.lib import colors

from print_engine.autofit import fit_invoice_columns, wrap_text
from print_engine.canvas import UniversalNumberedCanvas
from print_engine.esign.qr import generate_verification_qr
from print_engine.estamp.generator import create_estamp_cover
from print_engine.themes import get_theme, PrintTheme


def render_document_pdf(
    doc_data: Dict[str, Any],
    theme_name: str = "standard",
    include_estamp: bool = False,
    verification_token: str = "",
    verification_url: str = "",
) -> bytes:
    """
    Renders a complete, professional, vector PDF document into raw bytes.
    """
    theme = get_theme(theme_name)
    buffer = io.BytesIO()

    # Document Geometry: A4 with 36 pt (0.5 in) margins
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=36.0,
        rightMargin=36.0,
        topMargin=36.0,
        bottomMargin=36.0,
    )

    story = []

    # 1. Optional Government e-Stamp Certificate Sheet (Page 1)
    if include_estamp and doc_data.get("estamp_data"):
        estamp_data = dict(doc_data["estamp_data"])
        if verification_token:
            estamp_data["verification_token"] = verification_token
        story.extend(create_estamp_cover(estamp_data))

    # Base typography styles derived from selected Theme
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Normal"],
        fontName=theme.heading_font,
        fontSize=18,
        leading=22,
        textColor=theme.primary_c,
    )
    doc_type_badge = ParagraphStyle(
        "DocTypeBadge",
        parent=styles["Normal"],
        fontName=theme.heading_font,
        fontSize=12,
        leading=14,
        textColor=colors.HexColor(theme.badge_text),
        alignment=2,  # Right
    )
    body_style = ParagraphStyle(
        "DocBody",
        parent=styles["Normal"],
        fontName=theme.body_font,
        fontSize=8.5,
        leading=11,
        textColor=theme.text_dark_c,
    )
    body_bold = ParagraphStyle(
        "DocBodyBold",
        parent=styles["Normal"],
        fontName=theme.body_bold_font,
        fontSize=8.5,
        leading=11,
        textColor=theme.text_dark_c,
    )
    body_muted = ParagraphStyle(
        "DocBodyMuted",
        parent=styles["Normal"],
        fontName=theme.body_font,
        fontSize=8,
        leading=10.5,
        textColor=theme.text_muted_c,
    )
    th_style = ParagraphStyle(
        "DocTableHeader",
        parent=styles["Normal"],
        fontName=theme.heading_font,
        fontSize=8,
        leading=10,
        textColor=theme.table_header_text_c,
        alignment=1,  # Center
    )
    cell_style = ParagraphStyle(
        "DocTableCell",
        parent=styles["Normal"],
        fontName=theme.body_font,
        fontSize=7.5,
        leading=9.5,
        textColor=theme.text_dark_c,
    )
    cell_right = ParagraphStyle(
        "DocTableCellRight",
        parent=styles["Normal"],
        fontName=theme.body_font,
        fontSize=7.5,
        leading=9.5,
        textColor=theme.text_dark_c,
        alignment=2,  # Right
    )
    cell_bold_right = ParagraphStyle(
        "DocTableCellBoldRight",
        parent=styles["Normal"],
        fontName=theme.body_bold_font,
        fontSize=7.5,
        leading=9.5,
        textColor=theme.text_dark_c,
        alignment=2,
    )

    issuer = doc_data.get("issuer", {})
    recipient = doc_data.get("recipient", {})
    doc_type = doc_data.get("doc_type", "TAX INVOICE")
    doc_num = doc_data.get("doc_number", "")
    doc_date = doc_data.get("doc_date", "")
    due_date = doc_data.get("due_date", "")
    place_of_supply = doc_data.get("place_of_supply", "")

    # 2. Header Block: Issuer details (Left) & Document Title / Meta (Right)
    issuer_lines = [
        f"<b>{issuer.get('legal_name', '')}</b>",
        issuer.get("address_line1", ""),
        f"{issuer.get('city', '')}, {issuer.get('state', '')} - {issuer.get('pincode', '')}",
        f"GSTIN: <b>{issuer.get('gstin', '')}</b> | PAN: <b>{issuer.get('pan', '')}</b>",
    ]
    if issuer.get("phone") or issuer.get("email"):
        issuer_lines.append(f"Phone: {issuer.get('phone', '')} | Email: {issuer.get('email', '')}")

    issuer_p = Paragraph("<br/>".join([line for line in issuer_lines if line.strip()]), body_style)

    doc_meta_lines = [
        f"<b>{doc_type}</b>",
        f"Number: <b>{doc_num}</b>",
        f"Date: <b>{doc_date}</b>",
    ]
    if due_date:
        doc_meta_lines.append(f"Due Date: <b>{due_date}</b>")
    if place_of_supply:
        doc_meta_lines.append(f"Place of Supply: <b>{place_of_supply}</b>")

    doc_meta_p = Paragraph("<br/>".join(doc_meta_lines), doc_type_badge)

    header_table = Table([[issuer_p, doc_meta_p]], colWidths=[310, 213])
    header_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(header_table)

    # Clean divider
    story.append(HRFlowable(width="100%", thickness=1.5, color=theme.primary_c, spaceAfter=8, spaceBefore=4))

    # 3. Recipient Card (Bill To / Ship To)
    recipient_lines = [
        f"<b>BILL TO:</b>",
        f"<b>{recipient.get('legal_name', '')}</b>",
        recipient.get("address_line1", ""),
        f"{recipient.get('city', '')}, {recipient.get('state', '')} - {recipient.get('pincode', '')}",
    ]
    if recipient.get("gstin"):
        recipient_lines.append(f"GSTIN: <b>{recipient.get('gstin', '')}</b>")
    if recipient.get("pan"):
        recipient_lines.append(f"PAN: <b>{recipient.get('pan', '')}</b>")

    recipient_p = Paragraph("<br/>".join([l for l in recipient_lines if l.strip()]), body_style)

    card_table = Table([[recipient_p]], colWidths=[523])
    card_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(theme.badge_bg)),
            ("BOX", (0, 0), (-1, -1), 0.5, theme.border_c),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(card_table)
    story.append(Spacer(1, 10))

    # 4. Line Items Table (GST Rule 46)
    is_intra = bool(doc_data.get("is_intra_state", True))
    col_widths = fit_invoice_columns(total_width=523.0, is_intra_state=is_intra)

    if is_intra:
        table_rows = [
            [
                Paragraph("#", th_style),
                Paragraph("Item & Description", th_style),
                Paragraph("HSN/SAC", th_style),
                Paragraph("Qty", th_style),
                Paragraph("Unit", th_style),
                Paragraph("Rate (₹)", th_style),
                Paragraph("Taxable (₹)", th_style),
                Paragraph("CGST (₹)", th_style),
                Paragraph("SGST (₹)", th_style),
                Paragraph("Total (₹)", th_style),
            ]
        ]
    else:
        table_rows = [
            [
                Paragraph("#", th_style),
                Paragraph("Item & Description", th_style),
                Paragraph("HSN/SAC", th_style),
                Paragraph("Qty", th_style),
                Paragraph("Unit", th_style),
                Paragraph("Rate (₹)", th_style),
                Paragraph("Taxable (₹)", th_style),
                Paragraph("IGST (₹)", th_style),
                Paragraph("Total (₹)", th_style),
            ]
        ]

    for idx, item in enumerate(doc_data.get("items", []), start=1):
        desc = f"<b>{item.get('description', '')}</b>"
        if is_intra:
            row = [
                Paragraph(str(idx), cell_style),
                wrap_text(desc, cell_style),
                Paragraph(str(item.get("hsn_sac", "")), cell_style),
                Paragraph(f"{float(item.get('quantity', 0)):.2f}", cell_right),
                Paragraph(str(item.get("unit", "NOS")), cell_style),
                Paragraph(f"{float(item.get('unit_price', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('taxable_amount', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('cgst_amount', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('sgst_amount', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('line_total', 0)):.2f}", cell_bold_right),
            ]
        else:
            row = [
                Paragraph(str(idx), cell_style),
                wrap_text(desc, cell_style),
                Paragraph(str(item.get("hsn_sac", "")), cell_style),
                Paragraph(f"{float(item.get('quantity', 0)):.2f}", cell_right),
                Paragraph(str(item.get("unit", "NOS")), cell_style),
                Paragraph(f"{float(item.get('unit_price', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('taxable_amount', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('igst_amount', 0)):.2f}", cell_right),
                Paragraph(f"{float(item.get('line_total', 0)):.2f}", cell_bold_right),
            ]
        table_rows.append(row)

    items_table = Table(table_rows, colWidths=col_widths, repeatRows=1)
    table_styles_list = [
        ("BACKGROUND", (0, 0), (-1, 0), theme.table_header_bg_c),
        ("TEXTCOLOR", (0, 0), (-1, 0), theme.table_header_text_c),
        ("ALIGN", (0, 0), (-1, 0), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("GRID", (0, 0), (-1, -1), 0.5, theme.border_c),
    ]
    # Alternating row colors
    for r in range(1, len(table_rows)):
        if r % 2 == 0:
            table_styles_list.append(("BACKGROUND", (0, r), (-1, r), theme.table_zebra_bg_c))
    items_table.setStyle(TableStyle(table_styles_list))
    story.append(items_table)
    story.append(Spacer(1, 10))

    # 5. Financial Summary Block & Notes (KeepTogether)
    summary_rows = [
        [Paragraph("Taxable Value", body_style), Paragraph(f"₹{float(doc_data.get('taxable_amount', 0)):,.2f}", cell_bold_right)],
    ]
    if float(doc_data.get("cgst_amount", 0)) > 0:
        summary_rows.append([Paragraph("CGST", body_style), Paragraph(f"₹{float(doc_data.get('cgst_amount', 0)):,.2f}", cell_bold_right)])
    if float(doc_data.get("sgst_amount", 0)) > 0:
        summary_rows.append([Paragraph("SGST", body_style), Paragraph(f"₹{float(doc_data.get('sgst_amount', 0)):,.2f}", cell_bold_right)])
    if float(doc_data.get("igst_amount", 0)) > 0:
        summary_rows.append([Paragraph("IGST", body_style), Paragraph(f"₹{float(doc_data.get('igst_amount', 0)):,.2f}", cell_bold_right)])
    summary_rows.append([
        Paragraph("<b>Total Invoice Amount</b>", body_bold),
        Paragraph(f"<b>₹{float(doc_data.get('grand_total', 0)):,.2f}</b>", cell_bold_right),
    ])

    summary_table = Table(summary_rows, colWidths=[130, 90])
    summary_table.setStyle(
        TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, theme.border_c),
            ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor(theme.badge_bg)),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ])
    )

    # Left: Notes & QR code | Right: Financial summary table
    notes_text = doc_data.get("notes") or "Thank you for your business."
    notes_p = Paragraph(f"<b>Terms & Notes:</b><br/>{notes_text}", body_muted)

    # Verification QR Code
    if verification_token:
        # Generate QR code vector
        qr_flowable = generate_verification_qr(
            token=verification_token,
            base_url=verification_url or "http://localhost:20202",
            size=60.0,
        )
        qr_label = Paragraph("<font size='6.5'>Scan to Verify Authenticity</font>", body_muted)
        qr_cell = Table([[qr_flowable], [qr_label]], colWidths=[70])
        qr_cell.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER")]))
    else:
        qr_cell = Paragraph("", body_muted)

    bottom_block = Table(
        [[notes_p, qr_cell, summary_table]],
        colWidths=[223, 80, 220],
    )
    bottom_block.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ])
    )

    # 6. Signatory Section
    signer_name = doc_data.get("signer_name") or issuer.get("owner_name", "Authorized Signatory")
    signer_desig = doc_data.get("signer_designation") or issuer.get("owner_designation", "Director")
    signatory_p = Paragraph(
        f"For <b>{issuer.get('legal_name', '')}</b><br/><br/><br/>"
        f"<b>{signer_name}</b><br/>"
        f"{signer_desig}",
        ParagraphStyle("Signatory", parent=body_style, alignment=2),
    )

    signatory_table = Table([["", signatory_p]], colWidths=[323, 200])
    signatory_table.setStyle(
        TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
            ("TOPPADDING", (0, 0), (-1, -1), 16),
        ])
    )

    closing_elements = KeepTogether([
        bottom_block,
        signatory_table,
    ])
    story.append(closing_elements)

    # Build PDF with UniversalNumberedCanvas
    canvas_factory = UniversalNumberedCanvas.factory(
        b_text=doc_data.get("branding_text", ""),
        b_color=theme.text_muted,
        b_font=theme.body_font,
        b_size=8,
        ref_no=doc_num,
        company_name=issuer.get("legal_name", ""),
        margin=36.0,
    )
    doc.build(story, canvasmaker=canvas_factory)

    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes


__all__ = ["render_document_pdf"]
