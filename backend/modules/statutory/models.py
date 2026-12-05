"""
Statutory, GST Return Filings, E-Way Bill, E-Invoice & TDS Domain Models.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class EWayBill(TenantBaseModel, table=True):
    """
    Indian Statutory E-Way Bill Record.
    """

    __tablename__ = "eway_bill"

    invoice_id: Optional[UUID] = Field(default=None)
    delivery_note_id: Optional[UUID] = Field(default=None)
    ewb_number: str = Field(index=True, nullable=False, max_length=16)
    ewb_date: datetime = Field(nullable=False)
    valid_upto: datetime = Field(nullable=False)
    doc_type: str = Field(default="INV", max_length=8)
    doc_number: str = Field(nullable=False, max_length=32)
    doc_date: date = Field(nullable=False)
    party_name: str = Field(nullable=False, max_length=128)
    party_gstin: Optional[str] = Field(default=None, max_length=15)
    from_pincode: str = Field(nullable=False, max_length=6)
    to_pincode: str = Field(nullable=False, max_length=6)
    distance_km: int = Field(default=0, nullable=False)
    transporter_id: Optional[str] = Field(default=None, max_length=15)
    transporter_name: Optional[str] = Field(default=None, max_length=128)
    transport_mode: str = Field(default="ROAD", max_length=16)
    vehicle_number: Optional[str] = Field(default=None, max_length=32)
    vehicle_type: str = Field(default="REGULAR", max_length=16)
    status: str = Field(default="ACTIVE", max_length=16)
    cancel_reason: Optional[str] = Field(default=None)


class EInvoiceRecord(TenantBaseModel, table=True):
    """
    Indian Statutory B2B E-Invoicing IRN (Invoice Reference Number) Record.
    """

    __tablename__ = "einvoice_record"

    invoice_id: UUID = Field(index=True, nullable=False)
    irn: str = Field(index=True, nullable=False, max_length=64)
    ack_no: str = Field(nullable=False, max_length=32)
    ack_date: datetime = Field(nullable=False)
    signed_invoice: str = Field(nullable=False)
    signed_qr_code: str = Field(nullable=False)
    status: str = Field(default="GENERATED", max_length=16)
    cancel_date: Optional[datetime] = Field(default=None)
    cancel_reason: Optional[str] = Field(default=None)
    error_message: Optional[str] = Field(default=None)


class GSTReturnFiling(TenantBaseModel, table=True):
    """
    Periodic GST Returns (GSTR-1, GSTR-3B, GSTR-9).
    """

    __tablename__ = "gst_return_filing"

    return_type: str = Field(nullable=False, max_length=16)
    financial_year: str = Field(nullable=False, max_length=9)
    tax_period: str = Field(nullable=False, max_length=8)
    status: str = Field(default="NOT_FILED", max_length=16)
    arn: Optional[str] = Field(default=None, max_length=32)
    filing_date: Optional[datetime] = Field(default=None)
    total_taxable_value: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_igst: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_cgst: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_sgst: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_cess: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )


class TDSEntry(TenantBaseModel, table=True):
    """
    TDS / TCS Statutory Compliance Entry.
    """

    __tablename__ = "tds_entry"

    voucher_id: Optional[UUID] = Field(default=None)
    party_id: Optional[UUID] = Field(default=None)
    pan_number: str = Field(nullable=False, max_length=10)
    section_code: str = Field(nullable=False, max_length=16)
    payment_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    tds_rate: Decimal = Field(
        sa_column=Column(Numeric(5, 2), nullable=False),
    )
    tds_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    challan_number: Optional[str] = Field(default=None, max_length=32)
    bsr_code: Optional[str] = Field(default=None, max_length=7)
    date_of_deposit: Optional[date] = Field(default=None)


__all__ = ["EWayBill", "EInvoiceRecord", "GSTReturnFiling", "TDSEntry"]
