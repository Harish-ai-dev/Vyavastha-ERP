"""
proposal_adapter.py — Maps legacy/dictionary context to unified Proposal model.
Enables backward-compatible invocation from routers and CLI while enforcing
B1 document model and B4 clean content rules.
"""
from typing import Dict, Any, List, Optional
from datetime import datetime
from .proposal_model import (
    Proposal, ProposalItem, ProposalPhase, ProposalTermGroup,
    PaymentMilestone, Signatory, CompanyCompliance, ProposalSection
)
from .proposal_defaults import clean_banned_phrases, get_default_sections, PROPOSAL_DEFAULTS


def context_to_proposal(context: Dict[str, Any], template_config: Optional[Dict[str, Any]] = None) -> Proposal:
    """
    Translates a quotation context dictionary into a fully-typed Proposal object.
    """
    tpl = template_config or {}

    theme_key = tpl.get("theme_name") or context.get("theme") or "classic_corporate"
    if theme_key in ("nexa", "nexa_classic", "nexa_enterprise"):
        theme_key = "classic_corporate"

    # Map Items
    raw_items = context.get("boq_items") or []
    proposal_items: List[ProposalItem] = []

    for idx, it in enumerate(raw_items, 1):
        s_no = it.get("s_no", idx)
        name = it.get("particulars") or it.get("description") or f"Item #{idx}"
        desc = it.get("description") or ""

        # Safe float conversion
        try:
            qty = float(str(it.get("qty", 1)).replace(",", "").strip())
        except Exception:
            qty = 1.0

        try:
            raw_rate = str(it.get("unit_price", 0)).replace("Rs.", "").replace("₹", "").replace(",", "").strip()
            rate = float(raw_rate)
        except Exception:
            rate = 0.0

        # Deduplicate and separate name vs description
        if name and desc and name.strip() == desc.strip() and len(name) > 30:
            parts = [p.strip() for p in name.split(",") if p.strip()]
            if len(parts) >= 2:
                name = parts[0]
                desc = ", ".join(parts[1:])
            elif ";" in name:
                parts = [p.strip() for p in name.split(";") if p.strip()]
                name = parts[0]
                desc = "; ".join(parts[1:])

        specs_list: List[str] = []
        if desc and len(desc) > 10:
            lines = [l.strip() for l in desc.split("\n") if l.strip()]
            if len(lines) > 1:
                specs_list = lines[:5]
            else:
                sentences = [s.strip() for s in re.split(r'[.;]', desc) if len(s.strip()) > 5]
                specs_list = [s for s in sentences if s.lower() != name.lower()][:4]

        proposal_items.append(ProposalItem(
            s_no=int(s_no),
            name=name,
            description=clean_banned_phrases(desc),
            image_url=it.get("image_url") or it.get("photo") or it.get("image_path"),
            hsn_sac=it.get("hsn_sac") or "9987",
            unit=it.get("unit") or "Nos",
            qty=qty,
            rate=rate,
            discount=float(it.get("discount", 0.0) or 0.0),
            tax_rate=float(context.get("tax_rate", 18.0) or 18.0),
            specs=specs_list,
        ))

    # Determine Proposal Type
    raw_ptype = str(context.get("proposal_type") or "").strip().lower()
    subj_lower = str(context.get("subject") or "").lower()
    if not raw_ptype or raw_ptype not in PROPOSAL_DEFAULTS:
        if "amc" in subj_lower or "maintenance" in subj_lower or "annual" in subj_lower:
            raw_ptype = "amc"
        elif "turnkey" in subj_lower or "commissioning" in subj_lower:
            raw_ptype = "turnkey_project"
        elif "service" in subj_lower:
            raw_ptype = "services"
        elif "tender" in subj_lower or "gem" in subj_lower or "bid" in subj_lower:
            raw_ptype = "tender"
        else:
            raw_ptype = "supply"

    defaults = PROPOSAL_DEFAULTS.get(raw_ptype, PROPOSAL_DEFAULTS["supply"])

    # Parse Scope
    scope_lines = context.get("scope_lines") or []
    if not scope_lines and context.get("scope_of_work"):
        scope_lines = [l.strip() for l in str(context.get("scope_of_work")).split("\n") if l.strip()]

    # Clean scope numbering (fixes "1. 1." bug)
    cleaned_scope = []
    for l in scope_lines:
        c_l = re.sub(r'^\s*(\d+[\.\)]|[-*•])\s*', '', l).strip()
        if c_l:
            cleaned_scope.append(clean_banned_phrases(c_l))

    # Fallback / enrich inclusions if sparse
    if not cleaned_scope:
        cleaned_scope = list(defaults.get("inclusions", []))
    elif len(cleaned_scope) < 3 and defaults.get("inclusions"):
        for def_inc in defaults.get("inclusions", []):
            if def_inc not in cleaned_scope and len(cleaned_scope) < 4:
                cleaned_scope.append(def_inc)

    # Exclusions
    raw_exc = context.get("scope_exclusions") or context.get("exclusions") or []
    cleaned_exc = []
    if isinstance(raw_exc, str):
        cleaned_exc = [clean_banned_phrases(re.sub(r'^\s*(\d+[\.\)]|[-*•])\s*', '', e).strip()) for e in raw_exc.split("\n") if e.strip()]
    elif isinstance(raw_exc, list):
        cleaned_exc = [clean_banned_phrases(str(e).strip()) for e in raw_exc if str(e).strip()]
    if not cleaned_exc:
        cleaned_exc = list(defaults.get("exclusions", []))

    # Execution Phases
    raw_phases = context.get("phases") or defaults.get("phases", [])

    # Terms and Conditions — Balance into two distinct column groups
    raw_terms = context.get("terms_conditions") or ""
    term_lines = [l.strip() for l in str(raw_terms).split("\n") if l.strip()]
    cleaned_terms = [clean_banned_phrases(re.sub(r'^\s*(\d+[\.\)]|[-*•])\s*', '', t)) for t in term_lines]

    if cleaned_terms and len(cleaned_terms) >= 2:
        mid = (len(cleaned_terms) + 1) // 2
        term_groups = [
            ProposalTermGroup(
                category="Commercial & Payment Terms",
                terms=cleaned_terms[:mid]
            ),
            ProposalTermGroup(
                category="Service Level, Warranty & SLA Terms",
                terms=cleaned_terms[mid:]
            )
        ]
    elif cleaned_terms:
        term_groups = [
            ProposalTermGroup(
                category="Commercial Terms & Conditions",
                terms=cleaned_terms
            ),
            ProposalTermGroup(
                category="Service Level Agreement & Compliance",
                terms=[
                    "Emergency breakdown response time is guaranteed within 4 hours during normal business hours.",
                    "All services and replacements adhere strictly to Tier-1 OEM technical specifications.",
                ]
            )
        ]
    else:
        term_groups = defaults.get("terms", [])

    # Payment Schedule
    raw_payment = context.get("payment_schedule") or defaults.get("payment_schedule", [])

    # Bank Details
    bank_details = None
    if context.get("show_bank_details") and context.get("bank_name"):
        bank_details = {
            "bank_name": context.get("bank_name", ""),
            "account_no": context.get("bank_account_no", ""),
            "ifsc_code": context.get("bank_ifsc", ""),
            "branch": context.get("bank_branch", ""),
            "account_name": context.get("company_name", ""),
        }

    # Format date to strict "08 Oct 2026"
    raw_date = context.get("date") or datetime.now().strftime("%Y-%m-%d")
    try:
        dt = datetime.strptime(str(raw_date)[:10], "%Y-%m-%d")
        issue_date_str = dt.strftime("%d %b %Y")
    except Exception:
        issue_date_str = datetime.now().strftime("%d %b %Y")

    # Signatories
    signatories = [
        Signatory(
            name=context.get("company_contact_person") or "Authorized Signatory",
            title="Commercial Operations Head",
            role="company",
            company_name=context.get("company_name") or "Vyavastha Enterprise",
            signature_image=context.get("company_signature_path")
        ),
        Signatory(
            name=context.get("client_contact_person") or "Authorized Representative",
            title="Designated Authority",
            role="client",
            company_name=context.get("client_name") or "Valued Client"
        )
    ]

    # Clean client GSTIN — NEVER allow "unregistered" or "N/A" to leak into proposal model
    raw_client_gst = str(context.get("client_gst_no") or "").strip()
    clean_client_gst = "" if raw_client_gst.lower() in ("unregistered", "none", "null", "n/a", "-", "undefined") else raw_client_gst

    return Proposal(
        type=raw_ptype,
        theme=theme_key,
        is_draft=bool(context.get("is_draft", False)),
        white_label_enabled=bool(context.get("white_label_enabled", False)),
        company_name=context.get("company_name") or "Vyavastha Enterprise",
        company_trade_name=context.get("company_trade_name") or "ENTERPRISE SOLUTIONS & INFRASTRUCTURE",
        company_address=context.get("company_address") or "",
        company_city=context.get("company_city") or "",
        company_state_name=context.get("company_state_name") or "",
        company_state_code=context.get("company_state_code") or "",
        company_gstin=context.get("company_gst") or "",
        company_pan=context.get("company_pan") or (context.get("company_gst", "")[2:12] if len(context.get("company_gst", "")) == 15 else ""),
        company_email=context.get("company_email") or "",
        company_phone=context.get("company_mobile") or "",
        company_logo_path=context.get("company_logo_path"),
        client_name=context.get("client_name") or "Client",
        client_contact_person=context.get("client_contact_person") or "",
        client_address=context.get("client_address") or "",
        client_city=context.get("client_city") or "",
        client_state_name=context.get("client_state_name") or "",
        client_state_code=context.get("client_state_code") or "",
        client_gstin=clean_client_gst,
        reference=context.get("ref_no") or "QT-2026-001",
        issue_date=issue_date_str,
        validity_days=int(context.get("validity_days", 30) or 30),
        subject=clean_banned_phrases(context.get("subject") or "Commercial Proposal & Scope of Supply"),
        cover_letter_text=clean_banned_phrases(context.get("introduction") or defaults.get("cover_letter", "")),
        about_us_text=clean_banned_phrases(context.get("about_us") or defaults.get("about_us", "")),
        understanding_text=clean_banned_phrases(context.get("understanding") or defaults.get("understanding", "")),
        scope_inclusions=cleaned_scope,
        scope_exclusions=cleaned_exc,
        scope_phases=raw_phases,
        payment_schedule=raw_payment,
        items=proposal_items,
        terms=term_groups,
        bank_details=bank_details,
        signatories=signatories,
        sections=get_default_sections(),
        tax_type=str(context.get("tax_type", "IGST")),
    )


import re
