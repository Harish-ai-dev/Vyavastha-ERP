"""
Role-Based Access Control (RBAC) for Printing, Sealing, e-Stamping, Vault Storage, and Settings.
Enforced strictly at FastAPI dependency/service level (never UI-only).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, List, Optional
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.exceptions import PermissionDeniedException
from core.security import Principal, normalize_role_str
from modules.documents.models import RolePrintPolicy


CANONICAL_ROLES = [
    "owner",
    "super_user",
    "admin",
    "manager",
    "account",
    "staff",
    "viewer",
    "guest",
]

ROLE_ALIAS_MAP = {
    "accountant": "account",
    "superuser": "super_user",
    "administrator": "admin",
    "root": "super_user",
}


def canonical_policy_role(raw_role: Optional[str]) -> str:
    norm = normalize_role_str(raw_role, default="viewer")
    return ROLE_ALIAS_MAP.get(norm, norm)


@dataclass(frozen=True)
class EffectivePrintPolicy:
    role_name: str
    field_key: str
    can_print: bool
    can_print_draft: bool
    can_apply_seal: bool
    can_apply_estamp: bool
    can_attach_qr: bool
    can_view_vault: bool
    can_download_vault: bool
    can_delete_vault: bool
    can_manage_templates: bool
    allowed_templates: List[str]

    def is_template_allowed(self, template_id: str) -> bool:
        if "*" in self.allowed_templates:
            return True
        return template_id in self.allowed_templates


DEFAULT_ROLE_POLICIES: Dict[str, Dict[str, object]] = {
    "owner": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": True,
        "can_apply_estamp": True,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": True,
        "can_manage_templates": True,
        "allowed_templates": ["*"],
    },
    "super_user": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": True,
        "can_apply_estamp": True,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": True,
        "can_manage_templates": True,
        "allowed_templates": ["*"],
    },
    "admin": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": True,
        "can_apply_estamp": True,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": True,
        "can_manage_templates": True,
        "allowed_templates": ["*"],
    },
    "manager": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": True,
        "can_apply_estamp": False,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": False,
        "can_manage_templates": False,
        "allowed_templates": ["*"],
    },
    "account": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": True,
        "can_apply_estamp": True,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": False,
        "can_manage_templates": False,
        "allowed_templates": ["*"],
    },
    "staff": {
        "can_print": True,
        "can_print_draft": True,
        "can_apply_seal": False,
        "can_apply_estamp": False,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": False,
        "can_manage_templates": False,
        "allowed_templates": ["*"],
    },
    "viewer": {
        "can_print": True,
        "can_print_draft": False,
        "can_apply_seal": False,
        "can_apply_estamp": False,
        "can_attach_qr": True,
        "can_view_vault": True,
        "can_download_vault": True,
        "can_delete_vault": False,
        "can_manage_templates": False,
        "allowed_templates": ["*"],
    },
    "guest": {
        "can_print": False,
        "can_print_draft": False,
        "can_apply_seal": False,
        "can_apply_estamp": False,
        "can_attach_qr": False,
        "can_view_vault": False,
        "can_download_vault": False,
        "can_delete_vault": False,
        "can_manage_templates": False,
        "allowed_templates": [],
    },
}


def _parse_templates_json(raw: Optional[str]) -> List[str]:
    if not raw:
        return ["*"]
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except Exception:
        pass
    return ["*"]


def ensure_default_role_policies(session: Session, tenant_id: UUID) -> List[RolePrintPolicy]:
    """Idempotently ensures global ('*') role policies exist for the tenant."""
    existing_stmt = select(RolePrintPolicy).where(
        RolePrintPolicy.tenant_id == tenant_id,
        RolePrintPolicy.field_key == "*",
    )
    existing = list(session.exec(existing_stmt).all())
    by_role = {row.role_name: row for row in existing}
    created_any = False

    for role_name in CANONICAL_ROLES:
        if role_name not in by_role:
            defaults = DEFAULT_ROLE_POLICIES[role_name]
            row = RolePrintPolicy(
                id=uuid4(),
                tenant_id=tenant_id,
                role_name=role_name,
                field_key="*",
                can_print=bool(defaults["can_print"]),
                can_print_draft=bool(defaults["can_print_draft"]),
                can_apply_seal=bool(defaults["can_apply_seal"]),
                can_apply_estamp=bool(defaults["can_apply_estamp"]),
                can_attach_qr=bool(defaults["can_attach_qr"]),
                can_view_vault=bool(defaults["can_view_vault"]),
                can_download_vault=bool(defaults["can_download_vault"]),
                can_delete_vault=bool(defaults["can_delete_vault"]),
                can_manage_templates=bool(defaults["can_manage_templates"]),
                allowed_templates_json=json.dumps(defaults["allowed_templates"]),
            )
            session.add(row)
            by_role[role_name] = row
            created_any = True

    if created_any:
        session.flush()

    return [by_role[r] for r in CANONICAL_ROLES if r in by_role]


def resolve_role_policy(
    session: Session,
    tenant_id: UUID,
    principal: Principal,
    field_key: str = "*",
) -> EffectivePrintPolicy:
    """Resolves effective RolePrintPolicy for (tenant, role, field_key) with safe defaults."""
    role = canonical_policy_role(principal.role)
    normalized_field = (field_key or "*").strip().upper()

    stmt = select(RolePrintPolicy).where(
        RolePrintPolicy.tenant_id == tenant_id,
        RolePrintPolicy.role_name == role,
    )
    rows = list(session.exec(stmt).all())
    specific = next((r for r in rows if (r.field_key or "").upper() == normalized_field), None)
    wildcard = next((r for r in rows if (r.field_key or "") == "*"), None)
    chosen = specific or wildcard

    is_privileged = role in ("owner", "super_user", "admin")
    if chosen:
        return EffectivePrintPolicy(
            role_name=role,
            field_key=normalized_field,
            can_print=True if is_privileged else bool(chosen.can_print),
            can_print_draft=True if is_privileged else bool(chosen.can_print_draft),
            can_apply_seal=True if is_privileged else bool(chosen.can_apply_seal),
            can_apply_estamp=True if is_privileged else bool(chosen.can_apply_estamp),
            can_attach_qr=True if is_privileged else bool(chosen.can_attach_qr),
            can_view_vault=True if is_privileged else bool(chosen.can_view_vault),
            can_download_vault=True if is_privileged else bool(chosen.can_download_vault),
            can_delete_vault=True if is_privileged else bool(chosen.can_delete_vault),
            can_manage_templates=True if is_privileged else bool(chosen.can_manage_templates),
            allowed_templates=["*"] if is_privileged else _parse_templates_json(chosen.allowed_templates_json),
        )

    defaults = DEFAULT_ROLE_POLICIES.get(role, DEFAULT_ROLE_POLICIES["viewer"])
    return EffectivePrintPolicy(
        role_name=role,
        field_key=normalized_field,
        can_print=bool(defaults["can_print"]),
        can_print_draft=bool(defaults["can_print_draft"]),
        can_apply_seal=bool(defaults["can_apply_seal"]),
        can_apply_estamp=bool(defaults["can_apply_estamp"]),
        can_attach_qr=bool(defaults["can_attach_qr"]),
        can_view_vault=bool(defaults["can_view_vault"]),
        can_download_vault=bool(defaults["can_download_vault"]),
        can_delete_vault=bool(defaults["can_delete_vault"]),
        can_manage_templates=bool(defaults["can_manage_templates"]),
        allowed_templates=list(defaults["allowed_templates"]),  # type: ignore[arg-type]
    )


def assert_can_manage_print_settings(session: Session, principal: Principal) -> EffectivePrintPolicy:
    """Requires owner / super_user / admin OR delegated `can_manage_templates` permission."""
    policy = resolve_role_policy(session, principal.tenant_id, principal, "*")
    if not policy.can_manage_templates:
        raise PermissionDeniedException(required_permission="settings:print_templates:manage")
    return policy


def assert_print_request_allowed(
    policy: EffectivePrintPolicy,
    *,
    document_status: Optional[str] = None,
    template_id: Optional[str] = None,
    requested_seal: bool = False,
    requested_estamp: bool = False,
) -> None:
    """Strictly validates that caller role is allowed to print with the requested options."""
    if not policy.can_print:
        raise PermissionDeniedException(required_permission=f"print:{policy.field_key.lower()}")

    st = str(document_status or "").strip().upper()
    if st == "DRAFT" and not policy.can_print_draft:
        raise PermissionDeniedException(required_permission=f"print_draft:{policy.field_key.lower()}")

    if template_id and not policy.is_template_allowed(template_id):
        raise PermissionDeniedException(required_permission=f"template:{template_id}")

    if requested_seal and not policy.can_apply_seal:
        raise PermissionDeniedException(required_permission="print:apply_official_seal")

    if requested_estamp and not policy.can_apply_estamp:
        raise PermissionDeniedException(required_permission="print:apply_estamp")


def assert_vault_action_allowed(policy: EffectivePrintPolicy, action: str) -> None:
    if action == "view" and not policy.can_view_vault:
        raise PermissionDeniedException(required_permission="vault:view")
    if action == "download" and not policy.can_download_vault:
        raise PermissionDeniedException(required_permission="vault:download")
    if action == "delete" and not policy.can_delete_vault:
        raise PermissionDeniedException(required_permission="vault:delete")


def upsert_role_print_policy(
    session: Session,
    tenant_id: UUID,
    actor: Principal,
    role_name: str,
    field_key: str,
    updates: Dict[str, object],
) -> RolePrintPolicy:
    norm_role = canonical_policy_role(role_name)
    if norm_role not in CANONICAL_ROLES:
        raise ValueError(f"Unsupported role '{role_name}'")

    norm_field = (field_key or "*").strip().upper()
    stmt = select(RolePrintPolicy).where(
        RolePrintPolicy.tenant_id == tenant_id,
        RolePrintPolicy.role_name == norm_role,
        RolePrintPolicy.field_key == norm_field,
    )
    row = session.exec(stmt).first()
    defaults = DEFAULT_ROLE_POLICIES.get(norm_role, DEFAULT_ROLE_POLICIES["staff"])
    if not row:
        row = RolePrintPolicy(
            id=uuid4(),
            tenant_id=tenant_id,
            role_name=norm_role,
            field_key=norm_field,
            can_print=bool(defaults["can_print"]),
            can_print_draft=bool(defaults["can_print_draft"]),
            can_apply_seal=bool(defaults["can_apply_seal"]),
            can_apply_estamp=bool(defaults["can_apply_estamp"]),
            can_attach_qr=bool(defaults["can_attach_qr"]),
            can_view_vault=bool(defaults["can_view_vault"]),
            can_download_vault=bool(defaults["can_download_vault"]),
            can_delete_vault=bool(defaults["can_delete_vault"]),
            can_manage_templates=bool(defaults["can_manage_templates"]),
            allowed_templates_json=json.dumps(defaults["allowed_templates"]),
        )

    bool_fields = (
        "can_print",
        "can_print_draft",
        "can_apply_seal",
        "can_apply_estamp",
        "can_attach_qr",
        "can_view_vault",
        "can_download_vault",
        "can_delete_vault",
        "can_manage_templates",
    )
    for bf in bool_fields:
        if bf in updates and updates[bf] is not None:
            # Never strip owner/super_user/admin of template management so admins cannot lock themselves out
            if norm_role in ("owner", "super_user", "admin") and bf in ("can_manage_templates", "can_print"):
                setattr(row, bf, True)
            else:
                setattr(row, bf, bool(updates[bf]))

    if "allowed_templates" in updates and isinstance(updates["allowed_templates"], list):
        row.allowed_templates_json = json.dumps([str(x).strip() for x in updates["allowed_templates"] if str(x).strip()] or ["*"])

    row.updated_by_user_id = actor.user_id
    row.updated_by_role = canonical_policy_role(actor.role)
    row.updated_at = datetime.now(timezone.utc)
    session.add(row)
    session.flush()
    return row


__all__ = [
    "CANONICAL_ROLES",
    "DEFAULT_ROLE_POLICIES",
    "EffectivePrintPolicy",
    "canonical_policy_role",
    "ensure_default_role_policies",
    "resolve_role_policy",
    "assert_can_manage_print_settings",
    "assert_print_request_allowed",
    "assert_vault_action_allowed",
    "upsert_role_print_policy",
]
