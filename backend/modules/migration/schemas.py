"""
Schemas for Generic Desktop Accounting Data Migration.
Provides strict Pydantic validation for importing accounts, items, units, and balances.
"""

from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class DesktopUnitInput(BaseModel):
    code: Optional[Any] = None
    name: str


class DesktopItemInput(BaseModel):
    code: Optional[Any] = None
    name: str
    print_name: Optional[str] = None
    hsn_sac: Optional[str] = None
    unit: Optional[str] = "NOS"
    purchase_price: Optional[Decimal] = Decimal("0.00")
    selling_price: Optional[Decimal] = Decimal("0.00")
    gst_rate: Optional[Decimal] = Decimal("18.00")
    opening_stock: Optional[Decimal] = Decimal("0.0000")


class DesktopAccountInput(BaseModel):
    code: Optional[Any] = None
    name: str
    print_name: Optional[str] = None
    parent_group: Optional[Any] = None
    account_type: Optional[str] = None  # Asset, Liability, Equity, Income, Expense
    opening_balance: Optional[Decimal] = Decimal("0.00")
    opening_balance_type: Optional[str] = "DEBIT"  # "DEBIT" or "CREDIT"


class DesktopMigrationPayload(BaseModel):
    units: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    items: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    accounts: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    parties: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    company_metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)


class DesktopMigrationResponse(BaseModel):
    status: str
    tenant_id: UUID
    accounts_imported: int
    items_imported: int
    parties_imported: int
    opening_journal_id: Optional[UUID] = None
    summary: Dict[str, Any]
