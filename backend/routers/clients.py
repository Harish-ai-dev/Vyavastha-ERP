"""Client CRUD endpoints with aliases for /api/customers and /api/vendors."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from nomo.db import Session, select, or_
from pathlib import Path

from database import get_session
from models.client import Client, ClientCreate, ClientUpdate
import security
import models.user

UPLOAD_DIR = Path(__file__).parent.parent / "uploads"

router = APIRouter(prefix="/clients", tags=["Clients"])
customers_router = APIRouter(prefix="/customers", tags=["Customers"])
vendors_router = APIRouter(prefix="/vendors", tags=["Vendors"])
parties_router = APIRouter(prefix="/parties", tags=["Parties"])


# ── Tenant-safe helper ────────────────────────────────────────────────────────

def get_client_or_404(client_id: int, user: models.user.User, session: Session) -> Client:
    """
    Fetch a Client by ID, enforcing tenant boundary.
    Returns 404 (not 403) to avoid confirming the existence of another tenant's data.
    """
    client = session.get(Client, client_id)
    if not client or client.super_user_id != user.super_user_id:
        raise HTTPException(status_code=404, detail="Client not found")
    return client


@router.get("", response_model=List[Client])
@customers_router.get("", response_model=List[Client])
@vendors_router.get("", response_model=List[Client])
@parties_router.get("", response_model=List[Client])
def list_clients(
    search: Optional[str] = Query(None, description="Search by client name, email, or phone"),
    party_type: Optional[str] = Query(None, description="Filter by party type: Customer, Supplier/Vendor, Both"),
    limit: Optional[int] = Query(None, description="Max records to return"),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Get all clients with optional search and party_type filtering."""
    query = select(Client).where(Client.super_user_id == current_user.super_user_id)
    
    if party_type and party_type.strip():
        pt = party_type.strip().lower()
        if pt in ("customer", "debtor"):
            query = query.where(or_(
                Client.party_type.ilike("Customer%"),
                Client.party_type.ilike("Both%"),
                Client.group_name.ilike("%Debtor%")
            ))
        elif pt in ("vendor", "supplier", "creditor"):
            query = query.where(or_(
                Client.party_type.ilike("Supplier%"),
                Client.party_type.ilike("Vendor%"),
                Client.party_type.ilike("Both%"),
                Client.group_name.ilike("%Creditor%")
            ))

    if isinstance(search, str) and search.strip():
        s = f"%{search.strip()}%"
        query = query.where(or_(
            Client.name.ilike(s),
            Client.email.ilike(s),
            Client.phone.ilike(s),
            Client.gst_no.ilike(s)
        ))

    if limit and limit > 0:
        query = query.limit(limit)

    return session.exec(query.order_by(Client.name)).all()


@router.get("/{client_id}/quotes")
@customers_router.get("/{client_id}/quotes")
def get_client_quotes(
    client_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Retrieve all quotations belonging to a specific client."""
    from models.quotation import Quotation
    return session.exec(
        select(Quotation)
        .where(Quotation.super_user_id == current_user.super_user_id)
        .where(Quotation.client_id == client_id)
        .order_by(Quotation.id.desc())
    ).all()


import re

def generate_next_party_code(session: Session, super_user_id: int, party_type: str = "Customer") -> str:
    """Generate sequential 4-digit party code starting at 0001 (e.g. PART-0001, SUPP-0001)."""
    pt = (party_type or "Customer").strip().lower()
    prefix = "SUPP" if pt in ("supplier", "vendor") else "PART"
    existing_codes = session.exec(
        select(Client.party_code).where(Client.super_user_id == super_user_id)
    ).all()
    max_num = 0
    for code in existing_codes:
        if not code:
            continue
        m = re.search(r"(\d+)$", str(code).strip())
        if m:
            try:
                num = int(m.group(1))
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    next_num = max_num + 1
    return f"{prefix}-{str(next_num).zfill(4)}"


@router.get("/next-code")
@customers_router.get("/next-code")
@vendors_router.get("/next-code")
@parties_router.get("/next-code")
def get_next_party_code_endpoint(
    party_type: str = Query("Customer", description="Party type: Customer, Supplier, Both"),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Retrieve next auto-incrementing sequential party code starting from 0001."""
    next_code = generate_next_party_code(session, current_user.super_user_id, party_type)
    return {"party_code": next_code}


@router.get("/{client_id}", response_model=Client)
@customers_router.get("/{client_id}", response_model=Client)
@vendors_router.get("/{client_id}", response_model=Client)
@parties_router.get("/{client_id}", response_model=Client)
def get_client(
    client_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Get a single client by ID."""
    client = session.get(Client, client_id)
    if not client or client.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Client not found")
    return client


@router.post("", response_model=Client, status_code=201)
@customers_router.post("", response_model=Client, status_code=201)
@vendors_router.post("", response_model=Client, status_code=201)
@parties_router.post("", response_model=Client, status_code=201)
def create_client(
    data: ClientCreate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Create a new client with guaranteed sequential party_code."""
    dump = data.model_dump()
    code = (dump.get("party_code") or "").strip()
    if not code or code in ("CODE-PENDING", "AUTO", ""):
        dump["party_code"] = generate_next_party_code(session, current_user.super_user_id, dump.get("party_type", "Customer"))
    client = Client(**dump, super_user_id=current_user.super_user_id)
    session.add(client)
    session.commit()
    session.refresh(client)
    return client


@router.put("/{client_id}", response_model=Client)
@customers_router.put("/{client_id}", response_model=Client)
@vendors_router.put("/{client_id}", response_model=Client)
@parties_router.put("/{client_id}", response_model=Client)
def update_client(
    client_id: int,
    data: ClientUpdate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Update an existing client."""
    client = session.get(Client, client_id)
    if not client or client.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Client not found")
    
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(client, key, value)
    
    session.add(client)
    session.commit()
    session.refresh(client)
    return client


@router.delete("/{client_id}")
@customers_router.delete("/{client_id}")
@vendors_router.delete("/{client_id}")
@parties_router.delete("/{client_id}")
def delete_client(
    client_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Delete a client."""
    client = session.get(Client, client_id)
    if not client or client.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="Client not found")
    
    session.delete(client)
    session.commit()
    return {"ok": True}


@router.post("/bulk", response_model=List[Client], status_code=201)
@customers_router.post("/bulk", response_model=List[Client], status_code=201)
@vendors_router.post("/bulk", response_model=List[Client], status_code=201)
def bulk_create_clients(
    data: List[ClientCreate],
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Bulk create clients scoped to the current tenant."""
    created_clients = []
    for item in data:
        client = Client(**item.model_dump(), super_user_id=current_user.super_user_id)
        session.add(client)
        created_clients.append(client)
    
    session.commit()
    for client in created_clients:
        session.refresh(client)
        
    return created_clients


@router.post("/upload-doc")
@customers_router.post("/upload-doc")
@vendors_router.post("/upload-doc")
async def upload_party_document(
    file: UploadFile = File(...),
    current_user: models.user.User = Depends(security.get_current_user)
):
    """Upload document attachment for party master."""
    tenant_docs_dir = UPLOAD_DIR / str(current_user.super_user_id) / "party_documents"
    tenant_docs_dir.mkdir(parents=True, exist_ok=True)
    file_path = tenant_docs_dir / file.filename

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    relative_url = f"/uploads/{current_user.super_user_id}/party_documents/{file.filename}"
    return {
        "ok": True,
        "name": file.filename,
        "url": relative_url,
        "size": len(content),
    }
