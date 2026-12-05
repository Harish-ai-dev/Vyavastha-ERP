"""
Sales API Router under /api/v1/sales.
"""

from datetime import date, datetime, timezone
from decimal import Decimal
import hashlib
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field as PydField
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from core.tax_engine import UniversalIndianTaxEngine, TaxCalculationSummary
from nomo.deps import get_nomo_context, get_nomo_sanitizer
from nomo.layers.layer9_context import NomoRequestContext
from nomo.layers.layer6_sanitizer import NomoRequestSanitizer
from nomo.layers.layer11_audit import NomoAuditOrchestrator
from modules.parties.models import Party
from modules.sales.models import CreditNote, DeliveryNote, SalesInvoice, SalesOrder
from modules.sales.schemas import (
    ComputeTaxRequest,
    ConvertQuotationRequest,
    SalesInvoiceCreate,
    SalesInvoiceResponse,
    SalesOrderCreate,
    SalesOrderResponse,
)
from modules.sales.services import SalesService
from modules.statutory.models import EInvoiceRecord, EWayBill
from modules.tenants.models import Tenant

router = APIRouter(prefix="/api/v1/sales", tags=["Sales Invoices & Billing"])
sales_orders_router = APIRouter(prefix="/api/v1/sales-orders", tags=["Sales Orders"])
delivery_notes_router = APIRouter(prefix="/api/v1/delivery-notes", tags=["Delivery Notes"])
credit_notes_router = APIRouter(prefix="/api/v1/credit-notes", tags=["Credit Notes"])
invoices_compat_router = APIRouter(prefix="/api/v1/invoices", tags=["E-Invoicing & E-Way Bills"])


class DeliveryNoteCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    sales_order_id: Optional[UUID] = None
    challan_number: Optional[str] = None
    challan_date: Optional[date] = None
    transporter_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    lr_rr_number: Optional[str] = None
    eway_bill_number: Optional[str] = None
    dispatch_from: Optional[str] = None
    ship_to: Optional[str] = None
    total_packages: int = 1
    status: str = "DISPATCHED"
    notes: Optional[str] = None


class CreditNoteCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    party_id: UUID
    invoice_id: Optional[UUID] = None
    note_number: Optional[str] = None
    note_date: Optional[date] = None
    reason: str = "SALES_RETURN"
    taxable_amount: Decimal = PydField(..., ge=Decimal("0.00"))
    cgst_amount: Decimal = Decimal("0.00")
    sgst_amount: Decimal = Decimal("0.00")
    igst_amount: Decimal = Decimal("0.00")
    grand_total: Optional[Decimal] = None
    notes: Optional[str] = None


