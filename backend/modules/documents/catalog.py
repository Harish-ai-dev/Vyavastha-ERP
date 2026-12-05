"""
Per-Field Template Catalog Registry & Print Options Builder.
Each ERP field defines ONLY its own authentic templates, paper formats, and capabilities.
"""

from __future__ import annotations

import json
from typing import Any, Dict, List
from uuid import UUID
from nomo.db import Session

from core.security import Principal
from modules.documents.company_resolver import get_or_create_field_config
from modules.documents.rbac import resolve_role_policy


FIELD_TEMPLATE_CATALOGS: Dict[str, Dict[str, Any]] = {
    "QUOTATION": {
        "field_key": "QUOTATION",
        "title": "Commercial Quotations & Proposals",
        "api_version": "v1",
        "supports_copies": False,
        "copies": [],
        "templates": [
            {
                "id": "vyavastha",
                "name": "Vyavastha Minimalist Luxury",
                "description": "Content-first modern sheet with auto-fit scaling, clean BOQ table, optional bank block, and A4/A5 support.",
                "papers": ["A4", "A5"],
                "supports_photos": False,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["standard", "vyavastha_standard", "vyavastha_luxury"],
            },
            {
                "id": "vedavakya",
                "name": "Vedavakya Classic Corporate",
                "description": "Structured corporate layout with customizable borders, salutation, scope summary, bank remittance, and Lucida/Helvetica typography.",
                "papers": ["A4", "A5"],
                "supports_photos": False,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["classic", "modern", "vedavakya_classic"],
            },
            {
                "id": "nexa",
                "name": "Nexa Executive Proposal Dossier",
                "description": "Multi-page executive cover dossier with product showcase image gallery, BOQ item thumbnails, and dual sign-off.",
                "papers": ["A4"],
                "supports_photos": True,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["minimal", "nexa_enterprise", "nexa_classic", "professional"],
            },
            {
                "id": "proposal_booklet",
                "name": "Executive 14-Section Sales Booklet",
                "description": "Comprehensive architectural cover + scope inclusions/exclusions + milestones + commercial schedules booklet.",
                "papers": ["A4"],
                "supports_photos": True,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["booklet", "proposal", "sales_booklet"],
            },
        ],
    },
    "SALES_INVOICE": {
        "field_key": "SALES_INVOICE",
        "title": "Sales Tax Invoices (GST Rule 46)",
        "api_version": "v1",
        "supports_copies": True,
        "copies": ["ORIGINAL", "DUPLICATE", "TRIPLICATE", "ALL_COPIES"],
        "templates": [
            {
                "id": "tax_invoice",
                "name": "GST Rule 46 Statutory Grid",
                "description": "Full-bordered statutory Tax Invoice with State Code, Copy label, Billed To + Consignee, E-Invoice IRN/Ack, E-Way Bill, and HSN breakup.",
                "papers": ["A4", "A5"],
                "supports_photos": False,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["standard", "gst_tax_invoice", "gst_rule46"],
            },
            {
                "id": "nexa_classic",
                "name": "Nexa Corporate Tax Invoice",
                "description": "Clean executive two-tone boxed invoice with itemized GST rate columns, bank remittance details, and amount in words.",
                "papers": ["A4"],
                "supports_photos": False,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["classic", "corporate", "nexa"],
            },
            {
                "id": "vyavastha_standard",
                "name": "Vyavastha Luxury Minimal Invoice",
                "description": "Refined border-accent layout matching GST statutory tax columns with minimalist editorial spacing.",
                "papers": ["A4", "A5"],
                "supports_photos": False,
                "supports_seal": True,
                "supports_estamp": True,
                "supports_qr": True,
                "aliases": ["minimal", "vyavastha"],
            },
            {
                "id": "thermal_80mm",
                "name": "POS Thermal Receipt (80mm Roll)",
                "description": "High-contrast 80mm continuous thermal receipt for counter billing, condensed tax breakup, and inline verification QR.",
                "papers": ["80MM"],
                "supports_photos": False,
                "supports_seal": False,
                "supports_estamp": False,
                "supports_qr": True,
                "aliases": ["thermal", "pos", "80mm", "receipt"],
            },
        ],
    },
}


