"""
Inventory API Router — Product master and stock movements under /api/v1/inventory.
"""

from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, UploadFile, status
from nomo.db import Session

from core.config import settings
from core.database import get_db
from core.security import Principal, require_setup_completed
from nomo.deps import get_nomo_context
from nomo.layers.layer9_context import NomoRequestContext
from nomo.layers.layer11_audit import NomoAuditOrchestrator
from modules.inventory.schemas import (
    ItemCreate,
    ItemResponse,
    ItemUpdate,
    ScanBarcodeRequest,
    StockAdjustmentRequest,
    StockEntryCreate,
    StockMovementResponse,
    WarehouseCreate,
)
from modules.inventory.services import InventoryService

router = APIRouter(prefix="/api/v1/inventory", tags=["Inventory (Items & Stock)"])


@router.post("/upload-image")
async def upload_item_image(
    file: UploadFile = File(...),
    principal: Principal = Depends(require_setup_completed),
) -> Dict[str, Any]:
    safe_name = Path(file.filename or "item.png").name
    ext = Path(safe_name).suffix.lower()
    if ext not in {".png", ".jpg", ".jpeg", ".webp", ".svg"}:
        raise HTTPException(status_code=400, detail="Unsupported image extension")
    dest_dir = settings.STORAGE_ROOT / "uploads" / str(principal.tenant_id) / "items"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex[:12]}_{safe_name}"
    content = await file.read()
    (dest_dir / stored_name).write_bytes(content)
    return {"name": safe_name, "size": len(content), "url": f"/api/v1/inventory/assets/{stored_name}"}


@router.post("/upload-doc")
async def upload_item_document(
    file: UploadFile = File(...),
    principal: Principal = Depends(require_setup_completed),
) -> Dict[str, Any]:
    safe_name = Path(file.filename or "doc.pdf").name
    ext = Path(safe_name).suffix.lower()
    if ext not in {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".doc", ".docx", ".xls", ".xlsx"}:
        raise HTTPException(status_code=400, detail="Unsupported document extension")
    dest_dir = settings.STORAGE_ROOT / "uploads" / str(principal.tenant_id) / "item_docs"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex[:12]}_{safe_name}"
    content = await file.read()
    (dest_dir / stored_name).write_bytes(content)
    return {"name": safe_name, "size": len(content), "url": f"/api/v1/inventory/docs/{stored_name}"}


@router.post("", response_model=ItemResponse, status_code=status.HTTP_201_CREATED)
@router.post("/items", response_model=ItemResponse, status_code=status.HTTP_201_CREATED)
def create_item(
    payload: ItemCreate,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    session: Session = Depends(get_db),
) -> ItemResponse:
    service = InventoryService(session)
    item = service.create_item(principal.tenant_id, payload)

    if ctx:
        NomoAuditOrchestrator.record(
            context=ctx,
            status_code=status.HTTP_201_CREATED,
            response_body={"item_id": str(item.id), "code": getattr(item, "sku", None) or str(item.id)},
            session=session,
        )

    return item


