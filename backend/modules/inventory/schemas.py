"""
Inventory Request and Response Schemas using Decimal types.
"""

from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, Optional
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict, computed_field, field_validator, model_validator


def _normalize_item_input(data: Dict[str, Any], is_update: bool = False) -> Dict[str, Any]:
    """Normalize canonical and form payload aliases for items uniformly."""
    if not isinstance(data, dict):
        return data
    d = dict(data)
    if not d.get("name") and d.get("item_name"):
        d["name"] = d.get("item_name")
    if not d.get("hsn_sac") and d.get("hsn_sac_code"):
        d["hsn_sac"] = d.get("hsn_sac_code")
    if d.get("selling_price") is None:
        if d.get("sales_price") is not None:
            d["selling_price"] = d.get("sales_price")
        elif d.get("default_unit_price") is not None:
            d["selling_price"] = d.get("default_unit_price")
    if d.get("initial_stock") is None:
        if d.get("stock_warehouse") is not None:
            d["initial_stock"] = d.get("stock_warehouse")
        elif d.get("opening_qty") is not None:
            d["initial_stock"] = d.get("opening_qty")
    if not d.get("picture_url") and d.get("image_url"):
        d["picture_url"] = d.get("image_url")
    if not d.get("description_line_1") and d.get("description_line1"):
        d["description_line_1"] = d.get("description_line1")
    if not d.get("description_line_2") and d.get("description_line2"):
        d["description_line_2"] = d.get("description_line2")
    if not d.get("description_line_3") and d.get("description_line3"):
        d["description_line_3"] = d.get("description_line3")
    if not d.get("description_line_4") and d.get("description_line4"):
        d["description_line_4"] = d.get("description_line4")

    if "category_id" in d and d["category_id"] is not None:
        raw_cat = d["category_id"]
        if isinstance(raw_cat, UUID):
            pass
        elif isinstance(raw_cat, str):
            try:
                d["category_id"] = UUID(raw_cat.strip())
            except (ValueError, TypeError, AttributeError):
                d.pop("category_id", None)
        else:
            d.pop("category_id", None)

    if "item_type" in d and isinstance(d["item_type"], str):
        it = d["item_type"].strip().upper()
        if it in ("PRODUCT", "GOODS", "MATERIAL"):
            d["item_type"] = "GOODS"
        elif it in ("SERVICE", "SERVICES", "LABOUR", "CONSULTING"):
            d["item_type"] = "SERVICES"

    if not is_update:
        if not d.get("hsn_sac"):
            d["hsn_sac"] = "9983" if d.get("item_type") == "SERVICES" else "8471"
    return d


class ItemCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[str] = Field(None, max_length=40, description="Optional manual or pre-assigned business key")
    name: str = Field(..., min_length=1, max_length=200)
    item_type: str = Field(default="GOODS", description="'GOODS' | 'SERVICES'")
    category_id: Optional[UUID] = Field(None, description="Category classification UUID")
    brand: Optional[str] = None
    model_number: Optional[str] = None
    hsn_sac: str = Field(default="9983", min_length=2, max_length=12, description="HSN/SAC statutory code (4, 6, 8 digits)")
    sku: Optional[str] = Field(None, max_length=60)
    unit: str = Field(default="NOS", max_length=20)
    purchase_price: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    selling_price: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    mrp: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    gst_rate: Decimal = Field(default=Decimal("18.00"), ge=Decimal("0.00"), le=Decimal("100.00"))
    initial_stock: Decimal = Field(default=Decimal("0.0000"), ge=Decimal("0.0000"))
    reorder_level: Decimal = Field(default=Decimal("0.0000"), ge=Decimal("0.0000"))
    picture_url: Optional[str] = None
    barcode: Optional[str] = None
    serial_no: Optional[str] = None
    description_line_1: Optional[str] = None
    description_line_2: Optional[str] = None
    description_line_3: Optional[str] = None
    description_line_4: Optional[str] = None
    extra_description_lines: Optional[list[str]] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_aliases(cls, data: Any) -> Any:
        return _normalize_item_input(data, is_update=False)


class ItemUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: Optional[str] = None
    name: Optional[str] = None
    item_type: Optional[str] = None
    category_id: Optional[UUID] = None
    brand: Optional[str] = None
    model_number: Optional[str] = None
    hsn_sac: Optional[str] = None
    sku: Optional[str] = None
    unit: Optional[str] = None
    purchase_price: Optional[Decimal] = None
    selling_price: Optional[Decimal] = None
    mrp: Optional[Decimal] = None
    gst_rate: Optional[Decimal] = None
    reorder_level: Optional[Decimal] = None
    picture_url: Optional[str] = None
    barcode: Optional[str] = None
    serial_no: Optional[str] = None
    description_line_1: Optional[str] = None
    description_line_2: Optional[str] = None
    description_line_3: Optional[str] = None
    description_line_4: Optional[str] = None
    extra_description_lines: Optional[list[str]] = None
    is_active: Optional[bool] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_aliases(cls, data: Any) -> Any:
        return _normalize_item_input(data, is_update=True)


class ItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    tenant_id: UUID
    item_id: Optional[str] = None
    name: str
    item_type: str
    category_id: Optional[UUID] = None
    brand: Optional[str] = None
    model_number: Optional[str] = None
    hsn_sac: str
    sku: Optional[str] = None
    unit: str
    purchase_price: Decimal
    selling_price: Decimal
    mrp: Decimal = Decimal("0.00")
    gst_rate: Decimal
    current_stock: Decimal
    reorder_level: Optional[Decimal] = Decimal("0.0000")
    picture_url: Optional[str] = None
    barcode: Optional[str] = None
    serial_no: Optional[str] = None
    description_line_1: Optional[str] = None
    description_line_2: Optional[str] = None
    description_line_3: Optional[str] = None
    description_line_4: Optional[str] = None
    extra_description_lines: Optional[list[str]] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def hsn_sac_code(self) -> str:
        return self.hsn_sac

    @computed_field
    @property
    def sales_price(self) -> Decimal:
        return self.selling_price

    @computed_field
    @property
    def stock_warehouse(self) -> Decimal:
        return self.current_stock

    @computed_field
    @property
    def image_url(self) -> Optional[str]:
        return self.picture_url

    @field_validator("extra_description_lines", mode="before")
    @classmethod
    def parse_extra_lines(cls, v):
        if isinstance(v, str):
            try:
                import json
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return parsed
            except Exception:
                return [v] if v else []
        return v


class StockMovementResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    item_id: UUID
    movement_type: str
    reference_type: str
    reference_id: UUID
    quantity: Decimal
    unit_cost: Decimal
    balance_after: Decimal
    created_at: datetime


class StockAdjustmentRequest(BaseModel):
    item_id: UUID
    movement_type: Optional[str] = Field(None, description="'IN' | 'OUT' (if omitted, quantity is treated as target stock)")
    quantity: Decimal = Field(..., ge=Decimal("0.0000"))
    unit_cost: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    reason: str = Field(default="Physical Stock Verification Count", min_length=2)


class ScanBarcodeRequest(BaseModel):
    barcode: Optional[str] = None
    code: Optional[str] = None


class WarehouseCreate(BaseModel):
    code: Optional[str] = None
    name: str = Field(..., min_length=2, max_length=128)
    warehouse_type: str = "STORAGE"
    address_line1: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    manager_name: Optional[str] = None
    phone: Optional[str] = None
    is_default: bool = False


class StockEntryCreate(BaseModel):
    item_id: UUID
    movement_type: str = Field(default="IN", description="'IN' | 'OUT'")
    quantity: Decimal = Field(..., gt=Decimal("0.0000"))
    unit_cost: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    reference_type: str = "ADJUSTMENT"
    warehouse_id: Optional[UUID] = None
    notes: Optional[str] = None


__all__ = [
    "ItemCreate",
    "ItemUpdate",
    "ItemResponse",
    "StockMovementResponse",
    "StockAdjustmentRequest",
    "ScanBarcodeRequest",
    "WarehouseCreate",
    "StockEntryCreate",
]
