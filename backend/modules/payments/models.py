"""
Payments Domain Models — Multi-Invoice Payments, Receipts, Contra & Allocations.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class PaymentVoucher(TenantBaseModel, table=True):
    """
    Header for Cash, Bank, Cheque, and Electronic payment/receipt vouchers.
    """

    __tablename__ = "payment_voucher"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    voucher_number: str = Field(index=True, nullable=False, max_length=24)
    voucher_date: date = Field(nullable=False)
    voucher_type: str = Field(
        default="PAYMENT",
        index=True,
        nullable=False,
        description="'PAYMENT' | 'RECEIPT' | 'CONTRA'",
    )
    mode_of_payment: str = Field(
        default="BANK_TRANSFER",
        nullable=False,
        description="'BANK_TRANSFER' | 'CASH' | 'CHEQUE' | 'UPI' | 'NEFT_RTGS' | 'CARD'",
    )
    party_type: str = Field(
        default="VENDOR",
        nullable=False,
        description="'CUSTOMER' | 'VENDOR' | 'EMPLOYEE' | 'OTHER'",
    )
    party_id: Optional[UUID] = Field(default=None, index=True)
    paid_from_account_id: UUID = Field(index=True, nullable=False)
    paid_to_account_id: UUID = Field(index=True, nullable=False)
    amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Total transaction amount in INR",
    )
    bank_charges: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    reference_number: Optional[str] = Field(default=None, max_length=64)
    reference_date: Optional[date] = Field(default=None)
    clearance_date: Optional[date] = Field(default=None)
    cheque_number: Optional[str] = Field(default=None, max_length=16)
    status: str = Field(
        default="POSTED",
        index=True,
        nullable=False,
        description="'DRAFT' | 'POSTED' | 'CANCELLED'",
    )
    narration: Optional[str] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class PaymentAllocation(TenantBaseModel, table=True):
    """
    Sub-allocation linking a single payment voucher across multiple sales invoices or purchase bills.
    """

    __tablename__ = "payment_allocation"

    payment_voucher_id: UUID = Field(index=True, nullable=False)
    document_type: str = Field(
        index=True,
        nullable=False,
        description="'SALES_INVOICE' | 'PURCHASE_BILL' | 'CREDIT_NOTE' | 'DEBIT_NOTE'",
    )
    document_id: UUID = Field(index=True, nullable=False)
    document_number: str = Field(nullable=False, max_length=32)
    allocated_amount: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
        description="Amount applied against this invoice/bill in INR",
    )
    outstanding_before: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )
    outstanding_after: Decimal = Field(
        sa_column=Column(Numeric(14, 2), nullable=False),
    )


__all__ = ["PaymentVoucher", "PaymentAllocation"]
