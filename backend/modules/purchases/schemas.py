"""
Purchase Bill Schemas using Decimal money types.
"""

from datetime import date as dt_date, datetime
from decimal import Decimal
from typing import Any, List, Optional, Union
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class PurchaseBillItemInput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[Union[UUID, str]] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
    item_name: Optional[str] = None
    particulars: Optional[str] = None
    hsn_sac: Optional[str] = "9983"
    quantity: Optional[Decimal] = None
    qty: Optional[Decimal] = None
    unit: Optional[str] = "NOS"
    uom: Optional[str] = None
    unit_price: Optional[Decimal] = None
    rate: Optional[Decimal] = None
    price: Optional[Decimal] = None
    discount_amount: Optional[Decimal] = Decimal("0.00")
    discount_percent: Optional[Decimal] = None
    gst_rate: Optional[Decimal] = Decimal("18.00")


class PurchaseBillCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    bill_number: Optional[str] = None
    voucher_no: Optional[str] = None
    po_number: Optional[str] = None
    bill_date: Optional[Union[dt_date, str]] = None
    po_date: Optional[Union[dt_date, str]] = None
    date: Optional[Union[dt_date, str]] = None
    due_date: Optional[Union[dt_date, str]] = None
    party_id: Optional[Union[UUID, str, int]] = None
    vendor_id: Optional[Union[UUID, str, int]] = None
    supplier_id: Optional[Union[UUID, str, int]] = None
    vendor_name: Optional[str] = None
    supplier_name: Optional[str] = None
    vendor_gstin: Optional[str] = None
    vendor_address: Optional[str] = None
    place_of_supply: Optional[str] = None
    items: List[PurchaseBillItemInput] = Field(default_factory=list)
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    grand_total: Optional[Decimal] = None
    taxable_amount: Optional[Decimal] = None
    tax_amount: Optional[Decimal] = None
    transport_charges: Optional[Decimal] = None


class PurchaseBillItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    item_id: Optional[UUID] = None
    description: str
    hsn_sac: str
    quantity: Decimal
    unit: str
    unit_price: Decimal
    discount_amount: Decimal
    taxable_amount: Decimal
    gst_rate: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    line_total: Decimal


class PurchaseBillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: UUID
    bill_number: str
    bill_date: dt_date
    due_date: dt_date
    party_id: UUID
    supplier_name: Optional[str] = None
    vendor_name: Optional[str] = None
    place_of_supply: str
    subtotal: Decimal
    total_discount: Decimal
    taxable_amount: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    grand_total: Decimal
    total_amount: Decimal = Decimal("0.00")
    status: str
    payment_status: str
    journal_entry_id: Optional[UUID] = None
    notes: Optional[str] = None
    items: List[PurchaseBillItemResponse] = []
    created_at: datetime


__all__ = [
    "PurchaseBillItemInput",
    "PurchaseBillCreate",
    "PurchaseBillItemResponse",
    "PurchaseBillResponse",
]
