"""
Fixed Assets & Depreciation Register Router under /api/v1/assets.
"""

from datetime import date
from decimal import Decimal
from typing import List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field as PydField
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.assets.models import AssetCategory, FixedAsset

router = APIRouter(prefix="/api/v1/assets", tags=["Fixed Assets"])


class AssetCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    category_id: Optional[UUID] = None
    asset_code: Optional[str] = None
    name: str = PydField(..., min_length=2, max_length=128)
    purchase_date: Optional[date] = None
    purchase_cost: Decimal = PydField(..., gt=Decimal("0.00"))
    salvage_value: Decimal = Decimal("0.00")
    useful_life_months: int = 60
    location: Optional[str] = None
    serial_number: Optional[str] = None
    status: str = "IN_SERVICE"


@router.get("")
@router.get("/")
def list_assets(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[FixedAsset]:
    return list(
        session.exec(
            select(FixedAsset)
            .where(FixedAsset.tenant_id == principal.tenant_id)
            .order_by(FixedAsset.created_at.desc())
        ).all()
    )


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_asset(
    payload: AssetCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> FixedAsset:
    cat_id = payload.category_id
    if not cat_id:
        cat = session.exec(
            select(AssetCategory).where(AssetCategory.tenant_id == principal.tenant_id)
        ).first()
        if not cat:
            cat = AssetCategory(
                id=uuid4(),
                tenant_id=principal.tenant_id,
                name="General Fixed Assets",
                depreciation_method="STRAIGHT_LINE",
                depreciation_rate=Decimal("15.00"),
                is_active=True,
            )
            session.add(cat)
            session.flush()
        cat_id = cat.id

    existing = list(session.exec(select(FixedAsset).where(FixedAsset.tenant_id == principal.tenant_id)).all())
    asset = FixedAsset(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        category_id=cat_id,
        asset_code=(payload.asset_code or f"AST-{len(existing) + 1:04d}").strip().upper(),
        name=payload.name.strip(),
        purchase_date=payload.purchase_date or date.today(),
        purchase_cost=payload.purchase_cost,
        salvage_value=payload.salvage_value,
        useful_life_months=payload.useful_life_months,
        location=payload.location,
        serial_number=payload.serial_number,
        status=payload.status.upper(),
    )
    session.add(asset)
    session.flush()
    return asset


@router.patch("/{asset_id}/status")
def update_asset_status(
    asset_id: UUID,
    new_status: str = Query(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> FixedAsset:
    asset = session.get(FixedAsset, asset_id)
    if not asset or asset.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Fixed Asset not found")
    asset.status = new_status.strip().upper()
    session.add(asset)
    session.flush()
    return asset


__all__ = ["router"]
