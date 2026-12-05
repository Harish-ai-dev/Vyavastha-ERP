from __future__ import annotations

import os
from typing import Optional, Tuple, Union
import pymupdf


def apply_seal_overlay(
    pdf_path: str,
    output_path: str,
    stamp_image_path: str,
    page_num: int = -1,
    rect: Optional[Union[Tuple[float, float, float, float], pymupdf.Rect]] = None,
    opacity: float = 0.85,
) -> str:
    """
    Overlays a company stamp or seal image onto a target page in the PDF using PyMuPDF.
    
    Supports alpha/transparency blending without raster distortion or degradation of the
    underlying vector text and graphics. Python 3.14 compatible.

    :param pdf_path: Path to the input PDF file.
    :param output_path: Destination path for the sealed PDF file.
    :param stamp_image_path: Path to the stamp/seal image (PNG with transparency recommended).
    :param page_num: Zero-indexed page number (default: -1, the last page signatory block).
    :param rect: Target bbox tuple (x0, y0, x1, y1) or pymupdf.Rect. Defaults to bottom-right signatory area.
    :param opacity: Opacity coefficient from 0.0 (transparent) to 1.0 (fully opaque). Default: 0.85.
    :return: Absolute path of the output PDF.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"Source PDF not found at '{pdf_path}'")
    if not os.path.exists(stamp_image_path):
        raise FileNotFoundError(f"Stamp image not found at '{stamp_image_path}'")

    doc = pymupdf.open(pdf_path)
    total_pages = len(doc)
    if total_pages == 0:
        doc.close()
        raise ValueError(f"PDF at '{pdf_path}' contains no pages")

    # Normalize page index (e.g. -1 maps to total_pages - 1)
    target_idx = page_num if page_num >= 0 else total_pages + page_num
    if target_idx < 0 or target_idx >= total_pages:
        doc.close()
        raise IndexError(f"Page index {page_num} out of bounds for PDF with {total_pages} pages")

    page = doc[target_idx]

    # Resolve target coordinate rectangle
    if rect is not None:
        target_rect = pymupdf.Rect(rect)
    else:
        page_rect = page.rect
        stamp_w = 120.0
        stamp_h = 120.0
        margin_right = 54.0
        margin_bottom = 60.0
        x1 = page_rect.width - margin_right
        x0 = x1 - stamp_w
        y1 = page_rect.height - margin_bottom
        y0 = y1 - stamp_h
        target_rect = pymupdf.Rect(x0, y0, x1, y1)

    # Load stamp image pixmap and ensure RGB + Alpha channel
    stamp_pix = pymupdf.Pixmap(stamp_image_path)
    if stamp_pix.colorspace != pymupdf.csRGB:
        stamp_pix = pymupdf.Pixmap(pymupdf.csRGB, stamp_pix)
    if not stamp_pix.alpha:
        stamp_pix = pymupdf.Pixmap(stamp_pix, 1)

    # Apply opacity scaling to alpha channel if < 1.0
    opacity = max(0.0, min(1.0, float(opacity)))
    if opacity < 1.0:
        total_pixels = stamp_pix.width * stamp_pix.height
        samples = stamp_pix.samples
        step = stamp_pix.n  # 4 for RGBA
        alpha_bytes = bytearray(total_pixels)
        for i in range(total_pixels):
            orig_a = samples[i * step + (step - 1)]
            alpha_bytes[i] = int(orig_a * opacity)
        stamp_pix.set_alpha(bytes(alpha_bytes))

    # Insert image on top of vector page contents
    page.insert_image(
        target_rect,
        pixmap=stamp_pix,
        keep_proportion=True,
        overlay=True,
    )

    # Clean save (handles in-place overwrite safely)
    output_abs = os.path.abspath(output_path)
    pdf_abs = os.path.abspath(pdf_path)

    if output_abs == pdf_abs:
        pdf_bytes = doc.tobytes(deflate=True)
        doc.close()
        with open(output_abs, "wb") as f:
            f.write(pdf_bytes)
    else:
        os.makedirs(os.path.dirname(output_abs) or ".", exist_ok=True)
        doc.save(output_abs, deflate=True)
        doc.close()

    return output_abs
