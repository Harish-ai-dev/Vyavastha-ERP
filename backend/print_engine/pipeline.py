"""
Document Print & Trust Pipeline adhering to Hard Rules 12 and 13.
Rule 12: Rendered on click, cached by document hash, at most 2 concurrent renders.
Rule 13: Order is: render -> QR -> seal -> signature. SHA-256 of final bytes.
Public URL is PUBLIC_BASE_URL + /verify/{token}, never localhost.
Do not store PDFs; store hash and token and re-render on demand.
"""

from abc import ABC, abstractmethod
import io
import os
import secrets
import tempfile
import threading
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.config import settings
from models.trust import CompanyStamp, DocumentSignature
from print_engine.esign.qr import compute_pdf_sha256
from print_engine.esign.seal import apply_seal_overlay
from print_engine.renderer import render_document_pdf

# Hard Rule 12: At most 2 concurrent renders
_RENDER_SEMAPHORE = threading.Semaphore(2)

# In-memory document hash cache: {sha256_hash: bytes}
_PDF_HASH_CACHE: Dict[str, bytes] = {}


class DigitalSignatureProvider(ABC):
    """
    Interface for digital signature signing (exportable .pfx or hardware token).
    Maintains clean abstraction until user clarifies token medium.
    """

    @abstractmethod
    def sign_pdf(self, pdf_bytes: bytes, cert_id: Optional[UUID] = None) -> bytes:
        pass


class NoOpSignatureProvider(DigitalSignatureProvider):
    """Pass-through signature provider pending user hardware DSC specification."""

    def sign_pdf(self, pdf_bytes: bytes, cert_id: Optional[UUID] = None) -> bytes:
        return pdf_bytes


_signature_provider: DigitalSignatureProvider = NoOpSignatureProvider()


def set_signature_provider(provider: DigitalSignatureProvider) -> None:
    global _signature_provider
    _signature_provider = provider


class DocumentPrintPipeline:
    """
    Coordinates end-to-end document rendering, stamp application,
    verification token binding, and SHA-256 tamper-proof auditing.
    """

    def __init__(self, session: Session):
        self.session = session

    def get_or_create_signature_record(
        self,
        tenant_id: UUID,
        document_type: str,
        document_id: UUID,
        signer_name: str,
        signer_designation: str,
    ) -> DocumentSignature:
        """Retrieves existing signature record or prepares a fresh record with unique verification token."""
        stmt = select(DocumentSignature).where(
            DocumentSignature.tenant_id == tenant_id,
            DocumentSignature.document_type == document_type.upper(),
            DocumentSignature.document_id == document_id,
        )
        existing = self.session.exec(stmt).first()
        if existing:
            return existing

        token = secrets.token_hex(32)  # 64-character unguessable token
        sig = DocumentSignature(
            id=uuid4(),
            tenant_id=tenant_id,
            document_type=document_type.upper(),
            document_id=document_id,
            signer_name=signer_name,
            signer_designation=signer_designation,
            sha256_hash="pending",
            verification_token=token,
            signed_at=datetime.now(timezone.utc),
        )
        self.session.add(sig)
        self.session.flush()
        return sig

    def process_and_render_document(
        self,
        tenant_id: UUID,
        document_type: str,
        document_id: UUID,
        doc_data: Dict[str, Any],
        theme_name: str = "standard",
        include_estamp: bool = False,
        apply_stamp: bool = True,
    ) -> Tuple[bytes, str, str]:
        """
        Executes strict Hard Rule 13 order of operations:
        1. Resolve verification token & public QR URL.
        2. Render PDF with embedded vector verification QR code.
        3. Overlay official Company Stamp if configured.
        4. Apply cryptographic signature via interface.
        5. Compute SHA-256 digest of final bytes.
        6. Persist signature record & cache in-memory by hash.
        
        Returns: (pdf_bytes, sha256_hash, verification_token)
        """
        signer_name = doc_data.get("signer_name") or doc_data.get("issuer", {}).get("owner_name", "Authorized Signatory")
        signer_desig = doc_data.get("signer_designation") or doc_data.get("issuer", {}).get("owner_designation", "Director")

        sig_record = self.get_or_create_signature_record(
            tenant_id=tenant_id,
            document_type=document_type,
            document_id=document_id,
            signer_name=signer_name,
            signer_designation=signer_desig,
        )

        token = sig_record.verification_token
        # Hard Rule 13: QR URL is PUBLIC_BASE_URL + /verify/{token}, never localhost hardcoded
        public_base = settings.PUBLIC_BASE_URL.rstrip("/")
        verification_url = f"{public_base}/verify/{token}"

        # Hard Rule 12: At most 2 concurrent renders
        with _RENDER_SEMAPHORE:
            # Step 1 & 2: Render PDF with embedded QR
            raw_pdf = render_document_pdf(
                doc_data=doc_data,
                theme_name=theme_name,
                include_estamp=include_estamp,
                verification_token=token,
                verification_url=verification_url,
            )

            # Step 3: Overlay official Company Stamp if active
            final_bytes = raw_pdf
            if apply_stamp:
                stamp_stmt = select(CompanyStamp).where(
                    CompanyStamp.tenant_id == tenant_id,
                    CompanyStamp.is_active == True,
                )
                active_stamp = self.session.exec(stamp_stmt).first()
                if active_stamp and os.path.exists(active_stamp.image_storage_path):
                    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as in_f:
                        in_f.write(raw_pdf)
                        in_pdf_path = in_f.name
                    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as out_f:
                        out_pdf_path = out_f.name

                    try:
                        apply_seal_overlay(
                            pdf_path=in_pdf_path,
                            output_path=out_pdf_path,
                            stamp_image_path=active_stamp.image_storage_path,
                            opacity=active_stamp.opacity,
                        )
                        with open(out_pdf_path, "rb") as sealed_f:
                            final_bytes = sealed_f.read()
                    finally:
                        if os.path.exists(in_pdf_path):
                            os.remove(in_pdf_path)
                        if os.path.exists(out_pdf_path):
                            os.remove(out_pdf_path)

            # Step 4: Cryptographic signature
            final_bytes = _signature_provider.sign_pdf(final_bytes)

            # Step 5: Compute SHA-256 of final bytes
            sha256_hash = compute_pdf_sha256(final_bytes)

            # Step 6: Update database signature record
            sig_record.sha256_hash = sha256_hash
            sig_record.signed_at = datetime.now(timezone.utc)
            self.session.add(sig_record)
            self.session.flush()

            # Step 7: Cache by document hash
            _PDF_HASH_CACHE[sha256_hash] = final_bytes

            return final_bytes, sha256_hash, token


__all__ = [
    "DocumentPrintPipeline",
    "DigitalSignatureProvider",
    "NoOpSignatureProvider",
    "set_signature_provider",
]
