"""
Dashboard analytics & KPI aggregation router for Vyavastha / nomo ERP.
Aggregates live financial data directly from domain tables without fabricated ratios.
"""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID
import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from nomo.db import Session, select

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.accounting.models import BankAccount, JournalEntry
from modules.inventory.models import Item
from modules.parties.models import Party
from modules.purchases.models import PurchaseBill
from modules.quotations.models import Quotation as DomainQuotation
from modules.sales.models import SalesInvoice
from modules.tenants.models import Tenant

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def _to_float(val: Any) -> float:
    return round(float(val or 0), 2)


@router.get("")
@router.get("/")
def get_dashboard_stats(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Calculates live executive KPIs directly from tenant-scoped PostgreSQL domain tables."""
    tid = principal.tenant_id

    invoices = list(session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == tid)).all())
    quotes = list(session.exec(select(DomainQuotation).where(DomainQuotation.tenant_id == tid)).all())
    bills = list(session.exec(select(PurchaseBill).where(PurchaseBill.tenant_id == tid)).all())
    parties = list(session.exec(select(Party).where(Party.tenant_id == tid, Party.is_active == True)).all())
    items = list(session.exec(select(Item).where(Item.tenant_id == tid, Item.is_active == True)).all())
    banks = list(session.exec(select(BankAccount).where(BankAccount.tenant_id == tid, BankAccount.is_active == True)).all())
    tenant = session.get(Tenant, tid)

    party_map = {p.id: p.legal_name for p in parties}

    # Live Sales & Receivables KPIs (zero fabricated percentages)
    total_revenue = sum(_to_float(inv.grand_total) for inv in invoices if (inv.status or "").upper() != "CANCELLED")
    output_gst = sum(
        _to_float(inv.cgst_amount) + _to_float(inv.sgst_amount) + _to_float(inv.igst_amount)
        for inv in invoices if (inv.status or "").upper() != "CANCELLED"
    )
    trade_receivable = sum(
        _to_float(getattr(inv, "amount_residual", inv.grand_total))
        for inv in invoices
        if (inv.payment_status or "").upper() != "PAID" and (inv.status or "").upper() != "CANCELLED"
    )
    collected_revenue = round(total_revenue - trade_receivable, 2)

    total_expenses = sum(_to_float(b.grand_total) for b in bills if (b.status or "").upper() != "CANCELLED")
    input_itc = sum(
        _to_float(b.cgst_amount) + _to_float(b.sgst_amount) + _to_float(b.igst_amount)
        for b in bills if (b.status or "").upper() != "CANCELLED"
    )
    net_retained = round(total_revenue - total_expenses, 2)
    net_gst_payable = round(max(0.0, output_gst - input_itc), 2)

    # Quotation metrics
    total_quotes = len(quotes)
    approved_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("ACCEPTED", "CONVERTED", "APPROVED"))
    pending_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("SENT", "VIEWED", "NEGOTIATION", "PENDING"))
    draft_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("DRAFT", ""))

    # Trailing 6 Months Real Trends (computed purely from SalesInvoice & PurchaseBill dates)
    now = datetime.now()
    trailing_months = []
    for i in range(5, -1, -1):
        target_month = now.month - i
        target_year = now.year
        while target_month <= 0:
            target_month += 12
            target_year -= 1
        m_label = datetime(target_year, target_month, 1).strftime("%b")
        trailing_months.append((target_year, target_month, m_label))

    rev_by_month: Dict[str, float] = {m[2]: 0.0 for m in trailing_months}
    exp_by_month: Dict[str, float] = {m[2]: 0.0 for m in trailing_months}

    for inv in invoices:
        if (inv.status or "").upper() == "CANCELLED":
            continue
        dt_val = inv.invoice_date or inv.created_at
        if dt_val:
            for yr, mo, lbl in trailing_months:
                if dt_val.year == yr and dt_val.month == mo:
                    rev_by_month[lbl] += _to_float(inv.grand_total)
                    break

    for b in bills:
        if (b.status or "").upper() == "CANCELLED":
            continue
        dt_val = b.bill_date or b.created_at
        if dt_val:
            for yr, mo, lbl in trailing_months:
                if dt_val.year == yr and dt_val.month == mo:
                    exp_by_month[lbl] += _to_float(b.grand_total)
                    break

    monthly_trends = [
        {
            "name": lbl,
            "revenue": round(rev_by_month[lbl], 2),
            "expense": round(exp_by_month[lbl], 2),
            "net_profit": round(rev_by_month[lbl] - exp_by_month[lbl], 2),
        }
        for _, _, lbl in trailing_months
    ]

    # Top Customers by invoiced revenue (fallback to quoted if no invoices yet)
    client_totals: Dict[str, float] = {}
    for inv in invoices:
        if (inv.status or "").upper() == "CANCELLED":
            continue
        cname = party_map.get(inv.party_id, "Customer")
        client_totals[cname] = client_totals.get(cname, 0.0) + _to_float(inv.grand_total)

    top_clients = [
        {"name": name, "revenue": round(rev, 2)}
        for name, rev in sorted(client_totals.items(), key=lambda x: x[1], reverse=True)[:5]
    ]

    expense_breakdown = [
        {"name": "Recorded Vendor Bills", "value": round(total_expenses, 2), "color": "#3b82f6"},
        {"name": "Net GST Liability", "value": net_gst_payable, "color": "#06b6d4"},
    ] if (total_expenses > 0 or net_gst_payable > 0) else []

    sorted_quotes = sorted(
        quotes,
        key=lambda q: str(q.created_at or q.quotation_date or ""),
        reverse=True,
    )[:8]
    recent_quotations = [
        {
            "id": str(q.id),
            "ref_no": q.quotation_number,
            "client_name": party_map.get(q.party_id, ""),
            "quote_date": str(q.quotation_date or "")[:10],
            "gross_total": _to_float(q.grand_total),
            "status": q.status or "DRAFT",
        }
        for q in sorted_quotes
    ]

    treasury_accounts = [
        {
            "name": f"{b.bank_name} ({b.account_number[-4:]})" if len(b.account_number) >= 4 else b.bank_name,
            "amount": _to_float(b.current_balance),
            "trend": b.account_type,
            "ok": b.is_active,
            "ifsc": b.ifsc_code,
        }
        for b in banks
    ]

    role_str = (principal.role or "owner").lower()
    friendly_role = "Root Administrator" if role_str == "super_user" else ("Owner" if role_str == "owner" else role_str.title())

    return {
        "kpis": {
            "total_revenue": round(total_revenue, 2),
            "collected_revenue": collected_revenue,
            "total_quotes": total_quotes,
            "approved_quotes": approved_quotes,
            "pending_quotes": pending_quotes,
            "draft_quotes": draft_quotes,
            "total_clients": sum(1 for p in parties if (p.party_type or "").upper() in ("CUSTOMER", "BOTH")),
            "total_products": len(items),
            "total_gst": round(output_gst, 2),
            "total_receivable": round(trade_receivable, 2),
            "total_expenses": round(total_expenses, 2),
            "net_retained": net_retained,
        },
        "monthly_trends": monthly_trends,
        "top_clients": top_clients,
        "tax_summary": {
            "output_gst": round(output_gst, 2),
            "input_itc": round(input_itc, 2),
            "net_gst_payable": net_gst_payable,
        },
        "expense_breakdown": expense_breakdown,
        "recent_quotations": recent_quotations,
        "treasury_accounts": treasury_accounts,
        "user": {
            "id": str(principal.user_id),
            "username": principal.email or str(principal.user_id),
            "role": role_str,
            "friendly_role": friendly_role,
            "company_name": (tenant.trade_name or tenant.legal_name) if tenant else "",
        },
        "module_counts": {
            "quotations": total_quotes,
            "approved_quotes": approved_quotes,
            "pending_quotes": pending_quotes,
            "clients": len(parties),
            "products": len(items),
            "invoices": len(invoices),
            "purchases": len(bills),
        },
    }


def format_relative_time(dt_val) -> str:
    if not dt_val:
        return "Recently"
    try:
        if isinstance(dt_val, str):
            clean_str = dt_val.replace("Z", "+00:00")
            if "T" in clean_str:
                dt = datetime.fromisoformat(clean_str)
            else:
                dt = datetime.strptime(clean_str[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        elif isinstance(dt_val, datetime):
            dt = dt_val
        else:
            return "Recently"

        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)

        now = datetime.now(timezone.utc)
        seconds = int((now - dt).total_seconds())
        if seconds < 60:
            return "Just now"
        if seconds < 3600:
            return f"{seconds // 60}m ago"
        if seconds < 86400:
            return f"{seconds // 3600}h ago"
        if seconds < 172800:
            return "Yesterday"
        days = seconds // 86400
        return f"{days}d ago" if days < 30 else dt.strftime("%d %b")
    except Exception:
        return "Recently"


@router.get("/notifications/recent")
def get_recent_notifications(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Returns dynamic, live tenant-scoped inventory alerts, quotation events, and journal activity."""
    tid = principal.tenant_id
    notifs: List[Dict[str, Any]] = []

    items = list(session.exec(select(Item).where(Item.tenant_id == tid, Item.is_active == True)).all())
    for it in items:
        if (it.item_type or "").upper() != "GOODS":
            continue
        curr = float(it.current_stock or 0)
        reorder = float(it.reorder_level or 0)
        if reorder > 0 and curr <= reorder:
            notifs.append({
                "id": f"low-stock-{it.id}",
                "title": f"Low Stock: {it.name}",
                "desc": f"{curr:g} {it.unit} remaining (reorder point {reorder:g} {it.unit}).",
                "time": "Needs Attention",
                "type": "warning",
                "category": "inventory",
                "link": "/items",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })

    quotes = list(
        session.exec(
            select(DomainQuotation)
            .where(DomainQuotation.tenant_id == tid)
            .order_by(DomainQuotation.created_at.desc())
            .limit(8)
        ).all()
    )
    for q in quotes:
        status_u = (q.status or "DRAFT").upper()
        notifs.append({
            "id": f"quote-{q.id}",
            "title": f"Quotation {q.quotation_number} ({status_u})",
            "desc": f"Amount Rs. {_to_float(q.grand_total):,.2f}",
            "time": format_relative_time(q.created_at or q.quotation_date),
            "type": "success" if status_u in ("ACCEPTED", "CONVERTED") else "info",
            "category": "quotes",
            "link": "/quotations",
            "timestamp": (q.created_at or datetime.now(timezone.utc)).isoformat(),
        })

    journals = list(
        session.exec(
            select(JournalEntry)
            .where(JournalEntry.tenant_id == tid)
            .order_by(JournalEntry.created_at.desc())
            .limit(5)
        ).all()
    )
    for j in journals:
        notifs.append({
            "id": f"journal-{j.id}",
            "title": f"GL Voucher {j.entry_number}",
            "desc": j.narration,
            "time": format_relative_time(j.created_at),
            "type": "info",
            "category": "accounting",
            "link": "/ledger",
            "timestamp": (j.created_at or datetime.now(timezone.utc)).isoformat(),
        })

    return notifs[:25]
