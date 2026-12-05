"""
Party Domain Models — Customers and Vendors.
Inherits from core.base.model.TenantBaseModel adhering to Hard Rule 10 and forced RLS (Hard Rule 8).
"""

from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class Party(TenantBaseModel, table=True):
    """
    Customer / Vendor Master Record.
    """

    __tablename__ = "party"

    party_type: str = Field(
        index=True,
        nullable=False,
        description="Party classification: 'CUSTOMER' | 'VENDOR'",
    )
    legal_name: str = Field(
        index=True,
        nullable=False,
        description="Legal Registered Business or Person Name",
    )
    trade_name: Optional[str] = Field(
        default=None,
        description="Trade / Brand / DBA Name",
    )
    gstin: Optional[str] = Field(
        default=None,
        index=True,
        max_length=15,
        description="15-character statutory GST identification number",
    )
    pan: Optional[str] = Field(
        default=None,
        index=True,
        max_length=10,
        description="10-character Permanent Account Number",
    )
    email: Optional[str] = Field(default=None, description="Contact email address")
    phone: Optional[str] = Field(default=None, description="Contact phone number")
    address_line1: str = Field(nullable=False, description="Premises / Street address")
    address_line2: Optional[str] = Field(default=None, description="Locality / Area")
    city: str = Field(nullable=False, description="City / Town")
    state: str = Field(nullable=False, description="State / Union Territory Name")
    state_code: str = Field(
        nullable=False,
        max_length=2,
        description="2-digit Indian State code (e.g. 27 for Maharashtra)",
    )
    pincode: str = Field(nullable=False, max_length=6, description="6-digit PIN code")
    
    # Extended Contact Details
    contact_person: Optional[str] = Field(default=None, max_length=128)
    mobile: Optional[str] = Field(default=None, max_length=20)
    website: Optional[str] = Field(default=None, max_length=255)

    # Shipping Address (Distinct from Legal/Billing Address)
    shipping_address_line1: Optional[str] = Field(default=None)
    shipping_address_line2: Optional[str] = Field(default=None)
    shipping_city: Optional[str] = Field(default=None, max_length=64)
    shipping_state: Optional[str] = Field(default=None, max_length=64)
    shipping_state_code: Optional[str] = Field(default=None, max_length=2)
    shipping_pincode: Optional[str] = Field(default=None, max_length=6)
    shipping_country: str = Field(default="India", max_length=64)

    # GST Treatment & MSME
    gst_treatment: str = Field(default="REGULAR", max_length=32)
    msme_type: str = Field(default="NONE", max_length=16)

    # Financial Balances
    opening_balance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    current_balance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    dr_cr: str = Field(default="DR", max_length=2)

    # Statutory Withholding & Tax TCS
    tds_applicable: bool = Field(default=False, nullable=False)
    tds_section: Optional[str] = Field(default=None, max_length=16)
    tcs_applicable: bool = Field(default=False, nullable=False)

    # Banking Info
    bank_name: Optional[str] = Field(default=None, max_length=128)
    bank_acc_no: Optional[str] = Field(default=None, max_length=34)
    bank_ifsc: Optional[str] = Field(default=None, max_length=11)
    bank_branch: Optional[str] = Field(default=None, max_length=128)
    upi_id: Optional[str] = Field(default=None, max_length=64)
    notes: Optional[str] = Field(default=None)

    # Commercial Credit Control
    credit_limit: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Maximum outstanding credit allowed in INR (0 = unlimited)",
    )
    credit_days: int = Field(
        default=30,
        nullable=False,
        description="Statutory/contractual credit term in days",
    )
    
    is_active: bool = Field(default=True, nullable=False)


__all__ = ["Party"]
