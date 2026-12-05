"""
Sales Invoice and Sales Order Schemas adhering to GST Rule 46 and Decimal money rules.
"""

from datetime import date as dt_date, datetime
from decimal import Decimal
from typing import Any, List, Optional, Union
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class SalesInvoiceItemInput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[Union[UUID, str]] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
    particulars: Optional[str] = None
    item_name: Optional[str] = None
    hsn_sac: Optional[str] = "9983"
    hsn: Optional[str] = None
    quantity: Optional[Decimal] = None
    qty: Optional[Decimal] = None
    unit: Optional[str] = "NOS"
    uom: Optional[str] = None
    unit_price: Optional[Decimal] = None
    rate: Optional[Decimal] = None
    price: Optional[Decimal] = None
    amount: Optional[Decimal] = None
    discount_amount: Optional[Decimal] = Decimal("0.00")
    discount_percent: Optional[Decimal] = None
    gst_rate: Optional[Decimal] = Decimal("18.00")


class SalesInvoiceCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    party_id: Optional[Union[UUID, str, int]] = None
    client_id: Optional[Union[UUID, str, int]] = None
    client_name: Optional[str] = None
    customer_id: Optional[Union[UUID, str, int]] = None
    customer_name: Optional[str] = None
    customer_gstin: Optional[str] = None
    customer_address: Optional[str] = None
    invoice_date: Optional[Union[dt_date, str]] = None
    date: Optional[Union[dt_date, str]] = None
    due_date: Optional[Union[dt_date, str]] = None
    place_of_supply: Optional[str] = None
    quotation_id: Optional[Union[UUID, str]] = None
    voucher_no: Optional[str] = None
    invoice_number: Optional[str] = None
    invoice_type: Optional[str] = None
    tax_type: Optional[str] = None
    payment_mode: Optional[str] = None
    amount_paid: Optional[Decimal] = None
    items: List[SalesInvoiceItemInput] = Field(default_factory=list)
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    gross_total: Optional[Decimal] = None
    subtotal: Optional[Decimal] = None
    transport: Optional[Any] = None
    adjustment: Optional[Any] = None


class ConvertQuotationRequest(BaseModel):
    quotation_id: UUID
    invoice_date: Optional[dt_date] = None
    due_date: dt_date
    notes: Optional[str] = None


class SalesInvoiceItemResponse(BaseModel):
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


class SalesInvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    tenant_id: UUID
    invoice_number: str
    invoice_date: dt_date
    due_date: dt_date
    party_id: UUID
    party_name: Optional[str] = None
    customer_name: Optional[str] = None
    client_name: Optional[str] = None
    party_gstin: Optional[str] = None
    place_of_supply: str
    quotation_id: Optional[UUID] = None
    subtotal: Decimal
    total_discount: Decimal
    taxable_amount: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    total_tax: Decimal = Decimal("0.00")
    grand_total: Decimal
    gross_total: Decimal = Decimal("0.00")
    status: str
    payment_status: str
    amount_residual: Decimal = Decimal("0.00")
    journal_entry_id: Optional[UUID] = None
    notes: Optional[str] = None
    items: List[SalesInvoiceItemResponse] = []
    created_at: datetime


class SalesOrderItemInput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[Union[UUID, str]] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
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


class SalesOrderCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    party_id: Optional[Union[UUID, str, int]] = None
    client_id: Optional[Union[UUID, str, int]] = None
    customer_id: Optional[Union[UUID, str, int]] = None
    customer_name: Optional[str] = None
    customer_gstin: Optional[str] = None
    customer_address: Optional[str] = None
    order_number: Optional[str] = None
    voucher_no: Optional[str] = None
    order_date: Optional[Union[dt_date, str]] = None
    date: Optional[Union[dt_date, str]] = None
    expected_delivery_date: Optional[Union[dt_date, str]] = None
    place_of_supply: Optional[str] = None
    quotation_id: Optional[Union[UUID, str]] = None
    customer_po_number: Optional[str] = None
    customer_po_date: Optional[Union[dt_date, str]] = None
    payment_terms: Optional[str] = None
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    terms_and_conditions: Optional[str] = None
    gross_total: Optional[Decimal] = None
    items: List[SalesOrderItemInput] = Field(default_factory=list)
    transport: Optional[Any] = None


class SalesOrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    sales_order_id: UUID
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


class SalesOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    tenant_id: UUID
    order_number: str
    order_date: dt_date
    expected_delivery_date: Optional[dt_date] = None
    party_id: UUID
    place_of_supply: str
    quotation_id: Optional[UUID] = None
    customer_po_number: Optional[str] = None
    subtotal: Decimal
    total_discount: Decimal
    taxable_amount: Decimal
    cgst_amount: Decimal
    sgst_amount: Decimal
    igst_amount: Decimal
    grand_total: Decimal
    status: str
    delivery_status: str
    billing_status: str
    payment_terms: Optional[str] = None
    notes: Optional[str] = None
    items: List[SalesOrderItemResponse] = []
    created_at: datetime


class TaxPreviewItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    rate: Optional[Decimal] = Decimal("0.00")
    unit_price: Optional[Decimal] = None
    quantity: Optional[Decimal] = Decimal("1.00")
    qty: Optional[Decimal] = None
    discount: Optional[Decimal] = Decimal("0.00")
    gst_rate: Optional[Decimal] = Decimal("18.00")


class ComputeTaxRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    items: List[TaxPreviewItem] = Field(default_factory=list)
    place_of_supply: Optional[str] = None
    client_gstin: Optional[str] = None
    company_state: Optional[str] = None


__all__ = [
    "SalesInvoiceItemInput",
    "SalesInvoiceCreate",
    "ConvertQuotationRequest",
    "SalesInvoiceItemResponse",
    "SalesInvoiceResponse",
    "SalesOrderItemInput",
    "SalesOrderCreate",
    "SalesOrderItemResponse",
    "SalesOrderResponse",
    "TaxPreviewItem",
    "ComputeTaxRequest",
]

