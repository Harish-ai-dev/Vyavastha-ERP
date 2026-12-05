"""
Trust & Verification Service.
Enforces RFC 7807 exceptions and public token verification.
"""

from typing import Optional
from uuid import UUID, uuid4
from sqlalchemy import text
from nomo.db import Session, select

from core.config import settings
from core.exceptions import EntityNotFoundException
from models.trust import CompanyStamp, DocumentSignature
from modules.purchases.models import PurchaseBill
from modules.quotations.models import Quotation
from modules.sales.models import SalesInvoice, SalesOrder
from modules.tenants.models import Tenant
from modules.trust.schemas import CompanyStampCreate, VerificationResponse


VERIFIABLE_DOC_REGISTRY = {
    "SALES_INVOICE": (SalesInvoice, "invoice_number", "invoice_date"),
    "QUOTATION": (Quotation, "quotation_number", "quotation_date"),
    "SALES_ORDER": (SalesOrder, "order_number", "order_date"),
    "PURCHASE_BILL": (PurchaseBill, "bill_number", "bill_date"),
}


class TrustService:
    def __init__(self, session: Session):
        self.session = session

    def verify_token(self, token: str) -> VerificationResponse:
        """
        Public verification of any printed or digitally signed document.
        Does not require auth; finds document by unguessable 64-char token.
        """
        stmt = select(DocumentSignature).where(
            DocumentSignature.verification_token == token.strip()
        )
        sig = self.session.exec(stmt).first()
        if not sig:
            raise EntityNotFoundException("DocumentSignature", token)

        # Set session tenant_id temporarily in-transaction on PostgreSQL to fetch document and tenant details under RLS
        bind = self.session.get_bind()
        if bind is not None and getattr(bind.dialect, "name", "") == "postgresql":
            self.session.execute(
                text("SELECT set_config('app.tenant_id', :t, true)"),
                {"t": str(sig.tenant_id)},
            )

        tenant = self.session.get(Tenant, sig.tenant_id)
        issuer_name = tenant.legal_name if tenant else "Unknown Issuer"
        issuer_gstin = tenant.gstin if tenant else None

        doc_num = "N/A"
        doc_date = "N/A"
        grand_total = "0.00"

        resolver = VERIFIABLE_DOC_REGISTRY.get(sig.document_type.upper())
        if resolver:
            model_cls, num_attr, date_attr = resolver
            record = self.session.get(model_cls, sig.document_id)
            if record:
                doc_num = getattr(record, num_attr, "N/A") or "N/A"
                doc_date = str(getattr(record, date_attr, "N/A") or "N/A")
                total_val = getattr(record, "grand_total", 0) or 0
                grand_total = f"{float(total_val):.2f}"

        public_base = settings.PUBLIC_BASE_URL.rstrip("/")
        verification_url = f"{public_base}/verify/{sig.verification_token}"

        return VerificationResponse(
            is_valid=True,
            verification_token=sig.verification_token,
            document_type=sig.document_type,
            document_id=sig.document_id,
            document_number=doc_num,
            document_date=doc_date,
            grand_total=grand_total,
            issuer_name=issuer_name,
            issuer_gstin=issuer_gstin,
            signer_name=sig.signer_name,
            signer_designation=sig.signer_designation,
            signed_at=sig.signed_at,
            sha256_hash=sig.sha256_hash,
            verification_url=verification_url,
        )

    def create_stamp(self, tenant_id: UUID, payload: CompanyStampCreate) -> CompanyStamp:
        stamp = CompanyStamp(
            id=uuid4(),
            tenant_id=tenant_id,
            name=payload.name.strip(),
            image_storage_path=payload.image_storage_path.strip(),
            width_mm=payload.width_mm,
            height_mm=payload.height_mm,
            opacity=payload.opacity,
            is_active=True,
        )
        self.session.add(stamp)
        self.session.commit()
        self.session.refresh(stamp)
        return stamp

    def get_active_stamp(self, tenant_id: UUID) -> Optional[CompanyStamp]:
        stmt = select(CompanyStamp).where(
            CompanyStamp.tenant_id == tenant_id,
            CompanyStamp.is_active == True,
        )
        return self.session.exec(stmt).first()


__all__ = ["TrustService"]
