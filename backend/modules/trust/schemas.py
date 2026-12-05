"""
Trust & Verification Schemas adhering to RFC 7807 and Document Audit requirements.
"""

from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field


class VerificationResponse(BaseModel):
    is_valid: bool = Field(True, description="Cryptographic validity status")
    verification_token: str
    document_type: str
    document_id: UUID
    document_number: str
    document_date: str
    grand_total: str
    issuer_name: str
    issuer_gstin: Optional[str] = None
    signer_name: str
    signer_designation: str
    signed_at: datetime
    sha256_hash: str
    verification_url: str


class CompanyStampCreate(BaseModel):
    name: str = Field(..., min_length=2)
    image_storage_path: str = Field(..., min_length=2)
    width_mm: float = Field(default=40.0, ge=10.0, le=100.0)
    height_mm: float = Field(default=40.0, ge=10.0, le=100.0)
    opacity: float = Field(default=0.85, ge=0.1, le=1.0)


class CompanyStampResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    name: str
    image_storage_path: str
    width_mm: float
    height_mm: float
    opacity: float
    is_active: bool
    created_at: datetime


__all__ = [
    "VerificationResponse",
    "CompanyStampCreate",
    "CompanyStampResponse",
]
