"""
Inventory Domain Models — Items, Warehouses, Batches, Serials, and Stock Movements.
Strictly adheres to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal in Python, NUMERIC in Postgres),
and Hard Rule 10 (Class-based architecture inheriting from TenantBaseModel).
"""

import json
from datetime import date
from decimal import Decimal
from typing import List, Optional
from uuid import UUID
from sqlalchemy import Column, Numeric, Text
from nomo.db import Field
from core.base.model import TenantBaseModel


class ItemCategory(TenantBaseModel, table=True):
    """
    Hierarchical product and service category taxonomy.
    """

    __tablename__ = "item_category"

    code: str = Field(index=True, nullable=False, max_length=32)
    name: str = Field(nullable=False, max_length=128)
    parent_id: Optional[UUID] = Field(default=None)
    description: Optional[str] = Field(default=None)
    is_active: bool = Field(default=True, nullable=False)


class UnitOfMeasure(TenantBaseModel, table=True):
    """
    Standardized Units of Measurement (UOM) for inventory items and services.
    """

    __tablename__ = "unit_of_measure"

    uom_code: str = Field(index=True, nullable=False, max_length=16)
    uom_name: str = Field(nullable=False, max_length=64)
    symbol: Optional[str] = Field(default=None, max_length=8)
    decimal_places: int = Field(default=0, nullable=False)
    is_active: bool = Field(default=True, nullable=False)


class Warehouse(TenantBaseModel, table=True):
    """
    Physical storage warehouse, godown, depot, or virtual location.
    """

    __tablename__ = "warehouse"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    code: str = Field(index=True, nullable=False, max_length=16)
    name: str = Field(nullable=False, max_length=128)
    warehouse_type: str = Field(default="STORAGE", nullable=False, max_length=32)
    address_line1: Optional[str] = Field(default=None)
    address_line2: Optional[str] = Field(default=None)
    city: Optional[str] = Field(default=None, max_length=64)
    state: Optional[str] = Field(default=None, max_length=64)
    pincode: Optional[str] = Field(default=None, max_length=6)
    manager_name: Optional[str] = Field(default=None, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=20)
    is_default: bool = Field(default=False, nullable=False)
    is_active: bool = Field(default=True, nullable=False)


class Item(TenantBaseModel, table=True):
    """
    Catalog Item / Goods / Services Master.
    Uses 'item_id' (e.g. ITM-00001) as the ubiquitous commercial reference key.
    """

    __tablename__ = "item"

    # Universal Business Key
    item_id: Optional[str] = Field(
        default=None,
        index=True,
        max_length=32,
        description="Universal human-friendly reference key (e.g. ITM-00001) used across quotes, sales, and scanner guns."
    )

    name: str = Field(index=True, nullable=False, description="Product / Service Commercial Nomenclature")
    item_type: str = Field(
        default="GOODS",
        index=True,
        nullable=False,
        description="Type classification: 'GOODS' | 'SERVICES'",
    )
    category_id: Optional[UUID] = Field(
        default=None,
        description="Category classification UUID"
    )
    brand: Optional[str] = Field(default=None, max_length=64)
    model_number: Optional[str] = Field(default=None, max_length=64)
    hsn_sac: str = Field(
        default="",
        index=True,
        nullable=False,
        description="Indian statutory HSN (goods) or SAC (services) classification code (4, 6, or 8 digits)",
    )
    sku: Optional[str] = Field(default=None, index=True, description="Stock Keeping Unit / SKU Code")
    unit: str = Field(default="NOS", nullable=False, description="Unit of measurement (NOS, PCS, MTR, KG, SET, BOX, LITRE)")
    is_service: bool = Field(default=False, nullable=False)
    
    # Pricing & Margin
    purchase_price: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Default procurement cost in INR for margin tracking",
    )
    selling_price: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Default selling rate in INR for quotation and sales pipelines",
    )
    mrp: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Maximum Retail Price in INR",
    )
    min_selling_price: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Minimum floor selling rate below which discounts cannot breach",
    )
    gst_rate: Decimal = Field(
        default=Decimal("18.00"),
        sa_column=Column(Numeric(5, 2), nullable=False, default=18.0),
        description="GST statutory slab rate (e.g. 0.00, 5.00, 12.00, 18.00, 28.00)",
    )
    cess_rate: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(5, 2), nullable=False, default=0.0),
        description="Statutory GST compensation cess rate percentage",
    )
    rcm_applicable: bool = Field(default=False, nullable=False)

    # Physical Logistics, Serial & Batch Tracking
    current_stock: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
        description="Available total on-hand stock quantity across warehouses",
    )
    reorder_level: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
        description="Low-stock threshold triggering automated procurement drafts",
    )
    track_batch: bool = Field(default=False, nullable=False)
    track_serial: bool = Field(default=False, nullable=False)
    track_expiry: bool = Field(default=False, nullable=False)
    default_warehouse_id: Optional[UUID] = Field(default=None)
    warranty_months: int = Field(default=0, nullable=False)
    
    picture_url: Optional[str] = Field(
        default=None,
        description="High-resolution image path in storage/items/{company}/{item_id}.png"
    )
    barcode: Optional[str] = Field(
        default=None,
        index=True,
        max_length=64,
        description="Code128 / QR barcode string formatted for optical scanner guns"
    )
    serial_no: Optional[str] = Field(
        default=None,
        index=True,
        max_length=64,
        description="Optional unique equipment serial tracking ID"
    )

    # 4 Structured Description Lines + Dynamic Extra Lines
    description_line_1: Optional[str] = Field(
        default=None,
        description="Specification Line 1: Make / Brand / Sub-assembly"
    )
    description_line_2: Optional[str] = Field(
        default=None,
        description="Specification Line 2: Technical dimensions / capacity / rating"
    )
    description_line_3: Optional[str] = Field(
        default=None,
        description="Specification Line 3: Material grade / finishing / standard"
    )
    description_line_4: Optional[str] = Field(
        default=None,
        description="Specification Line 4: Warranty / certification / compliance"
    )
    extra_description_lines: Optional[str] = Field(
        default="[]",
        sa_column=Column(Text, nullable=False, default="[]"),
        description="JSON serialized list of supplementary strings for complex engineering specs"
    )

    is_active: bool = Field(default=True, nullable=False)

    @property
    def extra_lines(self) -> List[str]:
        """Parsed list of extra dynamic description lines."""
        try:
            return json.loads(self.extra_description_lines or "[]")
        except Exception:
            return []

    @extra_lines.setter
    def extra_lines(self, lines: List[str]) -> None:
        self.extra_description_lines = json.dumps(lines or [])


