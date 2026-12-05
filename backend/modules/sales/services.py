"""
Sales Service implementing Tax Invoices (GST Rule 46), stock deduction, and simultaneous GL posting.
Hard Rule 4: uses account roles (receivable, sales, output_cgst, output_sgst, output_igst).
Hard Rule 9: Decimal money, balanced journals.
Hard Rule 10: class-based architecture.
"""

from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, List, Optional
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.base.service import BaseService
from core.exceptions import EntityNotFoundException, StatutoryValidationException


def safe_uuid(val: Any) -> Optional[UUID]:
    if not val:
        return None
    if isinstance(val, UUID):
        return val
    try:
        return UUID(str(val))
    except (ValueError, TypeError, AttributeError):
        return None
from modules.accounting.models import JournalEntry
from modules.accounting.schemas import JournalItemInput
from modules.accounting.services import AccountingService
from modules.inventory.services import InventoryService
from modules.parties.models import Party
from modules.parties.repository import PartyRepository
from modules.quotations.repository import QuotationItemRepository, QuotationRepository
from modules.sales.models import SalesInvoice, SalesInvoiceItem, SalesOrder, SalesOrderItem
from modules.sales.repository import (
    SalesInvoiceItemRepository,
    SalesInvoiceRepository,
    SalesOrderRepository,
    SalesOrderItemRepository,
)
from modules.sales.schemas import (
    ConvertQuotationRequest,
    SalesInvoiceCreate,
    SalesInvoiceItemInput,
    SalesInvoiceItemResponse,
    SalesInvoiceResponse,
    SalesOrderCreate,
    SalesOrderItemInput,
    SalesOrderItemResponse,
    SalesOrderResponse,
)
from modules.tenants.models import NumberSeries, Tenant
from modules.tenants.statutory import preview_number_pattern


