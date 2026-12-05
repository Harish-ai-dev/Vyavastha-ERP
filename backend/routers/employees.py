"""Tenant-scoped Employee / User Account Management endpoints."""
from datetime import datetime, timezone
import secrets
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from nomo.db import Session, select

from database import get_session
import models.user
from models.user import User, UserRole
import security

router = APIRouter(prefix="/employees", tags=["Employees"])


class EmployeeCreate(BaseModel):
    username: str
    password: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = "account"
    phone: Optional[str] = None
    department: Optional[str] = None


class StatusUpdate(BaseModel):
    is_active: bool


class PasswordReset(BaseModel):
    new_password: str


class SecondaryUsernameUpdate(BaseModel):
    secondary_username: str


class RoleUpdate(BaseModel):
    role: str


class RateLimitUpdate(BaseModel):
    rpm: Optional[int] = None


def _tenant_user_or_404(session: Session, current_user: User, employee_id: int) -> User:
    tenant_root = current_user.super_user_id or current_user.id
    user = session.get(User, employee_id)
    if not user or (user.super_user_id or user.id) != tenant_root:
        raise HTTPException(status_code=404, detail="Employee not found")
    return user


def _serialize_user(u: User) -> Dict:
    from nomo.layers.layer7_rate_limiter import nomo_rate_limiter
    return {
        "id": str(u.id),
        "emp_id": f"EMP-{u.id:04d}" if u.id else "EMP-0001",
        "full_name": u.username.replace(".", " ").title(),
        "username": u.username,
        "role": u.role.value if hasattr(u.role, "value") else str(u.role),
        "is_active": u.is_active,
        "has_active_session": bool(u.session_token),
        "rate_limit": nomo_rate_limiter.get_user_status(u.id),
        "created_at": u.created_at.isoformat() if u.created_at else datetime.now(timezone.utc).isoformat(),
    }


@router.get("/roles")
def list_rbac_roles(
    current_user: models.user.User = Depends(security.get_current_user),
):
    """Return canonical RBAC role hierarchy and Layer 4 endpoint permissions."""
    from nomo.layers.layer4_rbac import _PERMISSION_MATRIX
    return {
        "roles": [
            {"code": "super_user", "label": "Super User / Owner", "description": "Full tenant administration, backups, audit logs, users & billing"},
            {"code": "admin", "label": "Administrator", "description": "Team management, settings, approvals, and full commercial + finance operations"},
            {"code": "account", "label": "Accountant / Staff", "description": "Day-to-day invoicing, inventory, purchases, CRM, and ledger operations"},
        ],
        "permissions": {
            prefix: {method: sorted(roles) for method, roles in methods.items()}
            for prefix, methods in _PERMISSION_MATRIX.items()
        },
    }


