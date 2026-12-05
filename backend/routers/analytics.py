"""
Analytics router for Vyavastha ERP.
Provides real BI endpoints: top customers, aged receivables, master rating data,
and monthly revenue trend computed strictly from live tenant-scoped DB records.
"""
from datetime import date, datetime, timezone
import calendar
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Request
from nomo.db import Session, select, or_

from database import get_session
from models.audit import AuditLog
from models.client import Client
from models.company import Company
from models.product import Product
from models.quotation import Quotation
import models.user
import security

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _parse_date(val: Any) -> Optional[date]:
    """Safely parse date/datetime/ISO-string values without assuming type."""
    if not val:
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    try:
        return datetime.strptime(str(val).strip()[:10], "%Y-%m-%d").date()
    except Exception:
        return None


def _tenant_rows(session: Session, model: Any, tenant_id: Optional[int]) -> List[Any]:
    """Fetch rows strictly scoped to the authenticated tenant's super_user_id."""
    try:
        stmt = select(model)
        if hasattr(model, "super_user_id"):
            stmt = stmt.where(model.super_user_id == tenant_id)
        return list(session.exec(stmt).all())
    except Exception as exc:
        session.rollback()
        print(f"[analytics] query failed for {getattr(model, '__name__', model)}: {exc}")
        return []


def _pct(part: float, total: float, fallback: float = 0.0) -> float:
    if total <= 0:
        return fallback
    return round(min(100.0, max(0.0, (part / total) * 100.0)), 1)


def _compute_aged_buckets(quotes: List[Quotation], today: Optional[date] = None) -> List[Dict[str, Any]]:
    """Bucket open quotation/receivable amounts by age (0-30, 31-60, 61-90, 90+ days)."""
    ref_day = today or date.today()
    buckets: Dict[str, Dict[str, Any]] = {}

    for q in quotes:
        status = (q.status or "").upper()
        if status in ("PAID", "CANCELLED", "CONVERTED", "REJECTED"):
            continue
        amount = float(q.gross_total or 0)
        if amount <= 0:
            continue

        name = (q.client_name or "").strip() or "Unknown"
        if name not in buckets:
            buckets[name] = {
                "customer_name": name,
                "current": 0.0,
                "days_31_60": 0.0,
                "days_61_90": 0.0,
                "days_90_plus": 0.0,
            }

        doc_date = _parse_date(q.quote_date) or _parse_date(q.created_at)
        age_days = max(0, (ref_day - doc_date).days) if doc_date else 0

        if age_days <= 30:
            buckets[name]["current"] += amount
        elif age_days <= 60:
            buckets[name]["days_31_60"] += amount
        elif age_days <= 90:
            buckets[name]["days_61_90"] += amount
        else:
            buckets[name]["days_90_plus"] += amount

    result: List[Dict[str, Any]] = []
    for b in buckets.values():
        total = b["current"] + b["days_31_60"] + b["days_61_90"] + b["days_90_plus"]
        if total > 0:
            result.append({
                "customer_name": b["customer_name"],
                "current": round(b["current"], 2),
                "days_31_60": round(b["days_31_60"], 2),
                "days_61_90": round(b["days_61_90"], 2),
                "days_90_plus": round(b["days_90_plus"], 2),
            })

    return sorted(result, key=lambda x: (x["days_90_plus"], x["days_61_90"], x["current"]), reverse=True)[:20]


