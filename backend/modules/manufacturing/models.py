"""
Manufacturing Domain Models — Bill of Materials (BOM), Work Orders & Job Cards.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class BillOfMaterials(TenantBaseModel, table=True):
    """
    Manufacturing Bill of Materials (BOM) Recipe Header.
    """

    __tablename__ = "bill_of_materials"

    item_id: UUID = Field(index=True, nullable=False, description="Finished Good Item UUID")
    bom_code: str = Field(index=True, nullable=False, max_length=32)
    quantity: Decimal = Field(
        default=Decimal("1.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=1.0),
    )
    unit: str = Field(default="NOS", max_length=16)
    is_active: bool = Field(default=True, nullable=False)
    is_default: bool = Field(default=True, nullable=False)
    total_cost: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )


class BOMItem(TenantBaseModel, table=True):
    """
    Raw material / component line item in a Bill of Materials.
    """

    __tablename__ = "bom_item"

    bom_id: UUID = Field(index=True, nullable=False)
    item_id: UUID = Field(index=True, nullable=False, description="Component Item UUID")
    quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    unit: str = Field(default="NOS", max_length=16)
    scrap_percent: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(5, 2), nullable=False, default=0.0),
    )
    rate: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    amount: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )


class WorkOrder(TenantBaseModel, table=True):
    """
    Production Work Order.
    """

    __tablename__ = "work_order"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    bom_id: UUID = Field(nullable=False)
    item_id: UUID = Field(nullable=False)
    warehouse_id: Optional[UUID] = Field(default=None)
    order_number: str = Field(index=True, nullable=False, max_length=24)
    order_date: date = Field(nullable=False)
    planned_quantity: Decimal = Field(
        sa_column=Column(Numeric(14, 4), nullable=False),
    )
    produced_quantity: Decimal = Field(
        default=Decimal("0.0000"),
        sa_column=Column(Numeric(14, 4), nullable=False, default=0.0),
    )
    start_date: Optional[date] = Field(default=None)
    completion_date: Optional[date] = Field(default=None)
    status: str = Field(default="PLANNED", max_length=20)
    notes: Optional[str] = Field(default=None)


class JobCard(TenantBaseModel, table=True):
    """
    Shopfloor operation job card assigned to an operator/station.
    """

    __tablename__ = "job_card"

    work_order_id: UUID = Field(index=True, nullable=False)
    assigned_employee_id: Optional[UUID] = Field(default=None)
    job_number: str = Field(nullable=False, max_length=24)
    operation_name: str = Field(nullable=False, max_length=64)
    workstation: Optional[str] = Field(default=None, max_length=64)
    planned_hours: Decimal = Field(
        default=Decimal("1.00"),
        sa_column=Column(Numeric(6, 2), nullable=False, default=1.0),
    )
    actual_hours: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(6, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="OPEN", max_length=20)


__all__ = ["BillOfMaterials", "BOMItem", "WorkOrder", "JobCard"]