@router.get("", response_model=List[dict])
@router.get("/", response_model=List[dict])
@router.get("/all", response_model=List[dict])
def list_employees(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    tenant_root = current_user.super_user_id or current_user.id
    users = session.exec(select(User).where(User.super_user_id == tenant_root)).all()
    return [_serialize_user(u) for u in users]


@router.post("", status_code=201)
@router.post("/", status_code=201)
def create_employee(
    data: EmployeeCreate,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    existing = session.exec(select(User).where(User.username == data.username)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    raw_pw = data.password or secrets.token_urlsafe(12)
    role_enum = UserRole.ACCOUNT
    if data.role == "admin":
        role_enum = UserRole.ADMIN
    elif data.role == "super_user":
        role_enum = UserRole.SUPER_USER

    user = User(
        username=data.username,
        password_hash=security.get_password_hash(raw_pw),
        role=role_enum,
        is_active=True,
        super_user_id=current_user.super_user_id or current_user.id,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return _serialize_user(user)


@router.patch("/me/password")
def change_own_password(
    data: PasswordReset,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    user = session.get(User, current_user.id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.session_token:
        security.revoke_session(user.session_token)
    user.password_hash = security.get_password_hash(data.new_password)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "message": "Password updated successfully. Please sign in again."}


@router.patch("/{employee_id}/status")
def update_employee_status(
    employee_id: int,
    data: StatusUpdate,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    user = _tenant_user_or_404(session, current_user, employee_id)
    if not data.is_active and user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own active session")
    user.is_active = data.is_active
    if not data.is_active:
        security.revoke_user_sessions(user.id)
        if user.session_token:
            security.revoke_session(user.session_token)
        user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "is_active": user.is_active}


@router.patch("/{employee_id}/activate")
def activate_employee(
    employee_id: int,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    user = _tenant_user_or_404(session, current_user, employee_id)
    user.is_active = True
    session.add(user)
    session.commit()
    return {"ok": True, "is_active": True}


@router.patch("/{employee_id}/deactivate")
def deactivate_employee(
    employee_id: int,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    user = _tenant_user_or_404(session, current_user, employee_id)
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own active session")
    user.is_active = False
    security.revoke_user_sessions(user.id)
    if user.session_token:
        security.revoke_session(user.session_token)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "is_active": False}


@router.patch("/{employee_id}/password")
@router.patch("/{employee_id}/reset-password")
def change_employee_password(
    employee_id: int,
    data: PasswordReset,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    user = _tenant_user_or_404(session, current_user, employee_id)
    security.revoke_user_sessions(user.id)
    if user.session_token:
        security.revoke_session(user.session_token)
    user.password_hash = security.get_password_hash(data.new_password)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "message": "Password updated and user sessions revoked"}


@router.post("/{employee_id}/reset-password")
def generate_employee_temp_password(
    employee_id: int,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    user = _tenant_user_or_404(session, current_user, employee_id)
    temp_pw = secrets.token_urlsafe(10)
    security.revoke_user_sessions(user.id)
    if user.session_token:
        security.revoke_session(user.session_token)
    user.password_hash = security.get_password_hash(temp_pw)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "temporary_password": temp_pw}


@router.patch("/{employee_id}/role")
def update_employee_role(
    employee_id: int,
    data: RoleUpdate,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    """Update a tenant user's RBAC role and invalidate active sessions so permissions refresh cleanly."""
    user = _tenant_user_or_404(session, current_user, employee_id)
    requested = (data.role or "").strip().lower()
    if user.id == current_user.id and user.role == UserRole.SUPER_USER and requested != "super_user":
        raise HTTPException(status_code=400, detail="Cannot demote your own Super User account")
    if requested in ("super_user", "owner") and current_user.role != UserRole.SUPER_USER:
        raise HTTPException(status_code=403, detail="Only a Super User can grant Super User role")

    role_map = {
        "super_user": UserRole.SUPER_USER,
        "owner": UserRole.SUPER_USER,
        "admin": UserRole.ADMIN,
        "account": UserRole.ACCOUNT,
        "accountant": UserRole.ACCOUNT,
        "staff": UserRole.ACCOUNT,
        "viewer": UserRole.ACCOUNT,
        "manager": UserRole.ADMIN,
    }
    if requested not in role_map:
        raise HTTPException(status_code=400, detail=f"Unsupported role '{data.role}'")

    user.role = role_map[requested]
    security.revoke_user_sessions(user.id)
    if user.session_token:
        security.revoke_session(user.session_token)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "role": user.role.value, "session_revoked": True}


@router.put("/{employee_id}/rate-limit")
def update_employee_rate_limit(
    employee_id: int,
    data: RateLimitUpdate,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    """Set or reset a per-user requests-per-minute (RPM) cap in Layer 7."""
    from nomo.layers.layer7_rate_limiter import nomo_rate_limiter

    user = _tenant_user_or_404(session, current_user, employee_id)
    updated = nomo_rate_limiter.set_user_limit(user.id, data.rpm)
    return {"ok": True, "user_id": user.id, "limit_rpm": updated, "status": nomo_rate_limiter.get_user_status(user.id)}


@router.post("/{employee_id}/revoke-session")
def revoke_employee_session(
    employee_id: int,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    """Force-revoke active sessions for a specific tenant employee."""
    user = _tenant_user_or_404(session, current_user, employee_id)
    security.revoke_user_sessions(user.id)
    if user.session_token:
        security.revoke_session(user.session_token)
    user.session_token = None
    session.add(user)
    session.commit()
    return {"ok": True, "revoked_user_id": user.id}


@router.patch("/{employee_id}/secondary-username")
def update_secondary_username(
    employee_id: int,
    data: SecondaryUsernameUpdate,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    user = _tenant_user_or_404(session, current_user, employee_id)
    clean = data.secondary_username.strip()
    if len(clean) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters")
    user.username = clean
    session.add(user)
    session.commit()
    return {"ok": True, "username": user.username}
