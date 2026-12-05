"""
HR, Attendance & Payroll Domain Routers under /api/v1/hr and /api/v1/attendance.
Uses server-authoritative Decimal payroll math and PostgreSQL RLS models.
"""

from datetime import date, datetime, timezone
from decimal import Decimal
from io import BytesIO
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field as PydField
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.hr.models import AttendanceRecord, Employee, PayrollEntry, Payslip

router = APIRouter(prefix="/api/v1/hr", tags=["HR & Payroll"])
attendance_router = APIRouter(prefix="/api/v1/attendance", tags=["Attendance & Biometric Logs"])


class HREmployeeCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    employee_code: Optional[str] = None
    first_name: str
    last_name: str = ""
    designation: str = "Executive"
    department: str = "Operations"
    date_of_joining: Optional[date] = None
    email: Optional[str] = None
    mobile: Optional[str] = None
    ctc: Decimal = Decimal("0.00")
    basic_salary: Decimal = Decimal("0.00")
    hra: Decimal = Decimal("0.00")
    special_allowance: Decimal = Decimal("0.00")


class EmployeePayrollUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    ctc: Optional[Decimal] = None
    basic_salary: Optional[Decimal] = None
    hra: Optional[Decimal] = None
    special_allowance: Optional[Decimal] = None
    pf_applicable: Optional[bool] = None
    esi_applicable: Optional[bool] = None
    pt_applicable: Optional[bool] = None
    tds_applicable: Optional[bool] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None


class PunchRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    employee_id: UUID
    remarks: Optional[str] = None


class ManualAttendanceRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    employee_id: UUID
    attendance_date: date
    status: str = "PRESENT"
    total_hours: Decimal = Decimal("8.00")
    overtime_hours: Decimal = Decimal("0.00")
    remarks: Optional[str] = None


@router.get("/employees")
def list_hr_employees(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Employee]:
    return list(
        session.exec(
            select(Employee)
            .where(Employee.tenant_id == principal.tenant_id)
            .order_by(Employee.first_name.asc())
        ).all()
    )


