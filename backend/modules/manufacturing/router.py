"""
Manufacturing, Work Orders & Field Job Dispatch Router under /api/v1/jobs and /api/v1/manufacturing.
"""

from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.inventory.models import Item
from modules.manufacturing.models import BillOfMaterials, JobCard, WorkOrder
from modules.tenants.models import CostCenter

router = APIRouter(prefix="/api/v1/jobs", tags=["Jobs & Work Dispatch"])
manufacturing_router = APIRouter(prefix="/api/v1/manufacturing", tags=["Manufacturing & BOM"])
projects_router = APIRouter(prefix="/api/v1/projects", tags=["Projects & Cost Centers"])


class JobCreateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    work_order_id: Optional[UUID] = None
    assigned_employee_id: Optional[UUID] = None
    job_number: Optional[str] = None
    operation_name: str = "Field Service / Work Order"
    workstation: Optional[str] = None
    planned_hours: Decimal = Decimal("4.00")


class CloseJobRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    job_id: UUID
    actual_hours: Optional[Decimal] = None
    status: str = "COMPLETED"


def _ensure_placeholder_work_order(session: Session, tenant_id: UUID) -> UUID:
    wo = session.exec(select(WorkOrder).where(WorkOrder.tenant_id == tenant_id)).first()
    if wo:
        return wo.id
    item = session.exec(select(Item).where(Item.tenant_id == tenant_id)).first()
    item_id = item.id if item else uuid4()
    bom = session.exec(select(BillOfMaterials).where(BillOfMaterials.tenant_id == tenant_id)).first()
    if not bom:
        bom = BillOfMaterials(
            id=uuid4(),
            tenant_id=tenant_id,
            item_id=item_id,
            bom_code="BOM-DEFAULT",
            is_active=True,
        )
        session.add(bom)
        session.flush()
    wo = WorkOrder(
        id=uuid4(),
        tenant_id=tenant_id,
        bom_id=bom.id,
        item_id=item_id,
        order_number="WO-0001",
        order_date=date.today(),
        planned_quantity=Decimal("1.0000"),
        status="IN_PROGRESS",
    )
    session.add(wo)
    session.flush()
    return wo.id


@router.get("")
@router.get("/")
def list_jobs(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[JobCard]:
    return list(
        session.exec(
            select(JobCard).where(JobCard.tenant_id == principal.tenant_id).order_by(JobCard.created_at.desc())
        ).all()
    )


@router.get("/{job_id}")
def get_job(
    job_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JobCard:
    job = session.get(JobCard, job_id)
    if not job or job.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Job Card not found")
    return job


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreateRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JobCard:
    wo_id = payload.work_order_id or _ensure_placeholder_work_order(session, principal.tenant_id)
    cnt = len(list(session.exec(select(JobCard).where(JobCard.tenant_id == principal.tenant_id)).all()))
    job = JobCard(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        work_order_id=wo_id,
        assigned_employee_id=payload.assigned_employee_id,
        job_number=(payload.job_number or f"JOB-{cnt + 1:04d}").strip().upper(),
        operation_name=payload.operation_name.strip(),
        workstation=payload.workstation,
        planned_hours=payload.planned_hours,
        status="OPEN",
    )
    session.add(job)
    session.flush()
    return job


@router.patch("/{job_id}/assign")
def assign_job(
    job_id: UUID,
    employee_id: UUID = Query(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JobCard:
    job = get_job(job_id=job_id, principal=principal, session=session)
    job.assigned_employee_id = employee_id
    job.status = "IN_PROGRESS"
    session.add(job)
    session.flush()
    return job


@router.patch("/{job_id}/cancel")
def cancel_job(
    job_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JobCard:
    job = get_job(job_id=job_id, principal=principal, session=session)
    job.status = "CANCELLED"
    session.add(job)
    session.flush()
    return job


@router.post("/close")
def close_job(
    payload: CloseJobRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JobCard:
    job = get_job(job_id=payload.job_id, principal=principal, session=session)
    if payload.actual_hours is not None:
        job.actual_hours = payload.actual_hours
    job.status = payload.status.upper()
    session.add(job)
    session.flush()
    return job


@manufacturing_router.get("/work-orders")
def list_work_orders(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[WorkOrder]:
    return list(
        session.exec(
            select(WorkOrder).where(WorkOrder.tenant_id == principal.tenant_id).order_by(WorkOrder.created_at.desc())
        ).all()
    )


@projects_router.get("")
@projects_router.get("/")
def list_projects(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    cost_centers = list(
        session.exec(
            select(CostCenter).where(CostCenter.tenant_id == principal.tenant_id, CostCenter.is_active == True)
        ).all()
    )
    work_orders = list(
        session.exec(select(WorkOrder).where(WorkOrder.tenant_id == principal.tenant_id)).all()
    )
    rows: List[Dict[str, Any]] = [
        {
            "id": str(cc.id),
            "project_name": cc.name,
            "project_type": "COST_CENTER",
            "customer_name": cc.code,
            "status": "ACTIVE",
            "percent_complete": 0,
            "estimated_revenue": 0.0,
            "actual_revenue": 0.0,
            "actual_cost": 0.0,
            "gross_profit": 0.0,
            "profit_margin_pct": 0.0,
            "task_count": 0,
        }
        for cc in cost_centers
    ]
    for wo in work_orders:
        pct = int((float(wo.produced_quantity or 0) / float(wo.planned_quantity or 1)) * 100) if wo.planned_quantity else 0
        rows.append({
            "id": str(wo.id),
            "project_name": wo.order_number,
            "project_type": "WORK_ORDER",
            "customer_name": "Internal Production",
            "status": wo.status,
            "percent_complete": min(100, max(0, pct)),
            "estimated_revenue": 0.0,
            "actual_revenue": 0.0,
            "actual_cost": 0.0,
            "gross_profit": 0.0,
            "profit_margin_pct": 0.0,
            "task_count": 1,
        })
    return rows


@projects_router.post("", status_code=status.HTTP_201_CREATED)
@projects_router.post("/", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    name = str(payload.get("project_name") or payload.get("name") or "New Project").strip()
    existing = list(session.exec(select(CostCenter).where(CostCenter.tenant_id == principal.tenant_id)).all())
    cc = CostCenter(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        code=f"PRJ-{len(existing) + 1:03d}",
        name=name,
        is_active=True,
    )
    session.add(cc)
    session.flush()
    return {"id": str(cc.id), "project_name": cc.name, "code": cc.code, "status": "ACTIVE"}


__all__ = ["router", "manufacturing_router", "projects_router"]
