"""
Accounting Domain Models — General Ledger Journal Entries and Items.
Strictly adheres to Hard Rule 9 (Decimal in Python, NUMERIC in Postgres, Debits == Credits).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class JournalEntry(TenantBaseModel, table=True):
    """
    General Ledger Double-Entry Transaction Header.
    """

    __tablename__ = "journal_entry"

    entry_number: str = Field(
        index=True,
        nullable=False,
        description="Sequential voucher reference identifier",
    )
    entry_date: date = Field(nullable=False, description="Effective accounting posting date")
    reference_type: str = Field(
        index=True,
        nullable=False,
        description="Originating document type: 'SALES_INVOICE' | 'PURCHASE' | 'PAYMENT' | 'MANUAL'",
    )
    reference_id: UUID = Field(index=True, nullable=False, description="Source document UUID")
    narration: str = Field(nullable=False, description="Transaction business narration memo")
    total_debit: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Total balanced debits in INR",
    )
    total_credit: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Total balanced credits in INR",
    )


class JournalItem(TenantBaseModel, table=True):
    """
    Individual debit or credit posting row in a balanced journal entry.
    """

    __tablename__ = "journal_item"

    journal_entry_id: UUID = Field(
        index=True,
        nullable=False,
        description="Parent JournalEntry UUID",
    )
    account_id: UUID = Field(
        index=True,
        nullable=False,
        description="Target Account UUID",
    )
    debit: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Debit amount in INR",
    )
    credit: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Credit amount in INR",
    )
    narration: Optional[str] = Field(default=None, description="Line memo / remark")


class DailyBalanceCache(TenantBaseModel, table=True):
    """
    Pre-aggregated daily balance summary per account for instant reporting.
    Inspired by high-speed desktop accounting architectures (DailySum).
    """

    __tablename__ = "daily_balance_cache"

    account_id: UUID = Field(
        index=True,
        nullable=False,
        description="Target Account UUID",
    )
    balance_date: date = Field(
        index=True,
        nullable=False,
        description="Calendar posting date for accumulated daily totals",
    )
    debit_total: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Daily accumulated debits in INR",
    )
    credit_total: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="Daily accumulated credits in INR",
    )
    closing_balance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
        description="End of day cumulative net balance (Positive = Debit, Negative = Credit)",
    )


class BankAccount(TenantBaseModel, table=True):
    """
    Corporate Bank Account Profile linked to General Ledger Account.
    """

    __tablename__ = "bank_account"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    account_id: Optional[UUID] = Field(default=None, index=True)
    bank_name: str = Field(nullable=False, max_length=128)
    account_number: str = Field(nullable=False, max_length=34)
    ifsc_code: str = Field(nullable=False, max_length=11)
    branch_name: Optional[str] = Field(default=None, max_length=128)
    account_type: str = Field(default="CURRENT", max_length=32)
    currency: str = Field(default="INR", max_length=3)
    opening_balance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    current_balance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    upi_id: Optional[str] = Field(default=None, max_length=64)
    is_active: bool = Field(default=True, nullable=False)


class ChequeRecord(TenantBaseModel, table=True):
    """
    Post-Dated and Cleared Cheque Registry.
    """

    __tablename__ = "cheque_record"

    bank_account_id: Optional[UUID] = Field(default=None, index=True)
    party_id: Optional[UUID] = Field(default=None, index=True)
    voucher_id: Optional[UUID] = Field(default=None, index=True)
    cheque_number: str = Field(index=True, nullable=False, max_length=16)
    cheque_date: date = Field(nullable=False)
    clearance_date: Optional[date] = Field(default=None)
    amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    cheque_type: str = Field(default="OUTWARD", max_length=16)
    status: str = Field(
        default="ISSUED",
        index=True,
        max_length=16,
        description="'ISSUED' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED' | 'BOUNCED' | 'CANCELLED'",
    )
    payee_name: Optional[str] = Field(default=None, max_length=255)
    drawer_bank: Optional[str] = Field(default=None, max_length=128)
    utr_no: Optional[str] = Field(default=None, max_length=32)
    remarks: Optional[str] = Field(default=None)


class BankReconciliationEntry(TenantBaseModel, table=True):
    """
    Bank reconciliation statement run comparing bank balance with ledger balance.
    """

    __tablename__ = "bank_reconciliation_entry"

    bank_account_id: UUID = Field(index=True, nullable=False)
    statement_date: date = Field(nullable=False)
    statement_balance: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    book_balance: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    difference: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="DRAFT", max_length=16)
    reconciled_at: Optional[date] = Field(default=None)
    notes: Optional[str] = Field(default=None)


__all__ = [
    "JournalEntry",
    "JournalItem",
    "DailyBalanceCache",
    "BankAccount",
    "ChequeRecord",
    "BankReconciliationEntry",
]

