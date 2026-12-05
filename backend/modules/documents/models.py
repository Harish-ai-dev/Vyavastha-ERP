"""
Document Templates, Per-Company Field Print Governance, RBAC Print Policies,
Versioned Vault Attachments, and Print Audit Logs.
Adheres strictly to Hard Rule 8 (Forced RLS) and Hard Rule 10 (TenantBaseModel).
"""

from typing import Optional
from uuid import UUID
from sqlalchemy import Column, Text
from nomo.db import Field
from core.base.model import TenantBaseModel


class DocumentTemplate(TenantBaseModel, table=True):
    """
    Legacy-compatible Custom Print Template Record.
    """

    __tablename__ = "document_template"

    template_type: str = Field(default="INVOICE", max_length=32)
    field_key: str = Field(default="SALES_INVOICE", max_length=64, index=True)
    name: str = Field(nullable=False, max_length=128)
    is_default: bool = Field(default=False, nullable=False)
    html_content: str = Field(nullable=False)
    header_html: Optional[str] = Field(default=None)
    footer_html: Optional[str] = Field(default=None)
    css_styles: Optional[str] = Field(default=None)
    page_size: str = Field(default="A4", max_length=16)
    orientation: str = Field(default="PORTRAIT", max_length=16)
    is_active: bool = Field(default=True, nullable=False)
    config_version: int = Field(default=1, nullable=False)


class DocumentAttachment(TenantBaseModel, table=True):
    """
    Versioned Vault file registry across all printable ERP documents.
    Stores metadata (template used, version, API version, user, role, SHA-256)
    so saved filenames stay clean while preserving full audit & version traceability.
    """

    __tablename__ = "document_attachment"

    entity_type: str = Field(index=True, nullable=False, max_length=64)
    entity_id: UUID = Field(index=True, nullable=False)
    field_key: str = Field(default="GENERAL", index=True, nullable=False, max_length=64)
    version: int = Field(default=1, nullable=False)
    template_id: Optional[str] = Field(default=None, max_length=64)
    paper_size: Optional[str] = Field(default="A4", max_length=16)
    copy_type: Optional[str] = Field(default=None, max_length=32)
    api_version: str = Field(default="v1", nullable=False, max_length=16)
    file_name: str = Field(nullable=False, max_length=255)
    file_url: str = Field(nullable=False)
    archive_path: Optional[str] = Field(default=None)
    file_size: int = Field(default=0)
    mime_type: Optional[str] = Field(default="application/pdf", max_length=64)
    sha256_hash: Optional[str] = Field(default=None, index=True, max_length=64)
    verification_token: Optional[str] = Field(default=None, max_length=64)
    uploaded_by: Optional[UUID] = Field(default=None, index=True)
    generated_by_role: Optional[str] = Field(default=None, max_length=32)
    generated_by_email: Optional[str] = Field(default=None, max_length=255)
    is_latest: bool = Field(default=True, index=True, nullable=False)


class CompanyPrintProfile(TenantBaseModel, table=True):
    """
    Tenant/Company-wide (and optional branch-scoped) visual identity, banking details,
    and uploaded brand assets (logo, signature, letterhead) for all generated documents.
    """

    __tablename__ = "company_print_profile"

    branch_id: Optional[UUID] = Field(default=None, index=True)
    legal_name_override: Optional[str] = Field(default=None, max_length=200)
    trade_name_override: Optional[str] = Field(default=None, max_length=200)
    tagline: Optional[str] = Field(default=None, max_length=255)
    email_override: Optional[str] = Field(default=None, max_length=255)
    phone_override: Optional[str] = Field(default=None, max_length=32)
    phone2_override: Optional[str] = Field(default=None, max_length=32)
    website: Optional[str] = Field(default=None, max_length=255)
    logo_storage_path: Optional[str] = Field(default=None, max_length=512)
    signature_storage_path: Optional[str] = Field(default=None, max_length=512)
    letterhead_storage_path: Optional[str] = Field(default=None, max_length=512)
    bank_name: Optional[str] = Field(default=None, max_length=128)
    bank_account_no: Optional[str] = Field(default=None, max_length=40)
    bank_ifsc: Optional[str] = Field(default=None, max_length=16)
    bank_branch: Optional[str] = Field(default=None, max_length=128)
    upi_id: Optional[str] = Field(default=None, max_length=64)
    signatory_name: Optional[str] = Field(default=None, max_length=128)
    signatory_designation: Optional[str] = Field(default=None, max_length=128)
    default_footer_text: Optional[str] = Field(default=None, sa_column=Column(Text, nullable=True))
    powered_by_text: str = Field(default="Powered by Vyavastha", max_length=128)
    white_label_enabled: bool = Field(default=False, nullable=False)
    config_version: int = Field(default=1, nullable=False)
    updated_by_user_id: Optional[UUID] = Field(default=None)
    updated_by_role: Optional[str] = Field(default=None, max_length=32)


