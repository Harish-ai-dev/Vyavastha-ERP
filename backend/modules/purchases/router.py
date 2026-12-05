"""
Purchases, Supplier Quotations, Goods Receipts (GRN), Debit Notes & SCM Routers.
"""

from datetime import date
from decimal import Decimal
from io import BytesIO
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field as PydField
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.parties.models import Party
from modules.purchases.models import (
    DebitNote,
    GoodsReceiptNote,
    PurchaseOrder,
    SupplierQuotation,
)
from modules.purchases.schemas import PurchaseBillCreate, PurchaseBillResponse
from modules.purchases.services import PurchaseService
from modules.tenants.models import Tenant

router = APIRouter(prefix="/api/v1/purchases", tags=["Purchases & Vendor Bills"])
supplier_quotations_router = APIRouter(prefix="/api/v1/supplier-quotations", tags=["Supplier Quotations"])
purchase_receipts_router = APIRouter(prefix="/api/v1/purchase-receipts", tags=["Purchase Receipts (GRN)"])
debit_notes_router = APIRouter(prefix="/api/v1/debit-notes", tags=["Debit Notes"])
scm_router = APIRouter(prefix="/api/v1/scm", tags=["Supply Chain Management"])


class SupplierQuotationCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    quote_number: Optional[str] = None
    quote_date: Optional[date] = None
    valid_until: Optional[date] = None
    taxable_amount: Decimal = PydField(..., ge=Decimal("0.00"))
    cgst_amount: Decimal = Decimal("0.00")
    sgst_amount: Decimal = Decimal("0.00")
    igst_amount: Decimal = Decimal("0.00")
    grand_total: Optional[Decimal] = None
    notes: Optional[str] = None


class GoodsReceiptCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    purchase_order_id: Optional[UUID] = None
    grn_number: Optional[str] = None
    grn_date: Optional[date] = None
    supplier_challan_number: Optional[str] = None
    supplier_invoice_number: Optional[str] = None
    transporter_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    notes: Optional[str] = None


class DebitNoteCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    bill_id: Optional[UUID] = None
    note_number: Optional[str] = None
    note_date: Optional[date] = None
    reason: str = "PURCHASE_RETURN"
    taxable_amount: Decimal = PydField(..., ge=Decimal("0.00"))
    cgst_amount: Decimal = Decimal("0.00")
    sgst_amount: Decimal = Decimal("0.00")
    igst_amount: Decimal = Decimal("0.00")
    grand_total: Optional[Decimal] = None
    notes: Optional[str] = None


def _build_pdf(title: str, lines: List[str]) -> bytes:
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    _, height = A4
    y = height - 48
    c.setFont("Helvetica-Bold", 14)
    c.drawString(48, y, title)
    y -= 24
    c.setFont("Helvetica", 10)
    for line in lines:
        if y < 56:
            c.showPage()
            c.setFont("Helvetica", 10)
            y = height - 48
        c.drawString(48, y, str(line)[:110])
        y -= 16
    c.save()
    return buf.getvalue()


