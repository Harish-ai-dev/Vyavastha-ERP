"""
Accounting, Finance, Payments, Cheques & GST Compliance Routers.
All operations use server-authoritative Decimal arithmetic and tenant-scoped queries.
"""

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field as PydField
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from nomo.deps import get_nomo_context
from nomo.layers.layer9_context import NomoRequestContext
from nomo.layers.layer11_audit import NomoAuditOrchestrator
from modules.accounting.models import ChequeRecord, JournalEntry, JournalItem
from modules.accounting.schemas import (
    AccountBalanceResponse,
    JournalEntryCreate,
    JournalEntryResponse,
    JournalItemInput,
)
from modules.accounting.services import AccountingService
from modules.accounting.services.fuzzy_bank_reconciler import (
    CandidateInvoice,
    FuzzyBankReconciliationEngine,
    RawBankTransaction,
    ReconciliationMatchResult,
)
from modules.parties.models import Party
from modules.parties.gstin_checksum import GstinChecksumValidator
from modules.payments.models import PaymentAllocation, PaymentVoucher
from modules.purchases.models import PurchaseBill
from modules.sales.models import SalesInvoice
from modules.tenants.models import Account, AccountRoleMapping

router = APIRouter(prefix="/api/v1/accounting", tags=["Accounting & General Ledger"])
finance_router = APIRouter(prefix="/api/v1/finance", tags=["Finance & Ledger"])
cheques_router = APIRouter(prefix="/api/v1/cheques", tags=["Cheque Management"])
gst_router = APIRouter(prefix="/api/v1/gst", tags=["GST Statutory Returns"])
validation_router = APIRouter(prefix="/api/v1/validation", tags=["Voucher Validation"])


class PaymentReconcileRequest(BaseModel):
    invoice_id: UUID
    amount: Decimal = PydField(..., gt=Decimal("0.00"))
    payment_date: Optional[date] = None
    payment_mode: str = "BANK_TRANSFER"
    reference_no: Optional[str] = None
    notes: Optional[str] = None


class LedgerAccountCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    code: str = PydField(..., min_length=1, max_length=32)
    name: str = PydField(..., min_length=2, max_length=128)
    account_type: str = PydField(default="Asset")
    parent_id: Optional[UUID] = None
    role: Optional[str] = None


class PaymentVoucherCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    voucher_type: str = "RECEIPT"
    voucher_date: Optional[date] = None
    mode_of_payment: str = "BANK_TRANSFER"
    party_type: str = "CUSTOMER"
    party_id: Optional[UUID] = None
    paid_from_account_id: Optional[UUID] = None
    paid_to_account_id: Optional[UUID] = None
    amount: Decimal = PydField(..., gt=Decimal("0.00"))
    reference_number: Optional[str] = None
    narration: Optional[str] = None


class ChequeCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    cheque_number: str = PydField(..., min_length=3, max_length=16)
    cheque_date: Optional[date] = None
    clearance_date: Optional[date] = None
    amount: Decimal = PydField(..., gt=Decimal("0.00"))
    cheque_type: str = "OUTWARD"
    status: str = "ISSUED"
    payee_name: Optional[str] = None
    party_name: Optional[str] = None
    drawer_bank: Optional[str] = None
    bank_name: Optional[str] = None
    party_id: Optional[UUID] = None
    utr_no: Optional[str] = None
    remarks: Optional[str] = None


def _in_date_range(dt_val: Optional[date], start_date: Optional[date], end_date: Optional[date]) -> bool:
    if dt_val is None:
        return True
    if start_date and dt_val < start_date:
        return False
    if end_date and dt_val > end_date:
        return False
    return True


def _resolve_cash_or_bank_account(session: Session, tenant_id: UUID, mode: str) -> UUID:
    preferred = "cash" if (mode or "").upper() == "CASH" else "bank"
    for role_name in (preferred, "bank", "cash", "receivable"):
        m = session.exec(
            select(AccountRoleMapping).where(
                AccountRoleMapping.tenant_id == tenant_id,
                AccountRoleMapping.role == role_name,
            )
        ).first()
        if m:
            return m.account_id
    acc = session.exec(
        select(Account).where(Account.tenant_id == tenant_id, Account.is_active == True)
    ).first()
    if acc:
        return acc.id
    created = Account(
        id=uuid4(),
        tenant_id=tenant_id,
        code="1010",
        name="Operating Bank Account",
        account_type="Asset",
        is_active=True,
    )
    session.add(created)
    session.flush()
    return created.id


