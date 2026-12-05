"""
Database Models for Tenants, Memberships, Number Series, and Accounting Ledgers.
Strictly adheres to Hard Rule 1 (No hardcoded business data), Hard Rule 8 (Forced RLS),
and Hard Rule 10 (Class-based architecture inheriting from TenantBaseModel).
"""

from datetime import date, datetime, timezone
from typing import Optional
from uuid import UUID, uuid4
from nomo.db import Field, NomoModel
from core.base.model import TenantBaseModel


class Tenant(TenantBaseModel, table=True):
    """
    Root Multi-Tenant Organization Entity.
    Stores statutory legal details and configuration established during Setup Wizard.
    """

    __tablename__ = "tenant"

    legal_name: str = Field(nullable=False, description="Legal Registered Entity Name")
    trade_name: Optional[str] = Field(default=None, description="Trade / DBA Name")
    address_line1: Optional[str] = Field(default=None, nullable=True, description="Premises / Street address")
    address_line2: Optional[str] = Field(default=None, description="Building / Area")
    city: Optional[str] = Field(default=None, nullable=True, description="City / Town")
    state: Optional[str] = Field(default=None, nullable=True, description="State / Province")
    pincode: Optional[str] = Field(default=None, nullable=True, max_length=6, description="6-digit Postal PIN Code")
    registration_type: str = Field(
        nullable=False,
        description="GST Registration Type: REGULAR, COMPOSITION, UNREGISTERED, SEZ",
    )
    gstin: Optional[str] = Field(
        default=None,
        max_length=15,
        index=True,
        description="15-character Goods & Services Tax Identification Number",
    )
    pan: Optional[str] = Field(
        default=None,
        nullable=True,
        max_length=10,
        index=True,
        description="10-character Permanent Account Number",
    )
    financial_year_start: date = Field(
        nullable=False,
        description="Start date of current financial year (e.g. 2026-04-01)",
    )
    books_start_date: date = Field(
        nullable=False,
        description="Date from which books of accounts are opened",
    )
    quotation_number_format: str = Field(
        nullable=False,
        max_length=16,
        description="Number series formatting template for quotations (max 16 chars)",
    )
    invoice_number_format: str = Field(
        nullable=False,
        max_length=16,
        description="Number series formatting template for tax invoices (max 16 chars)",
    )
    owner_name: str = Field(nullable=False, description="Authorized Signatory / Owner Name")
    owner_designation: str = Field(
        nullable=False,
        description="Designation of Authorized Signatory (e.g. Director, Proprietor)",
    )
    setup_completed_at: Optional[datetime] = Field(
        default=None,
        description="Timestamp when setup wizard was committed; gates Hard Rule 2",
    )


class TenantMembership(TenantBaseModel, table=True):
    """
    Links authenticated Supabase users (Auth UUID) to Tenant organizations with RBAC roles.
    """

    __tablename__ = "tenant_membership"

    user_id: UUID = Field(index=True, nullable=False, description="Supabase Auth User UUID")
    role: str = Field(
        default="owner",
        nullable=False,
        description="Organization RBAC role (owner, admin, accountant, staff)",
    )
    is_active: bool = Field(default=True, nullable=False)


class NumberSeries(TenantBaseModel, table=True):
    """
    Sequence counter and formatting configuration for document numbering series.
    """

    __tablename__ = "number_series"

    doc_type: str = Field(
        index=True,
        nullable=False,
        description="Document type ('QUOTATION', 'SALES_INVOICE')",
    )
    format_pattern: str = Field(
        max_length=16,
        nullable=False,
        description="Document formatting string, e.g. 'QT/{YYYY}/{SEQ:4}' (max 16 chars)",
    )
    current_seq: int = Field(default=0, nullable=False, description="Last generated sequence index")
    prefix: str = Field(nullable=False, description="Static prefix extracted from format pattern")


class TenantBranch(TenantBaseModel, table=True):
    """
    Multi-Branch / Physical Operating Location of a Tenant Organization.
    """

    __tablename__ = "tenant_branch"

    branch_code: str = Field(index=True, nullable=False, max_length=16)
    branch_name: str = Field(nullable=False, max_length=128)
    gstin: Optional[str] = Field(default=None, max_length=15)
    address_line1: str = Field(nullable=False)
    address_line2: Optional[str] = Field(default=None)
    city: str = Field(nullable=False, max_length=64)
    state: str = Field(nullable=False, max_length=64)
    state_code: str = Field(nullable=False, max_length=2)
    pincode: str = Field(nullable=False, max_length=6)
    phone: Optional[str] = Field(default=None, max_length=20)
    email: Optional[str] = Field(default=None, max_length=255)
    is_head_office: bool = Field(default=False, nullable=False)
    is_active: bool = Field(default=True, nullable=False)


class CostCenter(TenantBaseModel, table=True):
    """
    Cost Center / Department Profitability Division.
    """

    __tablename__ = "cost_center"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    code: str = Field(index=True, nullable=False, max_length=32)
    name: str = Field(nullable=False, max_length=128)
    parent_id: Optional[UUID] = Field(default=None)
    is_group: bool = Field(default=False, nullable=False)
    is_active: bool = Field(default=True, nullable=False)


class FiscalYear(TenantBaseModel, table=True):
    """
    Statutory Accounting Fiscal Year Period.
    """

    __tablename__ = "fiscal_year"

    name: str = Field(nullable=False, max_length=32)
    start_date: date = Field(nullable=False)
    end_date: date = Field(nullable=False)
    is_closed: bool = Field(default=False, nullable=False)


class Account(TenantBaseModel, table=True):
    """
    General Ledger Account within the Tenant's Chart of Accounts.
    """

    __tablename__ = "account"

    code: str = Field(index=True, nullable=False, description="Ledger code (e.g. 1100, 2100)")
    name: str = Field(nullable=False, description="Account title (e.g. Trade Receivables)")
    account_type: str = Field(
        nullable=False,
        description="Account category: Asset, Liability, Equity, Income, Expense",
    )
    parent_id: Optional[UUID] = Field(default=None, description="Parent account for sub-ledgers")
    is_active: bool = Field(default=True, nullable=False)


class AccountRoleMapping(TenantBaseModel, table=True):
    """
    Hard Rule 4: System role to account mapping.
    Posting transactions NEVER use hardcoded names or IDs; they look up accounts strictly by role.
    """

    __tablename__ = "account_role_mapping"

    role: str = Field(
        index=True,
        nullable=False,
        description="Standard posting role: receivable, payable, sales, output_cgst, output_sgst, output_igst, etc.",
    )
    account_id: UUID = Field(nullable=False, description="Mapped Ledger Account UUID")


__all__ = [
    "Tenant",
    "TenantBranch",
    "CostCenter",
    "FiscalYear",
    "TenantMembership",
    "NumberSeries",
    "Account",
    "AccountRoleMapping",
]