@router.get("/top-customers")
def get_top_customers(
    limit: int = 10,
    session: Session = Depends(get_session),
    current_user: models.user.User = Depends(security.get_current_user),
) -> List[Dict[str, Any]]:
    """Top customers by revenue aggregated from live tenant quotations/invoices."""
    tenant_id = current_user.super_user_id or current_user.id
    quotes = _tenant_rows(session, Quotation, tenant_id)
    revenue_map: Dict[str, Dict[str, Any]] = {}

    for q in quotes:
        name = (q.client_name or "").strip() or "Unknown"
        if name not in revenue_map:
            revenue_map[name] = {
                "customer_name": name,
                "total_revenue": 0.0,
                "invoice_count": 0,
                "approved_count": 0,
            }
        revenue_map[name]["total_revenue"] += float(q.gross_total or 0)
        revenue_map[name]["invoice_count"] += 1
        if (q.status or "").upper() in ("APPROVED", "ACCEPTED", "CONVERTED", "PAID"):
            revenue_map[name]["approved_count"] += 1

    result = sorted(revenue_map.values(), key=lambda x: x["total_revenue"], reverse=True)[:limit]
    for r in result:
        r["total_revenue"] = round(r["total_revenue"], 2)
    return result


@router.get("/aged-receivables")
def get_aged_receivables(
    session: Session = Depends(get_session),
    current_user: models.user.User = Depends(security.get_current_user),
) -> List[Dict[str, Any]]:
    """Aged receivables/open quote pipeline bucketed into 0-30, 31-60, 61-90, 90+ days."""
    tenant_id = current_user.super_user_id or current_user.id
    quotes = _tenant_rows(session, Quotation, tenant_id)
    return _compute_aged_buckets(quotes)


