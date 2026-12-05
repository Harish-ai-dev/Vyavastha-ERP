"""
Unified Company, Branch & Field Template Config Resolver.
Pulls real issuer details exclusively from Tenant, TenantBranch, CompanyPrintProfile,
CompanyFieldPrintConfig, CompanyStamp, and optional legacy Company bridge — ZERO mock fallbacks.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.config import settings
from core.security import Principal
from core.storage import is_safe_subpath
from models.trust import CompanyStamp
from modules.documents.models import CompanyFieldPrintConfig, CompanyPrintProfile
from modules.tenants.models import Tenant, TenantBranch
from modules.tenants.statutory import INDIA_STATE_CODES


_BACKEND_ROOT = Path(__file__).resolve().parents[2]
_STATE_TO_CODE = {v.strip().upper(): k for k, v in INDIA_STATE_CODES.items()}


DEFAULT_FIELD_CONFIGS: Dict[str, Dict[str, Any]] = {
    "QUOTATION": {
        "default_template_id": "vyavastha",
        "enabled_templates": ["vyavastha", "vedavakya", "nexa", "proposal_booklet"],
        "default_paper_size": "A4",
        "default_copy_type": "ORIGINAL",
        "primary_color": "#1E3A8A",
        "accent_color": "#0F172A",
        "font_family": "Helvetica",
        "show_logo": True,
        "show_signature": True,
        "show_company_stamp": True,
        "show_bank_details": True,
        "show_hsn_summary": True,
        "show_item_photos": True,
        "show_salutation": True,
        "show_introduction": True,
        "show_scope_of_work": True,
        "auto_attach_qr": True,
        "watermark_drafts": True,
        "default_salutation": "Dear Sir/Madam,",
        "default_introduction": "Thank you for the opportunity to quote for your requirement. Please find our commercial proposal below.",
        "default_terms": (
            "1. Validity: This quotation is valid until the date stated above.\n"
            "2. Payment Terms: 50% advance along with purchase order and 50% against delivery.\n"
            "3. Taxes: GST as applicable and detailed in the table."
        ),
        "default_footer_text": "Thank you for your business!",
    },
    "SALES_INVOICE": {
        "default_template_id": "tax_invoice",
        "enabled_templates": ["tax_invoice", "nexa_classic", "vyavastha_standard", "thermal_80mm"],
        "default_paper_size": "A4",
        "default_copy_type": "ORIGINAL",
        "primary_color": "#1E3A8A",
        "accent_color": "#CC0000",
        "font_family": "Helvetica",
        "show_logo": True,
        "show_signature": True,
        "show_company_stamp": True,
        "show_bank_details": True,
        "show_hsn_summary": True,
        "show_item_photos": False,
        "show_salutation": False,
        "show_introduction": False,
        "show_scope_of_work": False,
        "auto_attach_qr": True,
        "watermark_drafts": True,
        "default_salutation": "",
        "default_introduction": "",
        "default_terms": (
            "1. Goods once sold will not be taken back or exchanged.\n"
            "2. Interest @ 18% p.a. will be charged on overdue invoices.\n"
            "3. Subject to local jurisdiction."
        ),
        "default_footer_text": "This is a computer-generated Tax Invoice.",
    },
}


def derive_state_code(state_name: Optional[str], gstin: Optional[str] = None) -> str:
    clean_gst = str(gstin or "").strip().upper()
    if len(clean_gst) >= 2 and clean_gst[:2].isdigit():
        return clean_gst[:2]
    clean_state = str(state_name or "").strip().upper()
    if clean_state in _STATE_TO_CODE:
        return _STATE_TO_CODE[clean_state]
    return ""


def resolve_disk_asset_path(raw_path: Optional[str]) -> Optional[str]:
    """Resolves stored upload path safely to an existing local filesystem path."""
    if not raw_path or not str(raw_path).strip():
        return None
    raw_str = str(raw_path).strip()
    if ".." in raw_str:
        return None

    candidates: List[Path] = []
    if raw_str.startswith("/uploads/"):
        rel = raw_str[len("/uploads/"):].lstrip("/\\")
        candidates.append(_BACKEND_ROOT / "uploads" / rel)
    elif raw_str.startswith("/assets/"):
        rel = raw_str[len("/assets/"):].lstrip("/\\")
        candidates.append(_BACKEND_ROOT / "assets" / rel)
    else:
        p = Path(raw_str)
        if p.is_absolute():
            candidates.append(p)
        else:
            candidates.append(settings.STORAGE_ROOT / raw_str)
            candidates.append(_BACKEND_ROOT / raw_str)

    allowed_roots = [
        settings.STORAGE_ROOT.resolve(),
        (_BACKEND_ROOT / "uploads").resolve(),
        (_BACKEND_ROOT / "assets").resolve(),
    ]
    for cand in candidates:
        try:
            resolved = cand.resolve()
            if resolved.is_file() and any(is_safe_subpath(resolved, r) for r in allowed_roots):
                return str(resolved)
        except Exception:
            continue
    return None


@dataclass
class ResolvedCompanyIssuer:
    tenant_id: UUID
    legal_name: str
    trade_name: str
    tagline: str
    address_line1: str
    address_line2: str
    full_address: str
    city: str
    state: str
    state_code: str
    pincode: str
    gstin: str
    pan: str
    email: str
    phone: str
    phone2: str
    website: str
    owner_name: str
    owner_designation: str
    logo_path: Optional[str]
    signature_path: Optional[str]
    letterhead_path: Optional[str]
    active_stamp_path: Optional[str]
    active_stamp_opacity: float
    bank_name: str
    bank_account_no: str
    bank_ifsc: str
    bank_branch: str
    upi_id: str
    powered_by_text: str
    white_label_enabled: bool


def _load_legacy_company_bridge(session: Session, principal: Optional[Principal]) -> Any:
    if not principal:
        return None
    raw_sid = principal.claims.get("super_user_id") if isinstance(principal.claims, dict) else None
    if raw_sid is None:
        return None
    try:
        sid_int = int(raw_sid)
        from models.company import Company
        return session.exec(select(Company).where(Company.super_user_id == sid_int)).first()
    except Exception:
        return None


def get_or_create_print_profile(session: Session, tenant_id: UUID) -> CompanyPrintProfile:
    stmt = select(CompanyPrintProfile).where(CompanyPrintProfile.tenant_id == tenant_id)
    profile = session.exec(stmt).first()
    if not profile:
        tenant = session.get(Tenant, tenant_id)
        profile = CompanyPrintProfile(
            id=uuid4(),
            tenant_id=tenant_id,
            signatory_name=tenant.owner_name if tenant else "Authorized Signatory",
            signatory_designation=tenant.owner_designation if tenant else "Director",
        )
        session.add(profile)
        session.flush()
    return profile


def get_or_create_field_config(session: Session, tenant_id: UUID, field_key: str) -> CompanyFieldPrintConfig:
    norm_key = field_key.strip().upper()
    stmt = select(CompanyFieldPrintConfig).where(
        CompanyFieldPrintConfig.tenant_id == tenant_id,
        CompanyFieldPrintConfig.field_key == norm_key,
    )
    cfg = session.exec(stmt).first()
    if cfg:
        return cfg

    defaults = DEFAULT_FIELD_CONFIGS.get(norm_key, DEFAULT_FIELD_CONFIGS["QUOTATION"])
    cfg = CompanyFieldPrintConfig(
        id=uuid4(),
        tenant_id=tenant_id,
        field_key=norm_key,
        default_template_id=defaults["default_template_id"],
        enabled_templates_json=json.dumps(defaults["enabled_templates"]),
        default_paper_size=defaults["default_paper_size"],
        default_copy_type=defaults["default_copy_type"],
        primary_color=defaults["primary_color"],
        accent_color=defaults["accent_color"],
        font_family=defaults["font_family"],
        show_logo=bool(defaults["show_logo"]),
        show_signature=bool(defaults["show_signature"]),
        show_company_stamp=bool(defaults["show_company_stamp"]),
        show_bank_details=bool(defaults["show_bank_details"]),
        show_hsn_summary=bool(defaults["show_hsn_summary"]),
        show_item_photos=bool(defaults["show_item_photos"]),
        show_salutation=bool(defaults["show_salutation"]),
        show_introduction=bool(defaults["show_introduction"]),
        show_scope_of_work=bool(defaults["show_scope_of_work"]),
        auto_attach_qr=bool(defaults["auto_attach_qr"]),
        watermark_drafts=bool(defaults["watermark_drafts"]),
        default_salutation=defaults["default_salutation"],
        default_introduction=defaults["default_introduction"],
        default_terms=defaults["default_terms"],
        default_footer_text=defaults["default_footer_text"],
    )
    session.add(cfg)
    session.flush()
    return cfg


def resolve_company_issuer_context(
    session: Session,
    tenant_id: UUID,
    principal: Optional[Principal] = None,
    branch_id: Optional[UUID] = None,
) -> ResolvedCompanyIssuer:
    """Builds a real, non-hardcoded issuer profile from Tenant, Branch, PrintProfile & Stamp."""
    tenant = session.get(Tenant, tenant_id)
    profile = get_or_create_print_profile(session, tenant_id)
    legacy = _load_legacy_company_bridge(session, principal)

    branch: Optional[TenantBranch] = None
    if branch_id:
        branch = session.get(TenantBranch, branch_id)
    if not branch:
        b_stmt = select(TenantBranch).where(
            TenantBranch.tenant_id == tenant_id,
            TenantBranch.is_head_office == True,
            TenantBranch.is_active == True,
        )
        branch = session.exec(b_stmt).first()

    legal_name = (
        profile.legal_name_override
        or (tenant.legal_name if tenant else None)
        or (legacy.name if legacy and getattr(legacy, "name", None) else None)
        or ""
    ).strip()
    trade_name = (
        profile.trade_name_override
        or (tenant.trade_name if tenant else None)
        or ""
    ).strip()

    gstin = (
        (branch.gstin if branch and branch.gstin else None)
        or (tenant.gstin if tenant and tenant.gstin else None)
        or (getattr(legacy, "gst_no", None) if legacy else None)
        or ""
    ).strip().upper()
    pan = (
        (tenant.pan if tenant and tenant.pan else None)
        or (getattr(legacy, "pan_no", None) if legacy else None)
        or (gstin[2:12] if len(gstin) >= 12 else "")
    ).strip().upper()

    addr1 = (
        (branch.address_line1 if branch else None)
        or (tenant.address_line1 if tenant else None)
        or (getattr(legacy, "address", None) if legacy else None)
        or ""
    ).strip()
    addr2 = (
        (branch.address_line2 if branch else None)
        or (tenant.address_line2 if tenant else None)
        or ""
    ).strip()
    city = (
        (branch.city if branch else None)
        or (tenant.city if tenant else None)
        or (getattr(legacy, "city", None) if legacy else None)
        or ""
    ).strip()
    state = (
        (branch.state if branch else None)
        or (tenant.state if tenant else None)
        or (getattr(legacy, "state_name", None) if legacy else None)
        or ""
    ).strip()
    state_code = (
        (branch.state_code if branch and branch.state_code else None)
        or (getattr(legacy, "state_code", None) if legacy else None)
        or derive_state_code(state, gstin)
    ).strip()
    pincode = (
        (branch.pincode if branch else None)
        or (tenant.pincode if tenant else None)
        or ""
    ).strip()

    addr_parts = [p for p in (addr1, addr2, city, f"{state} - {pincode}".strip(" -") if (state or pincode) else "") if p]
    full_address = ", ".join(addr_parts)

    email = (
        profile.email_override
        or (branch.email if branch and branch.email else None)
        or (getattr(legacy, "email", None) if legacy else None)
        or (principal.email if principal and principal.email and "@vyavastha.local" not in principal.email else None)
        or ""
    ).strip()
    phone = (
        profile.phone_override
        or (branch.phone if branch and branch.phone else None)
        or (getattr(legacy, "mobile", None) if legacy else None)
        or ""
    ).strip()
    phone2 = (
        profile.phone2_override
        or (getattr(legacy, "mobile2", None) if legacy else None)
        or ""
    ).strip()

    logo_path = resolve_disk_asset_path(profile.logo_storage_path) or resolve_disk_asset_path(getattr(legacy, "logo_path", None) if legacy else None)
    sig_path = resolve_disk_asset_path(profile.signature_storage_path) or resolve_disk_asset_path(getattr(legacy, "signature_path", None) if legacy else None)
    letterhead_path = resolve_disk_asset_path(profile.letterhead_storage_path)

    stamp_stmt = select(CompanyStamp).where(
        CompanyStamp.tenant_id == tenant_id,
        CompanyStamp.is_active == True,
    )
    active_stamp = session.exec(stamp_stmt).first()
    active_stamp_path = resolve_disk_asset_path(active_stamp.image_storage_path) if active_stamp else None
    active_stamp_opacity = float(active_stamp.opacity) if active_stamp else 0.85

    return ResolvedCompanyIssuer(
        tenant_id=tenant_id,
        legal_name=legal_name or "Registered Organization",
        trade_name=trade_name,
        tagline=(profile.tagline or "").strip(),
        address_line1=addr1,
        address_line2=addr2,
        full_address=full_address,
        city=city,
        state=state,
        state_code=state_code,
        pincode=pincode,
        gstin=gstin,
        pan=pan,
        email=email,
        phone=phone,
        phone2=phone2,
        website=(profile.website or "").strip(),
        owner_name=(profile.signatory_name or (tenant.owner_name if tenant else "") or "Authorized Signatory").strip(),
        owner_designation=(profile.signatory_designation or (tenant.owner_designation if tenant else "") or "Director").strip(),
        logo_path=logo_path,
        signature_path=sig_path,
        letterhead_path=letterhead_path,
        active_stamp_path=active_stamp_path,
        active_stamp_opacity=active_stamp_opacity,
        bank_name=(profile.bank_name or "").strip(),
        bank_account_no=(profile.bank_account_no or "").strip(),
        bank_ifsc=(profile.bank_ifsc or "").strip().upper(),
        bank_branch=(profile.bank_branch or "").strip(),
        upi_id=(profile.upi_id or "").strip(),
        powered_by_text="" if profile.white_label_enabled else (profile.powered_by_text or "Powered by Vyavastha"),
        white_label_enabled=bool(profile.white_label_enabled),
    )


__all__ = [
    "DEFAULT_FIELD_CONFIGS",
    "ResolvedCompanyIssuer",
    "derive_state_code",
    "resolve_disk_asset_path",
    "get_or_create_print_profile",
    "get_or_create_field_config",
    "resolve_company_issuer_context",
]