@router.post("/items/scan", response_model=ItemResponse)
def scan_item(
    code: Optional[str] = Query(None, description="Raw optical scanner gun string / barcode / item_id"),
    body: Optional[ScanBarcodeRequest] = Body(None),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ItemResponse:
    """Fast optical scanner gun endpoint accepting query `?code=` or JSON `{barcode}`."""
    raw = (code or (body.barcode if body else None) or (body.code if body else None) or "").strip()
    if not raw:
        raise HTTPException(status_code=400, detail="Barcode or item code is required")
    service = InventoryService(session)
    return service.scan_barcode(raw, tenant_id=principal.tenant_id)


@router.post("/adjustments", response_model=StockMovementResponse)
def create_stock_adjustment(
    payload: StockAdjustmentRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> StockMovementResponse:
    service = InventoryService(session)
    return service.adjust_stock(principal.tenant_id, payload)


@router.get("/warehouses")
def list_warehouses(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    return InventoryService(session).list_warehouses(principal.tenant_id)


@router.post("/warehouses", status_code=status.HTTP_201_CREATED)
def create_warehouse(
    payload: WarehouseCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    return InventoryService(session).create_warehouse(principal.tenant_id, payload)


@router.get("/stock-entries", response_model=List[StockMovementResponse])
def list_stock_entries(
    limit: int = Query(100, ge=1, le=500),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[StockMovementResponse]:
    return InventoryService(session).list_tenant_movements(principal.tenant_id, limit=limit)


@router.post("/stock-entries", response_model=StockMovementResponse, status_code=status.HTTP_201_CREATED)
def create_stock_entry(
    payload: StockEntryCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> StockMovementResponse:
    return InventoryService(session).create_stock_entry(principal.tenant_id, payload)


@router.get("/vanstock")
@router.get("/vanstock/{emp_id}")
def get_vanstock(
    emp_id: Optional[str] = None,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Returns active field warehouse / mobile van stock allocations for tenant."""
    items = InventoryService(session).list_items(tenant_id=principal.tenant_id, limit=500)
    return [
        {
            "item_id": str(it.id),
            "code": it.item_id or it.sku,
            "name": it.name,
            "unit": it.unit,
            "quantity": float(it.current_stock or 0),
            "employee_id": emp_id,
        }
        for it in items
        if (it.item_type or "").upper() == "GOODS"
    ]


@router.post("/vanstock/transfer")
def transfer_vanstock(
    employee_id: str = Query(...),
    item_id: UUID = Query(...),
    quantity: float = Query(..., gt=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    from decimal import Decimal
    mv = InventoryService(session).adjust_stock(
        principal.tenant_id,
        StockAdjustmentRequest(
            item_id=item_id,
            movement_type="OUT",
            quantity=Decimal(str(quantity)),
            reason=f"Van stock issue to employee {employee_id}",
        ),
    )
    return {"ok": True, "movement_id": str(mv.id), "balance_after": float(mv.balance_after)}


@router.get("", response_model=List[ItemResponse])
@router.get("/items", response_model=List[ItemResponse])
def list_items(
    item_type: Optional[str] = Query(None, description="'GOODS' | 'SERVICES'"),
    search: Optional[str] = Query(None, description="Search by name, SKU, item_id, HSN/SAC, barcode, brand"),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[ItemResponse]:
    service = InventoryService(session)
    return service.list_items(
        tenant_id=principal.tenant_id, item_type=item_type, search=search, limit=limit, offset=offset
    )


@router.get("/items/{item_id}", response_model=ItemResponse)
@router.get("/{item_id}", response_model=ItemResponse)
def get_item(
    item_id: str,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ItemResponse:
    """Retrieves item by ubiquitous commercial key (ITM-00001), barcode, SKU, or UUID."""
    service = InventoryService(session)
    return service.get_by_code_or_id(item_id, tenant_id=principal.tenant_id)


@router.put("/items/{item_id}", response_model=ItemResponse)
@router.put("/{item_id}", response_model=ItemResponse)
@router.patch("/items/{item_id}", response_model=ItemResponse)
@router.patch("/{item_id}", response_model=ItemResponse)
def update_item(
    item_id: str,
    payload: ItemUpdate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ItemResponse:
    service = InventoryService(session)
    target = service.get_by_code_or_id(item_id, tenant_id=principal.tenant_id)
    return service.update_item(target.id, payload, tenant_id=principal.tenant_id)


@router.delete("/items/{item_id}")
@router.delete("/{item_id}")
def delete_item(
    item_id: str,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    service = InventoryService(session)
    target = service.get_by_code_or_id(item_id, tenant_id=principal.tenant_id)
    return service.deactivate_item(target.id, tenant_id=principal.tenant_id)


@router.get("/items/{item_id}/movements", response_model=List[StockMovementResponse])
@router.get("/{item_id}/movements", response_model=List[StockMovementResponse])
def get_item_stock_movements(
    item_id: str,
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[StockMovementResponse]:
    service = InventoryService(session)
    target = service.get_by_code_or_id(item_id, tenant_id=principal.tenant_id)
    return service.list_movements(target.id, limit=limit, offset=offset)


__all__ = ["router"]
