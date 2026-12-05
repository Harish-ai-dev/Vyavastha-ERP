"""
Tenders & GeM Bid Management Router under /api/v1/tenders.
"""

from datetime import datetime
from decimal import Decimal
from io import BytesIO
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.tenders.models import Tender

router = APIRouter(prefix="/api/v1/tenders", tags=["Tenders & GeM Bids"])


class TenderCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    tender_ref_no: Optional[str] = None
    title: str
    organization_name: str
    department: Optional[str] = None
    tender_type: str = "OPEN"
    category: str = "GOODS"
    tender_fee: Decimal = Decimal("0.00")
    emd_amount: Decimal = Decimal("0.00")
    emd_exemption: bool = False
    bid_submission_end: Optional[datetime] = None
    opening_date: Optional[datetime] = None
    tender_value: Decimal = Decimal("0.00")
    status: str = "DRAFT"
    gem_bid_id: Optional[str] = None
    tender_url: Optional[str] = None


@router.get("")
@router.get("/")
def list_tenders(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Tender]:
    return list(
        session.exec(
            select(Tender).where(Tender.tenant_id == principal.tenant_id).order_by(Tender.created_at.desc())
        ).all()
    )


@router.get("/{tender_id}")
def get_tender(
    tender_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Tender:
    tender = session.get(Tender, tender_id)
    if not tender or tender.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Tender not found")
    return tender


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_tender(
    payload: TenderCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Tender:
    cnt = len(list(session.exec(select(Tender).where(Tender.tenant_id == principal.tenant_id)).all()))
    tender = Tender(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        tender_ref_no=(payload.tender_ref_no or f"TND-{datetime.now().year}-{cnt + 1:04d}").strip(),
        title=payload.title.strip(),
        organization_name=payload.organization_name.strip(),
        department=payload.department,
        tender_type=payload.tender_type.upper(),
        category=payload.category.upper(),
        tender_fee=payload.tender_fee,
        emd_amount=payload.emd_amount,
        emd_exemption=payload.emd_exemption,
        bid_submission_end=payload.bid_submission_end,
        opening_date=payload.opening_date,
        tender_value=payload.tender_value,
        status=payload.status.upper(),
        gem_bid_id=payload.gem_bid_id,
        tender_url=payload.tender_url,
        created_by=principal.user_id,
    )
    session.add(tender)
    session.flush()
    return tender


@router.put("/{tender_id}")
def update_tender(
    tender_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Tender:
    tender = session.get(Tender, tender_id)
    if not tender or tender.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Tender not found")
    for k in (
        "title", "organization_name", "department", "tender_type", "category",
        "tender_fee", "emd_amount", "emd_exemption", "tender_value", "status",
        "gem_bid_id", "tender_url",
    ):
        if k in payload and payload[k] is not None:
            setattr(tender, k, payload[k])
    session.add(tender)
    session.flush()
    return tender


@router.patch("/{tender_id}/status")
def update_tender_status(
    tender_id: UUID,
    status: str = Query(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Tender:
    tender = session.get(Tender, tender_id)
    if not tender or tender.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Tender not found")
    tender.status = status.strip().upper()
    session.add(tender)
    session.flush()
    return tender


@router.get("/{tender_id}/pdf")
def download_tender_pdf(
    tender_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    tender = get_tender(tender_id=tender_id, principal=principal, session=session)
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    _, h = A4
    y = h - 48
    c.setFont("Helvetica-Bold", 14)
    c.drawString(48, y, f"TENDER DOSSIER - {tender.tender_ref_no}")
    y -= 24
    c.setFont("Helvetica", 10)
    for line in [
        f"Title: {tender.title}",
        f"Organization: {tender.organization_name}",
        f"Department: {tender.department or '-'}",
        f"Type: {tender.tender_type} | Category: {tender.category}",
        f"GeM Bid ID: {tender.gem_bid_id or '-'}",
        f"Estimated Value: Rs.{tender.tender_value} | EMD: Rs.{tender.emd_amount}",
        f"Status: {tender.status}",
    ]:
        c.drawString(48, y, line[:110])
        y -= 18
    c.save()
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="TENDER_{tender.tender_ref_no}.pdf"'},
    )


__all__ = ["router"]
