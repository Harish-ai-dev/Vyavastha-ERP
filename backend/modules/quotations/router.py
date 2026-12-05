"""
Quotation API Router under /api/v1/quotations.
"""

from typing import Any, Dict, List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Request, status
from nomo.db import Session

from core.database import get_db
from core.security import Principal, require_setup_completed
from nomo.deps import get_nomo_context, get_nomo_sanitizer
from nomo.layers.layer9_context import NomoRequestContext
from nomo.layers.layer6_sanitizer import NomoRequestSanitizer
from nomo.layers.layer11_audit import NomoAuditOrchestrator
from modules.quotations.schemas import (
    QuotationCreate,
    QuotationResponse,
    QuotationStageUpdate,
    QuotationPipelineMetricsResponse,
)
from modules.quotations.services import QuotationService

router = APIRouter(prefix="/api/v1/quotations", tags=["Quotations & Estimates"])


@router.get("/metrics", response_model=QuotationPipelineMetricsResponse)
@router.get("/pipeline", response_model=QuotationPipelineMetricsResponse)
def get_pipeline_metrics(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> QuotationPipelineMetricsResponse:
    """Returns aggregated pipeline metrics per commercial stage for the active tenant."""
    service = QuotationService(session)
    return service.get_pipeline_metrics(principal.tenant_id)


@router.get("/print-options")
def get_quotation_print_options(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Returns ONLY the Quotation field's owned templates, papers, company defaults,
    and caller RBAC permissions.
    """
    from domains.quotations.services.quotation_print_service import QuotationPrintService
    return QuotationPrintService(session).get_print_options(principal)


@router.post("", response_model=QuotationResponse, status_code=status.HTTP_201_CREATED)
def create_quotation(
    payload: QuotationCreate,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    sanitizer: NomoRequestSanitizer = Depends(get_nomo_sanitizer),
    session: Session = Depends(get_db),
) -> QuotationResponse:
    # Nomo Layer 6: Sanitize client payload to enforce server-authoritative calculations
    for item in payload.items:
        clean_item = sanitizer.strip_computed_fields(item.model_dump())
        for k in ("amount", "taxable_amount", "cgst_amount", "sgst_amount", "igst_amount", "line_total"):
            if k not in clean_item and hasattr(item, k):
                setattr(item, k, None)

    service = QuotationService(session)
    quotation = service.create_quotation(principal.tenant_id, payload)

    # Nomo Layer 11: Record append-only audit on write mutation
    if ctx:
        NomoAuditOrchestrator.record(
            context=ctx,
            status_code=status.HTTP_201_CREATED,
            response_body={"quotation_id": str(quotation.id), "quotation_number": quotation.quotation_number},
            session=session,
        )

    return service.get_quotation_with_items(quotation.id)


@router.get("", response_model=List[QuotationResponse])
def list_quotations(
    party_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[QuotationResponse]:
    service = QuotationService(session)
    items = service.list_quotations(
        tenant_id=principal.tenant_id,
        party_id=party_id,
        status=status,
        limit=limit,
        offset=offset,
    )
    return [service.get_quotation_with_items(q.id, tenant_id=principal.tenant_id) for q in items]


@router.get("/{quotation_id}", response_model=QuotationResponse)
def get_quotation(
    quotation_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> QuotationResponse:
    service = QuotationService(session)
    return service.get_quotation_with_items(quotation_id, tenant_id=principal.tenant_id)


@router.put("/{quotation_id}", response_model=QuotationResponse)
def update_quotation(
    quotation_id: UUID,
    payload: QuotationCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> QuotationResponse:
    """Updates quotation header, line items, and statutory calculations."""
    service = QuotationService(session)
    quotation = service.update_quotation(principal.tenant_id, quotation_id, payload)
    return service.get_quotation_with_items(quotation.id)


@router.patch("/{quotation_id}/status", response_model=QuotationResponse)
def update_quotation_status(
    quotation_id: UUID,
    payload: QuotationStageUpdate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> QuotationResponse:
    """Updates quotation status/stage."""
    service = QuotationService(session)
    return service.update_stage(quotation_id, payload.status)


@router.patch("/{quotation_id}/stage", response_model=QuotationResponse)
def update_quotation_stage(
    quotation_id: UUID,
    payload: QuotationStageUpdate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> QuotationResponse:
    """Updates quotation commercial stage."""
    service = QuotationService(session)
    return service.update_stage(quotation_id, payload.status)


@router.post("/{quotation_id}/convert-to-invoice")
def convert_quotation_to_invoice(
    quotation_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    from datetime import date
    from modules.sales.schemas import ConvertQuotationRequest
    from modules.sales.services import SalesService

    service = SalesService(session)
    payload = ConvertQuotationRequest(
        quotation_id=quotation_id,
        invoice_date=date.today(),
        due_date=date.today(),
    )
    invoice = service.convert_quotation(principal.tenant_id, payload)
    return service.get_invoice_with_items(invoice.id)


@router.get("/{quotation_id}/print")
def print_quotation(
    quotation_id: UUID,
    request: Request,
    template: Optional[str] = Query(None, description="'vyavastha' | 'vedavakya' | 'nexa' | 'proposal_booklet'"),
    theme: Optional[str] = Query(None, description="Backward-compatible alias for template"),
    paper: Optional[str] = Query(None, description="'A4' | 'A5'"),
    seal: Optional[bool] = Query(None, description="Apply active Company Seal overlay"),
    estamp: bool = Query(False, description="Include statutory e-Stamp certificate sheet"),
    qr: Optional[bool] = Query(None, description="Embed public verification QR"),
    letterhead: bool = Query(True, description="Include company letterhead asset if uploaded"),
    disposition: str = Query("inline", description="'inline' | 'attachment'"),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    from fastapi.responses import Response
    from domains.quotations.services.quotation_print_service import QuotationPrintService

    disp = "attachment" if str(disposition).lower().strip() == "attachment" else "inline"
    artifact = QuotationPrintService(session).render_and_store(
        principal=principal,
        quotation_id=quotation_id,
        requested_template=template or theme,
        requested_paper=paper,
        requested_seal=seal,
        requested_estamp=estamp,
        requested_qr=qr,
        requested_letterhead=letterhead,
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
            "X-Generated-By-User": str(principal.user_id),
            "X-Generated-By-Role": artifact.attachment.generated_by_role or "",
        },
    )


__all__ = ["router"]
