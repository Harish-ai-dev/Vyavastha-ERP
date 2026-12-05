"""
Opt-In PDF Post-Processing, Versioned Vault Storage, Trust Signature & Audit Pipeline.
Shared ONLY for post-render trust/saving concerns (never dictates template layout).
"""

from __future__ import annotations

import io
import os
import secrets
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
import pymupdf
from nomo.db import Session, select
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import SimpleDocTemplate

from core.config import settings
from core.security import Principal
from core.storage import get_dedicated_temp_file
from core.vault import StoredFileReceipt, UniversalDocumentVaultDispatcher
from models.trust import DocumentSignature
from modules.documents.models import DocumentAttachment, DocumentPrintLog
from modules.documents.rbac import canonical_policy_role
from print_engine.esign.qr import compute_pdf_sha256, generate_verification_qr
from print_engine.esign.seal import apply_seal_overlay
from print_engine.estamp.generator import create_estamp_cover


@dataclass(frozen=True)
class FinalizedPrintArtifact:
    pdf_bytes: bytes
    sha256: str
    verification_token: str
    vault_receipt: StoredFileReceipt
    attachment: DocumentAttachment
    version: int
    api_version: str


def apply_status_watermark(pdf_bytes: bytes, label: str) -> bytes:
    """Applies a subtle diagonal translucent watermark (e.g. DRAFT / CANCELLED) across pages."""
    clean_label = str(label or "").strip().upper()
    if not clean_label:
        return pdf_bytes

    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    try:
        for page in doc:
            rect = page.rect
            center_x = rect.width * 0.5
            center_y = rect.height * 0.52
            tw = pymupdf.TextWriter(rect)
            font = pymupdf.Font("helv")
            fontsize = max(24.0, min(64.0, rect.width * 0.11))
            text_len = font.text_length(clean_label, fontsize=fontsize)
            origin = pymupdf.Point(center_x - text_len * 0.5, center_y)
            tw.append(origin, clean_label, font=font, fontsize=fontsize)
            tw.write_text(
                page,
                color=(0.78, 0.22, 0.22),
                opacity=0.14,
                morph=(pymupdf.Point(center_x, center_y), pymupdf.Matrix(-35)),
            )
        return doc.tobytes(deflate=True)
    finally:
        doc.close()


