"""
Database Trust Models for Vyavastha / Nomo ERP.
Includes Company Stamp, Document Digital Signatures, E-Stamping, and Digital Certificates.
Inherits from core.base.model.TenantBaseModel for strict multi-tenant boundary compliance.
Strict /ponytail discipline: clean, minimal, standard library first, zero bloat.
"""

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID, uuid4
from nomo.db import Field
from core.base.model import TenantBaseModel


class CompanyStamp(TenantBaseModel, table=True):
    """
    Official digital company stamp overlay configuration for document certification.
    """

    __tablename__ = "company_stamp"

    name: str = Field(description="Display name for stamp, e.g. 'Official Branch Stamp'")
    image_storage_path: str = Field(description="Local filesystem or storage path to PNG/SVG")
    width_mm: float = Field(default=40.0, description="Stamp width in millimeters")
    height_mm: float = Field(default=40.0, description="Stamp height in millimeters")
    opacity: float = Field(default=0.85, description="Opacity level (0.0 - 1.0)")
    is_active: bool = Field(default=True, index=True)


class DocumentSignature(TenantBaseModel, table=True):
    """
    Cryptographic verification record and audit seal for signed ERP documents.
    """

    __tablename__ = "document_signature"

    document_type: str = Field(
        index=True,
        description="Type of signed document: 'QUOTATION' | 'SALES_INVOICE'",
    )
    document_id: UUID = Field(
        index=True,
        description="Reference ID of the target document",
    )
    signer_name: str = Field(description="Name of authorized signatory")
    signer_designation: str = Field(description="Designation of signatory")
    sha256_hash: str = Field(
        max_length=64,
        index=True,
        description="SHA-256 digest of certified PDF payload",
    )
    verification_token: str = Field(
        max_length=64,
        unique=True,
        index=True,
        description="Unique verification token for external QR/URL verification",
    )
    signed_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Timestamp when document was signed",
    )


class DocumentEStamp(TenantBaseModel, table=True):
    """
    Indian Statutory E-Stamp Certificate integration record.
    """

    __tablename__ = "document_estamp"

    document_id: UUID = Field(
        index=True,
        description="Target document reference ID",
    )
    certificate_number: str = Field(
        index=True,
        description="Government e-stamp certificate number (e.g. IN-DL1234567890)",
    )
    issued_date: str = Field(description="Certificate issuance date string")
    state: str = Field(description="State/UT of jurisdiction (e.g. 'Karnataka', 'Delhi')")
    first_party: str = Field(description="First party legal entity name")
    second_party: str = Field(description="Second party legal entity name")
    stamp_amount_inr: float = Field(
        default=0.0,
        description="Stamp duty amount in INR",
    )
    e_stamp_pdf_path: str = Field(description="Storage path to e-stamp certificate PDF")


class DigitalCertificate(TenantBaseModel, table=True):
    """
    Digital signature certificate metadata (PFX / DSC tokens) for automated signing.
    """

    __tablename__ = "digital_certificate"

    cert_type: str = Field(
        index=True,
        description="Certificate container type: 'PFX' | 'DSC'",
    )
    serial_number: str = Field(
        index=True,
        description="Certificate serial number",
    )
    valid_from: datetime = Field(description="Certificate validity start date")
    valid_to: datetime = Field(description="Certificate expiry date")
    is_active: bool = Field(default=True, index=True)


__all__ = [
    "CompanyStamp",
    "DocumentSignature",
    "DocumentEStamp",
    "DigitalCertificate",
]
