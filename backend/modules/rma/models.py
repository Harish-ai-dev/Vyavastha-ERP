"""
RMA (Return Merchandise Authorization) & Repairs Domain Models.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class RMACase(TenantBaseModel, table=True):
    """
    RMA Warranty Claim & Return Request Case.
    """

    __tablename__ = "rma_case"

    party_id: UUID = Field(index=True, nullable=False)
    invoice_id: Optional[UUID] = Field(default=None)
    rma_number: str = Field(index=True, nullable=False, max_length=24)
    request_date: date = Field(nullable=False)
    reason: str = Field(nullable=False)
    status: str = Field(default="REQUESTED", max_length=20)
    action_taken: str = Field(default="REPLACE", max_length=20)
    notes: Optional[str] = Field(default=None)


class RMAItem(TenantBaseModel, table=True):
    """
    Defective equipment / item line under an RMA Case.
    """

    __tablename__ = "rma_item"

    rma_id: UUID = Field(index=True, nullable=False)
    item_id: UUID = Field(index=True, nullable=False)
    quantity: Decimal = Field(
        default=Decimal("1.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=1.0),
    )
    serial_number: Optional[str] = Field(default=None, max_length=64)
    condition: Optional[str] = Field(default=None, max_length=64)
    remarks: Optional[str] = Field(default=None)


__all__ = ["RMACase", "RMAItem"]
