"""
Quotation Field Print Service.
Strict DB context adapter + multi-template engine dispatch (`vyavastha`, `vedavakya`,
`nexa`, `proposal_booklet`) + RBAC enforcement + Common Vault saving.
"""

from __future__ import annotations

import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID
from nomo.db import Session, select

from core.security import Principal
from core.storage import get_dedicated_temp_file
from domains.quotations.services.Quotation_templates import get_template_engine
from modules.documents.catalog import (
    build_field_print_options,
    get_template_meta,
    resolve_template_id,
)
from modules.documents.company_resolver import (
    get_or_create_field_config,
    resolve_company_issuer_context,
    resolve_disk_asset_path,
)
from modules.documents.postprocess import FinalizedPrintArtifact, finalize_and_store_document
from modules.documents.rbac import assert_print_request_allowed, resolve_role_policy
from modules.inventory.models import Item
from modules.parties.repository import PartyRepository
from modules.quotations.services import QuotationService
from services.calculation import amount_in_words


class QuotationPrintService:
    FIELD_KEY = "QUOTATION"

    def __init__(self, session: Session):
        self.session = session
        self.quotation_service = QuotationService(session)

    def get_print_options(self, principal: Principal) -> Dict[str, Any]:
        return build_field_print_options(
            session=self.session,
            tenant_id=principal.tenant_id,
            principal=principal,
            field_key=self.FIELD_KEY,
        )

    def _resolve_item_photo(self, item_id: Optional[UUID]) -> Optional[str]:
        if not item_id:
            return None
        try:
            inv_item = self.session.get(Item, item_id)
            if inv_item and getattr(inv_item, "picture_url", None):
                return resolve_disk_asset_path(inv_item.picture_url)
        except Exception:
            pass
        return None

    def render_and_store(
        self,
        *,
        principal: Principal,
        quotation_id: UUID,
        requested_template: Optional[str] = None,
        requested_paper: Optional[str] = None,
        requested_seal: Optional[bool] = None,
        requested_estamp: bool = False,
        requested_qr: Optional[bool] = None,
        requested_letterhead: bool = True,
        client_ip: Optional[str] = None,
        api_version: str = "v1",
    ) -> FinalizedPrintArtifact:
        quotation = self.quotation_service.get_by_id(quotation_id)
        if str(quotation.tenant_id) != str(principal.tenant_id):
            quotation = self.quotation_service.get_by_id(quotation_id)
        items = list(self.quotation_service.item_repo.list_by_quotation(quotation_id))
        party = PartyRepository(self.session).get_by_id(quotation.party_id) if quotation.party_id else None

        cfg = get_or_create_field_config(self.session, principal.tenant_id, self.FIELD_KEY)
        policy = resolve_role_policy(self.session, principal.tenant_id, principal, self.FIELD_KEY)

        template_id = resolve_template_id(self.FIELD_KEY, requested_template, cfg.default_template_id)
        tpl_meta = get_template_meta(self.FIELD_KEY, template_id)
        supported_papers = [p.upper() for p in tpl_meta.get("papers", ["A4"])]
        paper_size = str(requested_paper or cfg.default_paper_size or "A4").strip().upper()
        if paper_size not in supported_papers:
            paper_size = supported_papers[0] if supported_papers else "A4"

        effective_seal = bool(cfg.show_company_stamp if requested_seal is None else requested_seal)
        effective_qr = bool(cfg.auto_attach_qr if requested_qr is None else requested_qr) and policy.can_attach_qr

        assert_print_request_allowed(
            policy,
            document_status=quotation.status,
            template_id=template_id,
            requested_seal=effective_seal if requested_seal is True else False,
            requested_estamp=bool(requested_estamp),
        )
        # If company config turned seal on by default but role cannot apply seal, gracefully suppress
        if not policy.can_apply_seal:
            effective_seal = False

        issuer = resolve_company_issuer_context(self.session, principal.tenant_id, principal)

        issuer_state_norm = (issuer.state or "").strip().upper()
        pos_norm = (quotation.place_of_supply or (party.state if party else "") or "").strip().upper()
        is_intra = (
            issuer_state_norm == pos_norm
            if (issuer_state_norm and pos_norm)
            else (float(quotation.igst_amount or 0) == 0.0)
        )
        tax_type = "CGST+SGST" if is_intra else "IGST"
        gst_rate_num = float(items[0].gst_rate) if (items and items[0].gst_rate) else 18.0

        boq_items: List[Dict[str, Any]] = []
        for idx, it in enumerate(items, 1):
            photo_path = self._resolve_item_photo(getattr(it, "item_id", None)) if cfg.show_item_photos else None
            boq_items.append({
                "s_no": idx,
                "particulars": it.description or f"Item #{idx}",
                "description": it.description or "",
                "scope_of_work": "",
                "hsn_sac": it.hsn_sac or "",
                "unit": it.unit or "NOS",
                "qty": f"{float(it.quantity):g}",
                "unit_price": f"Rs. {float(it.unit_price):,.2f}",
                "total_price": f"Rs. {float(it.taxable_amount):,.2f}",
                "image_url": photo_path,
                "photo": photo_path,
                "image_path": photo_path,
            })

        total_tax = float(quotation.cgst_amount or 0) + float(quotation.sgst_amount or 0) + float(quotation.igst_amount or 0)
        party_name = party.legal_name if party else ""
        party_addr = ", ".join(p for p in [
            getattr(party, "address_line1", None) if party else None,
            getattr(party, "address_line2", None) if party else None,
        ] if p)

        is_draft_status = str(quotation.status or "").strip().upper() in ("DRAFT", "DECLINED", "REJECTED", "CANCELLED")
        tmp_render_path = get_dedicated_temp_file(prefix=f"qt_{template_id}_", suffix=".pdf")

        context: Dict[str, Any] = {
            "company_name": issuer.legal_name,
            "company_trade_name": issuer.trade_name,
            "doc_type": "quotations",
            "company_email": issuer.email,
            "company_mobile": issuer.phone,
            "company_gst": issuer.gstin,
            "company_pan": issuer.pan,
            "company_address": issuer.address_line1 + (f", {issuer.address_line2}" if issuer.address_line2 else ""),
            "company_city": issuer.city,
            "company_state_name": issuer.state,
            "company_state_code": issuer.state_code,
            "company_contact_person": issuer.owner_name,
            "company_logo_path": issuer.logo_path if cfg.show_logo else None,
            "company_signature_path": issuer.signature_path if cfg.show_signature else None,
            "letterhead_bg_path": issuer.letterhead_path if requested_letterhead else None,
            "ref_no": quotation.quotation_number,
            "date": str(quotation.quotation_date),
            "valid_until": str(quotation.valid_until or ""),
            "client_name": party_name or "Valued Client",
            "client_address": party_addr,
            "client_contact_person": (getattr(party, "contact_person", None) or "") if party else "",
            "client_city": (getattr(party, "city", None) or "") if party else "",
            "client_state_name": (getattr(party, "state", None) or quotation.place_of_supply or "") if party else (quotation.place_of_supply or ""),
            "client_state_code": (getattr(party, "state_code", None) or "") if party else "",
            "client_gst_no": (getattr(party, "gstin", None) or "") if party else "",
            "subject": "Commercial Proposal & Supply Quotation",
            "salutation": cfg.default_salutation or "Dear Sir/Madam," if cfg.show_salutation else "",
            "introduction": cfg.default_introduction or "" if cfg.show_introduction else "",
            "scope_of_work": "",
            "custom_scope_of_work": "",
            "boq_items": boq_items,
            "subtotal": f"Rs. {float(quotation.subtotal):,.2f}",
            "tax_rate": gst_rate_num,
            "gst_rate": f"{gst_rate_num:g}%",
            "gst_amount": f"Rs. {total_tax:,.2f}",
            "gross_total": f"Rs. {float(quotation.grand_total):,.2f}",
            "tax_type": tax_type,
            "cgst_amount": f"Rs. {float(quotation.cgst_amount):,.2f}",
            "sgst_amount": f"Rs. {float(quotation.sgst_amount):,.2f}",
            "igst_amount": f"Rs. {float(quotation.igst_amount):,.2f}",
            "amount_in_words": amount_in_words(float(quotation.grand_total)),
            "terms_conditions": quotation.notes or cfg.default_terms or "",
            "show_bank_details": cfg.show_bank_details and bool(issuer.bank_name or issuer.bank_account_no),
            "bank_name": issuer.bank_name,
            "bank_account_no": issuer.bank_account_no,
            "bank_ifsc": issuer.bank_ifsc,
            "bank_branch": issuer.bank_branch,
            "paper_size": paper_size,
            "primary_color": cfg.primary_color,
            "accent_color": cfg.accent_color,
            "is_draft": is_draft_status,
            "white_label_enabled": issuer.white_label_enabled,
            "b_text": issuer.powered_by_text,
            "b_color": cfg.primary_color,
            "print_settings": {
                "font_family": cfg.font_family,
                "global_heading_color": cfg.accent_color,
                "global_text_color": "#374151",
            },
        }

        template_config: Dict[str, Any] = {
            "output_path": str(tmp_render_path),
            "paper_size": paper_size,
            "primary_color": cfg.primary_color,
            "accent_color": cfg.accent_color,
            "show_logo": cfg.show_logo,
            "show_salutation": cfg.show_salutation,
            "show_introduction": cfg.show_introduction,
            "show_scope_of_work": cfg.show_scope_of_work,
            "show_bank_details": cfg.show_bank_details,
            "show_signature_block": cfg.show_signature,
            "show_images": cfg.show_item_photos,
            "footer_text": cfg.default_footer_text or "Thank you for your business!",
            "powered_by_text": issuer.powered_by_text,
        }

        try:
            engine = get_template_engine(template_id)
            rendered_path = Path(engine(context, template_config))
            raw_pdf_bytes = rendered_path.read_bytes()
        finally:
            if tmp_render_path.exists():
                try:
                    tmp_render_path.unlink()
                except Exception:
                    pass

        estamp_data = None
        if requested_estamp:
            estamp_data = {
                "certificate_no": f"IN-{issuer.state_code or 'MH'}{datetime.now().strftime('%y%m%d')}{str(quotation.id).replace('-', '')[:8].upper()}",
                "issued_date": str(quotation.quotation_date),
                "state": issuer.state or "Maharashtra",
                "first_party": issuer.legal_name,
                "second_party": party_name or "Client",
                "stamp_duty_amount": "Rs. 100",
                "unique_doc_ref": quotation.quotation_number,
                "doc_description": f"Commercial Quotation {quotation.quotation_number}",
            }

        return finalize_and_store_document(
            self.session,
            principal=principal,
            entity_type=self.FIELD_KEY,
            entity_id=quotation.id,
            document_number=quotation.quotation_number,
            company_name=issuer.legal_name,
            party_or_subject=party_name or "Valued_Client",
            template_id=template_id,
            paper_size=paper_size,
            copy_type=None,
            raw_pdf_bytes=raw_pdf_bytes,
            document_status=quotation.status,
            signer_name=issuer.owner_name,
            signer_designation=issuer.owner_designation,
            include_watermark=bool(cfg.watermark_drafts and is_draft_status),
            watermark_text=str(quotation.status or "DRAFT").upper(),
            include_qr=effective_qr,
            apply_seal=effective_seal,
            stamp_image_path=issuer.active_stamp_path,
            stamp_opacity=issuer.active_stamp_opacity,
            include_estamp=bool(requested_estamp),
            estamp_data=estamp_data,
            client_ip=client_ip,
            api_version=api_version,
        )


__all__ = ["QuotationPrintService"]
