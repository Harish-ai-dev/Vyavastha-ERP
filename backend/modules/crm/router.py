"""
CRM Leads & Pipeline Opportunities Router under /api/v1/crm.
"""

from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.crm.models import CRMLead, CRMOpportunity

router = APIRouter(prefix="/api/v1/crm", tags=["CRM & Pipeline"])


class CRMLeadCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    lead_code: Optional[str] = None
    name: str
    company_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    source: str = "WEBSITE"
    status: str = "NEW"
    notes: Optional[str] = None


class CRMOpportunityCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    lead_id: Optional[UUID] = None
    party_id: Optional[UUID] = None
    title: str
    stage: str = "PROSPECTING"
    expected_value: Decimal = Decimal("0.00")
    probability_percent: Decimal = Decimal("10.00")
    close_date: Optional[date] = None
    notes: Optional[str] = None


@router.get("/leads")
def list_leads(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[CRMLead]:
    return list(
        session.exec(
            select(CRMLead).where(CRMLead.tenant_id == principal.tenant_id).order_by(CRMLead.created_at.desc())
        ).all()
    )


@router.post("/leads", status_code=status.HTTP_201_CREATED)
def create_lead(
    payload: CRMLeadCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CRMLead:
    cnt = len(list(session.exec(select(CRMLead).where(CRMLead.tenant_id == principal.tenant_id)).all()))
    lead = CRMLead(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        assigned_to_user_id=principal.user_id,
        lead_code=(payload.lead_code or f"LEAD-{cnt + 1:04d}").strip().upper(),
        name=payload.name.strip(),
        company_name=payload.company_name,
        email=payload.email,
        phone=payload.phone,
        source=payload.source.upper(),
        status=payload.status.upper(),
        notes=payload.notes,
    )
    session.add(lead)
    session.flush()
    return lead


@router.put("/leads/{lead_id}")
def update_lead(
    lead_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CRMLead:
    lead = session.get(CRMLead, lead_id)
    if not lead or lead.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="CRM Lead not found")
    for k in ("name", "company_name", "email", "phone", "source", "status", "notes"):
        if k in payload and payload[k] is not None:
            setattr(lead, k, payload[k])
    session.add(lead)
    session.flush()
    return lead


@router.get("/opportunities")
def list_opportunities(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[CRMOpportunity]:
    return list(
        session.exec(
            select(CRMOpportunity)
            .where(CRMOpportunity.tenant_id == principal.tenant_id)
            .order_by(CRMOpportunity.created_at.desc())
        ).all()
    )


@router.post("/opportunities", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: CRMOpportunityCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CRMOpportunity:
    opp = CRMOpportunity(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        lead_id=payload.lead_id,
        party_id=payload.party_id,
        assigned_to_user_id=principal.user_id,
        title=payload.title.strip(),
        stage=payload.stage.upper(),
        expected_value=payload.expected_value,
        probability_percent=payload.probability_percent,
        close_date=payload.close_date,
        notes=payload.notes,
    )
    session.add(opp)
    session.flush()
    return opp


@router.put("/opportunities/{opp_id}")
def update_opportunity(
    opp_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CRMOpportunity:
    opp = session.get(CRMOpportunity, opp_id)
    if not opp or opp.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="CRM Opportunity not found")
    for k in ("title", "stage", "expected_value", "probability_percent", "close_date", "notes"):
        if k in payload and payload[k] is not None:
            setattr(opp, k, payload[k])
    session.add(opp)
    session.flush()
    return opp


__all__ = ["router"]
