"""
Human Resources Domain Models — Employees, Attendance, Leaves & Payroll.
Adheres strictly to Hard Rule 8 (Forced RLS), Hard Rule 9 (Decimal/Numeric), and Hard Rule 10 (TenantBaseModel).
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Numeric
from nomo.db import Field
from core.base.model import TenantBaseModel


class Employee(TenantBaseModel, table=True):
    """
    Employee Master Record.
    """

    __tablename__ = "employee"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    employee_code: str = Field(index=True, nullable=False, max_length=24)
    first_name: str = Field(nullable=False, max_length=64)
    last_name: str = Field(nullable=False, max_length=64)
    gender: str = Field(default="MALE", max_length=16)
    date_of_birth: Optional[date] = Field(default=None)
    date_of_joining: date = Field(nullable=False)
    date_of_relieving: Optional[date] = Field(default=None)
    designation: str = Field(nullable=False, max_length=64)
    department: str = Field(index=True, nullable=False, max_length=64)
    email: Optional[str] = Field(default=None, max_length=255)
    mobile: Optional[str] = Field(default=None, max_length=20)
    emergency_contact: Optional[str] = Field(default=None, max_length=20)
    blood_group: Optional[str] = Field(default=None, max_length=8)
    pan_number: Optional[str] = Field(default=None, max_length=10)
    aadhaar_number: Optional[str] = Field(default=None, max_length=12)
    uan_number: Optional[str] = Field(default=None, max_length=12)
    pf_number: Optional[str] = Field(default=None, max_length=32)
    esi_number: Optional[str] = Field(default=None, max_length=32)
    bank_name: Optional[str] = Field(default=None, max_length=128)
    bank_account_number: Optional[str] = Field(default=None, max_length=34)
    bank_ifsc_code: Optional[str] = Field(default=None, max_length=11)
    status: str = Field(default="ACTIVE", max_length=20)
    ctc: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    basic_salary: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    hra: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    special_allowance: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    pf_applicable: bool = Field(default=True, nullable=False)
    esi_applicable: bool = Field(default=False, nullable=False)
    pt_applicable: bool = Field(default=True, nullable=False)
    tds_applicable: bool = Field(default=False, nullable=False)
    address_line1: Optional[str] = Field(default=None)
    address_line2: Optional[str] = Field(default=None)
    city: Optional[str] = Field(default=None, max_length=64)
    state: Optional[str] = Field(default=None, max_length=64)
    pincode: Optional[str] = Field(default=None, max_length=6)


class AttendanceRecord(TenantBaseModel, table=True):
    """
    Daily attendance punch/status entry per employee.
    """

    __tablename__ = "attendance_record"

    employee_id: UUID = Field(index=True, nullable=False)
    attendance_date: date = Field(index=True, nullable=False)
    status: str = Field(default="PRESENT", max_length=16)
    check_in: Optional[datetime] = Field(default=None)
    check_out: Optional[datetime] = Field(default=None)
    total_hours: Decimal = Field(
        default=Decimal("8.00"),
        sa_column=Column(Numeric(4, 2), nullable=False, default=8.0),
    )
    overtime_hours: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(4, 2), nullable=False, default=0.0),
    )
    late_minutes: int = Field(default=0, nullable=False)
    remarks: Optional[str] = Field(default=None)


class LeaveApplication(TenantBaseModel, table=True):
    """
    Employee leave application and approval workflow.
    """

    __tablename__ = "leave_application"

    employee_id: UUID = Field(index=True, nullable=False)
    leave_type: str = Field(default="CASUAL", max_length=16)
    from_date: date = Field(nullable=False)
    to_date: date = Field(nullable=False)
    total_days: Decimal = Field(
        default=Decimal("1.0"),
        sa_column=Column(Numeric(4, 1), nullable=False, default=1.0),
    )
    reason: str = Field(nullable=False)
    status: str = Field(default="PENDING", max_length=16)
    approved_by: Optional[UUID] = Field(default=None)
    approved_at: Optional[datetime] = Field(default=None)
    rejection_reason: Optional[str] = Field(default=None)


class PayrollEntry(TenantBaseModel, table=True):
    """
    Monthly payroll batch processing run.
    """

    __tablename__ = "payroll_entry"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    month: int = Field(nullable=False)
    year: int = Field(nullable=False)
    start_date: date = Field(nullable=False)
    end_date: date = Field(nullable=False)
    total_gross_pay: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_deductions: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_net_pay: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="DRAFT", max_length=16)
    payment_date: Optional[date] = Field(default=None)
    payment_voucher_id: Optional[UUID] = Field(default=None)
    created_by: Optional[UUID] = Field(default=None)


class Payslip(TenantBaseModel, table=True):
    """
    Individual monthly employee payslip.
    """

    __tablename__ = "payslip"

    payroll_entry_id: UUID = Field(index=True, nullable=False)
    employee_id: UUID = Field(index=True, nullable=False)
    month: int = Field(nullable=False)
    year: int = Field(nullable=False)
    working_days: Decimal = Field(
        default=Decimal("30.0"),
        sa_column=Column(Numeric(4, 1), nullable=False, default=30.0),
    )
    present_days: Decimal = Field(
        default=Decimal("30.0"),
        sa_column=Column(Numeric(4, 1), nullable=False, default=30.0),
    )
    leave_days: Decimal = Field(
        default=Decimal("0.0"),
        sa_column=Column(Numeric(4, 1), nullable=False, default=0.0),
    )
    absent_days: Decimal = Field(
        default=Decimal("0.0"),
        sa_column=Column(Numeric(4, 1), nullable=False, default=0.0),
    )
    basic: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    hra: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    allowances: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    gross_pay: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    pf_employee: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    pf_employer: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    esi_employee: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    esi_employer: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    professional_tax: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    tds: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    other_deductions: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    total_deductions: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    net_pay: Decimal = Field(
        default=Decimal("0.00"),
        sa_column=Column(Numeric(14, 2), nullable=False, default=0.0),
    )
    status: str = Field(default="GENERATED", max_length=16)
    payment_reference: Optional[str] = Field(default=None, max_length=64)


__all__ = ["Employee", "AttendanceRecord", "LeaveApplication", "PayrollEntry", "Payslip"]
