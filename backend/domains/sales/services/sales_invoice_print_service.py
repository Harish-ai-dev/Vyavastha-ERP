"""
Sales Tax Invoice Field Print Service.
Strict DB context builder + multi-template dispatch (`tax_invoice`, `nexa_classic`,
`vyavastha_standard`, `thermal_80mm`) + Copy Selection + RBAC + Common Vault saving.
"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID
import pymupdf
from nomo.db import Session

from core.config import settings
from core.security import Principal
from core.storage import get_dedicated_temp_file
from domains.sales.services.Sales_templates import generate_sales_pdf
from modules.documents.catalog import (
    build_field_print_options,
    get_template_meta,
    resolve_template_id,
)
from modules.documents.company_resolver import (
    get_or_create_field_config,
    resolve_company_issuer_context,
)
from modules.documents.postprocess import (
    FinalizedPrintArtifact,
    finalize_and_store_document,
    get_or_create_signature_record,
    merge_pdf_bytes_list,
)
from modules.documents.rbac import assert_print_request_allowed, resolve_role_policy
from modules.parties.repository import PartyRepository
from modules.sales.services import SalesService
from services.calculation import amount_in_words


COPY_LABELS = {
    "ORIGINAL": "Original for Recipient",
    "DUPLICATE": "Duplicate for Transporter",
    "TRIPLICATE": "Triplicate for Supplier",
}


def _scale_pdf_to_a5(pdf_bytes: bytes) -> bytes:
    """Proportionally scales an A4 PDF into crisp vector A5 pages."""
    a5_w, a5_h = 419.53, 595.28
    src = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    dst = pymupdf.open()
    try:
        for p in src:
            new_p = dst.new_page(width=a5_w, height=a5_h)
            new_p.show_pdf_page(new_p.rect, src, p.number)
        return dst.tobytes(deflate=True)
    finally:
        dst.close()
        src.close()


class SalesInvoicePrintService:
    FIELD_KEY = "SALES_INVOICE"

    def __init__(self, session: Session):
        self.session = session
        self.sales_service = SalesService(session)

    def get_print_options(self, principal: Principal) -> Dict[str, Any]:
        return build_field_print_options(
            session=self.session,
            tenant_id=principal.tenant_id,
            principal=principal,
            field_key=self.FIELD_KEY,
        )

    def _render_single_copy(
        self,
        *,
        template_id: str,
        paper_size: str,
        copy_label: str,
        base_context: Dict[str, Any],
        template_config: Dict[str, Any],
    ) -> bytes:
        ctx = dict(base_context)
        ctx["copy_type"] = copy_label
        other = dict(base_context.get("other") or {})
        other["copy_type"] = copy_label
        ctx["other"] = other

        tmp_path = get_dedicated_temp_file(prefix=f"inv_{template_id}_", suffix=".pdf")
        tc = dict(template_config)
        tc["output_path"] = str(tmp_path)

        try:
            rendered = Path(generate_sales_pdf(ctx, tc, template_type=template_id))
            pdf_bytes = rendered.read_bytes()
        finally:
            if tmp_path.exists():
                try:
                    tmp_path.unlink()
                except Exception:
                    pass

        if paper_size == "A5" and template_id in ("tax_invoice", "vyavastha_standard"):
            pdf_bytes = _scale_pdf_to_a5(pdf_bytes)

        return pdf_bytes

    def render_and_store(
        self,
        *,
        principal: Principal,
        invoice_id: UUID,
        requested_template: Optional[str] = None,
        requested_paper: Optional[str] = None,
        requested_copy: Optional[str] = None,
        requested_seal: Optional[bool] = None,
        requested_estamp: bool = False,
        requested_qr: Optional[bool] = None,
        client_ip: Optional[str] = None,
        api_version: str = "v1",
    ) -> FinalizedPrintArtifact:
        invoice = self.sales_service.get_by_id(invoice_id)
        items = list(self.sales_service.item_repo.list_by_invoice(invoice_id))
        party = PartyRepository(self.session).get_by_id(invoice.party_id)

        cfg = get_or_create_field_config(self.session, principal.tenant_id, self.FIELD_KEY)
        policy = resolve_role_policy(self.session, principal.tenant_id, principal, self.FIELD_KEY)

        template_id = resolve_template_id(self.FIELD_KEY, requested_template, cfg.default_template_id)
        tpl_meta = get_template_meta(self.FIELD_KEY, template_id)
        supported_papers = [p.upper() for p in tpl_meta.get("papers", ["A4"])]
        paper_size = str(requested_paper or cfg.default_paper_size or "A4").strip().upper()
        if template_id == "thermal_80mm":
            paper_size = "80MM"
        elif paper_size not in supported_papers:
            paper_size = supported_papers[0] if supported_papers else "A4"

        copy_code = str(requested_copy or cfg.default_copy_type or "ORIGINAL").strip().upper()
        if copy_code not in ("ORIGINAL", "DUPLICATE", "TRIPLICATE", "ALL_COPIES"):
            copy_code = "ORIGINAL"

        is_thermal = template_id == "thermal_80mm"
        effective_seal = bool(cfg.show_company_stamp if requested_seal is None else requested_seal) and (not is_thermal)
        effective_qr = bool(cfg.auto_attach_qr if requested_qr is None else requested_qr) and policy.can_attach_qr
        effective_estamp = bool(requested_estamp) and (not is_thermal)

        assert_print_request_allowed(
            policy,
            document_status=invoice.status,
            template_id=template_id,
            requested_seal=(effective_seal if requested_seal is True else False),
            requested_estamp=bool(requested_estamp),
        )
        if not policy.can_apply_seal:
            effective_seal = False

        issuer = resolve_company_issuer_context(self.session, principal.tenant_id, principal)

        # Ensure verification token exists BEFORE rendering so thermal inline QR uses exact token URL
        sig_record = get_or_create_signature_record(
            session=self.session,
            tenant_id=principal.tenant_id,
            document_type=self.FIELD_KEY,
            document_id=invoice.id,
            signer_name=issuer.owner_name,
            signer_designation=issuer.owner_designation,
        )
        verify_url = f"{settings.PUBLIC_BASE_URL.rstrip('/')}/verify/{sig_record.verification_token}"

        issuer_state_norm = (issuer.state or "").strip().upper()
        pos_norm = (invoice.place_of_supply or (party.state if party else "") or "").strip().upper()
        is_intra = (
            issuer_state_norm == pos_norm
            if (issuer_state_norm and pos_norm)
            else (float(invoice.igst_amount or 0) == 0.0)
        )
        tax_type = "CGST_SGST" if is_intra else "IGST"
        first_gst = float(items[0].gst_rate) if (items and items[0].gst_rate) else 18.0

        mapped_items: List[Dict[str, Any]] = []
        for idx, it in enumerate(items, 1):
            gst_val = float(it.gst_rate or 0)
            half_gst = gst_val / 2.0
            qty_val = float(it.quantity or 0)
            rate_val = float(it.unit_price or 0)
            taxable_val = float(it.taxable_amount or 0)
            cgst_val = float(it.cgst_amount or 0)
            sgst_val = float(it.sgst_amount or 0)
            igst_val = float(it.igst_amount or 0)
            line_total_val = float(it.line_total or (taxable_val + cgst_val + sgst_val + igst_val))
            mapped_items.append({
                "s_no": idx,
                "name": it.description,
                "desc": it.description,
                "description": it.description,
                "hsn": it.hsn_sac,
                "hsn_sac": it.hsn_sac,
                "qty": qty_val,
                "quantity": qty_val,
                "unit": it.unit or "NOS",
                "rate": rate_val,
                "unit_price": rate_val,
                "cgst_p": f"{half_gst:g}%",
                "sgst_p": f"{half_gst:g}%",
                "cgst_a": cgst_val,
                "cgst_amount": cgst_val,
                "sgst_a": sgst_val,
                "sgst_amount": sgst_val,
                "igst_a": igst_val,
                "igst_amount": igst_val,
                "gst_rate": gst_val,
                "taxable_amount": taxable_val,
                "total_price": taxable_val,
                "total": line_total_val,
            })

        party_name = party.legal_name if party else ""
        party_addr = ", ".join(p for p in [
            getattr(party, "address_line1", None) if party else None,
            getattr(party, "address_line2", None) if party else None,
            getattr(party, "city", None) if party else None,
            getattr(party, "state", None) if party else None,
            getattr(party, "pincode", None) if party else None,
        ] if p)
        ship_addr = getattr(invoice, "shipping_address", None) or ", ".join(p for p in [
            getattr(party, "shipping_address_line1", None) if party else None,
            getattr(party, "shipping_city", None) if party else None,
            getattr(party, "shipping_state", None) if party else None,
            getattr(party, "shipping_pincode", None) if party else None,
        ] if p)

        company_banks = []
        if cfg.show_bank_details and (issuer.bank_name or issuer.bank_account_no):
            company_banks.append({
                "bank_name": issuer.bank_name,
                "account_number": issuer.bank_account_no,
                "ifsc": issuer.bank_ifsc,
                "branch": issuer.bank_branch,
            })

        ack_date_str = invoice.ack_date.strftime("%d-%b-%Y") if getattr(invoice, "ack_date", None) else ""
        amt_words = amount_in_words(float(invoice.grand_total or 0))
        reverse_charge_str = "Y" if getattr(invoice, "is_reverse_charge", False) else "N"

        base_context: Dict[str, Any] = {
            "company_name": issuer.legal_name,
            "company_address": issuer.full_address,
            "company_phone": issuer.phone,
            "company_phone_1": issuer.phone,
            "company_phone_2": issuer.phone2,
            "company_email": issuer.email,
            "company_email_1": issuer.email,
            "company_gstin": issuer.gstin,
            "company_gst_no": issuer.gstin,
            "company_pan": issuer.pan,
            "state_code": issuer.state_code,
            "company_state_code": issuer.state_code,
            "company_logo_path": issuer.logo_path if cfg.show_logo else None,
            "company_signature_path": issuer.signature_path if cfg.show_signature else None,
            "authorized_signatory": f"For {issuer.legal_name}",
            "invoice_no": invoice.invoice_number,
            "invoice_number": invoice.invoice_number,
            "date": str(invoice.invoice_date),
            "invoice_date": str(invoice.invoice_date),
            "due_date": str(invoice.due_date),
            "place_of_supply": invoice.place_of_supply or "",
            "reverse_charge": reverse_charge_str,
            "transport": "-",
            "vehicle_no": "-",
            "eway_bill_no": getattr(invoice, "eway_bill_no", None) or "-",
            "eway_bill": getattr(invoice, "eway_bill_no", None) or "-",
            "mode_of_payment": getattr(invoice, "payment_status", None) or "-",
            "irn": getattr(invoice, "irn", None) or "",
            "ack_no": getattr(invoice, "ack_no", None) or "",
            "ack_date": ack_date_str,
            "client_name": party_name or "Valued Customer",
            "buyer_name": party_name or "Valued Customer",
            "client_address": party_addr,
            "buyer_address": party_addr,
            "client_state_code": (getattr(party, "state_code", None) or "") if party else "",
            "buyer_state_code": (getattr(party, "state_code", None) or "") if party else "",
            "client_gst_no": (getattr(party, "gstin", None) or "") if party else "",
            "buyer_gstin": (getattr(party, "gstin", None) or "") if party else "",
            "billed_to": {
                "name": party_name or "Valued Customer",
                "address1": party_addr,
                "state_code": (getattr(party, "state_code", None) or "") if party else "",
                "gstin": (getattr(party, "gstin", None) or "") if party else "",
                "consignee_name": party_name or "",
                "consignee_addr": ship_addr or party_addr,
                "consignee_state": (getattr(party, "shipping_state_code", None) or getattr(party, "state_code", None) or "") if party else "",
                "consignee_gstin": (getattr(party, "gstin", None) or "") if party else "",
            },
            "company_banks": company_banks,
            "bank_name": issuer.bank_name if cfg.show_bank_details else "",
            "bank_account_no": issuer.bank_account_no if cfg.show_bank_details else "",
            "bank_ifsc": issuer.bank_ifsc if cfg.show_bank_details else "",
            "bank_branch": issuer.bank_branch if cfg.show_bank_details else "",
            "items": mapped_items,
            "subtotal": float(invoice.subtotal or 0),
            "taxable": float(invoice.taxable_amount or 0),
            "tax_type": tax_type,
            "gst_rate": first_gst,
            "cgst_amount": float(invoice.cgst_amount or 0),
            "sgst_amount": float(invoice.sgst_amount or 0),
            "igst_amount": float(invoice.igst_amount or 0),
            "round_off": float(getattr(invoice, "round_off", 0) or 0),
            "grand_total": float(invoice.grand_total or 0),
            "gross_total": float(invoice.grand_total or 0),
            "amount_in_words": amt_words,
            "tax_breakup": {
                "cgst_rate": f"{first_gst / 2:g}%",
                "sgst_rate": f"{first_gst / 2:g}%",
                "igst_rate": f"{first_gst:g}%",
            },
            "totals": {
                "qty": f"{sum(it['qty'] for it in mapped_items):.2f}",
                "taxable": f"{float(invoice.taxable_amount or 0):.2f}",
                "cgst": f"{float(invoice.cgst_amount or 0):.2f}",
                "sgst": f"{float(invoice.sgst_amount or 0):.2f}",
                "igst": f"{float(invoice.igst_amount or 0):.2f}",
                "round_off": f"{float(getattr(invoice, 'round_off', 0) or 0):.2f}",
                "total": f"{float(invoice.grand_total or 0):.2f}",
                "amount_in_words": amt_words,
            },
            "narration": invoice.notes or "",
            "terms_conditions": invoice.notes or cfg.default_terms or "",
            "b_text": issuer.powered_by_text,
            "theme_color": cfg.primary_color,
            "verification_url": verify_url if effective_qr else "",
            "other": {
                "narration": invoice.notes or "",
                "terms_conditions": invoice.notes or cfg.default_terms or "",
                "authorized_signatory": f"For {issuer.legal_name}",
                "b_text": issuer.powered_by_text,
                "theme_color": cfg.primary_color,
            },
        }

        template_config = {
            "paper_size": paper_size,
            "primary_color": cfg.primary_color,
            "accent_color": cfg.accent_color,
            "footer_text": cfg.default_footer_text or issuer.powered_by_text,
            "show_logo": cfg.show_logo,
            "show_signature": cfg.show_signature,
        }

        if copy_code == "ALL_COPIES" and not is_thermal:
            chunks = [
                self._render_single_copy(
                    template_id=template_id,
                    paper_size=paper_size,
                    copy_label=COPY_LABELS[c_key],
                    base_context=base_context,
                    template_config=template_config,
                )
                for c_key in ("ORIGINAL", "DUPLICATE", "TRIPLICATE")
            ]
            raw_pdf_bytes = merge_pdf_bytes_list(chunks)
        else:
            lbl = COPY_LABELS.get(copy_code, "Original for Recipient")
            raw_pdf_bytes = self._render_single_copy(
                template_id=template_id,
                paper_size=paper_size,
                copy_label=lbl,
                base_context=base_context,
                template_config=template_config,
            )

        is_draft_status = str(invoice.status or "").strip().upper() in ("DRAFT", "CANCELLED")
        estamp_data = None
        if effective_estamp:
            estamp_data = {
                "certificate_no": f"IN-{issuer.state_code or 'MH'}{datetime.now().strftime('%y%m%d')}{str(invoice.id).replace('-', '')[:8].upper()}",
                "issued_date": str(invoice.invoice_date),
                "state": issuer.state or "Maharashtra",
                "first_party": issuer.legal_name,
                "second_party": party_name or "Customer",
                "stamp_duty_amount": "Rs. 100",
                "unique_doc_ref": invoice.invoice_number,
                "doc_description": f"Statutory Tax Invoice {invoice.invoice_number}",
            }

        return finalize_and_store_document(
            self.session,
            principal=principal,
            entity_type=self.FIELD_KEY,
            entity_id=invoice.id,
            document_number=invoice.invoice_number,
            company_name=issuer.legal_name,
            party_or_subject=party_name or "Valued_Customer",
            template_id=template_id,
            paper_size=paper_size,
            copy_type=copy_code,
            raw_pdf_bytes=raw_pdf_bytes,
            document_status=invoice.status,
            signer_name=issuer.owner_name,
            signer_designation=issuer.owner_designation,
            include_watermark=bool(cfg.watermark_drafts and is_draft_status),
            watermark_text=str(invoice.status or "DRAFT").upper(),
            include_qr=bool(effective_qr and not is_thermal),
            apply_seal=effective_seal,
            stamp_image_path=issuer.active_stamp_path,
            stamp_opacity=issuer.active_stamp_opacity,
            include_estamp=effective_estamp,
            estamp_data=estamp_data,
            client_ip=client_ip,
            api_version=api_version,
        )


__all__ = ["SalesInvoicePrintService", "COPY_LABELS"]
