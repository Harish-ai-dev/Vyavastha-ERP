"""
Purchases Domain Models — RFQs, Purchase Orders, Goods Receipt (GRN), Bills & Debit Notes.
Strictly adheres to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal in Python, NUMERIC in Postgres),
and Indian Statutory GST compliance.
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class SupplierQuotation(TenantBaseModel, table=True):
    """
    Supplier Quotation / RFQ Rate Comparison.
    """

    __tablename__ = "supplier_quotation"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    party_id: UUID = Field(index=True, nullable=False)
    quote_number: str = Field(nullable=False, max_length=32)
    quote_date: date = Field(nullable=False)
    valid_until: Optional[date] = Field(default=None)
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
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    status: str = Field(default="RECEIVED", nullable=False, max_length=20)
    notes: Optional[str] = Field(default=None)


class PurchaseOrder(TenantBaseModel, table=True):
    """
    Formal Purchase Order (PO) issued to vendor.
    """

    __tablename__ = "purchase_order"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    supplier_quotation_id: Optional[UUID] = Field(default=None)
    party_id: UUID = Field(index=True, nullable=False)
    po_number: str = Field(index=True, nullable=False, max_length=24)
    po_date: date = Field(nullable=False)
    expected_delivery_date: Optional[date] = Field(default=None)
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
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    status: str = Field(default="ISSUED", nullable=False, max_length=20)
    payment_terms: Optional[str] = Field(default=None)
    notes: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class PurchaseOrderItem(TenantBaseModel, table=True):
    """
    Line items under a Purchase Order.
    """

    __tablename__ = "purchase_order_item"

    purchase_order_id: UUID = Field(index=True, nullable=False)
    item_id: Optional[UUID] = Field(default=None)
    description: str = Field(nullable=False)
    hsn_sac: str = Field(nullable=False, max_length=16)
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    received_quantity: Decimal = Field(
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


class GoodsReceiptNote(TenantBaseModel, table=True):
    """
    Goods Receipt Note (GRN / MRN) for inward goods gate-in and inspection.
    """

    __tablename__ = "goods_receipt_note"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    purchase_order_id: Optional[UUID] = Field(default=None)
    party_id: UUID = Field(index=True, nullable=False)
    grn_number: str = Field(index=True, nullable=False, max_length=24)
    grn_date: date = Field(nullable=False)
    supplier_challan_number: Optional[str] = Field(default=None, max_length=64)
    supplier_invoice_number: Optional[str] = Field(default=None, max_length=64)
    transporter_name: Optional[str] = Field(default=None, max_length=128)
    vehicle_number: Optional[str] = Field(default=None, max_length=32)
    warehouse_id: Optional[UUID] = Field(default=None)
    status: str = Field(default="ACCEPTED", nullable=False, max_length=20)
    inspection_status: str = Field(default="PASSED", nullable=False, max_length=20)
    notes: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class GoodsReceiptItem(TenantBaseModel, table=True):
    """
    Item received and inspected under a Goods Receipt Note.
    """

    __tablename__ = "goods_receipt_item"

    grn_id: UUID = Field(index=True, nullable=False)
    po_item_id: Optional[UUID] = Field(default=None)
    item_id: UUID = Field(index=True, nullable=False)
    warehouse_id: Optional[UUID] = Field(default=None)
    quantity_received: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    quantity_accepted: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    quantity_rejected: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    unit: str = Field(default="NOS", nullable=False, max_length=16)
    batch_number: Optional[str] = Field(default=None, max_length=64)
    serial_number: Optional[str] = Field(default=None, max_length=64)
    rejection_reason: Optional[str] = Field(default=None)


class PurchaseBill(TenantBaseModel, table=True):
    """
    Inward Purchase Bill / Tax Invoice from Supplier.
    """

    __tablename__ = "purchase_bill"

    bill_number: str = Field(
        index=True,
        nullable=False,
        max_length=32,
        description="Supplier's Bill / Invoice Number or internal voucher number",
    )
    bill_date: date = Field(nullable=False, description="Bill issuance date")
    due_date: date = Field(nullable=False, description="Payment maturity due date")
    party_id: UUID = Field(index=True, nullable=False, description="Supplier Vendor Party UUID")
    place_of_supply: str = Field(nullable=False, description="Place of Supply state name / code")
    subtotal: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Pre-tax gross amount before discounts in INR",
    )
    total_discount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Total trade discount in INR",
    )
    taxable_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Net statutory taxable base in INR",
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input Central GST in INR",
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input State GST in INR",
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input Integrated GST in INR",
    )
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Total bill payable amount in INR",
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
    notes: Optional[str] = Field(default=None, description="Bill remarks / payment terms")


class PurchaseBillItem(TenantBaseModel, table=True):
    """
    Purchase Bill line item.
    """

    __tablename__ = "purchase_bill_item"

    bill_id: UUID = Field(index=True, nullable=False, description="Parent PurchaseBill UUID")
    item_id: Optional[UUID] = Field(default=None, index=True, description="Linked Item UUID")
    description: str = Field(nullable=False, description="Goods or Services description")
    hsn_sac: str = Field(nullable=False, description="Statutory HSN/SAC classification code")
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
        description="Physical quantity received",
    )
    unit: str = Field(default="NOS", nullable=False, description="Unit of measurement")
    unit_price: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Unit purchase price in INR",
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
        description="GST slab rate percentage",
    )
    cgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input Central GST in INR",
    )
    sgst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input State GST in INR",
    )
    igst_amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Input Integrated GST in INR",
    )
    line_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Line total inclusive of GST in INR",
    )


class DebitNote(TenantBaseModel, table=True):
    """
    Statutory Debit Note issued under Section 34 of CGST Act.
    """

    __tablename__ = "debit_note"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    bill_id: Optional[UUID] = Field(default=None)
    party_id: UUID = Field(index=True, nullable=False)
    note_number: str = Field(index=True, nullable=False, max_length=24)
    note_date: date = Field(nullable=False)
    reason: str = Field(default="PURCHASE_RETURN", nullable=False, max_length=32)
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
    grand_total: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    status: str = Field(default="POSTED", nullable=False, max_length=20)
    notes: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class DebitNoteItem(TenantBaseModel, table=True):
    """
    Line items debited under a Debit Note.
    """

    __tablename__ = "debit_note_item"

    debit_note_id: UUID = Field(index=True, nullable=False)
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
    "SupplierQuotation",
    "PurchaseOrder",
    "PurchaseOrderItem",
    "GoodsReceiptNote",
    "GoodsReceiptItem",
    "PurchaseBill",
    "PurchaseBillItem",
    "DebitNote",
    "DebitNoteItem",
]