@router.post("", response_model=PurchaseBillResponse, status_code=status.HTTP_201_CREATED)
@router.post("/bills", response_model=PurchaseBillResponse, status_code=status.HTTP_201_CREATED)
def create_purchase_bill(
    payload: PurchaseBillCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PurchaseBillResponse:
    service = PurchaseService(session)
    bill = service.create_bill(principal.tenant_id, payload)
    return service.get_bill_with_items(bill.id)


@router.get("", response_model=List[PurchaseBillResponse])
@router.get("/bills", response_model=List[PurchaseBillResponse])
def list_purchase_bills(
    party_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    payment_status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[PurchaseBillResponse]:
    service = PurchaseService(session)
    bills = service.list_bills(
        tenant_id=principal.tenant_id,
        party_id=party_id,
        status=status,
        payment_status=payment_status,
        limit=limit,
        offset=offset,
    )
    return [service.get_bill_with_items(b.id, tenant_id=principal.tenant_id) for b in bills]


@router.get("/{bill_id}", response_model=PurchaseBillResponse)
@router.get("/bills/{bill_id}", response_model=PurchaseBillResponse)
def get_purchase_bill(
    bill_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PurchaseBillResponse:
    return PurchaseService(session).get_bill_with_items(bill_id, tenant_id=principal.tenant_id)


@router.put("/{bill_id}", response_model=PurchaseBillResponse)
@router.put("/bills/{bill_id}", response_model=PurchaseBillResponse)
def update_purchase_bill(
    bill_id: UUID,
    payload: PurchaseBillCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PurchaseBillResponse:
    service = PurchaseService(session)
    bill = service.update_bill(principal.tenant_id, bill_id, payload)
    return service.get_bill_with_items(bill.id, tenant_id=principal.tenant_id)


@router.get("/{bill_id}/pdf")
@router.get("/{bill_id}/print")
@router.get("/bills/{bill_id}/pdf")
@router.get("/bills/{bill_id}/print")
def print_purchase_bill_pdf(
    bill_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    bill = PurchaseService(session).get_bill_with_items(bill_id, tenant_id=principal.tenant_id)
    tenant = session.get(Tenant, principal.tenant_id)
    lines = [
        f"Company: {(tenant.trade_name or tenant.legal_name) if tenant else ''}",
        f"Vendor: {bill.supplier_name or str(bill.party_id)}",
        f"Bill Number: {bill.bill_number}   Date: {bill.bill_date}   Due: {bill.due_date}",
        f"Place of Supply: {bill.place_of_supply}   Status: {bill.status} ({bill.payment_status})",
        "-" * 72,
    ]
    for idx, it in enumerate(bill.items, 1):
        lines.append(f"{idx}. {it.description} | HSN: {it.hsn_sac} | {it.quantity} {it.unit} x Rs.{it.unit_price} = Rs.{it.line_total}")
    lines.extend([
        "-" * 72,
        f"Taxable: Rs.{bill.taxable_amount} | CGST: Rs.{bill.cgst_amount} | SGST: Rs.{bill.sgst_amount} | IGST: Rs.{bill.igst_amount}",
        f"Grand Total: Rs.{bill.grand_total}",
    ])
    pdf_bytes = _build_pdf(f"PURCHASE VOUCHER - {bill.bill_number}", lines)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="PURCHASE_{bill.bill_number}.pdf"'},
    )


# ── Supplier Quotations (/api/v1/supplier-quotations) ─────────────────────────

@supplier_quotations_router.get("")
def list_supplier_quotations(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[SupplierQuotation]:
    return list(
        session.exec(
            select(SupplierQuotation)
            .where(SupplierQuotation.tenant_id == principal.tenant_id)
            .order_by(SupplierQuotation.quote_date.desc())
        ).all()
    )


@supplier_quotations_router.get("/{sq_id}")
def get_supplier_quotation(
    sq_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SupplierQuotation:
    sq = session.get(SupplierQuotation, sq_id)
    if not sq or sq.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Supplier Quotation not found")
    return sq


@supplier_quotations_router.post("", status_code=status.HTTP_201_CREATED)
def create_supplier_quotation(
    payload: SupplierQuotationCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SupplierQuotation:
    q_date = payload.quote_date or date.today()
    cnt = len(list(session.exec(select(SupplierQuotation).where(SupplierQuotation.tenant_id == principal.tenant_id)).all()))
    total = payload.grand_total if payload.grand_total is not None else (
        payload.taxable_amount + payload.cgst_amount + payload.sgst_amount + payload.igst_amount
    )
    sq = SupplierQuotation(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        party_id=payload.party_id,
        quote_number=(payload.quote_number or f"SQ/{q_date.year}/{cnt + 1:04d}").strip(),
        quote_date=q_date,
        valid_until=payload.valid_until,
        subtotal=payload.taxable_amount,
        taxable_amount=payload.taxable_amount,
        cgst_amount=payload.cgst_amount,
        sgst_amount=payload.sgst_amount,
        igst_amount=payload.igst_amount,
        grand_total=total,
        notes=payload.notes,
    )
    session.add(sq)
    session.flush()
    return sq


@supplier_quotations_router.put("/{sq_id}")
def update_supplier_quotation(
    sq_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SupplierQuotation:
    sq = session.get(SupplierQuotation, sq_id)
    if not sq or sq.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Supplier Quotation not found")
    for k in ("status", "notes", "valid_until"):
        if k in payload and payload[k] is not None:
            setattr(sq, k, payload[k])
    session.add(sq)
    session.flush()
    return sq


# ── Purchase Receipts GRN (/api/v1/purchase-receipts) ─────────────────────────

@purchase_receipts_router.get("")
def list_purchase_receipts(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[GoodsReceiptNote]:
    return list(
        session.exec(
            select(GoodsReceiptNote)
            .where(GoodsReceiptNote.tenant_id == principal.tenant_id)
            .order_by(GoodsReceiptNote.grn_date.desc())
        ).all()
    )


@purchase_receipts_router.get("/{grn_id}")
def get_purchase_receipt(
    grn_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> GoodsReceiptNote:
    grn = session.get(GoodsReceiptNote, grn_id)
    if not grn or grn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Purchase Receipt not found")
    return grn


@purchase_receipts_router.post("", status_code=status.HTTP_201_CREATED)
def create_purchase_receipt(
    payload: GoodsReceiptCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> GoodsReceiptNote:
    g_date = payload.grn_date or date.today()
    cnt = len(list(session.exec(select(GoodsReceiptNote).where(GoodsReceiptNote.tenant_id == principal.tenant_id)).all()))
    grn = GoodsReceiptNote(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        party_id=payload.party_id,
        purchase_order_id=payload.purchase_order_id,
        grn_number=(payload.grn_number or f"GRN/{g_date.year}/{cnt + 1:04d}").strip(),
        grn_date=g_date,
        supplier_challan_number=payload.supplier_challan_number,
        supplier_invoice_number=payload.supplier_invoice_number,
        transporter_name=payload.transporter_name,
        vehicle_number=payload.vehicle_number,
        notes=payload.notes,
        created_by=principal.user_id,
    )
    session.add(grn)
    session.flush()
    return grn


@purchase_receipts_router.put("/{grn_id}")
def update_purchase_receipt(
    grn_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> GoodsReceiptNote:
    grn = session.get(GoodsReceiptNote, grn_id)
    if not grn or grn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Purchase Receipt not found")
    for k in ("status", "inspection_status", "transporter_name", "vehicle_number", "notes"):
        if k in payload and payload[k] is not None:
            setattr(grn, k, payload[k])
    session.add(grn)
    session.flush()
    return grn


# ── Debit Notes (/api/v1/debit-notes) ─────────────────────────────────────────

@debit_notes_router.get("")
def list_debit_notes(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[DebitNote]:
    return list(
        session.exec(
            select(DebitNote)
            .where(DebitNote.tenant_id == principal.tenant_id)
            .order_by(DebitNote.note_date.desc())
        ).all()
    )


@debit_notes_router.get("/{dn_id}")
def get_debit_note(
    dn_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DebitNote:
    dn = session.get(DebitNote, dn_id)
    if not dn or dn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Debit Note not found")
    return dn


@debit_notes_router.post("", status_code=status.HTTP_201_CREATED)
def create_debit_note(
    payload: DebitNoteCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DebitNote:
    n_date = payload.note_date or date.today()
    cnt = len(list(session.exec(select(DebitNote).where(DebitNote.tenant_id == principal.tenant_id)).all()))
    total = payload.grand_total if payload.grand_total is not None else (
        payload.taxable_amount + payload.cgst_amount + payload.sgst_amount + payload.igst_amount
    )
    dn = DebitNote(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        bill_id=payload.bill_id,
        party_id=payload.party_id,
        note_number=(payload.note_number or f"DN/{n_date.year}/{cnt + 1:04d}").strip(),
        note_date=n_date,
        reason=payload.reason.upper(),
        taxable_amount=payload.taxable_amount,
        cgst_amount=payload.cgst_amount,
        sgst_amount=payload.sgst_amount,
        igst_amount=payload.igst_amount,
        grand_total=total,
        notes=payload.notes,
        created_by=principal.user_id,
    )
    session.add(dn)
    session.flush()
    return dn


@debit_notes_router.put("/{dn_id}")
def update_debit_note(
    dn_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DebitNote:
    dn = session.get(DebitNote, dn_id)
    if not dn or dn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Debit Note not found")
    for k in ("status", "reason", "notes"):
        if k in payload and payload[k] is not None:
            setattr(dn, k, payload[k])
    session.add(dn)
    session.flush()
    return dn


# ── SCM Actions (/api/v1/scm) ─────────────────────────────────────────────────

@scm_router.post("/purchase-orders/{po_id}/receive")
def receive_purchase_order(
    po_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    po = session.get(PurchaseOrder, po_id)
    if not po or po.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Purchase Order not found")
    po.status = "RECEIVED"
    session.add(po)
    session.flush()
    return {"ok": True, "po_id": str(po.id), "status": po.status}


@scm_router.get("/purchase-orders/{po_id}/pdf")
def download_purchase_order_pdf(
    po_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    po = session.get(PurchaseOrder, po_id)
    if not po or po.tenant_id != principal.tenant_id:
        bill = PurchaseService(session).get_bill_with_items(po_id, tenant_id=principal.tenant_id)
        pdf_bytes = _build_pdf(
            f"PURCHASE ORDER - {bill.bill_number}",
            [f"Vendor: {bill.supplier_name or str(bill.party_id)}", f"Grand Total: Rs.{bill.grand_total}"],
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="PO_{bill.bill_number}.pdf"'},
        )
    party = session.get(Party, po.party_id)
    pdf_bytes = _build_pdf(
        f"PURCHASE ORDER - {po.po_number}",
        [
            f"Vendor: {party.legal_name if party else str(po.party_id)}",
            f"PO Date: {po.po_date}   Status: {po.status}",
            f"Taxable: Rs.{po.taxable_amount} | Grand Total: Rs.{po.grand_total}",
        ],
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="PO_{po.po_number}.pdf"'},
    )


__all__ = [
    "router",
    "supplier_quotations_router",
    "purchase_receipts_router",
    "debit_notes_router",
    "scm_router",
]