class CompanyFieldPrintConfig(TenantBaseModel, table=True):
    """
    Per-company, per-field (e.g., QUOTATION vs SALES_INVOICE) multi-template preferences.
    Each field keeps its own default template, allowed templates, paper size, theme palette,
    toggles, and default statutory terms.
    """

    __tablename__ = "company_field_print_config"

    field_key: str = Field(index=True, nullable=False, max_length=64)
    default_template_id: str = Field(nullable=False, max_length=64)
    enabled_templates_json: str = Field(default='["*"]', nullable=False, sa_column=Column(Text, nullable=False))
    default_paper_size: str = Field(default="A4", nullable=False, max_length=16)
    default_copy_type: str = Field(default="ORIGINAL", nullable=False, max_length=32)
    primary_color: str = Field(default="#1E3A8A", nullable=False, max_length=16)
    accent_color: str = Field(default="#0F172A", nullable=False, max_length=16)
    font_family: str = Field(default="Helvetica", nullable=False, max_length=64)
    show_logo: bool = Field(default=True, nullable=False)
    show_signature: bool = Field(default=True, nullable=False)
    show_company_stamp: bool = Field(default=True, nullable=False)
    show_bank_details: bool = Field(default=True, nullable=False)
    show_hsn_summary: bool = Field(default=True, nullable=False)
    show_item_photos: bool = Field(default=True, nullable=False)
    show_salutation: bool = Field(default=True, nullable=False)
    show_introduction: bool = Field(default=True, nullable=False)
    show_scope_of_work: bool = Field(default=True, nullable=False)
    auto_attach_qr: bool = Field(default=True, nullable=False)
    watermark_drafts: bool = Field(default=True, nullable=False)
    default_salutation: Optional[str] = Field(default=None, max_length=255)
    default_introduction: Optional[str] = Field(default=None, sa_column=Column(Text, nullable=True))
    default_terms: Optional[str] = Field(default=None, sa_column=Column(Text, nullable=True))
    default_footer_text: Optional[str] = Field(default=None, sa_column=Column(Text, nullable=True))
    config_version: int = Field(default=1, nullable=False)
    updated_by_user_id: Optional[UUID] = Field(default=None)
    updated_by_role: Optional[str] = Field(default=None, max_length=32)


class RolePrintPolicy(TenantBaseModel, table=True):
    """
    Role-Based Access Control (RBAC) policy for document printing, sealing, e-Stamping,
    vault downloads, and template configuration per role and optional field_key ('*' = all).
    """

    __tablename__ = "role_print_policy"

    role_name: str = Field(index=True, nullable=False, max_length=32)
    field_key: str = Field(default="*", index=True, nullable=False, max_length=64)
    can_print: bool = Field(default=True, nullable=False)
    can_print_draft: bool = Field(default=True, nullable=False)
    can_apply_seal: bool = Field(default=False, nullable=False)
    can_apply_estamp: bool = Field(default=False, nullable=False)
    can_attach_qr: bool = Field(default=True, nullable=False)
    can_view_vault: bool = Field(default=True, nullable=False)
    can_download_vault: bool = Field(default=True, nullable=False)
    can_delete_vault: bool = Field(default=False, nullable=False)
    can_manage_templates: bool = Field(default=False, nullable=False)
    allowed_templates_json: str = Field(default='["*"]', nullable=False, sa_column=Column(Text, nullable=False))
    updated_by_user_id: Optional[UUID] = Field(default=None)
    updated_by_role: Optional[str] = Field(default=None, max_length=32)


class DocumentPrintLog(TenantBaseModel, table=True):
    """
    Immutable audit log of every PDF generation, vault download, seal/e-stamp event,
    and template settings update (recording user, role, API version, doc version, and hash).
    """

    __tablename__ = "document_print_log"

    entity_type: str = Field(index=True, nullable=False, max_length=64)
    entity_id: UUID = Field(index=True, nullable=False)
    document_number: str = Field(default="", max_length=64)
    version: int = Field(default=1, nullable=False)
    template_id: str = Field(default="default", max_length=64)
    paper_size: str = Field(default="A4", max_length=16)
    copy_type: Optional[str] = Field(default=None, max_length=32)
    api_version: str = Field(default="v1", nullable=False, max_length=16)
    action: str = Field(default="PDF_GENERATED", index=True, nullable=False, max_length=32)
    user_id: Optional[UUID] = Field(default=None, index=True)
    user_email: Optional[str] = Field(default=None, max_length=255)
    user_role: Optional[str] = Field(default=None, index=True, max_length=32)
    sha256_hash: Optional[str] = Field(default=None, max_length=64)
    vault_path: Optional[str] = Field(default=None, max_length=512)
    verification_token: Optional[str] = Field(default=None, max_length=64)
    seal_applied: bool = Field(default=False, nullable=False)
    estamp_applied: bool = Field(default=False, nullable=False)
    client_ip: Optional[str] = Field(default=None, max_length=64)
    extra_json: Optional[str] = Field(default=None, sa_column=Column(Text, nullable=True))


__all__ = [
    "DocumentTemplate",
    "DocumentAttachment",
    "CompanyPrintProfile",
    "CompanyFieldPrintConfig",
    "RolePrintPolicy",
    "DocumentPrintLog",
]