def render_estamp_cover_bytes(estamp_data: Dict[str, Any]) -> bytes:
    """Renders standalone Government e-Stamp certificate sheet bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=48,
        bottomMargin=42,
    )
    story = create_estamp_cover(estamp_data)
    doc.build(story)
    return buf.getvalue()


def prepend_estamp_cover(pdf_bytes: bytes, estamp_data: Dict[str, Any]) -> bytes:
    """Prepends e-Stamp certificate page onto existing PDF bytes cleanly."""
    cover_bytes = render_estamp_cover_bytes(estamp_data)
    cover_doc = pymupdf.open(stream=cover_bytes, filetype="pdf")
    main_doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    merged = pymupdf.open()
    try:
        merged.insert_pdf(cover_doc)
        merged.insert_pdf(main_doc)
        return merged.tobytes(deflate=True)
    finally:
        merged.close()
        cover_doc.close()
        main_doc.close()


def stamp_verification_qr_badge(
    pdf_bytes: bytes,
    verify_url: str,
    paper_size: str = "A4",
    doc_ref: str = "",
) -> bytes:
    """
    Stamps a compact vector Verification QR badge in the bottom-left corner of the last page.
    Automatically skips narrow thermal paper unless handled inline by thermal template.
    """
    if str(paper_size or "").upper() in ("80MM", "THERMAL", "58MM"):
        return pdf_bytes

    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    try:
        if len(doc) == 0:
            return pdf_bytes
        page = doc[-1]
        pw, ph = page.rect.width, page.rect.height

        overlay_buf = io.BytesIO()
        c = rl_canvas.Canvas(overlay_buf, pagesize=(pw, ph))
        qr_size = 42.0 if pw >= 500 else 34.0
        qr_drawing = generate_verification_qr(token=verify_url.rsplit("/", 1)[-1], base_url=verify_url.rsplit("/verify/", 1)[0], size=qr_size)
        x_pos = 16.0
        y_pos = 16.0
        qr_drawing.drawOn(c, x_pos, y_pos)
        c.setFont("Helvetica-Bold", 6.2)
        c.setFillColorRGB(0.22, 0.27, 0.35)
        c.drawString(x_pos + qr_size + 5.0, y_pos + qr_size - 10.0, "VERIFIED DIGITAL RECORD")
        c.setFont("Helvetica", 5.8)
        c.setFillColorRGB(0.4, 0.45, 0.53)
        c.drawString(x_pos + qr_size + 5.0, y_pos + qr_size - 19.0, "Scan QR to verify authenticity")
        if doc_ref:
            c.drawString(x_pos + qr_size + 5.0, y_pos + qr_size - 28.0, f"Ref: {doc_ref[:28]}")
        c.save()

        overlay_doc = pymupdf.open(stream=overlay_buf.getvalue(), filetype="pdf")
        try:
            page.show_pdf_page(page.rect, overlay_doc, 0, overlay=True)
        finally:
            overlay_doc.close()

        return doc.tobytes(deflate=True)
    finally:
        doc.close()


def apply_company_seal_bytes(
    pdf_bytes: bytes,
    stamp_image_path: str,
    opacity: float = 0.85,
    page_num: int = -1,
) -> bytes:
    """Applies transparent Company Seal overlay safely using isolated temp files."""
    if not stamp_image_path or not os.path.exists(stamp_image_path):
        return pdf_bytes

    in_tmp = get_dedicated_temp_file(prefix="seal_in_", suffix=".pdf")
    out_tmp = get_dedicated_temp_file(prefix="seal_out_", suffix=".pdf")
    try:
        in_tmp.write_bytes(pdf_bytes)
        apply_seal_overlay(
            pdf_path=str(in_tmp),
            output_path=str(out_tmp),
            stamp_image_path=stamp_image_path,
            page_num=page_num,
            opacity=opacity,
        )
        return out_tmp.read_bytes()
    finally:
        for p in (in_tmp, out_tmp):
            if p.exists():
                try:
                    p.unlink()
                except Exception:
                    pass


def merge_pdf_bytes_list(pdf_chunks: List[bytes]) -> bytes:
    """Merges multiple rendered PDF copy chunks (e.g. ORIGINAL + DUPLICATE + TRIPLICATE) into one PDF."""
    if not pdf_chunks:
        raise ValueError("No PDF chunks provided to merge")
    if len(pdf_chunks) == 1:
        return pdf_chunks[0]

    merged = pymupdf.open()
    opened_docs = []
    try:
        for chunk in pdf_chunks:
            sub = pymupdf.open(stream=chunk, filetype="pdf")
            opened_docs.append(sub)
            merged.insert_pdf(sub)
        return merged.tobytes(deflate=True)
    finally:
        for d in opened_docs:
            d.close()
        merged.close()


def get_or_create_signature_record(
    session: Session,
    tenant_id: UUID,
    document_type: str,
    document_id: UUID,
    signer_name: str,
    signer_designation: str,
) -> DocumentSignature:
    stmt = select(DocumentSignature).where(
        DocumentSignature.tenant_id == tenant_id,
        DocumentSignature.document_type == document_type.upper(),
        DocumentSignature.document_id == document_id,
    )
    existing = session.exec(stmt).first()
    if existing:
        existing.signer_name = signer_name or existing.signer_name
        existing.signer_designation = signer_designation or existing.signer_designation
        return existing

    token = secrets.token_hex(32)
    sig = DocumentSignature(
        id=uuid4(),
        tenant_id=tenant_id,
        document_type=document_type.upper(),
        document_id=document_id,
        signer_name=signer_name or "Authorized Signatory",
        signer_designation=signer_designation or "Director",
        sha256_hash="pending",
        verification_token=token,
        signed_at=datetime.now(timezone.utc),
    )
    session.add(sig)
    session.flush()
    return sig


def finalize_and_store_document(
    session: Session,
    *,
    principal: Principal,
    entity_type: str,
    entity_id: UUID,
    document_number: str,
    company_name: str,
    party_or_subject: str,
    template_id: str,
    paper_size: str,
    copy_type: Optional[str],
    raw_pdf_bytes: bytes,
    document_status: str = "POSTED",
    signer_name: str = "Authorized Signatory",
    signer_designation: str = "Director",
    include_watermark: bool = False,
    watermark_text: Optional[str] = None,
    include_qr: bool = True,
    apply_seal: bool = False,
    stamp_image_path: Optional[str] = None,
    stamp_opacity: float = 0.85,
    include_estamp: bool = False,
    estamp_data: Optional[Dict[str, Any]] = None,
    client_ip: Optional[str] = None,
    api_version: str = "v1",
) -> FinalizedPrintArtifact:
    """
    Executes post-render Trust overlays, Versioned Common Vault Saving, DocumentAttachment update,
    DocumentSignature update, and immutable DocumentPrintLog audit entry.
    """
    sig_record = get_or_create_signature_record(
        session=session,
        tenant_id=principal.tenant_id,
        document_type=entity_type,
        document_id=entity_id,
        signer_name=signer_name,
        signer_designation=signer_designation,
    )
    token = sig_record.verification_token
    public_base = settings.PUBLIC_BASE_URL.rstrip("/")
    verify_url = f"{public_base}/verify/{token}"

    working_bytes = raw_pdf_bytes

    if include_watermark:
        label = watermark_text or document_status or "DRAFT"
        working_bytes = apply_status_watermark(working_bytes, label)

    if include_estamp and estamp_data:
        working_bytes = prepend_estamp_cover(working_bytes, estamp_data)

    if include_qr:
        working_bytes = stamp_verification_qr_badge(
            working_bytes,
            verify_url=verify_url,
            paper_size=paper_size,
            doc_ref=document_number,
        )

    seal_actually_applied = False
    if apply_seal and stamp_image_path and os.path.exists(stamp_image_path):
        working_bytes = apply_company_seal_bytes(
            working_bytes,
            stamp_image_path=stamp_image_path,
            opacity=stamp_opacity,
            page_num=-1,
        )
        seal_actually_applied = True

    final_sha256 = compute_pdf_sha256(working_bytes)

    # Determine next monotonically increasing version for this entity
    prev_stmt = select(DocumentAttachment).where(
        DocumentAttachment.tenant_id == principal.tenant_id,
        DocumentAttachment.entity_type == entity_type.upper(),
        DocumentAttachment.entity_id == entity_id,
    )
    existing_attachments = list(session.exec(prev_stmt).all())
    next_version = max((int(a.version or 1) for a in existing_attachments), default=0) + 1

    # Clean canonical Vault filename WITHOUT template suffix clutter
    vault_path = UniversalDocumentVaultDispatcher.resolve_document_path(
        company_name=company_name,
        doc_type=entity_type,
        client_name=party_or_subject,
        ref_or_inv_no=document_number,
        extension="pdf",
        create_dir=True,
        tenant_id=principal.tenant_id,
    )
    receipt = UniversalDocumentVaultDispatcher.store_file(
        vault_path,
        working_bytes,
        overwrite=True,
        archive_previous=True,
        version=next_version,
    )

    for prev in existing_attachments:
        if prev.is_latest:
            prev.is_latest = False
            session.add(prev)

    user_role = canonical_policy_role(principal.role)
    attachment = DocumentAttachment(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        entity_type=entity_type.upper(),
        entity_id=entity_id,
        field_key=entity_type.upper(),
        version=next_version,
        template_id=template_id,
        paper_size=paper_size.upper(),
        copy_type=copy_type.upper() if copy_type else None,
        api_version=api_version,
        file_name=receipt.filename,
        file_url=receipt.relative_path,
        archive_path=str(receipt.version_archive_path) if receipt.version_archive_path else None,
        file_size=receipt.byte_size,
        mime_type="application/pdf",
        sha256_hash=final_sha256,
        verification_token=token,
        uploaded_by=principal.user_id,
        generated_by_role=user_role,
        generated_by_email=principal.email,
        is_latest=True,
    )
    session.add(attachment)

    sig_record.sha256_hash = final_sha256
    sig_record.signed_at = datetime.now(timezone.utc)
    session.add(sig_record)

    audit_log = DocumentPrintLog(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        entity_type=entity_type.upper(),
        entity_id=entity_id,
        document_number=document_number,
        version=next_version,
        template_id=template_id,
        paper_size=paper_size.upper(),
        copy_type=copy_type.upper() if copy_type else None,
        api_version=api_version,
        action="PDF_GENERATED",
        user_id=principal.user_id,
        user_email=principal.email,
        user_role=user_role,
        sha256_hash=final_sha256,
        vault_path=receipt.relative_path,
        verification_token=token,
        seal_applied=seal_actually_applied,
        estamp_applied=bool(include_estamp and estamp_data),
        client_ip=client_ip,
    )
    session.add(audit_log)
    session.flush()

    return FinalizedPrintArtifact(
        pdf_bytes=working_bytes,
        sha256=final_sha256,
        verification_token=token,
        vault_receipt=receipt,
        attachment=attachment,
        version=next_version,
        api_version=api_version,
    )


__all__ = [
    "FinalizedPrintArtifact",
    "apply_status_watermark",
    "prepend_estamp_cover",
    "stamp_verification_qr_badge",
    "apply_company_seal_bytes",
    "merge_pdf_bytes_list",
    "get_or_create_signature_record",
    "finalize_and_store_document",
]
