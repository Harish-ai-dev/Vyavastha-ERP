"""
RMA (Return Merchandise Authorization) & Repairs Router under /api/v1/rma.
"""

from datetime import date
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.parties.models import Party
from modules.rma.models import RMACase

router = APIRouter(prefix="/api/v1/rma", tags=["RMA & Warranty Repairs"])


class RMACreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    invoice_id: Optional[UUID] = None
    rma_number: Optional[str] = None
    request_date: Optional[date] = None
    reason: str
    status: str = "REQUESTED"
    action_taken: str = "REPLACE"
    notes: Optional[str] = None


@router.get("")
@router.get("/")
def list_rma_cases(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    cases = list(
        session.exec(
            select(RMACase).where(RMACase.tenant_id == principal.tenant_id).order_by(RMACase.created_at.desc())
        ).all()
    )
    parties = {p.id: p.legal_name for p in session.exec(select(Party).where(Party.tenant_id == principal.tenant_id)).all()}
    return [
        {
            "id": str(c.id),
            "rma_number": c.rma_number,
            "party_id": str(c.party_id),
            "party_name": parties.get(c.party_id, "Customer"),
            "invoice_id": str(c.invoice_id) if c.invoice_id else None,
            "request_date": c.request_date.isoformat(),
            "reason": c.reason,
            "status": c.status,
            "action_taken": c.action_taken,
            "notes": c.notes,
            "created_at": c.created_at.isoformat(),
        }
        for c in cases
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_rma_case(
    payload: RMACreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> RMACase:
    r_date = payload.request_date or date.today()
    cnt = len(list(session.exec(select(RMACase).where(RMACase.tenant_id == principal.tenant_id)).all()))
    case = RMACase(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        party_id=payload.party_id,
        invoice_id=payload.invoice_id,
        rma_number=(payload.rma_number or f"RMA/{r_date.year}/{cnt + 1:04d}").strip(),
        request_date=r_date,
        reason=payload.reason.strip(),
        status=payload.status.upper(),
        action_taken=payload.action_taken.upper(),
        notes=payload.notes,
    )
    session.add(case)
    session.flush()
    return case


@router.patch("/{rma_id}/status")
def update_rma_status(
    rma_id: UUID,
    new_status: str = Query(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> RMACase:
    case = session.get(RMACase, rma_id)
    if not case or case.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="RMA Case not found")
    case.status = new_status.strip().upper()
    session.add(case)
    session.flush()
    return case


__all__ = ["router"]
