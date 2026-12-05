"""
Tenders and GeM (Government e-Marketplace) Domain Models.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class Tender(TenantBaseModel, table=True):
    """
    Public or Corporate Tender / GeM Bid Master.
    """

    __tablename__ = "tender"

    tender_ref_no: str = Field(index=True, nullable=False, max_length=64)
    title: str = Field(nullable=False, max_length=255)
    organization_name: str = Field(nullable=False, max_length=128)
    department: Optional[str] = Field(default=None, max_length=128)
    tender_type: str = Field(default="OPEN", max_length=32)
    category: str = Field(default="GOODS", max_length=32)
    tender_fee: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    emd_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    emd_exemption: bool = Field(default=False, nullable=False)
    bid_submission_start: Optional[datetime] = Field(default=None)
    bid_submission_end: Optional[datetime] = Field(default=None)
    opening_date: Optional[datetime] = Field(default=None)
    tender_value: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="DRAFT", max_length=24)
    gem_bid_id: Optional[str] = Field(default=None, max_length=64)
    tender_url: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class TenderDocument(TenantBaseModel, table=True):
    """
    Compliance documents, technical specifications, and annexures for a tender bid.
    """

    __tablename__ = "tender_document"

    tender_id: UUID = Field(index=True, nullable=False)
    document_type: str = Field(nullable=False, max_length=64)
    title: str = Field(nullable=False, max_length=128)
    file_url: str = Field(nullable=False)
    file_size: int = Field(default=0)
    is_mandatory: bool = Field(default=True, nullable=False)
    status: str = Field(default="ATTACHED", max_length=20)


__all__ = ["Tender", "TenderDocument"]
