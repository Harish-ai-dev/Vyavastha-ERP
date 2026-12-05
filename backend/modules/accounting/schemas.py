"""
Accounting Request and Response Schemas using Decimal types.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class JournalItemInput(BaseModel):
    account_role: Optional[str] = Field(None, description="Account Role (e.g. 'receivable', 'sales')")
    account_id: Optional[UUID] = Field(None, description="Direct Account UUID if role not used")
    debit: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    credit: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    narration: Optional[str] = None


class JournalEntryCreate(BaseModel):
    entry_date: date
    reference_type: str = Field(default="MANUAL")
    reference_id: Optional[UUID] = None
    narration: str = Field(..., min_length=2)
    items: List[JournalItemInput] = Field(..., min_length=2)


class JournalItemResponse(BaseModel):
    id: UUID
    account_id: UUID
    account_code: Optional[str] = None
    account_name: Optional[str] = None
    debit: Decimal
    credit: Decimal
    narration: Optional[str] = None


class JournalEntryResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    entry_number: str
    entry_date: date
    reference_type: str
    reference_id: UUID
    narration: str
    total_debit: Decimal
    total_credit: Decimal
    items: List[JournalItemResponse] = []
    created_at: datetime


class AccountBalanceResponse(BaseModel):
    account_id: UUID
    code: str
    name: str
    account_type: str
    role: Optional[str] = None
    total_debit: Decimal
    total_credit: Decimal
    balance: Decimal


__all__ = [
    "JournalItemInput",
    "JournalEntryCreate",
    "JournalItemResponse",
    "JournalEntryResponse",
    "AccountBalanceResponse",
]