def resolve_template_id(field_key: str, raw_template: str | None, default_id: str) -> str:
    catalog = FIELD_TEMPLATE_CATALOGS.get(field_key.upper())
    if not catalog:
        return default_id
    req = str(raw_template or "").strip().lower()
    if not req:
        return default_id
    for tpl in catalog["templates"]:
        if tpl["id"].lower() == req or req in [a.lower() for a in tpl.get("aliases", [])]:
            return tpl["id"]
    return default_id


def get_template_meta(field_key: str, template_id: str) -> Dict[str, Any]:
    catalog = FIELD_TEMPLATE_CATALOGS.get(field_key.upper(), {})
    for tpl in catalog.get("templates", []):
        if tpl["id"] == template_id:
            return tpl
    return catalog.get("templates", [{}])[0] if catalog.get("templates") else {}


def build_field_print_options(
    session: Session,
    tenant_id: UUID,
    principal: Principal,
    field_key: str,
) -> Dict[str, Any]:
    norm_key = field_key.strip().upper()
    catalog = FIELD_TEMPLATE_CATALOGS.get(norm_key)
    if not catalog:
        raise ValueError(f"Unsupported printable field '{field_key}'")

    cfg = get_or_create_field_config(session, tenant_id, norm_key)
    policy = resolve_role_policy(session, tenant_id, principal, norm_key)

    try:
        company_enabled = json.loads(cfg.enabled_templates_json or '["*"]')
    except Exception:
        company_enabled = ["*"]

    visible_templates: List[Dict[str, Any]] = []
    for tpl in catalog["templates"]:
        tid = tpl["id"]
        enabled_by_company = ("*" in company_enabled) or (tid in company_enabled)
        allowed_by_role = policy.is_template_allowed(tid)
        if enabled_by_company and allowed_by_role:
            visible_templates.append({
                "id": tid,
                "name": tpl["name"],
                "description": tpl["description"],
                "papers": tpl["papers"],
                "supports_photos": tpl["supports_photos"],
                "supports_seal": tpl["supports_seal"],
                "supports_estamp": tpl["supports_estamp"],
                "supports_qr": tpl["supports_qr"],
                "is_default": tid == cfg.default_template_id,
            })

    if not visible_templates and catalog["templates"]:
        first = catalog["templates"][0]
        visible_templates.append({
            "id": first["id"],
            "name": first["name"],
            "description": first["description"],
            "papers": first["papers"],
            "supports_photos": first["supports_photos"],
            "supports_seal": first["supports_seal"],
            "supports_estamp": first["supports_estamp"],
            "supports_qr": first["supports_qr"],
            "is_default": True,
        })

    default_tpl = next(
        (t["id"] for t in visible_templates if t["id"] == cfg.default_template_id),
        visible_templates[0]["id"],
    )

    return {
        "api_version": catalog["api_version"],
        "field_key": norm_key,
        "title": catalog["title"],
        "default_template": default_tpl,
        "default_paper_size": cfg.default_paper_size,
        "default_copy_type": cfg.default_copy_type,
        "supports_copies": catalog["supports_copies"],
        "copies": catalog["copies"],
        "templates": visible_templates,
        "config_version": cfg.config_version,
        "defaults": {
            "primary_color": cfg.primary_color,
            "accent_color": cfg.accent_color,
            "font_family": cfg.font_family,
            "show_logo": cfg.show_logo,
            "show_signature": cfg.show_signature,
            "show_company_stamp": cfg.show_company_stamp,
            "show_bank_details": cfg.show_bank_details,
            "show_hsn_summary": cfg.show_hsn_summary,
            "show_item_photos": cfg.show_item_photos,
            "auto_attach_qr": cfg.auto_attach_qr,
            "watermark_drafts": cfg.watermark_drafts,
        },
        "permissions": {
            "role": policy.role_name,
            "user_id": str(principal.user_id),
            "user_email": principal.email,
            "can_print": policy.can_print,
            "can_print_draft": policy.can_print_draft,
            "can_apply_seal": policy.can_apply_seal,
            "can_apply_estamp": policy.can_apply_estamp,
            "can_attach_qr": policy.can_attach_qr,
            "can_view_vault": policy.can_view_vault,
            "can_download_vault": policy.can_download_vault,
            "can_delete_vault": policy.can_delete_vault,
            "can_manage_templates": policy.can_manage_templates,
        },
    }


__all__ = [
    "FIELD_TEMPLATE_CATALOGS",
    "resolve_template_id",
    "get_template_meta",
    "build_field_print_options",
]
