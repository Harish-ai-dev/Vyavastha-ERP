from __future__ import annotations

import hashlib
from typing import Union
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.platypus.flowables import Flowable


def generate_verification_qr(
    token: str,
    base_url: str = "http://localhost:20202",
    size: float = 72.0,
) -> Flowable:
    """
    Generates a ReportLab vector QR code Flowable encoding the public verification URL:
    {base_url}/verify/{token}
    
    Zero-rasterization, pure vector output, standard ReportLab Drawing.

    :param token: Verification token, document hash, or tracking UUID.
    :param base_url: Host URL (default: http://localhost:20202).
    :param size: Dimension in points (default: 72.0 pt = 1 inch).
    :return: ReportLab Drawing Flowable.
    """
    clean_base = str(base_url).rstrip("/")
    clean_token = str(token).strip()
    verify_url = f"{clean_base}/verify/{clean_token}"

    qr_widget = qr.QrCodeWidget(verify_url)
    bounds = qr_widget.getBounds()
    w = bounds[2] - bounds[0]
    h = bounds[3] - bounds[1]

    scale_x = size / w if w > 0 else 1.0
    scale_y = size / h if h > 0 else 1.0

    drawing = Drawing(size, size, transform=[scale_x, 0, 0, scale_y, 0, 0])
    drawing.add(qr_widget)
    return drawing


def compute_pdf_sha256(pdf_bytes: Union[bytes, bytearray]) -> str:
    """
    Computes standard SHA-256 hex digest of raw PDF bytes
    for tamper verification and document trust auditing.

    :param pdf_bytes: Raw byte contents of the PDF document.
    :return: 64-character lowercase hexadecimal hash.
    """
    if not isinstance(pdf_bytes, (bytes, bytearray)):
        raise TypeError(f"Expected bytes or bytearray, got {type(pdf_bytes).__name__}")
    return hashlib.sha256(pdf_bytes).hexdigest()
