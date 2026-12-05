"""
Quotation Domain Models — Quotation Header and BOQ Line Items.
Strictly adheres to Hard Rule 9 (Decimal / NUMERIC) and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class Quotation(TenantBaseModel, table=True):
    """
    Sales Quotation Header.
    """

    __tablename__ = "quotation"

    quotation_number: str = Field(
        index=True,
        nullable=False,
        max_length=16,
        description="Sequential reference identifier (GST Rule 46: max 16 chars)",
    )
    quotation_date: date = Field(nullable=False, description="Issuance date")
    valid_until: date = Field(nullable=False, description="Quotation validity expiry date")
    party_id: UUID = Field(index=True, nullable=False, description="Recipient Party UUID")
    place_of_supply: str = Field(nullable=False, description="Place of Supply state name / code")
    subtotal: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Gross amount before discounts and taxes",
    )
    total_discount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Total item and document discount in INR",
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Net taxable value in INR",
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Central GST in INR",
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="State GST in INR",
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Integrated GST in INR",
    )
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Grand total payable in INR",
    )
    status: str = Field(
        default="DRAFT",
        index=True,
        nullable=False,
        description="'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'CONVERTED'",
    )
    notes: Optional[str] = Field(default=None, description="Terms and conditions / remarks")


class QuotationItem(TenantBaseModel, table=True):
    """
    Quotation Line Item / Bill of Quantities (BOQ).
    """

    __tablename__ = "quotation_item"

    quotation_id: UUID = Field(index=True, nullable=False, description="Parent Quotation UUID")
    item_id: Optional[UUID] = Field(default=None, index=True, description="Linked Item UUID")
    description: str = Field(nullable=False, description="Line item description / name")
    hsn_sac: str = Field(nullable=False, description="Statutory HSN/SAC code")
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
        description="Quantity ordered",
    )
    unit: str = Field(default="NOS", nullable=False, description="Unit of measurement")
    unit_price: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Unit selling rate in INR",
    )
    discount_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Line discount in INR",
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Line taxable base in INR",
    )
    gst_rate: Decimal = Field(
        sa_column=Column(Numeric(5, 2), nullable=False),
        description="Statutory GST slab rate percentage",
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Line CGST in INR",
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Line SGST in INR",
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Line IGST in INR",
    )
    line_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Line total inclusive of statutory taxes in INR",
    )


__all__ = ["Quotation", "QuotationItem"]
