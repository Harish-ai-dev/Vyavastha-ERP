"""
Fixed Assets Domain Models — Asset Registers, Categories & Depreciation.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class AssetCategory(TenantBaseModel, table=True):
    """
    Fixed Asset Classification & Depreciation Schedule.
    """

    __tablename__ = "asset_category"

    name: str = Field(nullable=False, max_length=128)
    depreciation_method: str = Field(default="STRAIGHT_LINE", max_length=32)
    depreciation_rate: Decimal = Field(
        default=Decimal("15.00"),
        sa_column=Column(Numeric(5, 2), nullable=False, default=15.0),
    )
    asset_account_id: Optional[UUID] = Field(default=None)
    depreciation_expense_account_id: Optional[UUID] = Field(default=None)
    accumulated_depreciation_account_id: Optional[UUID] = Field(default=None)
    is_active: bool = Field(default=True, nullable=False)


class FixedAsset(TenantBaseModel, table=True):
    """
    Capital Asset Master Record.
    """

    __tablename__ = "fixed_asset"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    category_id: UUID = Field(index=True, nullable=False)
    purchase_bill_id: Optional[UUID] = Field(default=None)
    custodian_employee_id: Optional[UUID] = Field(default=None)
    asset_code: str = Field(index=True, nullable=False, max_length=32)
    name: str = Field(nullable=False, max_length=128)
    purchase_date: date = Field(nullable=False)
    purchase_cost: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    salvage_value: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    useful_life_months: int = Field(default=60, nullable=False)
    location: Optional[str] = Field(default=None, max_length=128)
    serial_number: Optional[str] = Field(default=None, max_length=64)
    status: str = Field(default="IN_SERVICE", max_length=24)


class AssetDepreciationEntry(TenantBaseModel, table=True):
    """
    Periodic depreciation ledger entry for a fixed asset.
    """

    __tablename__ = "asset_depreciation_entry"

    fixed_asset_id: UUID = Field(index=True, nullable=False)
    voucher_id: Optional[UUID] = Field(default=None)
    period_start: date = Field(nullable=False)
    period_end: date = Field(nullable=False)
    depreciation_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    accumulated_depreciation: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    book_value_after: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )


__all__ = ["AssetCategory", "FixedAsset", "AssetDepreciationEntry"]