@router.post("/employees", status_code=status.HTTP_201_CREATED)
def create_hr_employee(
    payload: HREmployeeCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Employee:
    existing = list(session.exec(select(Employee).where(Employee.tenant_id == principal.tenant_id)).all())
    emp = Employee(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        employee_code=(payload.employee_code or f"EMP-{len(existing) + 1:04d}").strip().upper(),
        first_name=payload.first_name.strip(),
        last_name=(payload.last_name or "").strip(),
        designation=payload.designation.strip(),
        department=payload.department.strip(),
        date_of_joining=payload.date_of_joining or date.today(),
        email=payload.email,
        mobile=payload.mobile,
        ctc=payload.ctc,
        basic_salary=payload.basic_salary,
        hra=payload.hra,
        special_allowance=payload.special_allowance,
        status="ACTIVE",
    )
    session.add(emp)
    session.flush()
    return emp


@router.put("/employees/{emp_id}/payroll")
def update_employee_payroll(
    emp_id: UUID,
    payload: EmployeePayrollUpdate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Employee:
    emp = session.get(Employee, emp_id)
    if not emp or emp.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Employee not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(emp, k, v)
    session.add(emp)
    session.flush()
    return emp


@router.get("/salary-slips")
def list_salary_slips(
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2000, le=2100),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Payslip]:
    stmt = select(Payslip).where(Payslip.tenant_id == principal.tenant_id)
    if month is not None:
        stmt = stmt.where(Payslip.month == month)
    if year is not None:
        stmt = stmt.where(Payslip.year == year)
    return list(session.exec(stmt.order_by(Payslip.year.desc(), Payslip.month.desc())).all())


@router.post("/salary-slips/generate", status_code=status.HTTP_201_CREATED)
def generate_salary_slips(
    month: int = Query(..., ge=1, le=12),
    year: int = Query(..., ge=2000, le=2100),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    employees = list(
        session.exec(
            select(Employee).where(Employee.tenant_id == principal.tenant_id, Employee.status == "ACTIVE")
        ).all()
    )
    if not employees:
        return {"generated": 0, "slips": []}

    import calendar
    _, last_day = calendar.monthrange(year, month)
    payroll_entry = PayrollEntry(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        month=month,
        year=year,
        start_date=date(year, month, 1),
        end_date=date(year, month, last_day),
        status="POSTED",
    )
    session.add(payroll_entry)

    slips: List[Payslip] = []
    tot_gross = Decimal("0.00")
    tot_ded = Decimal("0.00")
    tot_net = Decimal("0.00")

    for emp in employees:
        basic = Decimal(str(emp.basic_salary or 0))
        hra = Decimal(str(emp.hra or 0))
        allow = Decimal(str(emp.special_allowance or 0))
        gross = basic + hra + allow
        if gross == Decimal("0.00") and emp.ctc:
            monthly = (Decimal(str(emp.ctc)) / Decimal("12")).quantize(Decimal("0.01"))
            basic = (monthly * Decimal("0.50")).quantize(Decimal("0.01"))
            hra = (monthly * Decimal("0.20")).quantize(Decimal("0.01"))
            allow = monthly - basic - hra
            gross = monthly

        pf_emp = (basic * Decimal("0.12")).quantize(Decimal("0.01")) if emp.pf_applicable else Decimal("0.00")
        pt = Decimal("200.00") if (emp.pt_applicable and gross >= Decimal("15000.00")) else Decimal("0.00")
        ded = pf_emp + pt
        net = max(Decimal("0.00"), gross - ded)

        slip = Payslip(
            id=uuid4(),
            tenant_id=principal.tenant_id,
            payroll_entry_id=payroll_entry.id,
            employee_id=emp.id,
            month=month,
            year=year,
            basic=basic,
            hra=hra,
            allowances=allow,
            gross_pay=gross,
            pf_employee=pf_emp,
            pf_employer=pf_emp,
            professional_tax=pt,
            total_deductions=ded,
            net_pay=net,
            status="GENERATED",
        )
        session.add(slip)
        slips.append(slip)
        tot_gross += gross
        tot_ded += ded
        tot_net += net

    payroll_entry.total_gross_pay = tot_gross
    payroll_entry.total_deductions = tot_ded
    payroll_entry.total_net_pay = tot_net
    session.add(payroll_entry)
    session.flush()
    return {"generated": len(slips), "payroll_entry_id": str(payroll_entry.id), "slips": slips}


# ── Attendance (/api/v1/attendance) ───────────────────────────────────────────

@attendance_router.get("/today")
def get_today_attendance(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[AttendanceRecord]:
    today = date.today()
    return list(
        session.exec(
            select(AttendanceRecord).where(
                AttendanceRecord.tenant_id == principal.tenant_id,
                AttendanceRecord.attendance_date == today,
            )
        ).all()
    )


@attendance_router.get("/employee/{emp_id}")
def get_employee_attendance(
    emp_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[AttendanceRecord]:
    return list(
        session.exec(
            select(AttendanceRecord)
            .where(
                AttendanceRecord.tenant_id == principal.tenant_id,
                AttendanceRecord.employee_id == emp_id,
            )
            .order_by(AttendanceRecord.attendance_date.desc())
        ).all()
    )


@attendance_router.post("/punch-in", status_code=status.HTTP_201_CREATED)
def punch_in(
    payload: PunchRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> AttendanceRecord:
    today = date.today()
    now = datetime.now(timezone.utc)
    existing = session.exec(
        select(AttendanceRecord).where(
            AttendanceRecord.tenant_id == principal.tenant_id,
            AttendanceRecord.employee_id == payload.employee_id,
            AttendanceRecord.attendance_date == today,
        )
    ).first()
    if existing:
        if not existing.check_in:
            existing.check_in = now
            session.add(existing)
            session.flush()
        return existing

    rec = AttendanceRecord(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        employee_id=payload.employee_id,
        attendance_date=today,
        status="PRESENT",
        check_in=now,
        remarks=payload.remarks,
    )
    session.add(rec)
    session.flush()
    return rec


@attendance_router.post("/punch-out")
def punch_out(
    payload: PunchRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> AttendanceRecord:
    today = date.today()
    now = datetime.now(timezone.utc)
    rec = session.exec(
        select(AttendanceRecord).where(
            AttendanceRecord.tenant_id == principal.tenant_id,
            AttendanceRecord.employee_id == payload.employee_id,
            AttendanceRecord.attendance_date == today,
        )
    ).first()
    if not rec:
        raise HTTPException(status_code=404, detail="No active punch-in record found for today")
    rec.check_out = now
    if rec.check_in:
        in_dt = rec.check_in if rec.check_in.tzinfo else rec.check_in.replace(tzinfo=timezone.utc)
        hours = max(0.0, (now - in_dt).total_seconds() / 3600.0)
        rec.total_hours = Decimal(f"{hours:.2f}")
    session.add(rec)
    session.flush()
    return rec


@attendance_router.post("/manual", status_code=status.HTTP_201_CREATED)
def add_manual_attendance(
    payload: ManualAttendanceRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> AttendanceRecord:
    rec = AttendanceRecord(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        employee_id=payload.employee_id,
        attendance_date=payload.attendance_date,
        status=payload.status.upper(),
        total_hours=payload.total_hours,
        overtime_hours=payload.overtime_hours,
        remarks=payload.remarks,
    )
    session.add(rec)
    session.flush()
    return rec


@attendance_router.get("/{emp_id}/pdf")
def download_attendance_pdf(
    emp_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    records = get_employee_attendance(emp_id=emp_id, principal=principal, session=session)
    emp = session.get(Employee, emp_id)
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    _, h = A4
    y = h - 48
    c.setFont("Helvetica-Bold", 14)
    c.drawString(48, y, f"Attendance Sheet - {emp.first_name + ' ' + emp.last_name if emp else emp_id}")
    y -= 24
    c.setFont("Helvetica", 10)
    for r in records[:40]:
        c.drawString(48, y, f"{r.attendance_date} | {r.status} | Hours: {r.total_hours} | Remarks: {r.remarks or '-'}")
        y -= 16
        if y < 56:
            c.showPage()
            c.setFont("Helvetica", 10)
            y = h - 48
    c.save()
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="ATTENDANCE_{emp_id}.pdf"'},
    )


__all__ = ["router", "attendance_router"]
