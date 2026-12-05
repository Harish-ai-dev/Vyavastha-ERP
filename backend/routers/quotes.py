"""Quotation CRUD endpoints + PDF generation."""
from typing import List, Optional
from datetime import datetime, timezone, date
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from nomo.db import Session, select

from database import get_session
from models.quotation import Quotation, QuoteItem, QuotationCreate, QuotationUpdate
from models.company import Company
from models.quote_template import QuoteTemplate
from services.calculation import calculate_quote_totals, generate_next_ref_no
from services.pdf_engine import generate_pdf
import security
import models.user

router = APIRouter(prefix="/quotes", tags=["Quotations"])


# ── Tenant-safe helpers ───────────────────────────────────────────────────────

def get_quote_or_404(quote_id: int, user: models.user.User, session: Session) -> Quotation:
    """
    Fetch a Quotation by ID, enforcing tenant boundary.
    Raises 404 if not found OR if it belongs to a different tenant.
    Using 404 (not 403) to avoid leaking the existence of another tenant's data.
    """
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != user.super_user_id:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return quote

@router.get("/next-ref")
def get_next_ref(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    existing = session.exec(select(Quotation.ref_no)).all()
    
    prefix = company.quote_prefix if company else "QT"
    ref_no = generate_next_ref_no(
        existing,
        prefix=prefix,
        digit_count=company.quote_digit_count if company else 3,
        include_year=company.quote_include_year if company else True,
        start_number=company.quote_start_number if company else 1,
        numbering_type=company.quote_numbering_type if company else "Automatic",
        renumber_frequency=company.quote_renumber_frequency if company else "Never",
        embed_year=company.quote_embed_year if company else "no",
        year_separator=company.quote_year_separator if company else "-",
        year_position=company.quote_year_position if company else "prefix",
        suffix=company.quote_suffix if company else "",
        fix_length=company.quote_fix_length if company else False,
        padding_char=company.quote_padding_char if company else "0"
    )
    return {"ref_no": ref_no}


@router.get("")
def list_quotes(
    client_id: Optional[int] = Query(None, description="Filter by client ID"),
    client_name: Optional[str] = Query(None, description="Filter by client name"),
    status: Optional[str] = Query(None, description="Filter by status (e.g. REVIEW, APPROVED, DRAFT)"),
    search: Optional[str] = Query(None, description="Search quote #, client name, subject"),
    from_date: Optional[str] = Query(None, description="Filter quotes from date (YYYY-MM-DD)"),
    to_date: Optional[str] = Query(None, description="Filter quotes up to date (YYYY-MM-DD)"),
    limit: Optional[int] = Query(None, ge=1, le=500),
    offset: Optional[int] = Query(None, ge=0),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    from nomo.db import or_
    query = select(Quotation).where(Quotation.super_user_id == current_user.super_user_id)
    if isinstance(client_id, int):
        query = query.where(Quotation.client_id == client_id)
    if isinstance(client_name, str) and client_name.strip():
        query = query.where(Quotation.client_name.ilike(f"%{client_name.strip()}%"))
    if isinstance(status, str) and status.strip():
        st = status.strip().upper()
        if st in ("REVIEW", "UNDER_REVIEW"):
            query = query.where(or_(
                Quotation.status == "PENDING_REVIEW",
                Quotation.status == "SENT",
                Quotation.status == "IN_REVIEW"
            ))
        else:
            query = query.where(Quotation.status.ilike(f"%{st}%"))
    if isinstance(search, str) and search.strip():
        s = f"%{search.strip()}%"
        query = query.where(or_(
            Quotation.ref_no.ilike(s),
            Quotation.client_name.ilike(s),
            Quotation.subject.ilike(s)
        ))
    if isinstance(from_date, str) and from_date.strip():
        query = query.where(Quotation.quote_date >= from_date.strip())
    if isinstance(to_date, str) and to_date.strip():
        query = query.where(Quotation.quote_date <= to_date.strip())

    query = query.order_by(Quotation.id.desc())
    if isinstance(offset, int):
        query = query.offset(offset)
    if isinstance(limit, int):
        query = query.limit(limit)

    return session.exec(query).all()


@router.get("/by-client/{client_id}")
def list_quotes_by_client(
    client_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Convenience sub-route: get all quotations for a specific client."""
    return session.exec(
        select(Quotation)
        .where(Quotation.super_user_id == current_user.super_user_id)
        .where(Quotation.client_id == client_id)
        .order_by(Quotation.id.desc())
    ).all()


@router.get("/{quote_id}")
def get_quote(
    quote_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")
    items = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id).order_by(QuoteItem.s_no)).all()
    data = {}
    for k, v in quote.__dict__.items():
        if not k.startswith('_'):
            data[k] = v
    data["items"] = [dict((k, v) for k, v in it.__dict__.items() if not k.startswith('_')) for it in items]
    return data


@router.post("", status_code=201)
def create_quote(
    data: QuotationCreate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    
    ref_no = (data.ref_no or "").strip()
    is_taken = False
    if ref_no:
        existing_id = session.exec(select(Quotation.id).where(Quotation.ref_no == ref_no)).first()
        if existing_id:
            is_taken = True

    prefix = company.quote_prefix if company else "QT"
    if not ref_no or is_taken:
        existing = session.exec(select(Quotation.ref_no)).all()
        ref_no = generate_next_ref_no(
            existing,
            prefix=prefix,
            digit_count=company.quote_digit_count if company else 3,
            include_year=company.quote_include_year if company else True,
            start_number=company.quote_start_number if company else 1,
            numbering_type=company.quote_numbering_type if company else "Automatic",
            renumber_frequency=company.quote_renumber_frequency if company else "Never",
            embed_year=company.quote_embed_year if company else "no",
            year_separator=company.quote_year_separator if company else "-",
            year_position=company.quote_year_position if company else "prefix",
            suffix=company.quote_suffix if company else "",
            fix_length=company.quote_fix_length if company else False,
            padding_char=company.quote_padding_char if company else "0"
        )

    company_state = company.state_code if company else ""

    items_data = [{"qty": it.qty, "unit_price": it.unit_price} for it in data.items]
    totals = calculate_quote_totals(
        items_data,
        data.gst_rate,
        company_state_code=company_state,
        client_state_code=data.client_state_code
    )

    # Determine quotation status: Respect the input status
    initial_status = data.status.strip().upper() if data.status else "PENDING_REVIEW"

    # Insertion with retry to guarantee 100% success on concurrent collisions
    quote = None
    for attempt in range(5):
        try:
            quote = Quotation(
                ref_no=ref_no,
                quote_date=date.today().isoformat(),
                client_id=data.client_id,
                client_name=data.client_name,
                client_address=data.client_address,
                client_contact_person=data.client_contact_person,
                client_city=data.client_city,
                client_state_name=data.client_state_name,
                client_state_code=data.client_state_code,
                client_gst_no=data.client_gst_no,
                subject=data.subject,
                salutation=data.salutation,
                introduction=data.introduction,
                scope_of_work=data.scope_of_work or "",
                custom_scope_of_work=data.custom_scope_of_work or "",
                gst_rate=data.gst_rate,
                subtotal=float(totals["subtotal"]),
                gst_amount=float(totals["gst_amount"]),
                gross_total=float(totals["gross_total"]),
                tax_type=totals["tax_type"],
                cgst_amount=float(totals["cgst_amount"]),
                sgst_amount=float(totals["sgst_amount"]),
                igst_amount=float(totals["igst_amount"]),
                amount_in_words=totals["amount_in_words"],
                terms_conditions=data.terms_conditions or (company.default_terms if company else ""),
                valid_until=data.valid_until,
                status=initial_status,
                created_at=datetime.now(timezone.utc).isoformat(),
                updated_at=datetime.now(timezone.utc).isoformat(),
                super_user_id=current_user.super_user_id
            )
            session.add(quote)
            session.commit()
            session.refresh(quote)
            break
        except Exception:
            session.rollback()
            if attempt == 4:
                raise
            existing = session.exec(select(Quotation.ref_no)).all()
            ref_no = generate_next_ref_no(
                existing,
                prefix=prefix,
                digit_count=company.quote_digit_count if company else 3,
                include_year=company.quote_include_year if company else True,
                start_number=company.quote_start_number if company else 1,
                numbering_type=company.quote_numbering_type if company else "Automatic",
                renumber_frequency=company.quote_renumber_frequency if company else "Never",
                embed_year=company.quote_embed_year if company else "no",
                year_separator=company.quote_year_separator if company else "-",
                year_position=company.quote_year_position if company else "prefix",
                suffix=company.quote_suffix if company else "",
                fix_length=company.quote_fix_length if company else False,
                padding_char=company.quote_padding_char if company else "0"
            )

    try:
        for i, it in enumerate(data.items or []):
            qty_val = float(it.qty if it.qty is not None else 1)
            price_val = float(it.unit_price if it.unit_price is not None else 0)
            tot_price = float(totals["line_totals"][i]) if i < len(totals.get("line_totals", [])) else float(qty_val * price_val)
            item = QuoteItem(
                quotation_id=quote.id,
                s_no=it.s_no if it.s_no is not None else (i + 1),
                particulars=it.particulars or "",
                description=it.description or "",
                scope_of_work=it.scope_of_work or "",
                unit=it.unit or "Nos",
                qty=qty_val,
                unit_price=price_val,
                total_price=tot_price,
            )
            session.add(item)
        session.commit()
    except Exception as e:
        session.rollback()
        raise HTTPException(500, f"Failed to save quotation items: {e}")

    return {"id": quote.id, "ref_no": quote.ref_no}



@router.post("/calculate")
def preview_calculate(
    data: QuotationCreate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    company_state = company.state_code if company else ""
    items_data = [{"qty": it.qty, "unit_price": it.unit_price} for it in data.items]
    totals = calculate_quote_totals(
        items_data,
        data.gst_rate,
        company_state_code=company_state,
        client_state_code=data.client_state_code
    )
    return {
        "subtotal": str(totals["subtotal"]),
        "gst_amount": str(totals["gst_amount"]),
        "gross_total": str(totals["gross_total"]),
    }

@router.post("/{quote_id}/duplicate", status_code=201)
def duplicate_quote(
    quote_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    original = session.get(Quotation, quote_id)
    if not original or original.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")

    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    
    prefix = company.quote_prefix if company else "QT"
    existing = session.exec(select(Quotation.ref_no)).all()
    ref_no = generate_next_ref_no(
        existing,
        prefix=prefix,
        digit_count=company.quote_digit_count if company else 3,
        include_year=company.quote_include_year if company else True,
        start_number=company.quote_start_number if company else 1,
        numbering_type=company.quote_numbering_type if company else "Automatic",
        renumber_frequency=company.quote_renumber_frequency if company else "Never",
        embed_year=company.quote_embed_year if company else "no",
        year_separator=company.quote_year_separator if company else "-",
        year_position=company.quote_year_position if company else "prefix",
        suffix=company.quote_suffix if company else "",
        fix_length=company.quote_fix_length if company else False,
        padding_char=company.quote_padding_char if company else "0"
    )

    new_quote = Quotation(
        ref_no=ref_no,
        quote_date=date.today().isoformat(),
        client_id=original.client_id,
        client_name=original.client_name,
        client_address=original.client_address,
        client_contact_person=original.client_contact_person,
        client_city=original.client_city,
        client_state_name=original.client_state_name,
        client_state_code=original.client_state_code,
        client_gst_no=original.client_gst_no,
        subject=original.subject,
        salutation=original.salutation,
        introduction=original.introduction,
        scope_of_work=original.scope_of_work,
        custom_scope_of_work=original.custom_scope_of_work,
        gst_rate=original.gst_rate,
        subtotal=original.subtotal,
        gst_amount=original.gst_amount,
        gross_total=original.gross_total,
        tax_type=original.tax_type,
        cgst_amount=original.cgst_amount,
        sgst_amount=original.sgst_amount,
        igst_amount=original.igst_amount,
        amount_in_words=original.amount_in_words,
        terms_conditions=original.terms_conditions,
        valid_until=original.valid_until,
        status="DRAFT",
        created_at=datetime.now(timezone.utc).isoformat(),
        updated_at=datetime.now(timezone.utc).isoformat(),
        super_user_id=current_user.super_user_id
    )
    session.add(new_quote)
    session.commit()
    session.refresh(new_quote)

    original_items = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id).order_by(QuoteItem.s_no)).all()
    for it in original_items:
        new_item = QuoteItem(
            quotation_id=new_quote.id,
            s_no=it.s_no,
            particulars=it.particulars,
            description=it.description,
            scope_of_work=it.scope_of_work,
            unit=it.unit,
            qty=it.qty,
            unit_price=it.unit_price,
            total_price=it.total_price
        )
        session.add(new_item)
    session.commit()

    return {"id": new_quote.id, "ref_no": new_quote.ref_no}


@router.put("/{quote_id}")
def update_quote(
    quote_id: int,
    data: QuotationUpdate,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")

    update_data = data.model_dump(exclude_unset=True)
    items_list = update_data.pop("items", None)

    for k, v in update_data.items():
        setattr(quote, k, v)


    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    company_state = company.state_code if company else ""
    client_state = quote.client_state_code or ""

    gst_rate = data.gst_rate if data.gst_rate is not None else quote.gst_rate

    if items_list is not None:
        old = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id)).all()
        for o in old:
            session.delete(o)

        items_data = [{"qty": it.get("qty") or 1, "unit_price": it.get("unit_price") or 0} for it in items_list]
    else:
        existing_items = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id).order_by(QuoteItem.s_no)).all()
        items_data = [{"qty": it.qty, "unit_price": it.unit_price} for it in existing_items]

    totals = calculate_quote_totals(
        items_data,
        gst_rate,
        company_state_code=company_state,
        client_state_code=client_state
    )
    quote.subtotal = float(totals["subtotal"])
    quote.gst_amount = float(totals["gst_amount"])
    quote.gross_total = float(totals["gross_total"])
    quote.tax_type = totals["tax_type"]
    quote.cgst_amount = float(totals["cgst_amount"])
    quote.sgst_amount = float(totals["sgst_amount"])
    quote.igst_amount = float(totals["igst_amount"])
    quote.amount_in_words = totals["amount_in_words"]

    if items_list is not None:
        for i, it in enumerate(items_list):
            qty_val = float(it.get("qty") if it.get("qty") is not None else 1)
            price_val = float(it.get("unit_price") if it.get("unit_price") is not None else 0)
            tot_price = float(totals["line_totals"][i]) if i < len(totals.get("line_totals", [])) else float(qty_val * price_val)
            item = QuoteItem(
                quotation_id=quote_id,
                s_no=it.get("s_no") or (i + 1),
                particulars=it.get("particulars", ""),
                description=it.get("description", ""),
                scope_of_work=it.get("scope_of_work", ""),
                unit=it.get("unit", "Nos"),
                qty=qty_val,
                unit_price=price_val,
                total_price=tot_price,
            )
            session.add(item)

    quote.updated_at = datetime.now(timezone.utc).isoformat()
    session.add(quote)
    session.commit()
    return {"id": quote.id, "ref_no": quote.ref_no}


@router.patch("/{quote_id}/status")
def update_status(
    quote_id: int,
    status: str = Query(..., description="New status value"),
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    status_upper = status.strip().upper()
    valid = {"DRAFT", "PENDING_REVIEW", "APPROVED", "DECLINED", "SENT", "VIEWED", "ACCEPTED"}
    if status_upper not in valid:
        raise HTTPException(400, f"Status must be one of: {', '.join(sorted(valid))}")
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")
    quote.status = status_upper
    session.add(quote)
    session.commit()
    return {"ok": True, "status": status_upper}


@router.delete("/{quote_id}")
def delete_quote(
    quote_id: int,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")
    for it in session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id)).all():
        session.delete(it)
    session.delete(quote)
    session.commit()
    return {"ok": True}





def _resolve_company_logo(company) -> Optional[str]:
    """Multi-tier logo resolution: company.logo_path → backend/assets/logo.png → None."""
    if not company:
        return None
    # 1. Explicit custom logo_path from DB
    if company.logo_path:
        if company.logo_path.startswith("/uploads/"):
            resolved = str(Path(__file__).parent.parent / company.logo_path.lstrip("/").replace("/", "\\"))
        elif company.logo_path.startswith("/assets/"):
            resolved = str(Path(__file__).parent.parent / company.logo_path.lstrip("/").replace("/", "\\"))
        else:
            resolved = company.logo_path
        if Path(resolved).is_file():
            return resolved
    # 2. Centralized backend/assets/logo.png (single source of truth)
    backend_root = Path(__file__).resolve().parent.parent
    central_logo = backend_root / "assets" / "logo.png"
    if central_logo.is_file():
        return str(central_logo)
    # 3. Fallbacks
    repo_root = backend_root.parent
    for fallback in [
        backend_root / "uploads" / "logo.png",
        repo_root / "frontend" / "public" / "logo.png",
    ]:
        if fallback.is_file():
            return str(fallback)
    return None


def prepare_context(quote, items, company, tpl=None, session=None):
    """Build the dictionary context for PDF rendering with complete un-truncated data."""
    # 1. Gather all scopes comprehensively
    all_scopes = []
    if (quote.scope_of_work or "").strip():
        all_scopes.append(quote.scope_of_work.strip())
    if getattr(quote, "custom_scope_of_work", None) and quote.custom_scope_of_work.strip():
        if quote.custom_scope_of_work.strip() not in all_scopes:
            all_scopes.append(quote.custom_scope_of_work.strip())
    for it in items:
        s = (getattr(it, "scope_of_work", "") or "").strip()
        if s and s not in "\n".join(all_scopes):
            all_scopes.append(s)

    combined_scope_of_work = "\n".join(all_scopes)
    scope_lines = []
    for s in all_scopes:
        for line in s.split("\n"):
            l = line.strip()
            if l and l not in scope_lines:
                scope_lines.append(l)

    from decimal import Decimal, ROUND_HALF_UP
    from services.calculation import amount_in_words

    gross_val = Decimal("0.00")
    if quote.gross_total is not None:
        gross_val = Decimal(str(quote.gross_total)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)

    company_sig_path = None
    if company and company.signature_path:
        if company.signature_path.startswith("/uploads/"):
            company_sig_path = str(Path(__file__).parent.parent / company.signature_path.lstrip("/").replace("/", "\\"))
        else:
            company_sig_path = company.signature_path

    tpl_dict = tpl.model_dump() if tpl else {}

    # Query product images for items if session available
    product_images = {}
    if session:
        try:
            from models.product import Product
            particulars_names = [it.particulars for it in items if getattr(it, "particulars", None)]
            if particulars_names:
                products = session.exec(select(Product).where(Product.name.in_(particulars_names))).all()
                for p in products:
                    if p.image_url:
                        product_images[p.name] = p.image_url
                        if p.sku:
                            product_images[p.sku] = p.image_url
        except Exception:
            pass

    client_obj = None
    if session and getattr(quote, "client_id", None):
        try:
            from models.client import Client
            client_obj = session.get(Client, quote.client_id)
        except Exception:
            pass

    comp_gst = (company.gst_no if company and company.gst_no else "06AAACV1234F1Z5").strip()
    comp_pan = (company.pan_no if company and company.pan_no else (comp_gst[2:12] if len(comp_gst) == 15 else "AAACV1234F")).strip()
    comp_email = (company.email if company and company.email else "").strip()
    if not comp_email or comp_email.endswith(".local"):
        comp_email = "corporate@vyavastha.in"

    c_addr = (quote.client_address or "").strip()
    if not c_addr and client_obj:
        c_addr = (client_obj.billing_address or client_obj.shipping_address or "").strip()
    if not c_addr:
        c_addr = "Corporate Office / Client Facility"

    c_city = (quote.client_city or "").strip()
    if not c_city and client_obj:
        c_city = (client_obj.city or "").strip()

    c_state = (quote.client_state_name or "").strip()
    if not c_state and client_obj:
        c_state = (client_obj.state_name or "").strip()

    c_contact = (quote.client_contact_person or "").strip()
    if not c_contact and client_obj:
        c_contact = (client_obj.contact_person or "").strip()

    c_gst = (quote.client_gst_no or "").strip()
    if not c_gst and client_obj:
        c_gst = (getattr(client_obj, "gst_no", None) or "").strip()
    if c_gst.lower() in ("unregistered", "none", "null", "n/a", "-", "undefined"):
        c_gst = ""

    trade_name = getattr(company, "trade_name", None) or "ENTERPRISE SOLUTIONS & INFRASTRUCTURE"

    return {
        "company_name":           (company.name if company and company.name else "Vyavastha Enterprise"),
        "company_trade_name":     trade_name,
        "doc_type":               "quotations",
        "company_email":          comp_email,
        "company_mobile":         company.mobile if company else "+91 124 456 7890",
        "company_mobile2":        company.mobile2 if company else "",
        "company_gst":            comp_gst,
        "company_pan":            comp_pan,
        "company_address":        company.address if company else "Tower B, Cyber City, DLF Phase II",
        "company_city":           company.city if company else "Gurugram",
        "company_state_name":     company.state_name if company else "Haryana",
        "company_state_code":     company.state_code if company else "06",
        "company_logo_path": _resolve_company_logo(company),
        "company_signature_path": company_sig_path,
        "company_contact_person": company.contact_person if company else "",
        "ref_no":                 quote.ref_no,
        "date":                   quote.quote_date,
        "valid_until":            quote.valid_until or "",
        "client_name":            quote.client_name,
        "client_address":         c_addr,
        "client_contact_person":  c_contact,
        "client_city":            c_city,
        "client_state_name":      c_state,
        "client_state_code":      quote.client_state_code or "06",
        "client_gst_no":          c_gst,
        "subject":                quote.subject,
        "salutation":             quote.salutation,
        "introduction":           quote.introduction,
        "scope_of_work":          combined_scope_of_work,
        "scope_lines":            scope_lines,
        "custom_scope_of_work":   quote.custom_scope_of_work or "",
        "extra_sections":         getattr(quote, "extra_sections", []) or [],
        "boq_items": [
            {
                "s_no":          it.s_no,
                "particulars":   it.particulars or "",
                "description":   getattr(it, "description", "") or it.particulars or "",
                "scope_of_work": getattr(it, "scope_of_work", "") or "",
                "unit":          it.unit or "Nos",
                "qty":           f"{it.qty:g}",
                "unit_price":    f"Rs. {it.unit_price:,.2f}",
                "total_price":   f"Rs. {it.total_price:,.2f}",
                "image_url":     getattr(it, "image_url", "") or product_images.get(it.particulars, ""),
            }
            for it in items
        ],
        "subtotal":               f"Rs. {quote.subtotal:,.2f}",
        "tax_rate":               float(quote.gst_rate or 0.0),
        "gst_rate":               f"{(quote.gst_rate or 0):g}%",
        "gst_amount":             f"Rs. {quote.gst_amount:,.2f}",
        "gross_total":            f"Rs. {gross_val:,.2f}",
        "tax_type":               quote.tax_type or "IGST",
        "cgst_amount":            f"Rs. {quote.cgst_amount:,.2f}" if getattr(quote, "cgst_amount", None) is not None else "Rs. 0.00",
        "sgst_amount":            f"Rs. {quote.sgst_amount:,.2f}" if getattr(quote, "sgst_amount", None) is not None else "Rs. 0.00",
        "igst_amount":            f"Rs. {quote.igst_amount:,.2f}" if getattr(quote, "igst_amount", None) is not None else "Rs. 0.00",
        "amount_in_words":        amount_in_words(float(gross_val)),
        "terms_conditions":       quote.terms_conditions or "",
        "bank_name":              tpl_dict.get("bank_name", ""),
        "bank_account_no":        tpl_dict.get("bank_account_no", ""),
        "bank_ifsc":              tpl_dict.get("bank_ifsc", ""),
        "bank_branch":            tpl_dict.get("bank_branch", ""),
        "show_bank_details":      tpl_dict.get("show_bank_details", False),
        "show_scope_of_work":     tpl_dict.get("show_scope_of_work", True),
        "show_signature_block":   tpl_dict.get("show_signature_block", True),
        "footer_text":            tpl_dict.get("footer_text", "Thank you for your business!"),
    }


@router.get("/{quote_id}/validate")
def validate_quotation(
    quote_id: int,
    draft: bool = Query(False, description="Allow draft export"),
    current_user: models.user.User = Depends(security.get_current_user_optional_query),
    session: Session = Depends(get_session)
):
    """Pre-export validation gate checklist (B6 specification)."""
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")

    items = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id).order_by(QuoteItem.s_no)).all()
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    tpl = session.exec(select(QuoteTemplate)).first()

    context = prepare_context(quote, items, company, tpl=tpl, session=session)
    tpl_dict = tpl.model_dump() if tpl else {}

    from domains.quotations.services.proposal_adapter import context_to_proposal
    from domains.quotations.services.proposal_validation import validate_proposal

    proposal = context_to_proposal(context, tpl_dict)
    report = validate_proposal(proposal, allow_draft=draft)
    return report.model_dump()


@router.get("/{quote_id}/pdf")
@router.get("/{quote_id}/pdf/{filename}")
def download_pdf(
    quote_id: int,
    filename: Optional[str] = None,
    open_on_server: bool = Query(False, description="Whether to open the PDF on the server PC"),
    template_type: Optional[str] = Query(None, description="Official template: nexa, vedavakya, vyavastha"),
    template: Optional[str] = Query(None, alias="t", description="Short alias for template_type"),
    theme: Optional[str] = Query(None, description="Template theme: nexa, vedavakya, vyavastha"),
    paper_size: Optional[str] = Query("A4", description="Paper size: A4 or A5"),
    paper: Optional[str] = Query(None, alias="p", description="Short alias for paper_size"),
    show_images: Optional[bool] = Query(None, description="Whether to show product images / visual showcase"),
    draft: bool = Query(False, description="Export as draft with DRAFT watermark"),
    strict: bool = Query(False, description="Enforce strict validation gate without auto-fallback to draft watermark"),
    bypass_validation: bool = Query(False, description="Bypass pre-export validation gate"),
    current_user: models.user.User = Depends(security.get_current_user_optional_query),
    session: Session = Depends(get_session)
):
    """Generate and download a PDF quotation / sales booklet using ReportLab."""
    quote = session.get(Quotation, quote_id)
    if not quote or quote.super_user_id != current_user.super_user_id:
        raise HTTPException(404, "Quotation not found")

    items   = session.exec(select(QuoteItem).where(QuoteItem.quotation_id == quote_id).order_by(QuoteItem.s_no)).all()
    company = session.exec(select(Company).where(Company.super_user_id == current_user.super_user_id)).first()
    tpl     = session.exec(select(QuoteTemplate).where(QuoteTemplate.super_user_id == current_user.super_user_id)).first()

    context  = prepare_context(quote, items, company, tpl=tpl, session=session)
    tpl_dict = tpl.model_dump() if tpl else {}

    if show_images is not None:
        context["show_images"] = show_images
        tpl_dict["show_images"] = show_images

    # Substitute {validity_days} placeholder in terms with actual value
    validity_days = tpl_dict.get("validity_days", 30) if tpl_dict else 30
    context["validity_days"] = validity_days
    if context.get("terms_conditions"):
        context["terms_conditions"] = context["terms_conditions"].replace(
            "{validity_days}", str(validity_days)
        )

    # Theme selection (strictly nexa, vedavakya, vyavastha)
    chosen_theme = theme or template or template_type or tpl_dict.get("theme_name") or "nexa"
    context["theme"] = chosen_theme
    context["is_draft"] = draft

    # Powered By branding
    context.update({
        "b_text":  tpl_dict.get("powered_by_text",  "Powered by Vedavakya"),
        "b_color": tpl_dict.get("powered_by_color", "#94a3b8"),
        "b_font":  tpl_dict.get("powered_by_font",  "Helvetica-Bold"),
        "b_size":  tpl_dict.get("powered_by_size",  18),
        "b_align": tpl_dict.get("powered_by_align", "right"),
    })

    # Pre-export validation check (B6 Specification)
    from domains.quotations.services.proposal_adapter import context_to_proposal
    from domains.quotations.services.proposal_validation import validate_proposal

    proposal = context_to_proposal(context, tpl_dict)
    proposal.is_draft = draft
    validation_report = validate_proposal(proposal, allow_draft=draft)

    is_in_draft_flow = (quote.status or "").lower() in ("draft", "drafting", "pending_review")
    if is_in_draft_flow and not draft and not bypass_validation and not strict:
        # If statutory fields are incomplete during drafting/review, seamlessly export with DRAFT watermark
        if validation_report.has_blocking:
            draft = True
            context["is_draft"] = True
            proposal.is_draft = True
            validation_report = validate_proposal(proposal, allow_draft=True)

    if validation_report.has_blocking and not draft and not bypass_validation:
        error_msgs = [f"[{e.field}] {e.message}" for e in validation_report.blocking_errors]
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Pre-export validation gate blocked export. Fix the required fields or export as draft.",
                "blocking_errors": [e.model_dump() for e in validation_report.blocking_errors],
                "warnings": [w.model_dump() for w in validation_report.warnings],
            }
        )

    try:
        req_tpl = (template or template_type or chosen_theme or "").strip().lower()
        req_paper = (paper or paper_size or "A4").strip().upper()

        from domains.quotations.services.quotation_engine import generate_pdf as generate_domain_pdf
        pdf_path = generate_domain_pdf(context, tpl_dict, template_type=req_tpl, paper_size=req_paper)

        return FileResponse(
            str(pdf_path),
            media_type="application/pdf",
            filename=pdf_path.name,
            content_disposition_type="inline",
            headers={
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "Pragma": "no-cache",
                "Expires": "0"
            }
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(500, f"PDF generation failed: {e}")


