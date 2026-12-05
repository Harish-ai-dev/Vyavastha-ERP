"""Product catalog CRUD endpoints with alias for /api/inventory/items."""
from typing import List, Optional
from datetime import datetime
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from nomo.db import Session, select, or_

from database import get_session
from models.product import Product, ProductCreate, ProductUpdate
import security
import models.user

UPLOAD_DIR = Path(__file__).parent.parent / "uploads"

router = APIRouter(prefix="/products", tags=["Products"])
inventory_router = APIRouter(prefix="/inventory/items", tags=["Inventory Items"])
items_router = APIRouter(prefix="/items", tags=["Items"])


@router.get("", response_model=List[Product])
@inventory_router.get("", response_model=List[Product])
@items_router.get("", response_model=List[Product])
def list_products(
    search: Optional[str] = Query(None, description="Search by SKU, Name, Brand, or Category"),
    category: Optional[str] = Query(None, description="Filter by Category"),
    item_type: Optional[str] = Query(None, description="Filter by Item Type"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    limit: Optional[int] = Query(None, description="Max items to return"),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    query = select(Product).where(Product.super_user_id == current_user.super_user_id)
    
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.where(
            or_(
                Product.name.ilike(term),
                Product.sku.ilike(term),
                Product.brand.ilike(term),
                Product.category.ilike(term),
                Product.model_number.ilike(term),
                Product.hsn_sac_code.ilike(term),
            )
        )
    
    if category and category != "All":
        query = query.where(Product.category == category)
        
    if item_type and item_type != "All":
        query = query.where(Product.item_type == item_type)
        
    if is_active is not None:
        query = query.where(Product.is_active == is_active)

    if limit and limit > 0:
        query = query.limit(limit)
        
    return session.exec(query.order_by(Product.name)).all()


@router.get("/{product_id}", response_model=Product)
@inventory_router.get("/{product_id}", response_model=Product)
@items_router.get("/{product_id}", response_model=Product)
def get_product(
    product_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    product = session.get(Product, product_id)
    if not product or product.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.post("", response_model=Product, status_code=201)
@inventory_router.post("", response_model=Product, status_code=201)
@items_router.post("", response_model=Product, status_code=201)
def create_product(
    data: ProductCreate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    item_dict = data.model_dump()
    
    # Auto-generate SKU if blank
    if not item_dict.get("sku"):
        count = session.exec(
            select(Product).where(Product.super_user_id == current_user.super_user_id)
        ).all()
        prefix = "SRV" if item_dict.get("item_type") == "Service" else "ITM"
        item_dict["sku"] = f"{prefix}-{(len(count) + 1):04d}"

    now_iso = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    item_dict["created_at"] = now_iso
    item_dict["updated_at"] = now_iso
    item_dict["created_by"] = current_user.username or "Admin"
    item_dict["modified_by"] = current_user.username or "Admin"

    product = Product(**item_dict, super_user_id=current_user.super_user_id)
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@router.put("/{product_id}", response_model=Product)
@inventory_router.put("/{product_id}", response_model=Product)
@items_router.put("/{product_id}", response_model=Product)
def update_product(
    product_id: int,
    data: ProductUpdate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    product = session.get(Product, product_id)
    if not product or product.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = data.model_dump(exclude_unset=True)
    update_data["updated_at"] = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    update_data["modified_by"] = current_user.username or "Admin"

    for key, value in update_data.items():
        setattr(product, key, value)
    
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


@router.delete("/{product_id}")
@inventory_router.delete("/{product_id}")
@items_router.delete("/{product_id}")
def delete_product(
    product_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    product = session.get(Product, product_id)
    if not product or product.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Product not found")
    
    session.delete(product)
    session.commit()
    return {"ok": True}


@router.post("/bulk", response_model=List[Product], status_code=201)
@inventory_router.post("/bulk", response_model=List[Product], status_code=201)
def bulk_create_products(
    data: List[ProductCreate],
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Bulk create products scoped to the current tenant."""
    created_products = []
    now_iso = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    for item in data:
        item_dict = item.model_dump()
        item_dict["created_at"] = now_iso
        item_dict["updated_at"] = now_iso
        item_dict["created_by"] = current_user.username or "Admin"
        item_dict["modified_by"] = current_user.username or "Admin"
        product = Product(**item_dict, super_user_id=current_user.super_user_id)
        session.add(product)
        created_products.append(product)
    
    session.commit()
    for product in created_products:
        session.refresh(product)
        
    return created_products


@router.post("/upload-image")
@inventory_router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user)
):
    """Upload product image."""
    tenant_images_dir = UPLOAD_DIR / str(current_user.super_user_id) / "product_images"
    tenant_images_dir.mkdir(parents=True, exist_ok=True)
    file_path = tenant_images_dir / file.filename

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    relative_url = f"/uploads/{current_user.super_user_id}/product_images/{file.filename}"
    return {
        "ok": True,
        "name": file.filename,
        "url": relative_url,
        "size": len(content),
    }


@router.post("/upload-doc")
@inventory_router.post("/upload-doc")
async def upload_product_document(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user)
):
    """Upload product specification / data sheet document."""
    tenant_docs_dir = UPLOAD_DIR / str(current_user.super_user_id) / "product_documents"
    tenant_docs_dir.mkdir(parents=True, exist_ok=True)
    file_path = tenant_docs_dir / file.filename

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    relative_url = f"/uploads/{current_user.super_user_id}/product_documents/{file.filename}"
    return {
        "ok": True,
        "name": file.filename,
        "url": relative_url,
        "size": len(content),
    }
