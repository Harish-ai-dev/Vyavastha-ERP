"""
Documents, Print Settings, RBAC Role Policy, Branding Asset Upload,
Versioned Vault Browser, and Print Audit API Router.
"""

from __future__ import annotations

import json
import uuid as _uuid_mod
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, Response
from nomo.db import Session, select

from core.config import settings
from core.database import get_db
from core.exceptions import EntityNotFoundException
from core.security import Principal, require_setup_completed
from core.storage import is_safe_subpath
from core.vault import UniversalDocumentVaultDispatcher
from models.trust import CompanyStamp
from modules.documents.catalog import FIELD_TEMPLATE_CATALOGS, build_field_print_options
from modules.documents.company_resolver import (
    get_or_create_field_config,
    get_or_create_print_profile,
    resolve_company_issuer_context,
    resolve_disk_asset_path,
)
from modules.documents.models import (
    CompanyFieldPrintConfig,
    DocumentAttachment,
    DocumentPrintLog,
)
from modules.documents.rbac import (
    assert_can_manage_print_settings,
    assert_vault_action_allowed,
    canonical_policy_role,
    ensure_default_role_policies,
    resolve_role_policy,
    upsert_role_print_policy,
)
from modules.documents.schemas import (
    CompanyFieldPrintConfigUpdate,
    CompanyPrintProfileUpdate,
    PrintAuditLogResponse,
    RolePrintPolicyBatchUpdate,
    VaultAttachmentResponse,
)

settings_print_router = APIRouter(prefix="/api/v1/settings/print", tags=["Print & Company Governance"])
vault_router = APIRouter(prefix="/api/v1/documents", tags=["Document Vault & Audit"])


