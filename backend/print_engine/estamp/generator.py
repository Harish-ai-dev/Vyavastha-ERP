from __future__ import annotations

import datetime
from typing import Any, Dict, List

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, Spacer, Table, TableStyle
from reportlab.platypus.flowables import Flowable

from ..esign.qr import generate_verification_qr


def create_estamp_cover(estamp_data: Dict[str, Any]) -> List[Flowable]:
    """
    Builds an official Government of India / State e-Stamp Certificate sheet.
    
    Includes Certificate No, Issued Date, State, First Party, Second Party,
    Stamp Duty Amount in INR (e.g. ₹100), and Unique Document Reference.
    Concludes with a PageBreak() so the commercial document begins on the next page.

    :param estamp_data: Dictionary containing e-Stamp metadata.
    :return: List of ReportLab Flowables representing the complete e-Stamp certificate page.
    """
    story: List[Flowable] = []

    # Safe extraction with standard government certificate fallbacks
    cert_no = str(
        estamp_data.get("certificate_no")
        or estamp_data.get("cert_no")
        or "IN-DL10020304050607V"
    )
    issued_date = str(
        estamp_data.get("issued_date")
        or estamp_data.get("issue_date")
        or datetime.datetime.now().strftime("%d-%b-%Y %I:%M %p")
    )
    raw_state = str(estamp_data.get("state") or estamp_data.get("state_name") or "DELHI").strip()
    if not raw_state.upper().startswith("GOVERNMENT"):
        state_title = f"GOVERNMENT OF {raw_state.upper()}"
    else:
        state_title = raw_state.upper()

    first_party = str(estamp_data.get("first_party") or "FIRST PARTY").strip()
    second_party = str(estamp_data.get("second_party") or "SECOND PARTY").strip()

    raw_amount = str(estamp_data.get("stamp_duty_amount") or estamp_data.get("amount") or "₹100").strip()
    clean_numeric = "".join(ch for ch in raw_amount if ch.isdigit() or ch == ".")
    if "INR" in raw_amount.upper() or "RS" in raw_amount.upper():
        stamp_duty_amount = raw_amount
    elif clean_numeric:
        stamp_duty_amount = f"₹{clean_numeric} (INR {clean_numeric})"
    else:
        stamp_duty_amount = raw_amount

    unique_doc_ref = str(
        estamp_data.get("unique_doc_ref")
        or estamp_data.get("doc_ref")
        or estamp_data.get("ref_no")
        or f"UD-{cert_no[-10:]}"
    ).strip()

    account_ref = str(
        estamp_data.get("account_ref")
        or "NONACC (SV)/ dl1029304/ DELHI/ DL-DL"
    ).strip()

    purchased_by = str(estamp_data.get("purchased_by") or first_party).strip()
    doc_description = str(
        estamp_data.get("doc_description")
        or estamp_data.get("description")
        or "Article 5 General Agreement"
    ).strip()
    consideration_price = str(estamp_data.get("consideration_price") or "0 (Zero)").strip()
    stamp_duty_paid_by = str(estamp_data.get("stamp_duty_paid_by") or first_party).strip()

    # Base typography styles
    base_styles = getSampleStyleSheet()

    header_super_style = ParagraphStyle(
        "StampSuperHeader",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        alignment=1,
        textColor=colors.HexColor("#1E3A8A"),
    )

    header_state_style = ParagraphStyle(
        "StampStateHeader",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=13,
        leading=16,
        alignment=1,
        textColor=colors.HexColor("#0F172A"),
    )

    header_title_style = ParagraphStyle(
        "StampMainTitle",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        alignment=1,
        textColor=colors.HexColor("#1E3A8A"),
    )

    lbl_style = ParagraphStyle(
        "StampLabel",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#334155"),
    )

    val_style = ParagraphStyle(
        "StampValue",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#0F172A"),
    )

    val_bold_style = ParagraphStyle(
        "StampValueBold",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#0F172A"),
    )

    val_amount_style = ParagraphStyle(
        "StampAmountBold",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=9.5,
        leading=12,
        textColor=colors.HexColor("#15803D"),
    )

    alert_style = ParagraphStyle(
        "StampAlert",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=6.5,
        leading=8.5,
        textColor=colors.HexColor("#475569"),
    )

    # 1. Header Block with security banner
    story.append(Paragraph("INDIA NON JUDICIAL", header_super_style))
    story.append(Spacer(1, 3))
    story.append(Paragraph(state_title, header_state_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph("e-Stamp Certificate", header_title_style))
    story.append(Spacer(1, 10))

    # 2. Main Certificate Details Grid (520 pt total width)
    table_data = [
        [Paragraph("Certificate No.", lbl_style), Paragraph(cert_no, val_bold_style)],
        [Paragraph("Certificate Issued Date", lbl_style), Paragraph(issued_date, val_style)],
        [Paragraph("Account Reference", lbl_style), Paragraph(account_ref, val_style)],
        [Paragraph("Unique Doc. Reference", lbl_style), Paragraph(unique_doc_ref, val_style)],
        [Paragraph("Purchased by", lbl_style), Paragraph(purchased_by, val_style)],
        [Paragraph("Description of Document", lbl_style), Paragraph(doc_description, val_style)],
        [Paragraph("Consideration Price (Rs.)", lbl_style), Paragraph(consideration_price, val_style)],
        [Paragraph("First Party", lbl_style), Paragraph(first_party, val_bold_style)],
        [Paragraph("Second Party", lbl_style), Paragraph(second_party, val_bold_style)],
        [Paragraph("Stamp Duty Paid By", lbl_style), Paragraph(stamp_duty_paid_by, val_style)],
        [Paragraph("Stamp Duty Amount(Rs.)", lbl_style), Paragraph(stamp_duty_amount, val_amount_style)],
    ]

    col_widths = [160, 360]
    t = Table(table_data, colWidths=col_widths, repeatRows=0)
    t.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F8FAFC")),
            ("BACKGROUND", (1, 0), (1, -1), colors.HexColor("#FFFFFF")),
            ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("BOX", (0, 0), (-1, -1), 1.25, colors.HexColor("#1E3A8A")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ])
    )
    story.append(t)
    story.append(Spacer(1, 10))

    # 3. Security Verification Section with Vector QR & Statutory Alert
    token = str(estamp_data.get("verification_token") or cert_no)
    base_url = str(estamp_data.get("base_url") or "http://localhost:20202")
    qr_flowable = generate_verification_qr(token=token, base_url=base_url, size=64.0)

    alert_text = (
        "<b>Statutory Alert:</b><br/>"
        "1. The authenticity of this Stamp Certificate should be verified at 'www.shcilestamp.com' "
        "or using e-Stamp Mobile App of Stock Holding.<br/>"
        "2. Any discrepancy in the details on this Certificate and as available on the website / Mobile App renders it invalid.<br/>"
        "3. The onus of checking the legitimacy is on the users of the certificate.<br/>"
        "4. In case of any discrepancy please inform the Competent Authority."
    )

    alert_table_data = [
        [qr_flowable, Paragraph(alert_text, alert_style)]
    ]
    alert_table = Table(alert_table_data, colWidths=[74, 446])
    alert_table.setStyle(
        TableStyle([
            ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#94A3B8")),
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ])
    )
    story.append(alert_table)
    story.append(Spacer(1, 16))

    # 4. Standard Demarcation Line
    demarcation_style = ParagraphStyle(
        "Demarcation",
        parent=base_styles["Normal"],
        fontName="Helvetica-Oblique",
        fontSize=7.5,
        alignment=1,
        textColor=colors.HexColor("#94A3B8"),
    )
    story.append(Paragraph(". . . Please write or type below this line . . .", demarcation_style))

    # 5. PageBreak to start commercial document immediately after
    story.append(PageBreak())

    return story
