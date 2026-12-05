"""
Request and Response schemas for Tenant Setup and Authentication Status.
Strictly adheres to Hard Rule 1 (no defaults for business fields) and RFC 7807 error patterns.
"""

from datetime import date, datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class SetupRequest(BaseModel):
    """
    Setup Wizard input payload.
    All business fields are mandatory without defaults (Hard Rule 1).
    """

    legal_name: str = Field(..., min_length=2, max_length=200, description="Legal entity name")
    trade_name: Optional[str] = Field(None, max_length=200, description="Trade name / DBA")
    address_line1: str = Field(..., min_length=2, max_length=200, description="Address Line 1")
    address_line2: Optional[str] = Field(None, max_length=200, description="Address Line 2")
    city: str = Field(..., min_length=2, max_length=100, description="City / Town")
    state: str = Field(..., min_length=2, max_length=100, description="State / Province")
    pincode: str = Field(..., min_length=6, max_length=6, description="6-digit Indian PIN code")
    registration_type: str = Field(..., description="GST registration type: REGULAR, COMPOSITION, UNREGISTERED")
    gstin: Optional[str] = Field(None, description="15-character GSTIN (mandatory for REGULAR / COMPOSITION)")
    pan: str = Field(..., min_length=10, max_length=10, description="10-character PAN")
    financial_year_start: date = Field(..., description="Start of financial year (e.g. 2026-04-01)")
    books_start_date: date = Field(..., description="Start of accounting books")
    quotation_number_format: str = Field(..., min_length=4, max_length=40, description="Quotation pattern (renders <= 16 chars)")
    invoice_number_format: str = Field(..., min_length=4, max_length=40, description="Invoice pattern (renders <= 16 chars)")
    owner_name: str = Field(..., min_length=2, max_length=120, description="Signatory / Owner name")
    owner_designation: str = Field(..., min_length=2, max_length=100, description="Signatory designation")


class SetupResponse(BaseModel):
    """
    Response returned by idempotent POST /api/v1/setup.
    """

    setup_completed: bool
    tenant_id: UUID
    legal_name: str
    gstin: Optional[str]
    pan: str
    quotation_preview: str
    invoice_preview: str
    roles_mapped: List[str]
    setup_completed_at: datetime


class MeResponse(BaseModel):
    """
    Response returned by GET /api/v1/me.
    Gates frontend navigation to /setup when setup_required is true (Hard Rule 2).
    """

    user_id: UUID
    tenant_id: Optional[UUID] = None
    setup_required: bool
    role: Optional[str] = None
    email: Optional[str] = None
    tenant: Optional[Dict[str, Any]] = None


class NumberPreviewRequest(BaseModel):
    """
    Live number preview query.
    """

    format_pattern: str = Field(..., min_length=1, max_length=24)
    sequence: int = Field(default=1, ge=1)


class NumberPreviewResponse(BaseModel):
    """
    Live number preview result.
    """

    pattern: str
    preview: str
    is_valid: bool
    length: int
    error: Optional[str] = None


__all__ = [
    "SetupRequest",
    "SetupResponse",
    "MeResponse",
    "NumberPreviewRequest",
    "NumberPreviewResponse",
]