@router.post("/compute-tax", response_model=TaxCalculationSummary)
def compute_sales_tax_preview(
    payload: ComputeTaxRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> TaxCalculationSummary:
    """
    Server-authoritative statutory Indian GST tax calculation preview endpoint.
    Computes exact intra-state (CGST/SGST 50/50) vs inter-state (IGST 100%),
    line item rounding, round-off, Lakhs/Crores formatting, and words representation.
    """
    company_state = payload.company_state or "27"
    party_state = payload.place_of_supply or payload.client_gstin or "27"
    
    raw_items = [
        {
            "rate": item.rate if item.rate is not None else item.unit_price,
            "unit_price": item.unit_price if item.unit_price is not None else item.rate,
            "quantity": item.quantity if item.quantity is not None else item.qty,
            "qty": item.qty if item.qty is not None else item.quantity,
            "discount": item.discount,
            "gst_rate": item.gst_rate or 18,
        }
        for item in payload.items
    ]
    
    return UniversalIndianTaxEngine.calculate(
        company_state_code=company_state,
        party_state_code=party_state,
        items=raw_items,
        auto_round_off=True
    )


@router.post("/invoices", response_model=SalesInvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_sales_invoice(
    payload: SalesInvoiceCreate,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    sanitizer: NomoRequestSanitizer = Depends(get_nomo_sanitizer),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    # Nomo Layer 6: Sanitize client payload to enforce server-authoritative calculations
    for item in payload.items:
        clean_item = sanitizer.strip_computed_fields(item.model_dump())
        for k in ("amount", "taxable_amount", "cgst_amount", "sgst_amount", "igst_amount", "line_total"):
            if k not in clean_item and hasattr(item, k):
                setattr(item, k, None)

    service = SalesService(session)
    invoice = service.create_invoice(principal.tenant_id, payload)
    
    # Nomo Layer 11: Record append-only audit on write mutation
    if ctx:
        NomoAuditOrchestrator.record(
            context=ctx,
            status_code=status.HTTP_201_CREATED,
            response_body={"invoice_id": str(invoice.id), "invoice_number": invoice.invoice_number},
            session=session,
        )

    return service.get_invoice_with_items(invoice.id)


@router.post("/invoices/convert-quotation", response_model=SalesInvoiceResponse, status_code=status.HTTP_201_CREATED)
def convert_quotation_to_invoice(
    payload: ConvertQuotationRequest,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    service = SalesService(session)
    invoice = service.convert_quotation(principal.tenant_id, payload)
    return service.get_invoice_with_items(invoice.id)


@router.get("/invoices", response_model=List[SalesInvoiceResponse])
def list_sales_invoices(
    party_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    payment_status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[SalesInvoiceResponse]:
    service = SalesService(session)
    invoices = service.list_invoices(
        tenant_id=principal.tenant_id,
        party_id=party_id,
        status=status,
        payment_status=payment_status,
        limit=limit,
        offset=offset,
    )
    return [service.get_invoice_with_items(inv.id, tenant_id=principal.tenant_id) for inv in invoices]


@router.get("/invoices/print-options")
def get_sales_invoice_print_options(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Returns ONLY the Sales Tax Invoice field's owned templates, papers, copy modes,
    company defaults, and caller RBAC permissions.
    """
    from domains.sales.services.sales_invoice_print_service import SalesInvoicePrintService
    return SalesInvoicePrintService(session).get_print_options(principal)


@router.get("/invoices/{invoice_id}", response_model=SalesInvoiceResponse)
def get_sales_invoice(
    invoice_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    service = SalesService(session)
    return service.get_invoice_with_items(invoice_id, tenant_id=principal.tenant_id)


@router.put("/invoices/{invoice_id}", response_model=SalesInvoiceResponse)
def update_sales_invoice(
    invoice_id: UUID,
    payload: SalesInvoiceCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    """Updates invoice header, line items, and statutory calculations."""
    service = SalesService(session)
    invoice = service.update_invoice(principal.tenant_id, invoice_id, payload)
    return service.get_invoice_with_items(invoice.id)


@router.post("/invoices/{invoice_id}/post", response_model=SalesInvoiceResponse)
def post_sales_invoice(
    invoice_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    """Explicitly posts invoice to general ledger."""
    service = SalesService(session)
    invoice = service.post_invoice(principal.tenant_id, invoice_id)
    return service.get_invoice_with_items(invoice.id)


@router.patch("/invoices/{invoice_id}/status", response_model=SalesInvoiceResponse)
def update_sales_invoice_status(
    invoice_id: UUID,
    status: str = Query(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    """Updates invoice operational/payment status."""
    service = SalesService(session)
    invoice = service.update_status(principal.tenant_id, invoice_id, status)
    return service.get_invoice_with_items(invoice.id)


@router.get("/invoices/{invoice_id}/print")
def print_sales_invoice(
    invoice_id: UUID,
    request: Request,
    template: Optional[str] = Query(None, description="'tax_invoice' | 'nexa_classic' | 'vyavastha_standard' | 'thermal_80mm'"),
    theme: Optional[str] = Query(None, description="Backward-compatible alias for template"),
    paper: Optional[str] = Query(None, description="'A4' | 'A5' | '80MM'"),
    copy: Optional[str] = Query(None, description="'ORIGINAL' | 'DUPLICATE' | 'TRIPLICATE' | 'ALL_COPIES'"),
    seal: Optional[bool] = Query(None, description="Apply active Company Seal overlay"),
    estamp: bool = Query(False, description="Include statutory e-Stamp certificate sheet"),
    qr: Optional[bool] = Query(None, description="Embed public verification QR"),
    disposition: str = Query("inline", description="'inline' | 'attachment'"),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    from fastapi.responses import Response
    from domains.sales.services.sales_invoice_print_service import SalesInvoicePrintService

    disp = "attachment" if str(disposition).lower().strip() == "attachment" else "inline"
    artifact = SalesInvoicePrintService(session).render_and_store(
        principal=principal,
        invoice_id=invoice_id,
        requested_template=template or theme,
        requested_paper=paper,
        requested_copy=copy,
        requested_seal=seal,
        requested_estamp=estamp,
        requested_qr=qr,
        client_ip=request.client.host if request.client else None,
        api_version="v1",
    )

    return Response(
        content=artifact.pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disp}; filename="{artifact.vault_receipt.filename}"',
            "X-Document-SHA256": artifact.sha256,
            "X-Verification-Token": artifact.verification_token,
            "X-Storage-Path": str(artifact.vault_receipt.absolute_path),
            "X-Vault-Path": artifact.vault_receipt.relative_path,
            "X-Document-Version": str(artifact.version),
            "X-API-Version": artifact.api_version,
            "X-Template-Id": artifact.attachment.template_id or "",
            "X-Copy-Type": artifact.attachment.copy_type or "",
            "X-Generated-By-User": str(principal.user_id),
            "X-Generated-By-Role": artifact.attachment.generated_by_role or "",
        },
    )


# ── Sales Orders Endpoints (Mounted under /api/v1/sales/orders and /api/v1/sales-orders) ──

@router.post("/orders", response_model=SalesOrderResponse, status_code=status.HTTP_201_CREATED, operation_id="create_sales_order")
@sales_orders_router.post("", response_model=SalesOrderResponse, status_code=status.HTTP_201_CREATED, operation_id="create_sales_order_direct")
def create_sales_order(
    payload: SalesOrderCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesOrderResponse:
    service = SalesService(session)
    order = service.create_sales_order(principal.tenant_id, payload)
    return service.get_sales_order_with_items(order.id, tenant_id=principal.tenant_id)


@router.get("/orders", response_model=List[SalesOrderResponse], operation_id="list_sales_orders")
@sales_orders_router.get("", response_model=List[SalesOrderResponse], operation_id="list_sales_orders_direct")
def list_sales_orders(
    party_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[SalesOrderResponse]:
    service = SalesService(session)
    orders = service.list_sales_orders(
        tenant_id=principal.tenant_id,
        party_id=party_id,
        status=status,
        limit=limit,
        offset=offset,
    )
    return [service.get_sales_order_with_items(o.id, tenant_id=principal.tenant_id) for o in orders]


@router.get("/orders/{order_id}", response_model=SalesOrderResponse, operation_id="get_sales_order")
@sales_orders_router.get("/{order_id}", response_model=SalesOrderResponse, operation_id="get_sales_order_direct")
def get_sales_order(
    order_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesOrderResponse:
    service = SalesService(session)
    return service.get_sales_order_with_items(order_id, tenant_id=principal.tenant_id)


@router.put("/orders/{order_id}", response_model=SalesOrderResponse, operation_id="update_sales_order")
@sales_orders_router.put("/{order_id}", response_model=SalesOrderResponse, operation_id="update_sales_order_direct")
def update_sales_order(
    order_id: UUID,
    payload: SalesOrderCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesOrderResponse:
    service = SalesService(session)
    order = service.update_sales_order(principal.tenant_id, order_id, payload)
    return service.get_sales_order_with_items(order.id, tenant_id=principal.tenant_id)


@router.patch("/invoices/{invoice_id}/convert", response_model=SalesInvoiceResponse)
def convert_sales_invoice(
    invoice_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> SalesInvoiceResponse:
    service = SalesService(session)
    invoice = service.post_invoice(principal.tenant_id, invoice_id)
    return service.get_invoice_with_items(invoice.id, tenant_id=principal.tenant_id)


def _render_simple_pdf(title: str, lines: List[str]) -> bytes:
    from io import BytesIO
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 48
    c.setFont("Helvetica-Bold", 15)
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


@sales_orders_router.get("/{order_id}/pdf")
def download_sales_order_pdf(
    order_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    order = SalesService(session).get_sales_order_with_items(order_id, tenant_id=principal.tenant_id)
    tenant = session.get(Tenant, principal.tenant_id)
    lines = [
        f"Company: {(tenant.trade_name or tenant.legal_name) if tenant else ''}",
        f"Sales Order No: {order.order_number}",
        f"Order Date: {order.order_date}   Status: {order.status}",
        f"Place of Supply: {order.place_of_supply}",
        "-" * 72,
    ]
    for idx, it in enumerate(order.items, 1):
        lines.append(f"{idx}. {it.description} | Qty: {it.quantity} {it.unit} | Rate: Rs.{it.unit_price} | Total: Rs.{it.line_total}")
    lines.extend(["-" * 72, f"Subtotal: Rs.{order.subtotal} | Grand Total: Rs.{order.grand_total}"])
    pdf_bytes = _render_simple_pdf(f"SALES ORDER - {order.order_number}", lines)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="SO_{order.order_number}.pdf"'},
    )


# ── Delivery Notes (/api/v1/delivery-notes) ───────────────────────────────────

@delivery_notes_router.get("")
def list_delivery_notes(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[DeliveryNote]:
    return list(
        session.exec(
            select(DeliveryNote)
            .where(DeliveryNote.tenant_id == principal.tenant_id)
            .order_by(DeliveryNote.challan_date.desc())
        ).all()
    )


@delivery_notes_router.get("/{dn_id}")
def get_delivery_note(
    dn_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DeliveryNote:
    dn = session.get(DeliveryNote, dn_id)
    if not dn or dn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Delivery Note not found")
    return dn


@delivery_notes_router.post("", status_code=status.HTTP_201_CREATED)
def create_delivery_note(
    payload: DeliveryNoteCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DeliveryNote:
    c_date = payload.challan_date or date.today()
    cnt = len(list(session.exec(select(DeliveryNote).where(DeliveryNote.tenant_id == principal.tenant_id)).all()))
    dn = DeliveryNote(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        party_id=payload.party_id,
        sales_order_id=payload.sales_order_id,
        challan_number=(payload.challan_number or f"DN/{c_date.year}/{cnt + 1:04d}").strip(),
        challan_date=c_date,
        transporter_name=payload.transporter_name,
        vehicle_number=payload.vehicle_number,
        lr_rr_number=payload.lr_rr_number,
        eway_bill_number=payload.eway_bill_number,
        dispatch_from=payload.dispatch_from,
        ship_to=payload.ship_to,
        total_packages=payload.total_packages,
        status=payload.status.upper(),
        notes=payload.notes,
        created_by=principal.user_id,
    )
    session.add(dn)
    session.flush()
    return dn


@delivery_notes_router.put("/{dn_id}")
def update_delivery_note(
    dn_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DeliveryNote:
    dn = session.get(DeliveryNote, dn_id)
    if not dn or dn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Delivery Note not found")
    for k in ("status", "transporter_name", "vehicle_number", "lr_rr_number", "eway_bill_number", "notes"):
        if k in payload and payload[k] is not None:
            setattr(dn, k, payload[k])
    session.add(dn)
    session.flush()
    return dn


# ── Credit Notes (/api/v1/credit-notes) ───────────────────────────────────────

@credit_notes_router.get("")
def list_credit_notes(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[CreditNote]:
    return list(
        session.exec(
            select(CreditNote)
            .where(CreditNote.tenant_id == principal.tenant_id)
            .order_by(CreditNote.note_date.desc())
        ).all()
    )


@credit_notes_router.get("/{cn_id}")
def get_credit_note(
    cn_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CreditNote:
    cn = session.get(CreditNote, cn_id)
    if not cn or cn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Credit Note not found")
    return cn


@credit_notes_router.post("", status_code=status.HTTP_201_CREATED)
def create_credit_note(
    payload: CreditNoteCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CreditNote:
    n_date = payload.note_date or date.today()
    cnt = len(list(session.exec(select(CreditNote).where(CreditNote.tenant_id == principal.tenant_id)).all()))
    total = payload.grand_total if payload.grand_total is not None else (
        payload.taxable_amount + payload.cgst_amount + payload.sgst_amount + payload.igst_amount
    )
    cn = CreditNote(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        invoice_id=payload.invoice_id,
        party_id=payload.party_id,
        note_number=(payload.note_number or f"CN/{n_date.year}/{cnt + 1:04d}").strip(),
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
    session.add(cn)
    session.flush()
    return cn


@credit_notes_router.put("/{cn_id}")
def update_credit_note(
    cn_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> CreditNote:
    cn = session.get(CreditNote, cn_id)
    if not cn or cn.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Credit Note not found")
    for k in ("status", "reason", "notes"):
        if k in payload and payload[k] is not None:
            setattr(cn, k, payload[k])
    session.add(cn)
    session.flush()
    return cn


# ── E-Invoice IRN & E-Way Bill (/api/v1/invoices) ─────────────────────────────

@invoices_compat_router.post("/{invoice_id}/generate-irn")
def generate_einvoice_irn(
    invoice_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> EInvoiceRecord:
    inv = session.get(SalesInvoice, invoice_id)
    if not inv or inv.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Sales Invoice not found")
    existing = session.exec(
        select(EInvoiceRecord).where(
            EInvoiceRecord.tenant_id == principal.tenant_id,
            EInvoiceRecord.invoice_id == invoice_id,
            EInvoiceRecord.status == "GENERATED",
        )
    ).first()
    if existing:
        return existing

    tenant = session.get(Tenant, principal.tenant_id)
    seller_gstin = (tenant.gstin or "UNREGISTERED") if tenant else "UNREGISTERED"
    irn_hash = hashlib.sha256(f"{seller_gstin}:{inv.invoice_number}:{inv.invoice_date}:{inv.grand_total}".encode()).hexdigest()
    now = datetime.now(timezone.utc)
    rec = EInvoiceRecord(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        invoice_id=inv.id,
        irn=irn_hash,
        ack_no=str(int(irn_hash[:12], 16))[:15],
        ack_date=now,
        signed_invoice=f"NIC-IRN:{irn_hash}",
        signed_qr_code=f"QR:{inv.invoice_number}|{seller_gstin}|{inv.grand_total}|{irn_hash[:16]}",
        status="GENERATED",
    )
    session.add(rec)
    session.flush()
    return rec


@invoices_compat_router.post("/{invoice_id}/generate-ewaybill")
def generate_invoice_ewaybill(
    invoice_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> EWayBill:
    inv = session.get(SalesInvoice, invoice_id)
    if not inv or inv.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Sales Invoice not found")
    existing = session.exec(
        select(EWayBill).where(
            EWayBill.tenant_id == principal.tenant_id,
            EWayBill.invoice_id == invoice_id,
            EWayBill.status == "ACTIVE",
        )
    ).first()
    if existing:
        return existing

    party = session.get(Party, inv.party_id)
    tenant = session.get(Tenant, principal.tenant_id)
    now = datetime.now(timezone.utc)
    from datetime import timedelta
    ewb_num = f"{abs(hash((str(inv.id), inv.invoice_number))) % 10**12:012d}"
    ewb = EWayBill(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        invoice_id=inv.id,
        ewb_number=ewb_num,
        ewb_date=now,
        valid_upto=now + timedelta(days=3),
        doc_type="INV",
        doc_number=inv.invoice_number,
        doc_date=inv.invoice_date,
        party_name=party.legal_name if party else "Customer",
        party_gstin=party.gstin if party else None,
        from_pincode=(tenant.pincode or "400001") if tenant else "400001",
        to_pincode=party.pincode if party else "400001",
        status="ACTIVE",
    )
    session.add(ewb)
    session.flush()
    return ewb


__all__ = [
    "router",
    "sales_orders_router",
    "delivery_notes_router",
    "credit_notes_router",
    "invoices_compat_router",
]