# ── Accounting (/api/v1/accounting) ───────────────────────────────────────────

@router.get("/journals", response_model=List[JournalEntryResponse])
def list_journal_entries(
    reference_type: Optional[str] = Query(None),
    reference_id: Optional[UUID] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[JournalEntryResponse]:
    stmt = select(JournalEntry).where(JournalEntry.tenant_id == principal.tenant_id)
    if reference_type:
        stmt = stmt.where(JournalEntry.reference_type == reference_type.strip().upper())
    if reference_id:
        stmt = stmt.where(JournalEntry.reference_id == reference_id)
    entries = list(
        session.exec(stmt.order_by(JournalEntry.created_at.desc()).limit(limit)).all()
    )
    service = AccountingService(session)
    return [service.get_journal_entry_with_items(e.id, tenant_id=principal.tenant_id) for e in entries]


@router.post("/journals", response_model=JournalEntryResponse, status_code=status.HTTP_201_CREATED)
def post_manual_journal_entry(
    payload: JournalEntryCreate,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    session: Session = Depends(get_db),
) -> JournalEntryResponse:
    service = AccountingService(session)
    entry = service.post_journal(
        tenant_id=principal.tenant_id,
        entry_date=payload.entry_date,
        reference_type=payload.reference_type,
        reference_id=payload.reference_id or principal.tenant_id,
        narration=payload.narration,
        items=payload.items,
    )
    if ctx:
        NomoAuditOrchestrator.record(
            context=ctx,
            status_code=status.HTTP_201_CREATED,
            response_body={"entry_id": str(entry.id), "entry_number": getattr(entry, "entry_number", None)},
            session=session,
        )
    return service.get_journal_entry_with_items(entry.id)


@router.get("/journals/{entry_id}", response_model=JournalEntryResponse)
def get_journal_entry(
    entry_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JournalEntryResponse:
    service = AccountingService(session)
    return service.get_journal_entry_with_items(entry_id, tenant_id=principal.tenant_id)


@router.get("/trial-balance", response_model=List[AccountBalanceResponse])
def get_trial_balance(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[AccountBalanceResponse]:
    return AccountingService(session).get_trial_balance(principal.tenant_id)


@router.get("/profit-and-loss")
def get_profit_and_loss(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    balances = AccountingService(session).get_trial_balance(principal.tenant_id)
    income_rows = [
        {"code": b.code, "name": b.name, "amount": float(b.balance)}
        for b in balances if b.account_type.upper() == "INCOME"
    ]
    expense_rows = [
        {"code": b.code, "name": b.name, "amount": float(b.balance)}
        for b in balances if b.account_type.upper() == "EXPENSE"
    ]
    tot_inc = round(sum(r["amount"] for r in income_rows), 2)
    tot_exp = round(sum(r["amount"] for r in expense_rows), 2)

    # Supplement from SalesInvoice/PurchaseBill if ledger accounts haven't captured entries in range
    if start_date or end_date:
        invs = list(session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == principal.tenant_id)).all())
        bills = list(session.exec(select(PurchaseBill).where(PurchaseBill.tenant_id == principal.tenant_id)).all())
        if invs or bills:
            tot_inc = round(
                sum(float(i.taxable_amount or 0) for i in invs if _in_date_range(i.invoice_date, start_date, end_date)),
                2,
            )
            tot_exp = round(
                sum(float(b.taxable_amount or 0) for b in bills if _in_date_range(b.bill_date, start_date, end_date)),
                2,
            )

    return {
        "income": income_rows,
        "expenses": expense_rows,
        "total_income": tot_inc,
        "total_expenses": tot_exp,
        "net_profit": round(tot_inc - tot_exp, 2),
    }


@router.get("/balance-sheet")
def get_balance_sheet(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    balances = AccountingService(session).get_trial_balance(principal.tenant_id)
    assets = [{"code": b.code, "name": b.name, "amount": float(b.balance)} for b in balances if b.account_type.upper() == "ASSET"]
    liabilities = [{"code": b.code, "name": b.name, "amount": float(b.balance)} for b in balances if b.account_type.upper() == "LIABILITY"]
    equity = [{"code": b.code, "name": b.name, "amount": float(b.balance)} for b in balances if b.account_type.upper() == "EQUITY"]
    return {
        "assets": assets,
        "liabilities": liabilities,
        "equity": equity,
        "total_assets": round(sum(a["amount"] for a in assets), 2),
        "total_liabilities": round(sum(l["amount"] for l in liabilities), 2),
        "total_equity": round(sum(e["amount"] for e in equity), 2),
    }


@router.get("/accounts/{account_id}/running-balance")
def get_account_running_balance(
    account_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    acc = session.get(Account, account_id)
    if not acc or acc.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Ledger account not found")
    items = list(
        session.exec(
            select(JournalItem)
            .where(JournalItem.tenant_id == principal.tenant_id, JournalItem.account_id == account_id)
            .order_by(JournalItem.created_at.asc())
        ).all()
    )
    running = Decimal("0.00")
    sign = 1 if acc.account_type.upper() in ("ASSET", "EXPENSE") else -1
    rows = []
    for it in items:
        running += (it.debit - it.credit) * sign
        rows.append({
            "id": str(it.id),
            "journal_entry_id": str(it.journal_entry_id),
            "debit": float(it.debit),
            "credit": float(it.credit),
            "running_balance": float(running),
            "narration": it.narration,
            "created_at": it.created_at.isoformat(),
        })
    return {
        "account_id": str(acc.id),
        "code": acc.code,
        "name": acc.name,
        "account_type": acc.account_type,
        "closing_balance": float(running),
        "entries": rows,
    }


@router.get("/reports/party-ledger/{party_id}")
def get_party_ledger(
    party_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    party = session.get(Party, party_id)
    if not party or party.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Party not found")

    ledger: List[Dict[str, Any]] = []
    invs = list(session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == principal.tenant_id, SalesInvoice.party_id == party_id)).all())
    for inv in invs:
        ledger.append({
            "date": inv.invoice_date.isoformat(),
            "voucher_no": inv.invoice_number,
            "voucher_type": "SALES_INVOICE",
            "debit": float(inv.grand_total),
            "credit": 0.0,
            "narration": f"Tax Invoice {inv.invoice_number}",
        })
    bills = list(session.exec(select(PurchaseBill).where(PurchaseBill.tenant_id == principal.tenant_id, PurchaseBill.party_id == party_id)).all())
    for b in bills:
        ledger.append({
            "date": b.bill_date.isoformat(),
            "voucher_no": b.bill_number,
            "voucher_type": "PURCHASE_BILL",
            "debit": 0.0,
            "credit": float(b.grand_total),
            "narration": f"Purchase Bill {b.bill_number}",
        })
    pvs = list(session.exec(select(PaymentVoucher).where(PaymentVoucher.tenant_id == principal.tenant_id, PaymentVoucher.party_id == party_id)).all())
    for p in pvs:
        is_receipt = p.voucher_type.upper() == "RECEIPT"
        ledger.append({
            "date": p.voucher_date.isoformat(),
            "voucher_no": p.voucher_number,
            "voucher_type": p.voucher_type,
            "debit": 0.0 if is_receipt else float(p.amount),
            "credit": float(p.amount) if is_receipt else 0.0,
            "narration": p.narration or f"{p.mode_of_payment} {p.reference_number or ''}".strip(),
        })
    ledger.sort(key=lambda r: r["date"])
    running = float(party.opening_balance or 0) * (1 if (party.dr_cr or "DR").upper() == "DR" else -1)
    for r in ledger:
        running += r["debit"] - r["credit"]
        r["balance"] = round(running, 2)
    return ledger


@router.post("/reconcile")
def reconcile_invoice_payment(
    payload: PaymentReconcileRequest,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Reconciles a payment against a SalesInvoice atomically (PaymentVoucher + Allocation + GL Journal)."""
    inv = session.get(SalesInvoice, payload.invoice_id)
    if not inv or inv.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Sales Invoice not found")

    outstanding = Decimal(str(getattr(inv, "amount_residual", inv.grand_total) or inv.grand_total))
    pay_amt = Decimal(str(payload.amount))
    if pay_amt > outstanding and outstanding > Decimal("0.00"):
        raise HTTPException(status_code=400, detail=f"Payment amount {pay_amt} exceeds residual balance {outstanding}")

    pay_date = payload.payment_date or date.today()
    cash_bank_acc_id = _resolve_cash_or_bank_account(session, principal.tenant_id, payload.payment_mode)

    service = AccountingService(session)
    try:
        receivable_acc_id = service.resolve_account_id_by_role(principal.tenant_id, "receivable")
    except Exception:
        receivable_acc_id = cash_bank_acc_id

    existing_cnt = len(list(session.exec(select(PaymentVoucher).where(PaymentVoucher.tenant_id == principal.tenant_id)).all()))
    voucher = PaymentVoucher(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        voucher_number=f"REC/{pay_date.year}/{existing_cnt + 1:04d}",
        voucher_date=pay_date,
        voucher_type="RECEIPT",
        mode_of_payment=payload.payment_mode.upper(),
        party_type="CUSTOMER",
        party_id=inv.party_id,
        paid_from_account_id=receivable_acc_id,
        paid_to_account_id=cash_bank_acc_id,
        amount=pay_amt,
        reference_number=payload.reference_no,
        status="POSTED",
        narration=payload.notes or f"Payment against {inv.invoice_number}",
    )
    session.add(voucher)

    new_residual = max(Decimal("0.00"), outstanding - pay_amt)
    alloc = PaymentAllocation(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        payment_voucher_id=voucher.id,
        document_type="SALES_INVOICE",
        document_id=inv.id,
        document_number=inv.invoice_number,
        allocated_amount=pay_amt,
        outstanding_before=outstanding,
        outstanding_after=new_residual,
    )
    session.add(alloc)

    if hasattr(inv, "amount_residual"):
        inv.amount_residual = new_residual
    inv.payment_status = "PAID" if new_residual == Decimal("0.00") else "PARTIAL"
    session.add(inv)

    journal = service.post_journal(
        tenant_id=principal.tenant_id,
        entry_date=pay_date,
        reference_type="PAYMENT_VOUCHER",
        reference_id=voucher.id,
        narration=f"Receipt {voucher.voucher_number} against {inv.invoice_number}",
        items=[
            JournalItemInput(account_id=cash_bank_acc_id, debit=pay_amt, credit=Decimal("0.00"), narration=f"Receipt via {payload.payment_mode}"),
            JournalItemInput(account_id=receivable_acc_id, debit=Decimal("0.00"), credit=pay_amt, narration=f"Adjusted against {inv.invoice_number}"),
        ],
    )

    if ctx:
        NomoAuditOrchestrator.record(
            context=ctx,
            status_code=status.HTTP_200_OK,
            response_body={"voucher_id": str(voucher.id), "invoice_id": str(inv.id), "journal_id": str(journal.id)},
            session=session,
        )

    session.flush()
    return {
        "ok": True,
        "voucher_id": str(voucher.id),
        "voucher_number": voucher.voucher_number,
        "invoice_id": str(inv.id),
        "amount_residual": float(new_residual),
        "payment_status": inv.payment_status,
        "journal_entry_id": str(journal.id),
    }


@router.post("/reconcile-bank-feed", response_model=ReconciliationMatchResult)
def reconcile_bank_transaction(
    transaction: RawBankTransaction,
    candidates: List[CandidateInvoice],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ReconciliationMatchResult:
    return FuzzyBankReconciliationEngine.reconcile(transaction, candidates)


# ── Finance Compatibility & Sub-Ledgers (/api/v1/finance) ─────────────────────

@finance_router.get("/account-groups")
def get_account_groups(
    principal: Principal = Depends(require_setup_completed),
) -> List[Dict[str, str]]:
    return [
        {"code": "ASSET", "name": "Assets"},
        {"code": "LIABILITY", "name": "Liabilities"},
        {"code": "EQUITY", "name": "Capital & Equity"},
        {"code": "INCOME", "name": "Revenue / Direct Income"},
        {"code": "EXPENSE", "name": "Direct & Indirect Expenses"},
    ]


@finance_router.get("/ledger")
def list_ledger_accounts(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[AccountBalanceResponse]:
    return AccountingService(session).get_trial_balance(principal.tenant_id)


@finance_router.post("/ledger", status_code=status.HTTP_201_CREATED)
def create_ledger_account(
    payload: LedgerAccountCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Account:
    acc = Account(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        code=payload.code.strip().upper(),
        name=payload.name.strip(),
        account_type=payload.account_type.strip().title(),
        parent_id=payload.parent_id,
        is_active=True,
    )
    session.add(acc)
    if payload.role:
        session.add(AccountRoleMapping(
            id=uuid4(),
            tenant_id=principal.tenant_id,
            role=payload.role.strip().lower(),
            account_id=acc.id,
        ))
    session.flush()
    return acc


@finance_router.get("/journal", response_model=List[JournalEntryResponse])
def list_finance_journals(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[JournalEntryResponse]:
    return list_journal_entries(principal=principal, session=session)


@finance_router.post("/journal", response_model=JournalEntryResponse, status_code=status.HTTP_201_CREATED)
def create_finance_journal(
    payload: JournalEntryCreate,
    principal: Principal = Depends(require_setup_completed),
    ctx: NomoRequestContext = Depends(get_nomo_context),
    session: Session = Depends(get_db),
) -> JournalEntryResponse:
    return post_manual_journal_entry(payload=payload, principal=principal, ctx=ctx, session=session)


@finance_router.post("/journal/{entry_id}/submit", response_model=JournalEntryResponse)
def submit_finance_journal(
    entry_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> JournalEntryResponse:
    return AccountingService(session).get_journal_entry_with_items(entry_id, tenant_id=principal.tenant_id)


@finance_router.get("/payments")
def list_payment_vouchers(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[PaymentVoucher]:
    return list(
        session.exec(
            select(PaymentVoucher)
            .where(PaymentVoucher.tenant_id == principal.tenant_id)
            .order_by(PaymentVoucher.voucher_date.desc())
        ).all()
    )


@finance_router.post("/payments", status_code=status.HTTP_201_CREATED)
def create_payment_voucher(
    payload: PaymentVoucherCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> PaymentVoucher:
    v_date = payload.voucher_date or date.today()
    cnt = len(list(session.exec(select(PaymentVoucher).where(PaymentVoucher.tenant_id == principal.tenant_id)).all()))
    bank_id = _resolve_cash_or_bank_account(session, principal.tenant_id, payload.mode_of_payment)
    voucher = PaymentVoucher(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        voucher_number=f"PAY/{v_date.year}/{cnt + 1:04d}",
        voucher_date=v_date,
        voucher_type=payload.voucher_type.upper(),
        mode_of_payment=payload.mode_of_payment.upper(),
        party_type=payload.party_type.upper(),
        party_id=payload.party_id,
        paid_from_account_id=payload.paid_from_account_id or bank_id,
        paid_to_account_id=payload.paid_to_account_id or bank_id,
        amount=payload.amount,
        reference_number=payload.reference_number,
        narration=payload.narration,
        status="POSTED",
    )
    session.add(voucher)
    session.flush()
    return voucher


@finance_router.get("/reports/dashboard")
def get_finance_dashboard_reports(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    pnl = get_profit_and_loss(principal=principal, session=session)
    bs = get_balance_sheet(principal=principal, session=session)
    return {"profit_and_loss": pnl, "balance_sheet": bs}


@finance_router.get("/reports/statements")
def get_finance_statements(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    return get_finance_dashboard_reports(principal=principal, session=session)


@finance_router.get("/reports/aging")
def get_receivables_aging(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    today = date.today()
    invs = list(
        session.exec(
            select(SalesInvoice).where(
                SalesInvoice.tenant_id == principal.tenant_id,
                SalesInvoice.payment_status != "PAID",
            )
        ).all()
    )
    parties = {p.id: p.legal_name for p in session.exec(select(Party).where(Party.tenant_id == principal.tenant_id)).all()}
    return [
        {
            "invoice_id": str(inv.id),
            "invoice_number": inv.invoice_number,
            "party_name": parties.get(inv.party_id, "Customer"),
            "due_date": inv.due_date.isoformat(),
            "days_overdue": max(0, (today - inv.due_date).days),
            "grand_total": float(inv.grand_total),
            "amount_residual": float(getattr(inv, "amount_residual", inv.grand_total)),
        }
        for inv in invs
    ]


# ── Cheques (/api/v1/cheques) ─────────────────────────────────────────────────

@cheques_router.get("")
@cheques_router.get("/")
def list_cheques(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    rows = list(
        session.exec(
            select(ChequeRecord)
            .where(ChequeRecord.tenant_id == principal.tenant_id)
            .order_by(ChequeRecord.cheque_date.desc())
        ).all()
    )
    return [
        {
            "id": str(r.id),
            "cheque_number": r.cheque_number,
            "cheque_date": r.cheque_date.isoformat(),
            "clearance_date": r.clearance_date.isoformat() if r.clearance_date else None,
            "amount": float(r.amount),
            "cheque_type": r.cheque_type,
            "status": r.status,
            "payee_name": r.payee_name,
            "party_name": r.payee_name,
            "drawer_bank": r.drawer_bank,
            "bank_name": r.drawer_bank,
            "utr_no": r.utr_no,
            "remarks": r.remarks,
        }
        for r in rows
    ]


@cheques_router.post("", status_code=status.HTTP_201_CREATED)
@cheques_router.post("/", status_code=status.HTTP_201_CREATED)
def create_cheque(
    payload: ChequeCreate,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ChequeRecord:
    rec = ChequeRecord(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        party_id=payload.party_id,
        cheque_number=payload.cheque_number.strip(),
        cheque_date=payload.cheque_date or date.today(),
        clearance_date=payload.clearance_date,
        amount=payload.amount,
        cheque_type=payload.cheque_type.upper(),
        status=payload.status.upper(),
        payee_name=payload.payee_name or payload.party_name,
        drawer_bank=payload.drawer_bank or payload.bank_name,
        utr_no=payload.utr_no,
        remarks=payload.remarks,
    )
    session.add(rec)
    session.flush()
    return rec


@cheques_router.put("/{cheque_id}")
def update_cheque(
    cheque_id: UUID,
    payload: Dict[str, Any],
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> ChequeRecord:
    rec = session.get(ChequeRecord, cheque_id)
    if not rec or rec.tenant_id != principal.tenant_id:
        raise HTTPException(status_code=404, detail="Cheque record not found")
    for k in ("status", "clearance_date", "utr_no", "remarks", "drawer_bank", "payee_name"):
        if k in payload and payload[k] is not None:
            setattr(rec, k, payload[k])
    session.add(rec)
    session.flush()
    return rec


# ── GST Returns (/api/v1/gst) ─────────────────────────────────────────────────

@gst_router.get("/gstr1")
def get_gstr1_summary(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    invs = [
        i for i in session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == principal.tenant_id)).all()
        if _in_date_range(i.invoice_date, start_date, end_date) and (i.status or "").upper() != "CANCELLED"
    ]
    parties = {p.id: p for p in session.exec(select(Party).where(Party.tenant_id == principal.tenant_id)).all()}
    b2b, b2c = [], []
    for inv in invs:
        p = parties.get(inv.party_id)
        row = {
            "invoice_number": inv.invoice_number,
            "invoice_date": inv.invoice_date.isoformat(),
            "party_name": p.legal_name if p else "Customer",
            "gstin": p.gstin if p else None,
            "place_of_supply": inv.place_of_supply,
            "taxable_amount": float(inv.taxable_amount),
            "cgst": float(inv.cgst_amount),
            "sgst": float(inv.sgst_amount),
            "igst": float(inv.igst_amount),
            "grand_total": float(inv.grand_total),
        }
        (b2b if row["gstin"] else b2c).append(row)
    return {
        "b2b": b2b,
        "b2c": b2c,
        "total_invoices": len(invs),
        "total_taxable": round(sum(float(i.taxable_amount) for i in invs), 2),
        "total_cgst": round(sum(float(i.cgst_amount) for i in invs), 2),
        "total_sgst": round(sum(float(i.sgst_amount) for i in invs), 2),
        "total_igst": round(sum(float(i.igst_amount) for i in invs), 2),
    }


@gst_router.get("/gstr3b")
def get_gstr3b_summary(
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    invs = [
        i for i in session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == principal.tenant_id)).all()
        if _in_date_range(i.invoice_date, start_date, end_date) and (i.status or "").upper() != "CANCELLED"
    ]
    bills = [
        b for b in session.exec(select(PurchaseBill).where(PurchaseBill.tenant_id == principal.tenant_id)).all()
        if _in_date_range(b.bill_date, start_date, end_date) and (b.status or "").upper() != "CANCELLED"
    ]
    out_cgst = sum(float(i.cgst_amount) for i in invs)
    out_sgst = sum(float(i.sgst_amount) for i in invs)
    out_igst = sum(float(i.igst_amount) for i in invs)
    in_cgst = sum(float(b.cgst_amount) for b in bills)
    in_sgst = sum(float(b.sgst_amount) for b in bills)
    in_igst = sum(float(b.igst_amount) for b in bills)
    return {
        "outward_supplies": {
            "taxable_value": round(sum(float(i.taxable_amount) for i in invs), 2),
            "cgst": round(out_cgst, 2),
            "sgst": round(out_sgst, 2),
            "igst": round(out_igst, 2),
        },
        "eligible_itc": {
            "taxable_value": round(sum(float(b.taxable_amount) for b in bills), 2),
            "cgst": round(in_cgst, 2),
            "sgst": round(in_sgst, 2),
            "igst": round(in_igst, 2),
        },
        "net_tax_payable": {
            "cgst": round(max(0.0, out_cgst - in_cgst), 2),
            "sgst": round(max(0.0, out_sgst - in_sgst), 2),
            "igst": round(max(0.0, out_igst - in_igst), 2),
        },
    }


@gst_router.get("/verify/{gstin}")
def verify_gstin_directory(
    gstin: str,
    principal: Principal = Depends(require_setup_completed),
) -> Dict[str, Any]:
    clean = gstin.strip().upper()
    valid, msg = GstinChecksumValidator.verify(clean)
    record = None
    try:
        from modules.tenants.gst_db import lookup_gstin
        record = lookup_gstin(clean)
    except Exception:
        record = None
    return {
        "valid": valid,
        "gstin": clean,
        "message": msg,
        "pan": clean[2:12] if len(clean) >= 12 else None,
        "state_code": clean[:2] if len(clean) >= 2 else None,
        "company_record": record,
    }


@validation_router.get("/check-voucher")
def check_voucher_uniqueness(
    type: str = Query(..., description="Voucher type (INVOICE, QUOTATION, PURCHASE, JOURNAL, PAYMENT, etc.)"),
    series: str = Query("", description="Optional series prefix"),
    voucher_no: str = Query(..., description="Voucher number to check"),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Checks tenant-scoped voucher number uniqueness across commercial and ledger documents."""
    from modules.purchases.models import DebitNote, PurchaseOrder
    from modules.quotations.models import Quotation
    from modules.sales.models import CreditNote, DeliveryNote, SalesOrder

    vtype = type.strip().upper()
    candidate = voucher_no.strip()
    if series.strip() and not candidate.startswith(series.strip()):
        full_candidate = f"{series.strip()}{candidate}"
    else:
        full_candidate = candidate
    candidates = {candidate, full_candidate}

    model_field_map = {
        "INVOICE": (SalesInvoice, SalesInvoice.invoice_number),
        "SALES_INVOICE": (SalesInvoice, SalesInvoice.invoice_number),
        "QUOTATION": (Quotation, Quotation.quotation_number),
        "QUOTE": (Quotation, Quotation.quotation_number),
        "SALES_ORDER": (SalesOrder, SalesOrder.order_number),
        "DELIVERY_NOTE": (DeliveryNote, DeliveryNote.challan_number),
        "CREDIT_NOTE": (CreditNote, CreditNote.note_number),
        "PURCHASE": (PurchaseBill, PurchaseBill.bill_number),
        "PURCHASE_BILL": (PurchaseBill, PurchaseBill.bill_number),
        "PURCHASE_ORDER": (PurchaseOrder, PurchaseOrder.po_number),
        "DEBIT_NOTE": (DebitNote, DebitNote.note_number),
        "JOURNAL": (JournalEntry, JournalEntry.entry_number),
        "PAYMENT": (PaymentVoucher, PaymentVoucher.voucher_number),
    }

    exists = False
    if vtype in model_field_map:
        model_cls, col = model_field_map[vtype]
        stmt = select(model_cls).where(
            model_cls.tenant_id == principal.tenant_id,
            col.in_(candidates),
        )
        exists = session.exec(stmt).first() is not None

    return {
        "exists": exists,
        "available": not exists,
        "type": vtype,
        "series": series,
        "voucher_no": candidate,
    }


__all__ = ["router", "finance_router", "cheques_router", "gst_router", "validation_router"]
