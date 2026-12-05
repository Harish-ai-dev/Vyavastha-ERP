"""
Sales Domain Models — Orders, Invoices, Delivery Challans, and Credit Notes.
Strictly adheres to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal in Python, NUMERIC in Postgres),
and Indian Statutory GST Rule 46 compliance.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class SalesOrder(TenantBaseModel, table=True):
    """
    Sales Order (SO) Commercial Agreement.
    """

    __tablename__ = "sales_order"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    quotation_id: Optional[UUID] = Field(default=None, index=True)
    party_id: UUID = Field(index=True, nullable=False)
    order_number: str = Field(index=True, nullable=False, max_length=24)
    order_date: date = Field(nullable=False)
    expected_delivery_date: Optional[date] = Field(default=None)
    customer_po_number: Optional[str] = Field(default=None, max_length=64)
    customer_po_date: Optional[date] = Field(default=None)
    place_of_supply: str = Field(nullable=False, max_length=64)
    subtotal: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    total_discount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    cess_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    round_off: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(6, 2), nullable=False, default=0.0),
    )
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    advance_paid: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="CONFIRMED", nullable=False, max_length=20)
    delivery_status: str = Field(default="NOT_DELIVERED", nullable=False, max_length=20)
    billing_status: str = Field(default="NOT_BILLED", nullable=False, max_length=20)
    payment_terms: Optional[str] = Field(default=None)
    notes: Optional[str] = Field(default=None)
    terms_and_conditions: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class SalesOrderItem(TenantBaseModel, table=True):
    """
    Line items under a Sales Order.
    """

    __tablename__ = "sales_order_item"

    sales_order_id: UUID = Field(index=True, nullable=False)
    item_id: Optional[UUID] = Field(default=None, index=True)
    description: str = Field(nullable=False)
    hsn_sac: str = Field(nullable=False, max_length=16)
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    delivered_quantity: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    billed_quantity: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    unit: str = Field(default="NOS", nullable=False, max_length=16)
    unit_price: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    discount_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    gst_rate: Decimal = Field(
        sa_column=Column(Numeric(5, 2), nullable=False),
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    line_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )


class SalesInvoice(TenantBaseModel, table=True):
    """
    Statutory Tax Invoice Header under Section 31 of CGST Act and Rule 46.
    """

    __tablename__ = "sales_invoice"

    invoice_number: str = Field(
        index=True,
        nullable=False,
        max_length=16,
        description="Sequential invoice reference number (GST Rule 46: maximum 16 chars)",
    )
    invoice_date: date = Field(nullable=False, description="Invoice issuance date")
    due_date: date = Field(nullable=False, description="Payment maturity due date")
    party_id: UUID = Field(index=True, nullable=False, description="Recipient Customer Party UUID")
    place_of_supply: str = Field(nullable=False, description="Place of Supply State name / code")
    quotation_id: Optional[UUID] = Field(
        default=None,
        index=True,
        description="Originating quotation UUID if converted from estimate",
    )
    subtotal: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Pre-tax gross amount before line discounts in INR",
    )
    total_discount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Total discount granted in INR",
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Statutory net taxable base in INR",
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Central GST amount in INR",
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="State GST amount in INR",
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Integrated GST amount in INR",
    )
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Total invoice payable value in INR",
    )
    status: str = Field(
        default="POSTED",
        index=True,
        nullable=False,
        description="'POSTED' | 'PAID' | 'CANCELLED'",
    )
    payment_status: str = Field(
        default="UNPAID",
        index=True,
        nullable=False,
        description="'UNPAID' | 'PARTIAL' | 'PAID'",
    )
    amount_residual: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Remaining unpaid amount in INR (Odoo payment reconciliation pattern)",
    )
    irn: Optional[str] = Field(default=None, max_length=64, description="Govt E-Invoice IRN Hash")
    ack_no: Optional[str] = Field(default=None, max_length=32, description="E-Invoice Portal Ack Number")
    ack_date: Optional[datetime] = Field(default=None, description="E-Invoice Generation Timestamp")
    signed_invoice_qr: Optional[str] = Field(default=None, description="Signed QR Code string for print rendering")
    eway_bill_no: Optional[str] = Field(default=None, max_length=16, description="E-Way Bill Number")
    eway_bill_date: Optional[datetime] = Field(default=None, description="E-Way Bill Generation Timestamp")
    is_reverse_charge: bool = Field(default=False, nullable=False)
    is_export: bool = Field(default=False, nullable=False)
    billing_address: Optional[str] = Field(default=None)
    shipping_address: Optional[str] = Field(default=None)
    round_off: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(6, 2), nullable=False, default=0.0),
    )
    notes: Optional[str] = Field(default=None, description="Invoice remarks / terms")


class SalesInvoiceItem(TenantBaseModel, table=True):
    """
    Tax Invoice line item.
    """

    __tablename__ = "sales_invoice_item"

    invoice_id: UUID = Field(index=True, nullable=False, description="Parent SalesInvoice UUID")
    item_id: Optional[UUID] = Field(default=None, index=True, description="Linked Item UUID")
    description: str = Field(nullable=False, description="Goods or Services description")
    hsn_sac: str = Field(nullable=False, description="Statutory HSN/SAC classification code")
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
        description="Physical quantity supplied",
    )
    unit: str = Field(default="NOS", nullable=False, description="Unit of measurement")
    unit_price: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Unit price per item in INR",
    )
    discount_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Line discount in INR",
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Taxable base value in INR",
    )
    gst_rate: Decimal = Field(
        sa_column=Column(Numeric(5, 2), nullable=False),
        description="GST slab percentage",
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
    line_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Line total inclusive of GST in INR",
    )


class DeliveryNote(TenantBaseModel, table=True):
    """
    Delivery Challan / Dispatch Note for physical consignment movement.
    """

    __tablename__ = "delivery_note"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    sales_order_id: Optional[UUID] = Field(default=None, index=True)
    party_id: UUID = Field(index=True, nullable=False)
    challan_number: str = Field(index=True, nullable=False, max_length=24)
    challan_date: date = Field(nullable=False)
    transporter_name: Optional[str] = Field(default=None, max_length=128)
    vehicle_number: Optional[str] = Field(default=None, max_length=32)
    lr_rr_number: Optional[str] = Field(default=None, max_length=64)
    lr_rr_date: Optional[date] = Field(default=None)
    eway_bill_number: Optional[str] = Field(default=None, max_length=16)
    dispatch_from: Optional[str] = Field(default=None)
    ship_to: Optional[str] = Field(default=None)
    total_packages: int = Field(default=1, nullable=False)
    total_weight: Optional[Decimal] = Field(
        default=None,
        sa_column=Column(Numeric(10, 3)),
    )
    status: str = Field(default="DISPATCHED", nullable=False, max_length=20)
    notes: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class DeliveryNoteItem(TenantBaseModel, table=True):
    """
    Line item dispatched under a Delivery Note.
    """

    __tablename__ = "delivery_note_item"

    delivery_note_id: UUID = Field(index=True, nullable=False)
    sales_order_item_id: Optional[UUID] = Field(default=None)
    item_id: UUID = Field(index=True, nullable=False)
    warehouse_id: Optional[UUID] = Field(default=None)
    batch_number: Optional[str] = Field(default=None, max_length=64)
    serial_number: Optional[str] = Field(default=None, max_length=64)
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    unit: str = Field(default="NOS", nullable=False, max_length=16)


class CreditNote(TenantBaseModel, table=True):
    """
    Statutory Credit Note issued under Section 34 of CGST Act.
    """

    __tablename__ = "credit_note"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    invoice_id: Optional[UUID] = Field(default=None, index=True)
    party_id: UUID = Field(index=True, nullable=False)
    note_number: str = Field(index=True, nullable=False, max_length=24)
    note_date: date = Field(nullable=False)
    reason: str = Field(default="SALES_RETURN", nullable=False, max_length=32)
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    cess_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    status: str = Field(default="POSTED", nullable=False, max_length=20)
    notes: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class CreditNoteItem(TenantBaseModel, table=True):
    """
    Line items credited under a Credit Note.
    """

    __tablename__ = "credit_note_item"

    credit_note_id: UUID = Field(index=True, nullable=False)
    item_id: Optional[UUID] = Field(default=None)
    description: str = Field(nullable=False)
    hsn_sac: str = Field(nullable=False, max_length=16)
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    unit: str = Field(default="NOS", nullable=False, max_length=16)
    unit_price: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    gst_rate: Decimal = Field(
        sa_column=Column(Numeric(5, 2), nullable=False),
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    line_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )


__all__ = [
    "SalesOrder",
    "SalesOrderItem",
    "SalesInvoice",
    "SalesInvoiceItem",
    "DeliveryNote",
    "DeliveryNoteItem",
    "CreditNote",
    "CreditNoteItem",
]