@router.get("/master-rating")
def get_master_rating_data(
    request: Request,
    session: Session = Depends(get_session),
    current_user: models.user.User = Depends(security.get_current_user),
) -> Dict[str, Any]:
    """
    Aggregates real database metrics across all 8 business domains for the 105-factor
    Master Business Rating engine.
    """
    tenant_id = current_user.super_user_id or current_user.id

    quotes = _tenant_rows(session, Quotation, tenant_id)
    clients = _tenant_rows(session, Client, tenant_id)
    products = _tenant_rows(session, Product, tenant_id)
    companies = _tenant_rows(session, Company, tenant_id)
    audit_logs = _tenant_rows(session, AuditLog, tenant_id)

    try:
        emp_stmt = select(models.user.User).where(
            or_(
                models.user.User.super_user_id == tenant_id,
                models.user.User.id == tenant_id,
            )
        )
        employees = list(session.exec(emp_stmt).all())
    except Exception:
        session.rollback()
        employees = []

    # Optionally include tenant-UUID modular tables ONLY when verified principal matches
    principal = getattr(request.state, "principal", None)
    v1_invoices: List[Any] = []
    v1_bills: List[Any] = []
    v1_journals: List[Any] = []
    if principal and getattr(principal, "tenant_id", None):
        try:
            from modules.sales.models import SalesInvoice
            from modules.purchases.models import PurchaseBill
            from modules.accounting.models import JournalEntry

            t_uuid = principal.tenant_id
            v1_invoices = list(session.exec(select(SalesInvoice).where(SalesInvoice.tenant_id == t_uuid)).all())
            v1_bills = list(session.exec(select(PurchaseBill).where(PurchaseBill.tenant_id == t_uuid)).all())
            v1_journals = list(session.exec(select(JournalEntry).where(JournalEntry.tenant_id == t_uuid)).all())
        except Exception:
            session.rollback()

    # ── Financial & Sales aggregates ─────────────────────────────────────────
    quote_revenue = sum(float(q.gross_total or 0) for q in quotes)
    quote_gst = sum(float(q.gst_amount or 0) for q in quotes)
    inv_revenue = sum(float(i.grand_total or 0) for i in v1_invoices)
    inv_gst = sum(float((i.cgst_amount or 0) + (i.sgst_amount or 0) + (i.igst_amount or 0)) for i in v1_invoices)
    inv_paid = sum(1 for i in v1_invoices if (i.payment_status or "").upper() == "PAID")
    inv_outstanding = sum(float(i.amount_residual or 0) for i in v1_invoices)

    total_revenue = quote_revenue + inv_revenue
    total_gst = quote_gst + inv_gst
    total_quotes = len(quotes)
    approved_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("APPROVED", "ACCEPTED", "CONVERTED", "PAID"))
    pending_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("PENDING_REVIEW", "PENDING", "SENT", "IN_REVIEW"))
    draft_quotes = sum(1 for q in quotes if (q.status or "").upper() in ("DRAFT", ""))
    avg_deal_size = round(total_revenue / total_quotes, 2) if total_quotes > 0 else 0.0

    # Quote data completeness (client_name, gross_total, quote_date)
    complete_quotes = sum(
        1 for q in quotes
        if (q.client_name or "").strip() and float(q.gross_total or 0) > 0 and (q.quote_date or "").strip()
    )

    # Repeat customer rate (clients appearing >= 2 times)
    client_quote_counts: Dict[str, int] = {}
    for q in quotes:
        cname = (q.client_name or "").strip().lower()
        if cname:
            client_quote_counts[cname] = client_quote_counts.get(cname, 0) + 1
    repeat_clients = sum(1 for c in client_quote_counts.values() if c >= 2)

    # ── Party / CRM / Procurement aggregates ─────────────────────────────────
    total_clients = len(clients)
    customers = [c for c in clients if (c.party_type or "").lower() in ("customer", "both", "")]
    vendors = [c for c in clients if (c.party_type or "").lower() in ("supplier", "vendor", "both")]
    clients_with_gstin = sum(1 for c in clients if len((c.gst_no or "").strip()) == 15)
    clients_with_pan = sum(1 for c in clients if len((c.pan_no or "").strip()) == 10)
    clients_with_credit = sum(1 for c in clients if (c.credit_days or 0) > 0)
    clients_with_contact = sum(1 for c in clients if (c.phone or "").strip() or (c.email or "").strip())

    purchase_spend = sum(float(b.grand_total or 0) for b in v1_bills)
    paid_bills = sum(1 for b in v1_bills if (b.payment_status or "").upper() == "PAID")

    # ── Inventory / Operations aggregates ────────────────────────────────────
    total_products = len(products)
    active_products = sum(1 for p in products if p.is_active)
    products_with_hsn = sum(1 for p in products if (p.hsn_sac_code or "").strip())
    products_healthy_stock = sum(
        1 for p in products
        if (p.stock_warehouse or 0) > 0 and (
            (p.reorder_level or 0) <= 0 or (p.stock_warehouse or 0) >= (p.reorder_level or 0)
        )
    )
    low_stock_count = sum(
        1 for p in products
        if p.is_active and (p.reorder_level or 0) > 0 and (p.stock_warehouse or 0) < (p.reorder_level or 0)
    )
    warehouses = {((p.warehouse or "").strip() or "Main Warehouse") for p in products if p.is_active}

    # ── HR / Team aggregates ─────────────────────────────────────────────────
    total_employees = len(employees)
    active_employees = sum(1 for e in employees if e.is_active)
    distinct_roles = {str(e.role) for e in employees}

    # ── Compliance / Audit / Company profile aggregates ──────────────────────
    company = companies[0] if companies else None
    profile_checks = [
        bool(company and (company.name or "").strip() and company.name != "My Company"),
        bool(company and len((company.gst_no or "").strip()) == 15),
        bool(company and len((company.pan_no or "").strip()) == 10),
        bool(company and (company.address or "").strip()),
        bool(company and (company.email or "").strip()),
        bool(company and (company.mobile or "").strip()),
        bool(company and (company.logo_path or "").strip()),
        bool(company and (company.signature_path or "").strip()),
    ]
    company_profile_pct = _pct(sum(1 for ok in profile_checks if ok), len(profile_checks), 0.0)

    audit_count = len(audit_logs)
    audit_ok = sum(1 for a in audit_logs if 200 <= (a.status_code or 500) < 400)
    balanced_journals = sum(1 for j in v1_journals if j.total_debit == j.total_credit)

    # ── Aged receivables ratio ───────────────────────────────────────────────
    aged = _compute_aged_buckets(quotes)
    aged_total = sum(b["current"] + b["days_31_60"] + b["days_61_90"] + b["days_90_plus"] for b in aged)
    aged_current = sum(b["current"] for b in aged)
    aged_90_plus = sum(b["days_90_plus"] for b in aged)

    return {
        "kpis": {
            "total_revenue": round(total_revenue, 2),
            "total_gst": round(total_gst, 2),
            "total_quotes": total_quotes,
            "approved_quotes": approved_quotes,
            "pending_quotes": pending_quotes,
            "draft_quotes": draft_quotes,
            "total_clients": total_clients,
            "total_products": total_products,
            "total_invoices": len(v1_invoices),
            "paid_invoices": inv_paid,
            "outstanding_receivables": round(inv_outstanding if v1_invoices else aged_total, 2),
            "total_purchases": len(v1_bills),
            "purchase_spend": round(purchase_spend, 2),
            "total_employees": total_employees,
        },
        "domain_metrics": {
            "avg_deal_size": avg_deal_size,
            "quote_completeness_pct": _pct(complete_quotes, total_quotes),
            "repeat_customer_pct": _pct(repeat_clients, len(client_quote_counts)),
            "customer_count": len(customers),
            "vendor_count": len(vendors),
            "client_gstin_pct": _pct(clients_with_gstin, total_clients),
            "client_pan_pct": _pct(clients_with_pan, total_clients),
            "client_contact_pct": _pct(clients_with_contact, total_clients),
            "client_credit_terms_pct": _pct(clients_with_credit, total_clients),
            "active_products": active_products,
            "hsn_coverage_pct": _pct(products_with_hsn, total_products),
            "stock_health_pct": _pct(products_healthy_stock, total_products),
            "low_stock_count": low_stock_count,
            "warehouse_count": len(warehouses),
            "active_employee_pct": _pct(active_employees, total_employees),
            "role_diversity_pct": _pct(len(distinct_roles), 3),
            "company_profile_pct": company_profile_pct,
            "gst_registered": bool(company and len((company.gst_no or "").strip()) == 15),
            "logo_configured": bool(company and (company.logo_path or "").strip()),
            "signature_configured": bool(company and (company.signature_path or "").strip()),
            "audit_event_count": audit_count,
            "audit_success_pct": _pct(audit_ok, audit_count),
            "journal_count": len(v1_journals),
            "balanced_journals_pct": _pct(balanced_journals, len(v1_journals)),
            "invoice_collection_pct": _pct(inv_paid, len(v1_invoices)),
            "bill_payment_pct": _pct(paid_bills, len(v1_bills)),
            "aged_current_pct": _pct(aged_current, aged_total),
            "aged_overdue_90_pct": _pct(aged_90_plus, aged_total),
        },
        "metadata": {
            "computed_at": datetime.now(timezone.utc).isoformat(),
            "total_factors": 105,
            "domains": 8,
        },
    }


@router.get("/revenue-trend")
def get_revenue_trend(
    months: int = 6,
    session: Session = Depends(get_session),
    current_user: models.user.User = Depends(security.get_current_user),
) -> List[Dict[str, Any]]:
    """Monthly revenue trend strictly from live database quotations."""
    tenant_id = current_user.super_user_id or current_user.id
    quotes = _tenant_rows(session, Quotation, tenant_id)

    buckets: Dict[str, float] = {}
    for q in quotes:
        parsed = _parse_date(q.quote_date) or _parse_date(q.created_at)
        if not parsed:
            continue
        key = f"{parsed.year:04d}-{parsed.month:02d}"
        buckets[key] = buckets.get(key, 0.0) + float(q.gross_total or 0)

    today = date.today()
    months = max(1, min(24, months))
    result: List[Dict[str, Any]] = []
    for i in range(months - 1, -1, -1):
        m = today.month - i
        y = today.year
        while m <= 0:
            m += 12
            y -= 1
        key = f"{y:04d}-{m:02d}"
        label = calendar.month_abbr[m]
        rev = round(buckets.get(key, 0.0), 2)
        result.append({
            "name": f"{label} {str(y)[-2:]}",
            "month": label,
            "revenue": rev,
        })

    return result
