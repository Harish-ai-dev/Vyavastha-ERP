"""
Trust & Verification API Router.
Includes public /verify/{token} and /api/v1/verify/{token} endpoints.
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query, status
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.documents.models import DocumentPrintLog
from modules.trust.schemas import (
    CompanyStampCreate,
    CompanyStampResponse,
    VerificationResponse,
)
from modules.trust.services import TrustService

router = APIRouter(tags=["Document Trust & Verification"])
audit_router = APIRouter(prefix="/api/v1/audit", tags=["Compliance & Audit Trail"])


@audit_router.get("")
@audit_router.get("/")
def list_audit_trail(
    limit: int = Query(100, ge=1, le=500),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    logs = list(
        session.exec(
            select(DocumentPrintLog)
            .where(DocumentPrintLog.tenant_id == principal.tenant_id)
            .order_by(DocumentPrintLog.created_at.desc())
            .limit(limit)
        ).all()
    )
    return [
        {
            "id": str(l.id),
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": str(l.entity_id),
            "document_number": l.document_number,
            "actor_user_id": str(l.user_id) if l.user_id else None,
            "actor_role": l.user_role,
            "ip_address": l.client_ip,
            "sha256_hash": l.sha256_hash,
            "timestamp": l.created_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/api/v1/verify/{token}", response_model=VerificationResponse)
@router.get("/verify/{token}", response_model=VerificationResponse)
def verify_document_token(
    token: str,
    session: Session = Depends(get_db),
) -> VerificationResponse:
    """
    Public document verification endpoint.
    Scanned from document QR code to verify cryptographic authenticity and integrity.
    """
    service = TrustService(session)
    return service.verify_token(token)


@router.post(
    "/api/v1/trust/stamps",
    response_model=CompanyStampResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_company_stamp(
    payload: CompanyStampCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CompanyStampResponse:
    service = TrustService(session)
    stamp = service.create_stamp(principal.tenant_id, payload)
    return CompanyStampResponse(
        id=stamp.id,
        tenant_id=stamp.tenant_id,
        name=stamp.name,
        image_storage_path=stamp.image_storage_path,
        width_mm=stamp.width_mm,
        height_mm=stamp.height_mm,
        opacity=stamp.opacity,
        is_active=stamp.is_active,
        created_at=stamp.created_at,
    )


@router.get(
    "/api/v1/trust/stamps/active",
    response_model=Optional[CompanyStampResponse],
)
def get_active_company_stamp(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Optional[CompanyStampResponse]:
    service = TrustService(session)
    stamp = service.get_active_stamp(principal.tenant_id)
    if not stamp:
        return None
    return CompanyStampResponse(
        id=stamp.id,
        tenant_id=stamp.tenant_id,
        name=stamp.name,
        image_storage_path=stamp.image_storage_path,
        width_mm=stamp.width_mm,
        height_mm=stamp.height_mm,
        opacity=stamp.opacity,
        is_active=stamp.is_active,
        created_at=stamp.created_at,
    )


__all__ = ["router", "audit_router"]
