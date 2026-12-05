"""
Quotation Service implementing GST calculation and number series allocation.
"""

from decimal import Decimal, ROUND_HALF_UP
from typing import Any, List, Optional
from uuid import UUID, uuid4
from nomo.db import Session, select
from sqlalchemy import func

from core.base.service import BaseService
from core.exceptions import EntityNotFoundException, StatutoryValidationException
from modules.parties.repository import PartyRepository
from modules.quotations.models import Quotation, QuotationItem
from modules.quotations.repository import QuotationItemRepository, QuotationRepository
from modules.quotations.schemas import (
    QuotationCreate,
    QuotationItemResponse,
    QuotationResponse,
    PipelineStageMetric,
    QuotationPipelineMetricsResponse,
)
from modules.tenants.models import NumberSeries, Tenant
from modules.tenants.statutory import preview_number_pattern


def safe_uuid(val: Any) -> Optional[UUID]:
    if not val:
        return None
    if isinstance(val, UUID):
        return val
    try:
        return UUID(str(val))
    except (ValueError, TypeError, AttributeError):
        return None


def round_money(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def format_indian_currency(val: Decimal) -> str:
    if val >= Decimal("10000000"):
        return f"₹ {(val / Decimal('10000000')).quantize(Decimal('0.01'))} Cr"
    elif val >= Decimal("100000"):
        return f"₹ {(val / Decimal('100000')).quantize(Decimal('0.01'))} L"
    else:
        return f"₹ {val:,.2f}"


COMMERCIAL_STAGES = [
    ("DRAFT", "Draft"),
    ("SENT", "Sent / Shared"),
    ("VIEWED", "Client Viewed"),
    ("NEGOTIATION", "In Negotiation"),
    ("ACCEPTED", "Accepted"),
    ("CONVERTED", "Converted to Order/Inv"),
    ("DECLINED", "Declined"),
]


class QuotationService(BaseService[Quotation]):
    def __init__(self, session: Session):
        self.session = session
        self.quotation_repo = QuotationRepository(session)
        self.item_repo = QuotationItemRepository(session)
        self.party_repo = PartyRepository(session)
        super().__init__(self.quotation_repo)

    def allocate_next_number(self, tenant_id: UUID) -> str:
        """Allocates sequential quotation number adhering to GST Rule 46 (max 16 chars)."""
        stmt = (
            select(NumberSeries)
            .where(
                NumberSeries.tenant_id == tenant_id,
                NumberSeries.doc_type == "QUOTATION",
            )
            .with_for_update()
        )
        series = self.session.exec(stmt).first()
        if not series:
            # Fallback format if series record not initialized
            pattern = "QT/{YY}/{SEQ:4}"
            seq = 1
        else:
            pattern = series.format_pattern
            series.current_seq += 1
            seq = series.current_seq
            self.session.add(series)

        number = preview_number_pattern(pattern, seq)
        if len(number) > 16:
            raise StatutoryValidationException(
                detail="Generated quotation number exceeds 16 characters maximum (GST Rule 46).",
                field_errors=[{"field": "quotation_number", "message": f"'{number}' exceeds 16 chars."}],
            )
        return number

    def create_quotation(self, tenant_id: UUID, payload: QuotationCreate) -> Quotation:
        from datetime import date, timedelta
        from modules.parties.models import Party

        # 1. Resolve or dynamically register Party under tenant
        party = None
        target_pid = payload.party_id or payload.client_id
        if target_pid:
            parsed_uuid = safe_uuid(target_pid)
            if parsed_uuid:
                party = self.party_repo.get_by_id(parsed_uuid)

        if not party:
            p_name = (payload.client_name or "Valued Client").strip()
            party = self.session.exec(
                select(Party).where(Party.tenant_id == tenant_id, Party.legal_name == p_name)
            ).first()
            if not party:
                pos_state = (payload.place_of_supply or payload.client_state_name or "MAHARASHTRA").strip()
                party = Party(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    party_type="CUSTOMER",
                    legal_name=p_name,
                    trade_name=payload.client_name,
                    gstin=payload.client_gst_no,
                    address_line1=payload.client_address or "Commercial Client Address",
                    city=payload.client_city or "Mumbai",
                    state=pos_state,
                    state_code=payload.client_state_code or "27",
                    pincode="400001",
                    is_active=True,
                )
                self.party_repo.add(party)
                self.session.flush()

        # 2. Date parsing & validation
        q_date = payload.quotation_date or date.today()
        if isinstance(q_date, str):
            try:
                q_date = date.fromisoformat(q_date.split("T")[0])
            except Exception:
                q_date = date.today()

        v_date = payload.valid_until or (date.today() + timedelta(days=30))
        if isinstance(v_date, str):
            try:
                v_date = date.fromisoformat(v_date.split("T")[0])
            except Exception:
                v_date = date.today() + timedelta(days=30)

        # 3. Retrieve tenant state to determine intra-state vs inter-state GST
        tenant = self.session.get(Tenant, tenant_id)
        supplier_state = tenant.state.strip().upper() if tenant else ""
        recipient_state = (payload.place_of_supply or party.state or "MAHARASHTRA").strip().upper()
        is_intra_state = supplier_state == recipient_state

        quotation_number = self.allocate_next_number(tenant_id)

        subtotal = Decimal("0.00")
        total_discount = Decimal("0.00")
        taxable_total = Decimal("0.00")
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = Decimal("0.00")
        grand_total = Decimal("0.00")

        quotation_id = uuid4()
        line_items: List[QuotationItem] = []

        raw_items = payload.items if payload.items else [
            QuotationItemInput(
                description="Commercial Proposal Scope",
                quantity=Decimal("1.00"),
                unit_price=payload.gross_total or payload.subtotal or Decimal("100.00"),
            )
        ]

        for it in raw_items:
            desc = (it.description or it.particulars or "Commercial Line Item").strip()
            hsn = (it.hsn_sac or "9983").strip()
            qty = Decimal(str(it.quantity if it.quantity is not None else (it.qty if it.qty is not None else 1)))
            price_val = it.unit_price if it.unit_price is not None else (it.rate if it.rate is not None else (it.price if it.price is not None else 0))
            u_price = Decimal(str(price_val or 0))
            disc = Decimal(str(it.discount_amount if it.discount_amount is not None else 0))
            gst_r = Decimal(str(it.gst_rate if it.gst_rate is not None else 18))

            line_subtotal = round_money(qty * u_price)
            line_taxable = round_money(line_subtotal - disc)

            if is_intra_state:
                cgst = round_money(line_taxable * (gst_r / Decimal("200.00")))
                sgst = round_money(line_taxable * (gst_r / Decimal("200.00")))
                igst = Decimal("0.00")
            else:
                cgst = Decimal("0.00")
                sgst = Decimal("0.00")
                igst = round_money(line_taxable * (gst_r / Decimal("100.00")))

            line_tot = round_money(line_taxable + cgst + sgst + igst)

            subtotal += line_subtotal
            total_discount += disc
            taxable_total += line_taxable
            cgst_total += cgst
            sgst_total += sgst
            igst_total += igst
            grand_total += line_tot

            q_item = QuotationItem(
                id=uuid4(),
                tenant_id=tenant_id,
                quotation_id=quotation_id,
                item_id=safe_uuid(it.item_id),
                description=desc,
                hsn_sac=hsn,
                quantity=qty,
                unit=(it.unit or "NOS").strip().upper(),
                unit_price=u_price,
                discount_amount=disc,
                taxable_amount=line_taxable,
                gst_rate=gst_r,
                cgst_amount=cgst,
                sgst_amount=sgst,
                igst_amount=igst,
                line_total=line_tot,
            )
            line_items.append(q_item)

        quotation = Quotation(
            id=quotation_id,
            tenant_id=tenant_id,
            quotation_number=quotation_number,
            quotation_date=q_date,
            valid_until=v_date,
            party_id=party.id,
            place_of_supply=recipient_state,
            subtotal=subtotal,
            total_discount=total_discount,
            taxable_amount=taxable_total,
            cgst_amount=cgst_total,
            sgst_amount=sgst_total,
            igst_amount=igst_total,
            grand_total=grand_total,
            status="DRAFT",
            notes=payload.notes or payload.terms_conditions or payload.subject,
        )
        self.quotation_repo.add(quotation)

        for line in line_items:
            self.item_repo.add(line)

        return quotation

    def update_quotation(self, tenant_id: UUID, quotation_id: UUID, payload: QuotationCreate) -> Quotation:
        """
        Updates an existing quotation, re-calculates line items and GST, and persists to DB.
        """
        from datetime import date, timedelta
        from modules.parties.models import Party

        quotation = self.quotation_repo.get_by_id(quotation_id)
        if not quotation:
            raise EntityNotFoundException("Quotation", quotation_id)

        target_pid = payload.party_id or payload.client_id
        party = None
        if target_pid:
            parsed_uuid = safe_uuid(target_pid)
            if parsed_uuid:
                party = self.party_repo.get_by_id(parsed_uuid)
        if not party:
            party = self.party_repo.get_by_id(quotation.party_id)

        tenant = self.session.get(Tenant, tenant_id)
        supplier_state = tenant.state.strip().upper() if tenant else ""
        pos = (payload.place_of_supply or (party.state if party else None) or supplier_state or "MAHARASHTRA").strip().upper()
        recipient_state = pos
        is_intra_state = supplier_state == recipient_state

        q_date = quotation.quotation_date
        if payload.quotation_date:
            if isinstance(payload.quotation_date, str):
                try:
                    q_date = date.fromisoformat(payload.quotation_date.split("T")[0])
                except Exception:
                    pass
            else:
                q_date = payload.quotation_date

        v_date = q_date + timedelta(days=30)
        if payload.valid_until:
            if isinstance(payload.valid_until, str):
                try:
                    v_date = date.fromisoformat(payload.valid_until.split("T")[0])
                except Exception:
                    pass
            else:
                v_date = payload.valid_until

        subtotal = Decimal("0.00")
        total_discount = Decimal("0.00")
        taxable_total = Decimal("0.00")
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = Decimal("0.00")
        grand_total = Decimal("0.00")

        # Delete existing items for quotation
        existing_items = self.item_repo.list_by_quotation(quotation_id)
        for old_item in existing_items:
            self.session.delete(old_item)
        self.session.flush()

        raw_items = payload.items if payload.items else [
            QuotationItemInput(
                description="Commercial Proposal Scope",
                quantity=Decimal("1.00"),
                unit_price=payload.gross_total or payload.subtotal or Decimal("100.00"),
            )
        ]

        line_items: List[QuotationItem] = []
        for it in raw_items:
            desc = (it.description or it.particulars or "Commercial Line Item").strip()
            hsn = (it.hsn_sac or "9983").strip()
            qty = Decimal(str(it.quantity if it.quantity is not None else (it.qty if it.qty is not None else 1)))
            price_val = it.unit_price if it.unit_price is not None else (it.rate if it.rate is not None else (it.price if it.price is not None else 0))
            u_price = Decimal(str(price_val or 0))
            disc = Decimal(str(it.discount_amount if it.discount_amount is not None else 0))
            gst_r = Decimal(str(it.gst_rate if it.gst_rate is not None else 18))

            line_subtotal = round_money(qty * u_price)
            line_taxable = round_money(line_subtotal - disc)

            if is_intra_state:
                cgst = round_money(line_taxable * (gst_r / Decimal("200.00")))
                sgst = round_money(line_taxable * (gst_r / Decimal("200.00")))
                igst = Decimal("0.00")
            else:
                cgst = Decimal("0.00")
                sgst = Decimal("0.00")
                igst = round_money(line_taxable * (gst_r / Decimal("100.00")))

            line_tot = round_money(line_taxable + cgst + sgst + igst)

            subtotal += line_subtotal
            total_discount += disc
            taxable_total += line_taxable
            cgst_total += cgst
            sgst_total += sgst
            igst_total += igst
            grand_total += line_tot

            q_item = QuotationItem(
                id=uuid4(),
                tenant_id=tenant_id,
                quotation_id=quotation_id,
                item_id=safe_uuid(it.item_id),
                description=desc,
                hsn_sac=hsn,
                quantity=qty,
                unit=(it.unit or "NOS").strip().upper(),
                unit_price=u_price,
                discount_amount=disc,
                taxable_amount=line_taxable,
                gst_rate=gst_r,
                cgst_amount=cgst,
                sgst_amount=sgst,
                igst_amount=igst,
                line_total=line_tot,
            )
            line_items.append(q_item)

        quotation.quotation_date = q_date
        quotation.valid_until = v_date
        if party:
            quotation.party_id = party.id
        quotation.place_of_supply = recipient_state
        quotation.subtotal = subtotal
        quotation.total_discount = total_discount
        quotation.taxable_amount = taxable_total
        quotation.cgst_amount = cgst_total
        quotation.sgst_amount = sgst_total
        quotation.igst_amount = igst_total
        quotation.grand_total = grand_total
        if payload.notes or payload.terms_conditions or payload.subject:
            quotation.notes = payload.notes or payload.terms_conditions or payload.subject

        for line in line_items:
            self.item_repo.add(line)

        self.session.flush()
        return quotation

    def get_quotation_with_items(
        self, quotation_id: UUID, tenant_id: Optional[UUID] = None
    ) -> QuotationResponse:
        quotation = self.get_by_id(quotation_id, tenant_id=tenant_id)
        items = self.item_repo.list_by_quotation(quotation_id)
        party = self.party_repo.get_by_id(quotation.party_id) if quotation.party_id else None
        p_name = party.legal_name if party else None
        p_gstin = party.gstin if party else None
        tot_tax = (quotation.cgst_amount or Decimal("0.00")) + (quotation.sgst_amount or Decimal("0.00")) + (quotation.igst_amount or Decimal("0.00"))
        return QuotationResponse(
            id=quotation.id,
            tenant_id=quotation.tenant_id,
            quotation_number=quotation.quotation_number,
            quotation_date=quotation.quotation_date,
            valid_until=quotation.valid_until,
            party_id=quotation.party_id,
            party_name=p_name,
            client_name=p_name,
            customer_name=p_name,
            party_gstin=p_gstin,
            place_of_supply=quotation.place_of_supply,
            subtotal=quotation.subtotal,
            total_discount=quotation.total_discount,
            taxable_amount=quotation.taxable_amount,
            cgst_amount=quotation.cgst_amount,
            sgst_amount=quotation.sgst_amount,
            igst_amount=quotation.igst_amount,
            total_tax=tot_tax,
            grand_total=quotation.grand_total,
            gross_total=quotation.grand_total,
            status=quotation.status,
            notes=quotation.notes,
            items=[
                QuotationItemResponse(
                    id=it.id,
                    item_id=it.item_id,
                    description=it.description,
                    hsn_sac=it.hsn_sac,
                    quantity=it.quantity,
                    unit=it.unit,
                    unit_price=it.unit_price,
                    discount_amount=it.discount_amount,
                    taxable_amount=it.taxable_amount,
                    gst_rate=it.gst_rate,
                    cgst_amount=it.cgst_amount,
                    sgst_amount=it.sgst_amount,
                    igst_amount=it.igst_amount,
                    line_total=it.line_total,
                )
                for it in items
            ],
            created_at=quotation.created_at,
        )

    def update_status(self, quotation_id: UUID, status: str) -> Quotation:
        """Updates quotation lifecycle status (e.g. SENT, ACCEPTED, REJECTED, CONVERTED)."""
        quotation = self.get_by_id(quotation_id)
        quotation.status = status.strip().upper()
        self.session.add(quotation)
        self.session.flush()
        return quotation

    def update_stage(self, quotation_id: UUID, status: str) -> QuotationResponse:
        """Updates quotation commercial stage and returns full hydrated quotation."""
        self.update_status(quotation_id, status)
        return self.get_quotation_with_items(quotation_id)

    def get_pipeline_metrics(self, tenant_id: UUID) -> QuotationPipelineMetricsResponse:
        """
        Calculates live commercial pipeline stages metrics directly from the tenant database.
        Zero mock data — real aggregation grouped by quotation status.
        """
        stmt = (
            select(
                Quotation.status,
                func.count(Quotation.id).label("count"),
                func.coalesce(func.sum(Quotation.grand_total), 0).label("total_amount"),
            )
            .where(Quotation.tenant_id == tenant_id)
            .group_by(Quotation.status)
        )
        results = self.session.execute(stmt).all()
        stage_map = {row[0].strip().upper(): (int(row[1]), Decimal(str(row[2]))) for row in results}

        stage_metrics: List[PipelineStageMetric] = []
        total_val = Decimal("0.00")
        total_cnt = 0

        for code, label in COMMERCIAL_STAGES:
            cnt, amt = stage_map.get(code, (0, Decimal("0.00")))
            total_val += amt
            total_cnt += cnt
            stage_metrics.append(
                PipelineStageMetric(
                    stage=code,
                    label=label,
                    count=cnt,
                    total_amount=amt,
                    formatted_amount=format_indian_currency(amt),
                )
            )

        return QuotationPipelineMetricsResponse(
            total_pipeline_value=total_val,
            total_pipeline_count=total_cnt,
            stages=stage_metrics,
        )

    def list_quotations(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Quotation]:
        return self.quotation_repo.list_quotations(
            tenant_id=tenant_id, party_id=party_id, status=status, limit=limit, offset=offset
        )


__all__ = ["QuotationService"]
