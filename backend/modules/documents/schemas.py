"""
Pydantic Schemas for Print Settings, Per-Field Templates, RBAC Policies, Vault History & Audit.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class CompanyPrintProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    legal_name_override: Optional[str] = None
    trade_name_override: Optional[str] = None
    tagline: Optional[str] = None
    email_override: Optional[str] = None
    phone_override: Optional[str] = None
    phone2_override: Optional[str] = None
    website: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    upi_id: Optional[str] = None
    signatory_name: Optional[str] = None
    signatory_designation: Optional[str] = None
    default_footer_text: Optional[str] = None
    powered_by_text: Optional[str] = None
    white_label_enabled: Optional[bool] = None
    logo_storage_path: Optional[str] = None
    signature_storage_path: Optional[str] = None
    letterhead_storage_path: Optional[str] = None


class CompanyFieldPrintConfigUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    default_template_id: Optional[str] = None
    enabled_templates: Optional[List[str]] = None
    default_paper_size: Optional[str] = None
    default_copy_type: Optional[str] = None
    primary_color: Optional[str] = None
    accent_color: Optional[str] = None
    font_family: Optional[str] = None
    show_logo: Optional[bool] = None
    show_signature: Optional[bool] = None
    show_company_stamp: Optional[bool] = None
    show_bank_details: Optional[bool] = None
    show_hsn_summary: Optional[bool] = None
    show_item_photos: Optional[bool] = None
    show_salutation: Optional[bool] = None
    show_introduction: Optional[bool] = None
    show_scope_of_work: Optional[bool] = None
    auto_attach_qr: Optional[bool] = None
    watermark_drafts: Optional[bool] = None
    default_salutation: Optional[str] = None
    default_introduction: Optional[str] = None
    default_terms: Optional[str] = None
    default_footer_text: Optional[str] = None


class RolePrintPolicyItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    role_name: str
    field_key: str = "*"
    can_print: Optional[bool] = None
    can_print_draft: Optional[bool] = None
    can_apply_seal: Optional[bool] = None
    can_apply_estamp: Optional[bool] = None
    can_attach_qr: Optional[bool] = None
    can_view_vault: Optional[bool] = None
    can_download_vault: Optional[bool] = None
    can_delete_vault: Optional[bool] = None
    can_manage_templates: Optional[bool] = None
    allowed_templates: Optional[List[str]] = None


class RolePrintPolicyBatchUpdate(BaseModel):
    policies: List[RolePrintPolicyItem] = Field(default_factory=list)


class VaultAttachmentResponse(BaseModel):
    id: UUID
    entity_type: str
    entity_id: UUID
    field_key: str
    version: int
    template_id: Optional[str] = None
    paper_size: Optional[str] = None
    copy_type: Optional[str] = None
    api_version: str
    file_name: str
    file_url: str
    archive_path: Optional[str] = None
    file_size: int
    mime_type: Optional[str] = None
    sha256_hash: Optional[str] = None
    verification_token: Optional[str] = None
    uploaded_by: Optional[UUID] = None
    generated_by_role: Optional[str] = None
    generated_by_email: Optional[str] = None
    is_latest: bool
    created_at: datetime


class PrintAuditLogResponse(BaseModel):
    id: UUID
    entity_type: str
    entity_id: UUID
    document_number: str
    version: int
    template_id: str
    paper_size: str
    copy_type: Optional[str] = None
    api_version: str
    action: str
    user_id: Optional[UUID] = None
    user_email: Optional[str] = None
    user_role: Optional[str] = None
    sha256_hash: Optional[str] = None
    vault_path: Optional[str] = None
    verification_token: Optional[str] = None
    seal_applied: bool
    estamp_applied: bool
    client_ip: Optional[str] = None
    created_at: datetime


__all__ = [
    "CompanyPrintProfileUpdate",
    "CompanyFieldPrintConfigUpdate",
    "RolePrintPolicyItem",
    "RolePrintPolicyBatchUpdate",
    "VaultAttachmentResponse",
    "PrintAuditLogResponse",
]
