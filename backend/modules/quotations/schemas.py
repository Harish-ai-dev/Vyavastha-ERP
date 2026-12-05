"""
Quotation Request and Response Schemas using Decimal types.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional, Union, Any
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class QuotationItemInput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[Union[UUID, str]] = None
    description: Optional[str] = None
    particulars: Optional[str] = None
    hsn_sac: Optional[str] = "9983"
    quantity: Optional[Decimal] = None
    qty: Optional[Decimal] = None
    unit: Optional[str] = "NOS"
    unit_price: Optional[Decimal] = None
    rate: Optional[Decimal] = None
    price: Optional[Decimal] = None
    amount: Optional[Decimal] = None
    discount_amount: Optional[Decimal] = Decimal("0.00")
    gst_rate: Optional[Decimal] = Decimal("18.00")
    scope_of_work: Optional[str] = None
    s_no: Optional[int] = None


class QuotationCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    party_id: Optional[Union[UUID, str, int]] = None
    client_id: Optional[Union[UUID, str, int]] = None
    client_name: Optional[str] = None
    client_address: Optional[str] = None
    client_city: Optional[str] = None
    client_state_name: Optional[str] = None
    client_state_code: Optional[str] = None
    client_gst_no: Optional[str] = None
    quotation_date: Optional[Union[date, str]] = None
    valid_until: Optional[Union[date, str]] = None
    place_of_supply: Optional[str] = None
    items: List[QuotationItemInput] = Field(default_factory=list)
    notes: Optional[str] = None
    terms_conditions: Optional[str] = None
    subject: Optional[str] = None
    salutation: Optional[str] = None
    introduction: Optional[str] = None
    scope_of_work: Optional[str] = None
    custom_scope_of_work: Optional[str] = None
    ref_no: Optional[str] = None
    subtotal: Optional[Decimal] = None
    discount: Optional[Decimal] = None
    gross_total: Optional[Decimal] = None
    extra_sections: Optional[List[Any]] = None


class QuotationItemResponse(BaseModel):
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


class QuotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    tenant_id: UUID
    quotation_number: str
    quotation_date: date
    valid_until: date
    party_id: UUID
    party_name: Optional[str] = None
    client_name: Optional[str] = None
    customer_name: Optional[str] = None
    party_gstin: Optional[str] = None
    place_of_supply: str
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
    notes: Optional[str] = None
    items: List[QuotationItemResponse] = []
    created_at: datetime


class QuotationStageUpdate(BaseModel):
    status: str = Field(
        ...,
        description="Target pipeline stage: DRAFT | SENT | VIEWED | NEGOTIATION | ACCEPTED | CONVERTED | DECLINED | EXPIRED",
    )


class PipelineStageMetric(BaseModel):
    stage: str
    label: str
    count: int
    total_amount: Decimal
    formatted_amount: str


class QuotationPipelineMetricsResponse(BaseModel):
    total_pipeline_value: Decimal
    total_pipeline_count: int
    stages: List[PipelineStageMetric]


__all__ = [
    "QuotationItemInput",
    "QuotationCreate",
    "QuotationItemResponse",
    "QuotationResponse",
    "QuotationStageUpdate",
    "PipelineStageMetric",
    "QuotationPipelineMetricsResponse",
]