def _log_print_event(
    session: Session,
    principal: Principal,
    *,
    entity_type: str,
    entity_id: UUID,
    action: str,
    document_number: str = "",
    version: int = 1,
    template_id: str = "settings",
    paper_size: str = "A4",
    sha256_hash: Optional[str] = None,
    vault_path: Optional[str] = None,
    client_ip: Optional[str] = None,
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    row = DocumentPrintLog(
        id=uuid4(),
        tenant_id=principal.tenant_id,
        entity_type=entity_type,
        entity_id=entity_id,
        document_number=document_number,
        version=version,
        template_id=template_id,
        paper_size=paper_size,
        api_version="v1",
        action=action,
        user_id=principal.user_id,
        user_email=principal.email,
        user_role=canonical_policy_role(principal.role),
        sha256_hash=sha256_hash,
        vault_path=vault_path,
        client_ip=client_ip,
        extra_json=json.dumps(extra) if extra else None,
    )
    session.add(row)
    session.flush()


@settings_print_router.get("/overview")
def get_print_settings_overview(
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Returns full Company Print Profile, Per-Field Template Governance (Quotations, Sales Tax Invoice),
    RBAC Role Policies, and active Stamp / Asset status for Settings Console & Client Hydration.
    """
    tenant_id = principal.tenant_id
    profile = get_or_create_print_profile(session, tenant_id)
    issuer = resolve_company_issuer_context(session, tenant_id, principal)
    policies = ensure_default_role_policies(session, tenant_id)
    caller_policy = resolve_role_policy(session, tenant_id, principal, "*")

    field_configs: Dict[str, Any] = {}
    for field_key in ("QUOTATION", "SALES_INVOICE"):
        cfg = get_or_create_field_config(session, tenant_id, field_key)
        options = build_field_print_options(session, tenant_id, principal, field_key)
        try:
            enabled_list = json.loads(cfg.enabled_templates_json or '["*"]')
        except Exception:
            enabled_list = ["*"]

        field_configs[field_key] = {
            "id": str(cfg.id),
            "field_key": cfg.field_key,
            "default_template_id": cfg.default_template_id,
            "enabled_templates": enabled_list,
            "default_paper_size": cfg.default_paper_size,
            "default_copy_type": cfg.default_copy_type,
            "primary_color": cfg.primary_color,
            "accent_color": cfg.accent_color,
            "font_family": cfg.font_family,
            "show_logo": cfg.show_logo,
            "show_signature": cfg.show_signature,
            "show_company_stamp": cfg.show_company_stamp,
            "show_bank_details": cfg.show_bank_details,
            "show_hsn_summary": cfg.show_hsn_summary,
            "show_item_photos": cfg.show_item_photos,
            "show_salutation": cfg.show_salutation,
            "show_introduction": cfg.show_introduction,
            "show_scope_of_work": cfg.show_scope_of_work,
            "auto_attach_qr": cfg.auto_attach_qr,
            "watermark_drafts": cfg.watermark_drafts,
            "default_salutation": cfg.default_salutation or "",
            "default_introduction": cfg.default_introduction or "",
            "default_terms": cfg.default_terms or "",
            "default_footer_text": cfg.default_footer_text or "",
            "config_version": cfg.config_version,
            "updated_at": cfg.updated_at.isoformat() if cfg.updated_at else None,
            "catalog": FIELD_TEMPLATE_CATALOGS[field_key]["templates"],
            "copies": FIELD_TEMPLATE_CATALOGS[field_key]["copies"],
            "effective_options": options,
        }

    stamp_stmt = select(CompanyStamp).where(
        CompanyStamp.tenant_id == tenant_id,
        CompanyStamp.is_active == True,
    )
    active_stamp = session.exec(stamp_stmt).first()

    return {
        "api_version": "v1",
        "caller": {
            "user_id": str(principal.user_id),
            "email": principal.email,
            "role": caller_policy.role_name,
            "can_manage_templates": caller_policy.can_manage_templates,
            "can_view_vault": caller_policy.can_view_vault,
            "can_delete_vault": caller_policy.can_delete_vault,
        },
        "company_profile": {
            "id": str(profile.id),
            "tenant_id": str(tenant_id),
            "legal_name": issuer.legal_name,
            "trade_name": issuer.trade_name,
            "legal_name_override": profile.legal_name_override or "",
            "trade_name_override": profile.trade_name_override or "",
            "tagline": profile.tagline or "",
            "email": issuer.email,
            "email_override": profile.email_override or "",
            "phone": issuer.phone,
            "phone_override": profile.phone_override or "",
            "phone2": issuer.phone2,
            "phone2_override": profile.phone2_override or "",
            "website": profile.website or "",
            "gstin": issuer.gstin,
            "pan": issuer.pan,
            "state": issuer.state,
            "state_code": issuer.state_code,
            "address": issuer.full_address,
            "bank_name": issuer.bank_name,
            "bank_account_no": issuer.bank_account_no,
            "bank_ifsc": issuer.bank_ifsc,
            "bank_branch": issuer.bank_branch,
            "upi_id": issuer.upi_id,
            "signatory_name": issuer.owner_name,
            "signatory_designation": issuer.owner_designation,
            "default_footer_text": profile.default_footer_text or "",
            "powered_by_text": profile.powered_by_text,
            "white_label_enabled": profile.white_label_enabled,
            "has_logo": bool(issuer.logo_path),
            "has_signature": bool(issuer.signature_path),
            "has_stamp": bool(issuer.active_stamp_path),
            "has_letterhead": bool(issuer.letterhead_path),
            "logo_url": "/api/v1/settings/print/assets/logo" if issuer.logo_path else None,
            "signature_url": "/api/v1/settings/print/assets/signature" if issuer.signature_path else None,
            "stamp_url": "/api/v1/settings/print/assets/stamp" if issuer.active_stamp_path else None,
            "letterhead_url": "/api/v1/settings/print/assets/letterhead" if issuer.letterhead_path else None,
            "active_stamp": {
                "id": str(active_stamp.id),
                "name": active_stamp.name,
                "opacity": active_stamp.opacity,
            } if active_stamp else None,
            "config_version": profile.config_version,
            "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
        },
        "field_configs": field_configs,
        "role_policies": [
            {
                "role_name": p.role_name,
                "field_key": p.field_key,
                "can_print": p.can_print,
                "can_print_draft": p.can_print_draft,
                "can_apply_seal": p.can_apply_seal,
                "can_apply_estamp": p.can_apply_estamp,
                "can_attach_qr": p.can_attach_qr,
                "can_view_vault": p.can_view_vault,
                "can_download_vault": p.can_download_vault,
                "can_delete_vault": p.can_delete_vault,
                "can_manage_templates": p.can_manage_templates,
                "allowed_templates": json.loads(p.allowed_templates_json or '["*"]'),
            }
            for p in policies
        ],
    }


@settings_print_router.put("/company-profile")
def update_company_print_profile(
    payload: CompanyPrintProfileUpdate,
    request: Request,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    assert_can_manage_print_settings(session, principal)
    profile = get_or_create_print_profile(session, principal.tenant_id)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        if hasattr(profile, k):
            setattr(profile, k, v)

    profile.config_version = int(profile.config_version or 1) + 1
    profile.updated_by_user_id = principal.user_id
    profile.updated_by_role = canonical_policy_role(principal.role)
    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    session.flush()

    _log_print_event(
        session,
        principal,
        entity_type="COMPANY_PRINT_PROFILE",
        entity_id=profile.id,
        action="PROFILE_UPDATED",
        version=profile.config_version,
        template_id="company_profile",
        client_ip=request.client.host if request.client else None,
        extra={"updated_fields": sorted(data.keys())},
    )

    return {
        "ok": True,
        "config_version": profile.config_version,
        "updated_by_role": profile.updated_by_role,
    }


@settings_print_router.put("/fields/{field_key}")
def update_field_print_config(
    field_key: str,
    payload: CompanyFieldPrintConfigUpdate,
    request: Request,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    assert_can_manage_print_settings(session, principal)
    norm_key = field_key.strip().upper()
    if norm_key not in FIELD_TEMPLATE_CATALOGS:
        raise HTTPException(status_code=400, detail=f"Unknown printable field '{field_key}'")

    cfg = get_or_create_field_config(session, principal.tenant_id, norm_key)
    data = payload.model_dump(exclude_unset=True)

    if "enabled_templates" in data and data["enabled_templates"] is not None:
        cleaned_list = [str(x).strip() for x in data["enabled_templates"] if str(x).strip()]
        cfg.enabled_templates_json = json.dumps(cleaned_list or ["*"])
        del data["enabled_templates"]

    for k, v in data.items():
        if hasattr(cfg, k):
            setattr(cfg, k, v)

    cfg.config_version = int(cfg.config_version or 1) + 1
    cfg.updated_by_user_id = principal.user_id
    cfg.updated_by_role = canonical_policy_role(principal.role)
    cfg.updated_at = datetime.now(timezone.utc)
    session.add(cfg)
    session.flush()

    _log_print_event(
        session,
        principal,
        entity_type=f"FIELD_CONFIG:{norm_key}",
        entity_id=cfg.id,
        action="FIELD_CONFIG_UPDATED",
        version=cfg.config_version,
        template_id=cfg.default_template_id,
        paper_size=cfg.default_paper_size,
        client_ip=request.client.host if request.client else None,
    )

    return {
        "ok": True,
        "field_key": cfg.field_key,
        "default_template_id": cfg.default_template_id,
        "config_version": cfg.config_version,
    }


@settings_print_router.put("/roles")
def update_role_print_policies(
    payload: RolePrintPolicyBatchUpdate,
    request: Request,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    assert_can_manage_print_settings(session, principal)
    updated_roles: List[str] = []
    for item in payload.policies:
        upsert_role_print_policy(
            session=session,
            tenant_id=principal.tenant_id,
            actor=principal,
            role_name=item.role_name,
            field_key=item.field_key,
            updates=item.model_dump(exclude={"role_name", "field_key"}, exclude_unset=True),
        )
        updated_roles.append(item.role_name)

    _log_print_event(
        session,
        principal,
        entity_type="ROLE_PRINT_POLICY",
        entity_id=principal.tenant_id,
        action="ROLE_POLICY_UPDATED",
        template_id="rbac_matrix",
        client_ip=request.client.host if request.client else None,
        extra={"roles": updated_roles},
    )

    return {"ok": True, "updated_roles": updated_roles}


@settings_print_router.post("/upload-asset")
async def upload_brand_asset(
    request: Request,
    asset_type: str = Query(..., description="'logo' | 'signature' | 'stamp' | 'letterhead'"),
    file: UploadFile = File(...),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    assert_can_manage_print_settings(session, principal)
    clean_type = asset_type.strip().lower()
    if clean_type not in ("logo", "signature", "stamp", "letterhead"):
        raise HTTPException(status_code=400, detail="asset_type must be logo, signature, stamp, or letterhead")

    ext = Path(file.filename or "asset.png").suffix.lower() or ".png"
    if ext not in (".png", ".jpg", ".jpeg", ".webp"):
        raise HTTPException(status_code=400, detail="Only PNG, JPG, JPEG, or WEBP image files are permitted")

    raw_bytes = await file.read()
    if not raw_bytes or len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Asset file must be non-empty and under 5 MB")

    upload_dir = (settings.STORAGE_ROOT / "branding" / str(principal.tenant_id)).resolve()
    upload_dir.mkdir(parents=True, exist_ok=True)
    target_path = (upload_dir / f"{clean_type}_{_uuid_mod.uuid4().hex[:8]}{ext}").resolve()
    if not is_safe_subpath(target_path, settings.STORAGE_ROOT):
        raise HTTPException(status_code=400, detail="Security Claw blocked invalid upload path")

    target_path.write_bytes(raw_bytes)
    profile = get_or_create_print_profile(session, principal.tenant_id)

    if clean_type == "logo":
        profile.logo_storage_path = str(target_path)
    elif clean_type == "signature":
        profile.signature_storage_path = str(target_path)
    elif clean_type == "letterhead":
        profile.letterhead_storage_path = str(target_path)
    elif clean_type == "stamp":
        # Deactivate prior stamps cleanly and activate new official seal
        prev_stamps = session.exec(
            select(CompanyStamp).where(CompanyStamp.tenant_id == principal.tenant_id, CompanyStamp.is_active == True)
        ).all()
        for ps in prev_stamps:
            ps.is_active = False
            session.add(ps)
        new_stamp = CompanyStamp(
            id=uuid4(),
            tenant_id=principal.tenant_id,
            name="Official Company Seal",
            image_storage_path=str(target_path),
            width_mm=40.0,
            height_mm=40.0,
            opacity=0.85,
            is_active=True,
        )
        session.add(new_stamp)

    profile.config_version = int(profile.config_version or 1) + 1
    profile.updated_by_user_id = principal.user_id
    profile.updated_by_role = canonical_policy_role(principal.role)
    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    session.flush()

    _log_print_event(
        session,
        principal,
        entity_type="COMPANY_BRAND_ASSET",
        entity_id=profile.id,
        action=f"ASSET_UPLOADED_{clean_type.upper()}",
        version=profile.config_version,
        template_id=clean_type,
        vault_path=str(target_path),
        client_ip=request.client.host if request.client else None,
    )

    return {
        "ok": True,
        "asset_type": clean_type,
        "url": f"/api/v1/settings/print/assets/{clean_type}",
        "config_version": profile.config_version,
    }


@settings_print_router.delete("/assets/{asset_type}")
def delete_brand_asset(
    asset_type: str,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    assert_can_manage_print_settings(session, principal)
    clean_type = asset_type.strip().lower()
    profile = get_or_create_print_profile(session, principal.tenant_id)
    if clean_type == "logo":
        profile.logo_storage_path = None
    elif clean_type == "signature":
        profile.signature_storage_path = None
    elif clean_type == "letterhead":
        profile.letterhead_storage_path = None
    elif clean_type == "stamp":
        stamps = session.exec(
            select(CompanyStamp).where(CompanyStamp.tenant_id == principal.tenant_id, CompanyStamp.is_active == True)
        ).all()
        for s in stamps:
            s.is_active = False
            session.add(s)
    else:
        raise HTTPException(status_code=400, detail="Unsupported asset_type")

    profile.config_version = int(profile.config_version or 1) + 1
    session.add(profile)
    session.flush()
    return {"ok": True, "asset_type": clean_type}


@settings_print_router.get("/assets/{asset_type}")
def get_brand_asset_image(
    asset_type: str,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    clean_type = asset_type.strip().lower()
    issuer = resolve_company_issuer_context(session, principal.tenant_id, principal)
    path_map = {
        "logo": issuer.logo_path,
        "signature": issuer.signature_path,
        "stamp": issuer.active_stamp_path,
        "letterhead": issuer.letterhead_path,
    }
    raw_path = path_map.get(clean_type)
    resolved = resolve_disk_asset_path(raw_path)
    if not resolved:
        raise HTTPException(status_code=404, detail=f"No {clean_type} asset configured")
    return FileResponse(resolved)


# ── Versioned Vault Browser, Secure Download & Audit Endpoints ─────────────────

@vault_router.get("/vault/entity/{entity_type}/{entity_id}", response_model=List[VaultAttachmentResponse])
def list_entity_vault_versions(
    entity_type: str,
    entity_id: UUID,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[VaultAttachmentResponse]:
    policy = resolve_role_policy(session, principal.tenant_id, principal, entity_type)
    assert_vault_action_allowed(policy, "view")

    stmt = (
        select(DocumentAttachment)
        .where(
            DocumentAttachment.tenant_id == principal.tenant_id,
            DocumentAttachment.entity_type == entity_type.strip().upper(),
            DocumentAttachment.entity_id == entity_id,
        )
        .order_by(DocumentAttachment.version.desc(), DocumentAttachment.created_at.desc())
    )
    rows = list(session.exec(stmt).all())
    return [
        VaultAttachmentResponse(
            id=r.id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            field_key=r.field_key,
            version=r.version,
            template_id=r.template_id,
            paper_size=r.paper_size,
            copy_type=r.copy_type,
            api_version=r.api_version,
            file_name=r.file_name,
            file_url=r.file_url,
            archive_path=r.archive_path,
            file_size=r.file_size,
            mime_type=r.mime_type,
            sha256_hash=r.sha256_hash,
            verification_token=r.verification_token,
            uploaded_by=r.uploaded_by,
            generated_by_role=r.generated_by_role,
            generated_by_email=r.generated_by_email,
            is_latest=r.is_latest,
            created_at=r.created_at,
        )
        for r in rows
    ]


@vault_router.get("/vault/files", response_model=List[VaultAttachmentResponse])
def list_company_vault_files(
    field_key: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[VaultAttachmentResponse]:
    policy = resolve_role_policy(session, principal.tenant_id, principal, field_key or "*")
    assert_vault_action_allowed(policy, "view")

    stmt = select(DocumentAttachment).where(DocumentAttachment.tenant_id == principal.tenant_id)
    if field_key and field_key.strip().upper() != "ALL":
        stmt = stmt.where(DocumentAttachment.field_key == field_key.strip().upper())

    stmt = stmt.order_by(DocumentAttachment.created_at.desc()).limit(limit)
    rows = list(session.exec(stmt).all())
    return [
        VaultAttachmentResponse(
            id=r.id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            field_key=r.field_key,
            version=r.version,
            template_id=r.template_id,
            paper_size=r.paper_size,
            copy_type=r.copy_type,
            api_version=r.api_version,
            file_name=r.file_name,
            file_url=r.file_url,
            archive_path=r.archive_path,
            file_size=r.file_size,
            mime_type=r.mime_type,
            sha256_hash=r.sha256_hash,
            verification_token=r.verification_token,
            uploaded_by=r.uploaded_by,
            generated_by_role=r.generated_by_role,
            generated_by_email=r.generated_by_email,
            is_latest=r.is_latest,
            created_at=r.created_at,
        )
        for r in rows
    ]


@vault_router.get("/vault/download/{attachment_id}")
def download_vault_attachment(
    attachment_id: UUID,
    request: Request,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
):
    attachment = session.get(DocumentAttachment, attachment_id)
    if not attachment or attachment.tenant_id != principal.tenant_id:
        raise EntityNotFoundException("DocumentAttachment", str(attachment_id))

    policy = resolve_role_policy(session, principal.tenant_id, principal, attachment.field_key)
    assert_vault_action_allowed(policy, "download")

    candidate_path = None
    if attachment.is_latest:
        p = UniversalDocumentVaultDispatcher.resolve_safe_existing_file(attachment.file_url)
        if p.exists():
            candidate_path = p
    elif attachment.archive_path:
        p = UniversalDocumentVaultDispatcher.resolve_safe_existing_file(attachment.archive_path)
        if p.exists():
            candidate_path = p

    if not candidate_path:
        fallback = UniversalDocumentVaultDispatcher.resolve_safe_existing_file(attachment.file_url)
        if fallback.exists():
            candidate_path = fallback

    if not candidate_path:
        raise EntityNotFoundException("VaultFile", attachment.file_name)

    pdf_bytes = candidate_path.read_bytes()
    _log_print_event(
        session,
        principal,
        entity_type=attachment.entity_type,
        entity_id=attachment.entity_id,
        action="PDF_DOWNLOADED",
        version=attachment.version,
        template_id=attachment.template_id or "vault",
        paper_size=attachment.paper_size or "A4",
        sha256_hash=attachment.sha256_hash,
        vault_path=attachment.file_url,
        client_ip=request.client.host if request.client else None,
    )

    return Response(
        content=pdf_bytes,
        media_type=attachment.mime_type or "application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{attachment.file_name}"',
            "X-Document-SHA256": attachment.sha256_hash or "",
            "X-Document-Version": str(attachment.version),
            "X-API-Version": attachment.api_version,
            "X-Generated-By-Role": attachment.generated_by_role or "",
        },
    )


@vault_router.delete("/vault/{attachment_id}")
def delete_vault_attachment(
    attachment_id: UUID,
    request: Request,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> Dict[str, Any]:
    attachment = session.get(DocumentAttachment, attachment_id)
    if not attachment or attachment.tenant_id != principal.tenant_id:
        raise EntityNotFoundException("DocumentAttachment", str(attachment_id))

    policy = resolve_role_policy(session, principal.tenant_id, principal, attachment.field_key)
    assert_vault_action_allowed(policy, "delete")

    # Remove archived snapshot or canonical file safely within boundary
    target_ref = attachment.archive_path if (not attachment.is_latest and attachment.archive_path) else attachment.file_url
    try:
        resolved = UniversalDocumentVaultDispatcher.resolve_safe_existing_file(target_ref)
        if resolved.exists():
            resolved.unlink()
    except Exception:
        pass

    _log_print_event(
        session,
        principal,
        entity_type=attachment.entity_type,
        entity_id=attachment.entity_id,
        action="VAULT_DELETED",
        version=attachment.version,
        template_id=attachment.template_id or "vault",
        sha256_hash=attachment.sha256_hash,
        vault_path=attachment.file_url,
        client_ip=request.client.host if request.client else None,
    )

    session.delete(attachment)
    session.flush()
    return {"ok": True, "deleted_id": str(attachment_id)}


@vault_router.get("/audit-logs", response_model=List[PrintAuditLogResponse])
def list_print_audit_logs(
    entity_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> List[PrintAuditLogResponse]:
    policy = resolve_role_policy(session, principal.tenant_id, principal, entity_type or "*")
    assert_vault_action_allowed(policy, "view")

    stmt = select(DocumentPrintLog).where(DocumentPrintLog.tenant_id == principal.tenant_id)
    if entity_type and entity_type.strip().upper() != "ALL":
        stmt = stmt.where(DocumentPrintLog.entity_type == entity_type.strip().upper())

    stmt = stmt.order_by(DocumentPrintLog.created_at.desc()).limit(limit)
    rows = list(session.exec(stmt).all())
    return [
        PrintAuditLogResponse(
            id=r.id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            document_number=r.document_number,
            version=r.version,
            template_id=r.template_id,
            paper_size=r.paper_size,
            copy_type=r.copy_type,
            api_version=r.api_version,
            action=r.action,
            user_id=r.user_id,
            user_email=r.user_email,
            user_role=r.user_role,
            sha256_hash=r.sha256_hash,
            vault_path=r.vault_path,
            verification_token=r.verification_token,
            seal_applied=r.seal_applied,
            estamp_applied=r.estamp_applied,
            client_ip=r.client_ip,
            created_at=r.created_at,
        )
        for r in rows
    ]


__all__ = ["settings_print_router", "vault_router"]
