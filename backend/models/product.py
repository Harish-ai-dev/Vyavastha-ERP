"""Product model — master catalog of items/services with comprehensive ERP specifications."""
from typing import Optional, Any
from nomo.db import NomoModel, NomoSchema, Field
from pydantic import model_validator


class Product(NomoModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    
    # 1. Basic Information
    sku: str = Field(default="", index=True)                          # Item Code / SKU *
    name: str = Field(index=True)                                     # Item Name *
    default_description: str = Field(default="")                      # Item Description
    item_type: str = Field(default="Product")                         # Product / Service / Asset / Consumable *
    category: str = Field(default="General", index=True)              # Item Category *
    sub_category: str = Field(default="")                             # Item Sub-Category
    brand: str = Field(default="")                                    # Brand
    model_number: str = Field(default="")                             # Model / Part Number
    hsn_sac_code: str = Field(default="")                             # HSN/SAC Code *

    # 2. Unit & Quantity
    unit: str = Field(default="Nos")                                  # Base Unit of Measure (UOM) *
    purchase_uom: str = Field(default="")                             # Purchase UOM
    sales_uom: str = Field(default="")                                # Sales UOM
    conversion_factor: float = Field(default=1.0)                     # Conversion Factor
    barcode: str = Field(default="")                                  # Barcode / EAN / UPC
    pack_size: str = Field(default="")                                # Pack Size
    stock_warehouse: float = Field(default=0.0)                       # Opening Quantity / Current Stock
    opening_stock_value: float = Field(default=0.0)                   # Opening Stock Value

    # 3. Purchase Details
    purchase_price: float = Field(default=0.0)                        # Purchase Price
    default_supplier: str = Field(default="")                         # Default Supplier
    min_order_qty: float = Field(default=1.0)                         # Minimum Order Quantity
    lead_time_days: int = Field(default=0)                            # Lead Time in Days
    purchase_tax_rate: float = Field(default=18.0)                    # Purchase Tax Rate %

    # 4. Sales Details
    default_unit_price: float = Field(default=0.0)                    # Sales Price *
    sales_price: float = Field(default=0.0)                           # Sales Price (alias)
    mrp: float = Field(default=0.0)                                   # M.R.P.
    sales_tax_rate: float = Field(default=18.0)                       # Sales Tax Rate %
    discount_allowed: bool = Field(default=True)                      # Discount Allowed
    max_discount_pct: float = Field(default=0.0)                      # Maximum Discount %
    price_list: str = Field(default="Standard")                       # Price List

    # 5. Tax & GST
    gst_applicable: bool = Field(default=True)                        # GST Applicable *
    gst_rate: float = Field(default=18.0)                             # GST Rate *
    tax_category: str = Field(default="18% GST")                      # Tax Category
    itc_eligible: bool = Field(default=True)                          # Input Tax Credit — Yes/No
    tds_tcs_applicable: bool = Field(default=False)                   # TDS/TCS Applicable

    # 6. Inventory / Warehouse
    warehouse: str = Field(default="Main Warehouse")                  # Warehouse *
    storage_bin: str = Field(default="")                              # Storage Location / Bin
    min_stock_level: float = Field(default=0.0)                       # Minimum Stock Level
    max_stock_level: float = Field(default=0.0)                       # Maximum Stock Level
    reorder_level: float = Field(default=0.0)                         # Reorder Level
    reorder_qty: float = Field(default=0.0)                           # Reorder Quantity
    batch_tracking: bool = Field(default=False)                       # Batch Tracking — Yes/No *
    serial_tracking: bool = Field(default=False)                      # Serial Number Tracking — Yes/No *
    expiry_tracking: bool = Field(default=False)                      # Expiry Tracking — Yes/No

    # 7. Costing & Accounting
    costing_method: str = Field(default="FIFO")                       # FIFO / Weighted Average / Standard
    standard_cost: float = Field(default=0.0)                         # Standard Cost
    valuation_rate: float = Field(default=0.0)                        # Valuation Rate
    inventory_account: str = Field(default="Stock-in-Hand")            # Inventory Account *
    sales_account: str = Field(default="Sales Revenue")               # Sales Account *
    purchase_account: str = Field(default="Purchase Expense")         # Purchase Account *
    cogs_account: str = Field(default="Cost of Goods Sold")           # COGS Account *

    # 8. Physical / Product Details
    weight: float = Field(default=0.0)                                # Weight
    weight_uom: str = Field(default="kg")                             # Weight UOM
    length: float = Field(default=0.0)                                # Length
    width: float = Field(default=0.0)                                 # Width
    height: float = Field(default=0.0)                                # Height
    dimensions_uom: str = Field(default="cm")                         # Dimensions UOM
    color: str = Field(default="")                                    # Color
    size: str = Field(default="")                                     # Size
    material: str = Field(default="")                                 # Material
    manufacturer: str = Field(default="")                             # Manufacturer

    # 9. Other
    image_url: str = Field(default="")                                # Item Image
    attachments: str = Field(default="[]")                            # Documents / Attachments JSON
    is_active: bool = Field(default=True)                             # Active / Inactive *
    remarks: str = Field(default="")                                  # Remarks / Notes
    scope_of_work: str = Field(default="")                            # Scope of Work
    created_by: str = Field(default="")
    created_at: str = Field(default="")
    modified_by: str = Field(default="")
    updated_at: str = Field(default="")

    super_user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class ProductCreate(NomoSchema):
    # 1. Basic Information
    sku: str = ""
    search_code: Optional[str] = None
    item_code: Optional[str] = None
    name: Optional[str] = None
    item_name: Optional[str] = None
    default_description: str = ""
    description: Optional[str] = None
    item_type: str = "Product"
    category: str = "General"
    group: Optional[str] = None
    sub_category: str = ""
    brand: str = ""
    model_number: str = ""
    part_number: Optional[str] = None
    hsn_sac_code: str = ""
    hsn_code: Optional[str] = None

    # 2. Unit & Quantity
    unit: str = "Nos"
    uom: Optional[str] = None
    base_uom: Optional[str] = None
    purchase_uom: str = ""
    sales_uom: str = ""
    conversion_factor: float = 1.0
    barcode: str = ""
    pack_size: str = ""
    stock_warehouse: float = 0.0
    opening_qty: Optional[float] = None
    opening_stock_value: float = 0.0

    # 3. Purchase Details
    purchase_price: float = 0.0
    default_supplier: str = ""
    min_order_qty: float = 1.0
    lead_time_days: int = 0
    purchase_tax_rate: float = 18.0

    # 4. Sales Details
    default_unit_price: float = 0.0
    sales_price: Optional[float] = None
    mrp: float = 0.0
    sales_tax_rate: float = 18.0
    discount_allowed: bool = True
    max_discount_pct: float = 0.0
    price_list: str = "Standard"

    # 5. Tax & GST
    gst_applicable: bool = True
    gst_rate: float = 18.0
    tax_category: str = "18% GST"
    itc_eligible: bool = True
    tds_tcs_applicable: bool = False

    # 6. Inventory / Warehouse
    warehouse: str = "Main Warehouse"
    storage_bin: str = ""
    min_stock_level: float = 0.0
    max_stock_level: float = 0.0
    reorder_level: float = 0.0
    reorder_qty: float = 0.0
    batch_tracking: bool = False
    serial_tracking: bool = False
    expiry_tracking: bool = False

    # 7. Costing & Accounting
    costing_method: str = "FIFO"
    standard_cost: float = 0.0
    valuation_rate: float = 0.0
    inventory_account: str = "Stock-in-Hand"
    sales_account: str = "Sales Revenue"
    purchase_account: str = "Purchase Expense"
    cogs_account: str = "Cost of Goods Sold"

    # 8. Physical / Product Details
    weight: float = 0.0
    weight_uom: str = "kg"
    length: float = 0.0
    width: float = 0.0
    height: float = 0.0
    dimensions_uom: str = "cm"
    color: str = ""
    size: str = ""
    material: str = ""
    manufacturer: str = ""

    # 9. Other
    image_url: str = ""
    attachments: str = "[]"
    is_active: bool = True
    remarks: str = ""
    notes: Optional[str] = None
    scope_of_work: str = ""
    created_by: str = ""
    created_at: str = ""
    modified_by: str = ""
    updated_at: str = ""

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Name
            if not data.get("name") and data.get("item_name"):
                data["name"] = data["item_name"]
            elif not data.get("name"):
                data["name"] = "New Item"

            # SKU / Code
            if not data.get("sku"):
                data["sku"] = data.get("search_code") or data.get("item_code") or ""

            # Description
            if not data.get("default_description") and data.get("description"):
                data["default_description"] = data["description"]

            # Category / Group
            if (not data.get("category") or data.get("category") == "General") and data.get("group"):
                data["category"] = data["group"]

            # Model / Part Number
            if not data.get("model_number") and data.get("part_number"):
                data["model_number"] = data["part_number"]

            # HSN
            if not data.get("hsn_sac_code") and data.get("hsn_code"):
                data["hsn_sac_code"] = data["hsn_code"]

            # UOM
            if not data.get("unit") or data.get("unit") == "Nos":
                if data.get("uom"):
                    data["unit"] = data["uom"]
                elif data.get("base_uom"):
                    data["unit"] = data["base_uom"]

            # Quantity
            if data.get("opening_qty") is not None and not data.get("stock_warehouse"):
                data["stock_warehouse"] = data["opening_qty"]

            # Pricing
            if data.get("sales_price") is not None and not data.get("default_unit_price"):
                data["default_unit_price"] = data["sales_price"]
            elif data.get("default_unit_price") is not None and not data.get("sales_price"):
                data["sales_price"] = data["default_unit_price"]

            # Remarks
            if not data.get("remarks") and data.get("notes"):
                data["remarks"] = data["notes"]

        return data


class ProductUpdate(NomoSchema):
    # 1. Basic Information
    sku: Optional[str] = None
    search_code: Optional[str] = None
    item_code: Optional[str] = None
    name: Optional[str] = None
    item_name: Optional[str] = None
    default_description: Optional[str] = None
    description: Optional[str] = None
    item_type: Optional[str] = None
    category: Optional[str] = None
    group: Optional[str] = None
    sub_category: Optional[str] = None
    brand: Optional[str] = None
    model_number: Optional[str] = None
    part_number: Optional[str] = None
    hsn_sac_code: Optional[str] = None
    hsn_code: Optional[str] = None

    # 2. Unit & Quantity
    unit: Optional[str] = None
    uom: Optional[str] = None
    base_uom: Optional[str] = None
    purchase_uom: Optional[str] = None
    sales_uom: Optional[str] = None
    conversion_factor: Optional[float] = None
    barcode: Optional[str] = None
    pack_size: Optional[str] = None
    stock_warehouse: Optional[float] = None
    opening_qty: Optional[float] = None
    opening_stock_value: Optional[float] = None

    # 3. Purchase Details
    purchase_price: Optional[float] = None
    default_supplier: Optional[str] = None
    min_order_qty: Optional[float] = None
    lead_time_days: Optional[int] = None
    purchase_tax_rate: Optional[float] = None

    # 4. Sales Details
    default_unit_price: Optional[float] = None
    sales_price: Optional[float] = None
    mrp: Optional[float] = None
    sales_tax_rate: Optional[float] = None
    discount_allowed: Optional[bool] = None
    max_discount_pct: Optional[float] = None
    price_list: Optional[str] = None

    # 5. Tax & GST
    gst_applicable: Optional[bool] = None
    gst_rate: Optional[float] = None
    tax_category: Optional[str] = None
    itc_eligible: Optional[bool] = None
    tds_tcs_applicable: Optional[bool] = None

    # 6. Inventory / Warehouse
    warehouse: Optional[str] = None
    storage_bin: Optional[str] = None
    min_stock_level: Optional[float] = None
    max_stock_level: Optional[float] = None
    reorder_level: Optional[float] = None
    reorder_qty: Optional[float] = None
    batch_tracking: Optional[bool] = None
    serial_tracking: Optional[bool] = None
    expiry_tracking: Optional[bool] = None

    # 7. Costing & Accounting
    costing_method: Optional[str] = None
    standard_cost: Optional[float] = None
    valuation_rate: Optional[float] = None
    inventory_account: Optional[str] = None
    sales_account: Optional[str] = None
    purchase_account: Optional[str] = None
    cogs_account: Optional[str] = None

    # 8. Physical / Product Details
    weight: Optional[float] = None
    weight_uom: Optional[str] = None
    length: Optional[float] = None
    width: Optional[float] = None
    height: Optional[float] = None
    dimensions_uom: Optional[str] = None
    color: Optional[str] = None
    size: Optional[str] = None
    material: Optional[str] = None
    manufacturer: Optional[str] = None

    # 9. Other
    image_url: Optional[str] = None
    attachments: Optional[str] = None
    is_active: Optional[bool] = None
    remarks: Optional[str] = None
    notes: Optional[str] = None
    scope_of_work: Optional[str] = None
    created_by: Optional[str] = None
    created_at: Optional[str] = None
    modified_by: Optional[str] = None
    updated_at: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("name") and data.get("item_name"):
                data["name"] = data["item_name"]
            if not data.get("sku"):
                if data.get("search_code"):
                    data["sku"] = data["search_code"]
                elif data.get("item_code"):
                    data["sku"] = data["item_code"]
            if not data.get("default_description") and data.get("description"):
                data["default_description"] = data["description"]
            if not data.get("category") and data.get("group"):
                data["category"] = data["group"]
            if not data.get("model_number") and data.get("part_number"):
                data["model_number"] = data["part_number"]
            if not data.get("hsn_sac_code") and data.get("hsn_code"):
                data["hsn_sac_code"] = data["hsn_code"]
            if not data.get("unit"):
                if data.get("uom"):
                    data["unit"] = data["uom"]
                elif data.get("base_uom"):
                    data["unit"] = data["base_uom"]
            if data.get("opening_qty") is not None and data.get("stock_warehouse") is None:
                data["stock_warehouse"] = data["opening_qty"]
            if data.get("sales_price") is not None and data.get("default_unit_price") is None:
                data["default_unit_price"] = data["sales_price"]
            elif data.get("default_unit_price") is not None and data.get("sales_price") is None:
                data["sales_price"] = data["default_unit_price"]
            if not data.get("remarks") and data.get("notes"):
                data["remarks"] = data["notes"]
        return data
