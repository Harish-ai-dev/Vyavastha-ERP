"""
CRM Domain Models — Leads and Pipeline Opportunities.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class CRMLead(TenantBaseModel, table=True):
    """
    Sales Inquiry / Marketing Lead.
    """

    __tablename__ = "crm_lead"

    assigned_to_user_id: Optional[UUID] = Field(default=None)
    converted_party_id: Optional[UUID] = Field(default=None)
    lead_code: str = Field(index=True, nullable=False, max_length=24)
    name: str = Field(nullable=False, max_length=128)
    company_name: Optional[str] = Field(default=None, max_length=128)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=20)
    source: str = Field(default="WEBSITE", max_length=32)
    status: str = Field(default="NEW", max_length=24)
    notes: Optional[str] = Field(default=None)


class CRMOpportunity(TenantBaseModel, table=True):
    """
    Qualified Deal Opportunity in Sales Pipeline.
    """

    __tablename__ = "crm_opportunity"

    lead_id: Optional[UUID] = Field(default=None)
    party_id: Optional[UUID] = Field(default=None)
    assigned_to_user_id: Optional[UUID] = Field(default=None)
    title: str = Field(nullable=False, max_length=128)
    stage: str = Field(
        default="PROSPECTING",
        max_length=32,
        description="'PROSPECTING' | 'QUALIFICATION' | 'PROPOSAL' | 'NEGOTIATION' | 'CLOSED_WON' | 'CLOSED_LOST'",
    )
    expected_value: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    probability_percent: Decimal = Field(
        default=Decimal("10.00"),
        sa_column=Column(Numeric(5, 2), nullable=False, default=10.0),
    )
    close_date: Optional[date] = Field(default=None)
    notes: Optional[str] = Field(default=None)


__all__ = ["CRMLead", "CRMOpportunity"]
