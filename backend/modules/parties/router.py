"""
Parties API Router — Customer & Vendor endpoints under /api/v1/parties.
Requires setup completion (Hard Rule 2) and ES256 auth (Hard Rule 6).
"""

from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from nomo.db import Session

from core.config import settings
from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.parties.gstin_checksum import GstinChecksumValidator
from modules.parties.schemas import PartyCreate, PartyResponse, PartyUpdate
from modules.parties.services import PartyService

router = APIRouter(prefix="/api/v1/parties", tags=["Parties (Customers & Vendors)"])


@router.get("/next-code")
def get_next_party_code(
    party_type: str = Query("Customer"),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, str]:
    service = PartyService(session)
    return {"party_code": service.get_next_party_code(principal.tenant_id, party_type)}


@router.get("/verify-gstin/{gstin}")
def verify_party_gstin(
    gstin: str,
    principal: Principal = Depends(require_setup_completed),
) -> Dict[str, Any]:
    clean = gstin.strip().upper()
    valid, message = GstinChecksumValidator.verify(clean)
    return {
        "valid": valid,
        "gstin": clean,
        "message": message,
        "state_code": clean[:2] if len(clean) >= 2 else None,
        "pan": clean[2:12] if len(clean) >= 12 else None,
    }


@router.post("/upload-doc")
async def upload_party_document(
    file: UploadFile = File(...),
    principal: Principal = Depends(require_setup_completed),
) -> Dict[str, Any]:
    safe_name = Path(file.filename or "document.bin").name
    ext = Path(safe_name).suffix.lower()
    if ext not in {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".doc", ".docx", ".xls", ".xlsx"}:
        raise HTTPException(status_code=400, detail="Unsupported document file extension")
    dest_dir = settings.STORAGE_ROOT / "uploads" / str(principal.tenant_id) / "parties"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex[:12]}_{safe_name}"
    content = await file.read()
    (dest_dir / stored_name).write_bytes(content)
    return {"name": safe_name, "size": len(content), "url": f"/api/v1/parties/docs/{stored_name}"}


@router.post("", response_model=PartyResponse, status_code=status.HTTP_201_CREATED)
def create_party(
    payload: PartyCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PartyResponse:
    service = PartyService(session)
    return service.create_party(principal.tenant_id, payload)


@router.get("", response_model=List[PartyResponse])
def list_parties(
    party_type: Optional[str] = Query(None, description="'CUSTOMER' or 'VENDOR'"),
    search: Optional[str] = Query(None, description="Search by legal_name, trade_name, gstin, city"),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[PartyResponse]:
    service = PartyService(session)
    return service.list_parties(
        tenant_id=principal.tenant_id, party_type=party_type, search=search, limit=limit, offset=offset
    )


@router.get("/{party_id}", response_model=PartyResponse)
def get_party(
    party_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PartyResponse:
    service = PartyService(session)
    return service.get_by_id(party_id, tenant_id=principal.tenant_id)


@router.put("/{party_id}", response_model=PartyResponse)
@router.patch("/{party_id}", response_model=PartyResponse)
def update_party(
    party_id: UUID,
    payload: PartyUpdate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PartyResponse:
    service = PartyService(session)
    return service.update_party(party_id, payload, tenant_id=principal.tenant_id)


@router.delete("/{party_id}")
def delete_party(
    party_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    service = PartyService(session)
    return service.deactivate_party(party_id, tenant_id=principal.tenant_id)


__all__ = ["router"]