def round_money(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class SalesService(BaseService[SalesInvoice]):
    def __init__(self, session: Session):
        self.session = session
        self.invoice_repo = SalesInvoiceRepository(session)
        self.item_repo = SalesInvoiceItemRepository(session)
        self.so_repo = SalesOrderRepository(session)
        self.so_item_repo = SalesOrderItemRepository(session)
        self.party_repo = PartyRepository(session)
        self.inventory_service = InventoryService(session)
        self.accounting_service = AccountingService(session)
        self.quotation_repo = QuotationRepository(session)
        self.quotation_item_repo = QuotationItemRepository(session)
        super().__init__(self.invoice_repo)

    def allocate_next_so_number(self, tenant_id: UUID) -> str:
        """Allocates sequential sales order number."""
        stmt = (
            select(NumberSeries)
            .where(
                NumberSeries.tenant_id == tenant_id,
                NumberSeries.doc_type == "SALES_ORDER",
            )
            .with_for_update()
        )
        series = self.session.exec(stmt).first()
        if not series:
            pattern = "SO/{YY}/{SEQ:4}"
            seq = 1
        else:
            pattern = series.format_pattern
            series.current_seq += 1
            seq = series.current_seq
            self.session.add(series)

        return preview_number_pattern(pattern, seq)

    def allocate_next_number(self, tenant_id: UUID) -> str:
        """Allocates sequential invoice number adhering to GST Rule 46 (max 16 chars)."""
        stmt = (
            select(NumberSeries)
            .where(
                NumberSeries.tenant_id == tenant_id,
                NumberSeries.doc_type == "INVOICE",
            )
            .with_for_update()
        )
        series = self.session.exec(stmt).first()
        if not series:
            pattern = "INV/{YY}/{SEQ:4}"
            seq = 1
        else:
            pattern = series.format_pattern
            series.current_seq += 1
            seq = series.current_seq
            self.session.add(series)

        number = preview_number_pattern(pattern, seq)
        if len(number) > 16:
            raise StatutoryValidationException(
                detail="Generated invoice number exceeds 16 characters maximum (GST Rule 46).",
                field_errors=[{"field": "invoice_number", "message": f"'{number}' exceeds 16 chars."}],
            )
        return number

    def create_invoice(self, tenant_id: UUID, payload: SalesInvoiceCreate) -> SalesInvoice:
        """
        Creates Sales Invoice, decrements stock for inventory items,
        and posts balanced double-entry GL journal in the EXACT SAME transaction.
        """
        party = None
        raw_party_id = payload.party_id or payload.client_id or payload.customer_id
        if raw_party_id:
            parsed_party_id = safe_uuid(raw_party_id)
            if parsed_party_id:
                party = self.party_repo.get_by_id(parsed_party_id)
        if not party:
            parties = self.party_repo.list_parties(tenant_id, party_type="CUSTOMER", limit=1)
            p_name = (payload.client_name or payload.customer_name or "").strip()
            if parties and not p_name:
                party = parties[0]
            else:
                party = self.party_repo.add(Party(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    legal_name=p_name or "Walk-in Customer",
                    party_type="CUSTOMER",
                    gstin=payload.customer_gstin,
                    address_line1=payload.customer_address or "Commercial Client Address",
                    city="Mumbai",
                    state=payload.place_of_supply or "MAHARASHTRA",
                    state_code="27",
                    pincode="400001",
                    is_active=True,
                ))

        # Check tenant supplier state for GST split
        tenant = self.session.get(Tenant, tenant_id)
        supplier_state = tenant.state.strip().upper() if tenant else ""
        pos = (payload.place_of_supply or (party.state if party else None) or supplier_state or "MAHARASHTRA").strip().upper()
        recipient_state = pos
        is_intra_state = supplier_state == recipient_state

        invoice_number = (payload.invoice_number or payload.voucher_no or "").strip()
        if not invoice_number:
            invoice_number = self.allocate_next_number(tenant_id)
        invoice_id = uuid4()

        subtotal = Decimal("0.00")
        total_discount = Decimal("0.00")
        taxable_total = Decimal("0.00")
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = Decimal("0.00")
        grand_total = Decimal("0.00")

        line_items: List[SalesInvoiceItem] = []

        raw_items = payload.items if payload.items else [
            SalesInvoiceItemInput(
                description="Commercial Sales Delivery",
                quantity=Decimal("1.00"),
                unit_price=Decimal("100.00"),
            )
        ]

        for it in raw_items:
            desc = (it.description or it.product_name or it.particulars or it.item_name or "Commercial Item").strip()
            hsn = (it.hsn_sac or it.hsn or "9983").strip()
            qty = Decimal(str(it.quantity if it.quantity is not None else (it.qty if it.qty is not None else 1)))
            price_val = it.unit_price if it.unit_price is not None else (it.rate if it.rate is not None else (it.price if it.price is not None else 0))
            u_price = Decimal(str(price_val or 0))
            line_subtotal = round_money(qty * u_price)

            disc = Decimal("0.00")
            if it.discount_amount and it.discount_amount > Decimal("0.00"):
                disc = Decimal(str(it.discount_amount))
            elif it.discount_percent and it.discount_percent > Decimal("0.00"):
                disc = round_money(line_subtotal * (Decimal(str(it.discount_percent)) / Decimal("100.00")))

            gst_r = Decimal(str(it.gst_rate if it.gst_rate is not None else 18))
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

            item_uuid = safe_uuid(it.item_id)
            s_item = SalesInvoiceItem(
                id=uuid4(),
                tenant_id=tenant_id,
                invoice_id=invoice_id,
                item_id=item_uuid,
                description=desc,
                hsn_sac=hsn,
                quantity=qty,
                unit=(it.unit or it.uom or "NOS").strip().upper(),
                unit_price=u_price,
                discount_amount=disc,
                taxable_amount=line_taxable,
                gst_rate=gst_r,
                cgst_amount=cgst,
                sgst_amount=sgst,
                igst_amount=igst,
                line_total=line_tot,
            )
            line_items.append(s_item)

            # Stock deduction if item_id provided
            if item_uuid:
                self.inventory_service.deduct_stock(
                    item_id=item_uuid,
                    quantity=qty,
                    reference_type="SALES_INVOICE",
                    reference_id=invoice_id,
                    unit_cost=u_price,
                )

        raw_inv_date = payload.invoice_date or payload.date
        inv_date = date.today()
        if raw_inv_date:
            if isinstance(raw_inv_date, str):
                try:
                    inv_date = date.fromisoformat(raw_inv_date.split("T")[0])
                except Exception:
                    inv_date = date.today()
            else:
                inv_date = raw_inv_date

        d_date = inv_date + timedelta(days=30)
        if payload.due_date:
            if isinstance(payload.due_date, str):
                try:
                    d_date = date.fromisoformat(payload.due_date.split("T")[0])
                except Exception:
                    d_date = inv_date + timedelta(days=30)
            else:
                d_date = payload.due_date

        q_id = safe_uuid(payload.quotation_id)

        invoice = SalesInvoice(
            id=invoice_id,
            tenant_id=tenant_id,
            invoice_number=invoice_number,
            invoice_date=inv_date,
            due_date=d_date,
            party_id=party.id,
            place_of_supply=recipient_state,
            quotation_id=q_id,
            subtotal=subtotal,
            total_discount=total_discount,
            taxable_amount=taxable_total,
            cgst_amount=cgst_total,
            sgst_amount=sgst_total,
            igst_amount=igst_total,
            grand_total=grand_total,
            status="POSTED",
            payment_status="UNPAID",
            amount_residual=grand_total,
            notes=payload.notes or payload.terms_conditions,
        )
        self.invoice_repo.add(invoice)

        for line in line_items:
            self.item_repo.add(line)

        # Simultaneous double-entry GL journal posting in same transaction
        journal_items = [
            JournalItemInput(
                account_role="receivable",
                debit=grand_total,
                credit=Decimal("0.00"),
                narration=f"Receivable for Invoice {invoice_number}",
            ),
            JournalItemInput(
                account_role="sales",
                debit=Decimal("0.00"),
                credit=taxable_total,
                narration=f"Revenue for Invoice {invoice_number}",
            ),
        ]
        if cgst_total > Decimal("0.00"):
            journal_items.append(
                JournalItemInput(
                    account_role="output_cgst",
                    debit=Decimal("0.00"),
                    credit=cgst_total,
                    narration=f"Output CGST for Invoice {invoice_number}",
                )
            )
        if sgst_total > Decimal("0.00"):
            journal_items.append(
                JournalItemInput(
                    account_role="output_sgst",
                    debit=Decimal("0.00"),
                    credit=sgst_total,
                    narration=f"Output SGST for Invoice {invoice_number}",
                )
            )
        if igst_total > Decimal("0.00"):
            journal_items.append(
                JournalItemInput(
                    account_role="output_igst",
                    debit=Decimal("0.00"),
                    credit=igst_total,
                    narration=f"Output IGST for Invoice {invoice_number}",
                )
            )

        self.accounting_service.post_journal(
            tenant_id=tenant_id,
            entry_date=inv_date,
            reference_type="SALES_INVOICE",
            reference_id=invoice.id,
            narration=f"Tax Invoice {invoice_number} - {getattr(party, 'legal_name', 'Customer')}",
            items=journal_items,
        )

        return invoice

    def update_invoice(self, tenant_id: UUID, invoice_id: UUID, payload: SalesInvoiceCreate) -> SalesInvoice:
        invoice = self.invoice_repo.get_by_id(invoice_id)
        if not invoice:
            raise EntityNotFoundException("SalesInvoice", invoice_id)

        party = None
        raw_party_id = payload.party_id or payload.client_id
        if raw_party_id:
            parsed_party_id = safe_uuid(raw_party_id)
            if parsed_party_id:
                party = self.party_repo.get_by_id(parsed_party_id)
        if not party:
            party = self.party_repo.get_by_id(invoice.party_id)

        tenant = self.session.get(Tenant, tenant_id)
        supplier_state = tenant.state.strip().upper() if tenant else ""
        pos = (payload.place_of_supply or (party.state if party else None) or supplier_state or "MAHARASHTRA").strip().upper()
        recipient_state = pos
        is_intra_state = supplier_state == recipient_state

        inv_date = invoice.invoice_date
        if payload.invoice_date:
            if isinstance(payload.invoice_date, str):
                try:
                    inv_date = date.fromisoformat(payload.invoice_date.split("T")[0])
                except Exception:
                    pass
            else:
                inv_date = payload.invoice_date

        d_date = inv_date + timedelta(days=30)
        if payload.due_date:
            if isinstance(payload.due_date, str):
                try:
                    d_date = date.fromisoformat(payload.due_date.split("T")[0])
                except Exception:
                    pass
            else:
                d_date = payload.due_date

        subtotal = Decimal("0.00")
        total_discount = Decimal("0.00")
        taxable_total = Decimal("0.00")
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = Decimal("0.00")
        grand_total = Decimal("0.00")

        # Delete existing invoice items
        existing_items = self.item_repo.list_by_invoice(invoice_id)
        for old_item in existing_items:
            self.session.delete(old_item)
        self.session.flush()

        raw_items = payload.items if payload.items else [
            SalesInvoiceItemInput(
                description="Commercial Sales Delivery",
                quantity=Decimal("1.00"),
                unit_price=Decimal("100.00"),
            )
        ]

        line_items: List[SalesInvoiceItem] = []
        for it in raw_items:
            desc = (it.description or it.particulars or "Commercial Item").strip()
            hsn = (it.hsn_sac or it.hsn or "9983").strip()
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

            item_uuid = safe_uuid(it.item_id)
            s_item = SalesInvoiceItem(
                id=uuid4(),
                tenant_id=tenant_id,
                invoice_id=invoice_id,
                item_id=item_uuid,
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
            line_items.append(s_item)

        invoice.invoice_date = inv_date
        invoice.due_date = d_date
        if party:
            invoice.party_id = party.id
        invoice.place_of_supply = recipient_state
        invoice.subtotal = subtotal
        invoice.total_discount = total_discount
        invoice.taxable_amount = taxable_total
        invoice.cgst_amount = cgst_total
        invoice.sgst_amount = sgst_total
        invoice.igst_amount = igst_total
        invoice.grand_total = grand_total
        invoice.amount_residual = grand_total
        if payload.notes or payload.terms_conditions:
            invoice.notes = payload.notes or payload.terms_conditions

        for line in line_items:
            self.item_repo.add(line)

        self.session.flush()
        return invoice

    def post_invoice(self, tenant_id: UUID, invoice_id: UUID) -> SalesInvoice:
        invoice = self.invoice_repo.get_by_id(invoice_id)
        if not invoice:
            raise EntityNotFoundException("SalesInvoice", invoice_id)
        invoice.status = "POSTED"
        self.session.flush()
        return invoice

    def update_status(self, tenant_id: UUID, invoice_id: UUID, status: str) -> SalesInvoice:
        invoice = self.invoice_repo.get_by_id(invoice_id)
        if not invoice:
            raise EntityNotFoundException("SalesInvoice", invoice_id)
        invoice.status = status.strip().upper()
        if invoice.status == "PAID":
            invoice.payment_status = "PAID"
            invoice.amount_residual = Decimal("0.00")
        self.session.flush()
        return invoice

    def convert_quotation(self, tenant_id: UUID, payload: ConvertQuotationRequest) -> SalesInvoice:
        """Converts an accepted quotation into a tax invoice."""
        quotation = self.quotation_repo.get_by_id(payload.quotation_id)
        if not quotation:
            raise EntityNotFoundException("Quotation", payload.quotation_id)

        q_items = self.quotation_item_repo.list_by_quotation(quotation.id)
        invoice_items = [
            SalesInvoiceItemInput(
                item_id=it.item_id,
                description=it.description,
                hsn_sac=it.hsn_sac,
                quantity=it.quantity,
                unit=it.unit,
                unit_price=it.unit_price,
                discount_amount=it.discount_amount,
                gst_rate=it.gst_rate,
            )
            for it in q_items
        ]

        create_payload = SalesInvoiceCreate(
            party_id=quotation.party_id,
            invoice_date=payload.invoice_date or date.today(),
            due_date=payload.due_date,
            place_of_supply=quotation.place_of_supply,
            quotation_id=quotation.id,
            items=invoice_items,
            notes=payload.notes or quotation.notes,
        )
        invoice = self.create_invoice(tenant_id, create_payload)

        quotation.status = "CONVERTED"
        self.quotation_repo.update(quotation)
        return invoice

    def get_invoice_with_items(
        self, invoice_id: UUID, tenant_id: Optional[UUID] = None
    ) -> SalesInvoiceResponse:
        invoice = self.get_by_id(invoice_id, tenant_id=tenant_id)
        items = self.item_repo.list_by_invoice(invoice_id)
        party = self.party_repo.get_by_id(invoice.party_id) if invoice.party_id else None
        p_name = party.legal_name if party else None
        p_gstin = party.gstin if party else None
        tot_tax = (invoice.cgst_amount or Decimal("0.00")) + (invoice.sgst_amount or Decimal("0.00")) + (invoice.igst_amount or Decimal("0.00"))
        # Fetch journal entry id if exists
        entry_stmt = select(JournalEntry.id).where(
            JournalEntry.tenant_id == invoice.tenant_id,
            JournalEntry.reference_type == "SALES_INVOICE",
            JournalEntry.reference_id == invoice_id,
        )
        journal_id = self.session.exec(entry_stmt).first()

        return SalesInvoiceResponse(
            id=invoice.id,
            tenant_id=invoice.tenant_id,
            invoice_number=invoice.invoice_number,
            invoice_date=invoice.invoice_date,
            due_date=invoice.due_date,
            party_id=invoice.party_id,
            party_name=p_name,
            customer_name=p_name,
            client_name=p_name,
            party_gstin=p_gstin,
            place_of_supply=invoice.place_of_supply,
            quotation_id=invoice.quotation_id,
            subtotal=invoice.subtotal,
            total_discount=invoice.total_discount,
            taxable_amount=invoice.taxable_amount,
            cgst_amount=invoice.cgst_amount,
            sgst_amount=invoice.sgst_amount,
            igst_amount=invoice.igst_amount,
            total_tax=tot_tax,
            grand_total=invoice.grand_total,
            gross_total=invoice.grand_total,
            status=invoice.status,
            payment_status=invoice.payment_status,
            amount_residual=getattr(invoice, "amount_residual", invoice.grand_total),
            journal_entry_id=journal_id,
            notes=invoice.notes,
            items=[
                SalesInvoiceItemResponse(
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
            created_at=invoice.created_at,
        )

    def list_invoices(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        payment_status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[SalesInvoice]:
        return self.invoice_repo.list_invoices(
            tenant_id=tenant_id,
            party_id=party_id,
            status=status,
            payment_status=payment_status,
            limit=limit,
            offset=offset,
        )


    # ── Sales Orders ─────────────────────────────────────────────────────────

    def create_sales_order(self, tenant_id: UUID, payload: SalesOrderCreate) -> SalesOrder:
        """Creates formal Sales Order with statutory GST calculations."""
        party = None
        raw_party_id = payload.party_id or payload.client_id or payload.customer_id
        if raw_party_id:
            parsed_party_id = safe_uuid(raw_party_id)
            if parsed_party_id:
                party = self.party_repo.get_by_id(parsed_party_id)
        if not party:
            parties = self.party_repo.list_parties(tenant_id, party_type="CUSTOMER", limit=1)
            p_name = (payload.customer_name or "").strip()
            if parties and not p_name:
                party = parties[0]
            else:
                party = self.party_repo.add(Party(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    legal_name=p_name or "Walk-in Customer",
                    party_type="CUSTOMER",
                    gstin=payload.customer_gstin,
                    address_line1=payload.customer_address or "Commercial Client Address",
                    city="Mumbai",
                    state=payload.place_of_supply or "MAHARASHTRA",
                    state_code="27",
                    pincode="400001",
                    is_active=True,
                ))

        tenant = self.session.get(Tenant, tenant_id)
        supplier_state = tenant.state.strip().upper() if tenant else ""
        pos = (payload.place_of_supply or (party.state if party else None) or supplier_state or "MAHARASHTRA").strip().upper()
        recipient_state = pos
        is_intra_state = supplier_state == recipient_state

        order_number = (payload.order_number or payload.voucher_no or "").strip()
        if not order_number:
            order_number = self.allocate_next_so_number(tenant_id)
        order_id = uuid4()

        subtotal = Decimal("0.00")
        total_discount = Decimal("0.00")
        taxable_total = Decimal("0.00")
        cgst_total = Decimal("0.00")
        sgst_total = Decimal("0.00")
        igst_total = Decimal("0.00")
        grand_total = Decimal("0.00")

        line_items: List[SalesOrderItem] = []
        raw_items = payload.items if payload.items else [
            SalesOrderItemInput(
                description="Commercial Order Line",
                quantity=Decimal("1.00"),
                unit_price=Decimal("100.00"),
            )
        ]

        for it in raw_items:
            desc = (it.description or it.product_name or it.particulars or "Commercial Item").strip()
            hsn = (it.hsn_sac or "9983").strip()
            qty = Decimal(str(it.quantity if it.quantity is not None else (it.qty if it.qty is not None else 1)))
            price_val = it.unit_price if it.unit_price is not None else (it.rate if it.rate is not None else (it.price if it.price is not None else 0))
            u_price = Decimal(str(price_val or 0))
            line_subtotal = round_money(qty * u_price)

            disc = Decimal("0.00")
            if it.discount_amount and it.discount_amount > Decimal("0.00"):
                disc = Decimal(str(it.discount_amount))
            elif it.discount_percent and it.discount_percent > Decimal("0.00"):
                disc = round_money(line_subtotal * (Decimal(str(it.discount_percent)) / Decimal("100.00")))

            gst_r = Decimal(str(it.gst_rate if it.gst_rate is not None else 18))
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

            item_uuid = safe_uuid(it.item_id)
            so_item = SalesOrderItem(
                id=uuid4(),
                tenant_id=tenant_id,
                sales_order_id=order_id,
                item_id=item_uuid,
                description=desc,
                hsn_sac=hsn,
                quantity=qty,
                unit=(it.unit or it.uom or "NOS").strip().upper(),
                unit_price=u_price,
                discount_amount=disc,
                taxable_amount=line_taxable,
                gst_rate=gst_r,
                cgst_amount=cgst,
                sgst_amount=sgst,
                igst_amount=igst,
                line_total=line_tot,
            )
            line_items.append(so_item)

        raw_order_date = payload.order_date or payload.date
        ord_date = date.today()
        if raw_order_date:
            if isinstance(raw_order_date, str):
                try:
                    ord_date = date.fromisoformat(raw_order_date.split("T")[0])
                except Exception:
                    ord_date = date.today()
            else:
                ord_date = raw_order_date

        exp_deliv = None
        if payload.expected_delivery_date:
            if isinstance(payload.expected_delivery_date, str):
                try:
                    exp_deliv = date.fromisoformat(payload.expected_delivery_date.split("T")[0])
                except Exception:
                    exp_deliv = None
            else:
                exp_deliv = payload.expected_delivery_date

        order = SalesOrder(
            id=order_id,
            tenant_id=tenant_id,
            order_number=order_number,
            order_date=ord_date,
            expected_delivery_date=exp_deliv,
            party_id=party.id,
            place_of_supply=recipient_state,
            quotation_id=safe_uuid(payload.quotation_id),
            customer_po_number=payload.customer_po_number,
            subtotal=subtotal,
            total_discount=total_discount,
            taxable_amount=taxable_total,
            cgst_amount=cgst_total,
            sgst_amount=sgst_total,
            igst_amount=igst_total,
            grand_total=grand_total,
            status="CONFIRMED",
            delivery_status="NOT_DELIVERED",
            billing_status="NOT_BILLED",
            payment_terms=payload.payment_terms,
            notes=payload.notes or payload.terms_conditions or payload.terms_and_conditions,
        )
        self.session.add(order)
        for line in line_items:
            self.session.add(line)
        self.session.commit()
        return order

    def list_sales_orders(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[SalesOrder]:
        return self.so_repo.list_orders(
            tenant_id=tenant_id,
            party_id=party_id,
            status=status,
            limit=limit,
            offset=offset,
        )

    def get_sales_order_with_items(
        self, order_id: UUID, tenant_id: Optional[UUID] = None
    ) -> SalesOrderResponse:
        order = self.session.get(SalesOrder, order_id)
        if not order:
            raise EntityNotFoundException("SalesOrder", order_id)
        if tenant_id and order.tenant_id != tenant_id:
            raise EntityNotFoundException("SalesOrder", order_id)

        items = self.so_item_repo.list_by_order(order_id)
        return SalesOrderResponse(
            id=order.id,
            tenant_id=order.tenant_id,
            order_number=order.order_number,
            order_date=order.order_date,
            expected_delivery_date=order.expected_delivery_date,
            party_id=order.party_id,
            place_of_supply=order.place_of_supply,
            quotation_id=order.quotation_id,
            customer_po_number=order.customer_po_number,
            subtotal=order.subtotal,
            total_discount=order.total_discount,
            taxable_amount=order.taxable_amount,
            cgst_amount=order.cgst_amount,
            sgst_amount=order.sgst_amount,
            igst_amount=order.igst_amount,
            grand_total=order.grand_total,
            status=order.status,
            delivery_status=order.delivery_status,
            billing_status=order.billing_status,
            payment_terms=order.payment_terms,
            notes=order.notes,
            items=[
                SalesOrderItemResponse(
                    id=it.id,
                    sales_order_id=it.sales_order_id,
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
            created_at=order.created_at,
        )

    def update_sales_order(
        self, tenant_id: UUID, order_id: UUID, payload: SalesOrderCreate
    ) -> SalesOrder:
        order = self.session.get(SalesOrder, order_id)
        if not order or order.tenant_id != tenant_id:
            raise EntityNotFoundException("SalesOrder", order_id)
        if payload.notes:
            order.notes = payload.notes
        if payload.payment_terms:
            order.payment_terms = payload.payment_terms
        self.session.add(order)
        self.session.commit()
        return order


__all__ = ["SalesService"]