class ItemWarehouseStock(TenantBaseModel, table=True):
    """
    Warehouse-Specific Item Stock Balances and inventory valuation.
    """

    __tablename__ = "item_warehouse_stock"

    item_id: UUID = Field(index=True, nullable=False)
    warehouse_id: UUID = Field(index=True, nullable=False)
    current_stock: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    reserved_stock: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    valuation_rate: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )


class ItemBatch(TenantBaseModel, table=True):
    """
    Item Batches for lot tracking, manufacturing & expiry date management.
    """

    __tablename__ = "item_batch"

    item_id: UUID = Field(index=True, nullable=False)
    warehouse_id: Optional[UUID] = Field(default=None)
    batch_number: str = Field(index=True, nullable=False, max_length=64)
    mfg_date: Optional[date] = Field(default=None)
    expiry_date: Optional[date] = Field(default=None)
    quantity: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    remaining_qty: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    mrp: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    purchase_rate: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    is_active: bool = Field(default=True, nullable=False)


class ItemSerial(TenantBaseModel, table=True):
    """
    Serial Number Tracking for high-value equipment, machines, and electronics.
    """

    __tablename__ = "item_serial"

    item_id: UUID = Field(index=True, nullable=False)
    warehouse_id: Optional[UUID] = Field(default=None)
    serial_number: str = Field(index=True, nullable=False, max_length=64)
    status: str = Field(default="IN_STOCK", nullable=False, max_length=32)
    warranty_expiry: Optional[date] = Field(default=None)


class StockEntry(TenantBaseModel, table=True):
    """
    Stock Entry Header (Inter-Warehouse Transfers, Material Issues, and Inventory Adjustments).
    """

    __tablename__ = "stock_entry"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    entry_number: str = Field(index=True, nullable=False, max_length=32)
    entry_type: str = Field(default="TRANSFER", nullable=False, max_length=32)
    entry_date: date = Field(nullable=False)
    from_warehouse_id: Optional[UUID] = Field(default=None)
    to_warehouse_id: Optional[UUID] = Field(default=None)
    reference_type: Optional[str] = Field(default=None, max_length=32)
    reference_id: Optional[UUID] = Field(default=None)
    total_quantity: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    total_value: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="SUBMITTED", nullable=False, max_length=16)
    remarks: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)
    approved_by: Optional[UUID] = Field(default=None)


class StockEntryItem(TenantBaseModel, table=True):
    """
    Line items for Stock Entry transactions.
    """

    __tablename__ = "stock_entry_item"

    stock_entry_id: UUID = Field(index=True, nullable=False)
    item_id: UUID = Field(index=True, nullable=False)
    from_warehouse_id: Optional[UUID] = Field(default=None)
    to_warehouse_id: Optional[UUID] = Field(default=None)
    batch_number: Optional[str] = Field(default=None, max_length=64)
    serial_number: Optional[str] = Field(default=None, max_length=64)
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    unit: str = Field(default="NOS", nullable=False, max_length=16)
    rate: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )


class StockMovement(TenantBaseModel, table=True):
    """
    Append-only inventory movement audit trail.
    """

    __tablename__ = "stock_movement"

    item_id: UUID = Field(index=True, nullable=False, description="Target Item UUID")
    business_item_id: Optional[str] = Field(
        default=None,
        index=True,
        description="Human-friendly reference key (e.g. ITM-00001)"
    )
    movement_type: str = Field(
        index=True,
        nullable=False,
        description="Movement direction: 'IN' | 'OUT'",
    )
    reference_type: str = Field(
        index=True,
        nullable=False,
        description="Document type: 'PURCHASE' | 'SALE' | 'ADJUSTMENT' | 'TRANSFER'",
    )
    reference_id: UUID = Field(index=True, nullable=False, description="Source document UUID")
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
        description="Moved quantity (strictly positive Decimal)",
    )
    unit_cost: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Unit valuation cost in INR",
    )
    balance_after: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
        description="Resulting physical stock balance after movement",
    )


__all__ = [
    "ItemCategory",
    "UnitOfMeasure",
    "Warehouse",
    "Item",
    "ItemWarehouseStock",
    "ItemBatch",
    "ItemSerial",
    "StockEntry",
    "StockEntryItem",
    "StockMovement",
]
