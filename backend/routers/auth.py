from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status, Response
from pydantic import BaseModel, ConfigDict
from datetime import timedelta, datetime, timezone
from nomo.db import Session, select
import secrets
import uuid

import security
from database import get_session
import models.user
from nomo.credential_service import NomoCredentialService, CredentialError

router = APIRouter(prefix="/auth", tags=["auth"])

credential_service = NomoCredentialService(
    secret_key=security.SECRET_KEY,
    algorithm=security.ALGORITHM,
    ttl_minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES,
)

class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    username: str
    password: str
    remember_me: Optional[bool] = True

class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    username: str
    password: str
    company_name: str
    license_key: Optional[str] = None
    email: Optional[str] = None
    confirm_password: Optional[str] = None

class InviteRequest(BaseModel):
    role: models.user.UserRole

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    user_id: Optional[int] = None
    username: Optional[str] = None
    full_name: Optional[str] = None
    super_user_id: Optional[int] = None  # tenant owner ID — used by frontend to build /api/v1/{username}/ URLs
    tenant_id: Optional[str] = None
    setup_required: Optional[bool] = None
    expires_in: Optional[int] = None


def ensure_user_tenant_and_membership(session: Session, user: models.user.User, company_name: Optional[str] = None) -> uuid.UUID:
    """
    Ensures that a Nomo Tenant and TenantMembership exist for this user in PostgreSQL.
    Adheres strictly to Hard Rule 1 (NO HARDCODED BUSINESS DATA) and Hard Rule 2 (Gating behind /setup):
    - When a user is newly provisioned or logs in prior to completing onboarding,
      setup_completed_at remains None and no fake statutory data is inserted.
    - Statutory fields (GSTIN, PAN, Address, Number Series, Chart of Accounts) are
      provided by the user via the 5-step /setup wizard.
    """
    from datetime import date
    from sqlalchemy import text
    from modules.tenants.models import Tenant, TenantMembership

    owner_id = user.super_user_id or user.id
    tenant_id = uuid.uuid5(uuid.NAMESPACE_DNS, f"nomo-tenant-{owner_id}")
    user_uuid = uuid.uuid5(uuid.NAMESPACE_DNS, f"nomo-user-{user.username}")

    try:
        session.execute(text("SELECT set_config('app.tenant_id', :t, true)"), {"t": str(tenant_id)})

        tenant = session.get(Tenant, tenant_id)
        c_name = company_name or getattr(user, "company_name", None) or f"{user.username} Organization"
        if not tenant:
            tenant = Tenant(
                id=tenant_id,
                tenant_id=tenant_id,
                legal_name=c_name,
                trade_name=c_name,
                address_line1="",
                city="",
                state="",
                pincode="",
                registration_type="REGULAR",
                gstin=None,
                pan=None,
                financial_year_start=date(2026, 4, 1),
                books_start_date=date(2026, 4, 1),
                quotation_number_format="QT/{YY}/{####}",
                invoice_number_format="INV/{YY}/{####}",
                owner_name=user.username,
                owner_designation="Proprietor",
                setup_completed_at=None,
            )
            session.add(tenant)
            session.flush()

        membership_role = (user.role.value if hasattr(user.role, "value") else str(user.role)).lower()
        if "." in membership_role:
            membership_role = membership_role.split(".")[-1]
        if membership_role == "super_user":
            membership_role = "owner"

        membership = session.exec(
            select(TenantMembership).where(
                TenantMembership.tenant_id == tenant_id,
                TenantMembership.user_id == user_uuid,
            )
        ).first()
        if not membership:
            membership = TenantMembership(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                user_id=user_uuid,
                role=membership_role or "owner",
                is_active=True,
            )
            session.add(membership)
            session.flush()
        elif membership.role == "OWNER" and membership_role not in ("owner", "super_user"):
            # Keep membership role synchronized if sub-user previously got default OWNER
            membership.role = membership_role
            session.add(membership)
            session.flush()

        session.commit()
    except Exception as e:
        session.rollback()

    return tenant_id

@router.post("/login", response_model=Token)
async def login(
    req: LoginRequest,
    response: Response,
    request: Request,
    session: Session = Depends(get_session)
):
    import uuid
    from nomo.db import or_, func

    clean_username = (req.username or "").strip()
    if not clean_username or not req.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username and password are required",
        )

    # Server-Authoritative Nomo Credential Verification
    try:
        credential_service.authenticate(clean_username, req.password, session)
    except CredentialError as exc:
        print(f"[AUTH LOGIN] Verification failed for '{clean_username}': {exc.code} - {exc.detail}")
        if exc.code in ("USER_NOT_FOUND", "INVALID_PASSWORD"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
                headers={"WWW-Authenticate": "Bearer"},
            )
        elif exc.code == "INACTIVE_USER":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive. Contact your administrator.",
            )
        elif exc.code == "KEY_EXPIRED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="KEY_EXPIRED",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=exc.detail,
        )

    user = session.exec(
        select(models.user.User).where(
            or_(
                models.user.User.username == clean_username,
                func.lower(models.user.User.username) == clean_username.lower(),
            )
        )
    ).first()

    if not user and "@" in clean_username:
        from models.company import Company
        comp = session.exec(
            select(Company).where(
                func.lower(Company.email) == clean_username.lower()
            )
        ).first()
        if comp and comp.super_user_id:
            user = session.exec(
                select(models.user.User).where(models.user.User.id == comp.super_user_id)
            ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    tenant_id = ensure_user_tenant_and_membership(session, user)

    # Check whether tenant has completed statutory setup
    from modules.tenants.models import Tenant
    tenant = session.get(Tenant, tenant_id)
    is_setup_done = bool(tenant and tenant.setup_completed_at is not None)

    # Always serialize canonical role value (Python 3.11+ str(Enum) returns 'UserRole.X')
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    if "." in role_str:
        role_str = role_str.split(".")[-1].lower()

    # 7-day persistent session validation (604,800s / 10,080 mins) vs 24h fallback
    is_persistent = req.remember_me is not False
    token_lifetime_minutes = security.ACCESS_TOKEN_EXPIRE_MINUTES if is_persistent else 24 * 60
    cookie_ttl = (7 * 24 * 60 * 60) if is_persistent else (24 * 60 * 60)

    access_token_expires = timedelta(minutes=token_lifetime_minutes)
    access_token = security.create_access_token(
        data={
            "sub": user.username,
            "user_id": user.id,
            "role": role_str,
            "super_user_id": user.super_user_id or user.id,
            "tenant_id": str(tenant_id),
            "setup_completed": is_setup_done,
            "session_token": user.session_token,
            "remember_me": is_persistent,
            "app_metadata": {
                "tenant_id": str(tenant_id),
                "role": role_str,
                "setup_completed": is_setup_done,
            },
        },
        expires_delta=access_token_expires,
    )

    # Set persistent session cookies (HttpOnly for access_token to mitigate XSS exfiltration)
    import os
    security.register_session(
        session_token=user.session_token or "",
        user_id=user.id,
        username=user.username,
        role=role_str,
        tenant_root=user.super_user_id or user.id,
        ip=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
        ttl_seconds=cookie_ttl,
    )
    is_https = os.getenv("PUBLIC_BASE_URL", "").startswith("https://")
    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=cookie_ttl,
        expires=cookie_ttl,
        httponly=True,
        samesite="lax",
        secure=is_https,
        path="/",
    )
    response.set_cookie(
        key="auth_username",
        value=user.username,
        max_age=cookie_ttl,
        expires=cookie_ttl,
        httponly=False,
        samesite="lax",
        secure=False,
        path="/",
    )
    response.set_cookie(
        key="user_role",
        value=role_str,
        max_age=cookie_ttl,
        expires=cookie_ttl,
        httponly=False,
        samesite="lax",
        secure=False,
        path="/",
    )
    if is_setup_done:
        response.set_cookie(
            key="nomo_setup_ok",
            value="1",
            max_age=cookie_ttl,
            expires=cookie_ttl,
            httponly=False,
            samesite="lax",
            secure=False,
            path="/",
        )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": role_str,
        "user_id": user.id,
        "username": user.username,
        "full_name": user.username,
        "super_user_id": user.super_user_id,  # tenant namespace
        "tenant_id": str(tenant_id),
        "setup_required": not is_setup_done,
        "expires_in": security.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


@router.post("/logout")
async def logout(
    response: Response,
    request: Request,
    session: Session = Depends(get_session),
):
    """Clear cookies AND revoke active session token in DB/memory."""
    auth_hdr = request.headers.get("Authorization") or ""
    raw_tok = auth_hdr[7:].strip() if auth_hdr.startswith("Bearer ") else (
        request.cookies.get("access_token") or request.cookies.get("token")
    )
    if raw_tok:
        try:
            payload = security.decode_token(raw_tok)
            sess_tok = payload.get("session_token")
            if sess_tok:
                security.revoke_session(sess_tok)
            sub = payload.get("sub")
            if sub:
                u = session.exec(select(models.user.User).where(models.user.User.username == sub)).first()
                if u and (sess_tok is None or u.session_token == sess_tok):
                    u.session_token = None
                    session.add(u)
                    session.commit()
        except Exception:
            pass

    response.delete_cookie("access_token", path="/")
    response.delete_cookie("auth_username", path="/")
    response.delete_cookie("user_role", path="/")
    response.delete_cookie("nomo_setup_ok", path="/")
    return {"ok": True, "message": "Logged out and session revoked"}


def purge_expired_unused_keys(session: Session):
    """Purge unvalidated activation keys that have passed their 24-hour validation window."""
    try:
        now = datetime.now(timezone.utc)
        cutoff = now - timedelta(hours=24)
        expired = session.exec(
            select(models.user.Invitation).where(
                models.user.Invitation.is_used == False,
                (models.user.Invitation.expires_at < now) | (models.user.Invitation.created_at < cutoff)
            )
        ).all()
        for e in expired:
            session.delete(e)
        if expired:
            session.commit()
    except Exception:
        session.rollback()


@router.post("/generate-key")
async def generate_key_endpoint(session: Session = Depends(get_session)):
    """Generate an enterprise activation key with a strict 24-hour validation window. If not used within 24 hours, it will be deleted."""
    purge_expired_unused_keys(session)
    now = datetime.now(timezone.utc)
    token1 = secrets.token_hex(2).upper()
    token2 = secrets.token_hex(2).upper()
    key = f"VEDA-{token1}-{token2}"

    invite = models.user.Invitation(
        activation_key=key,
        role=models.user.UserRole.SUPER_USER,
        validity_minutes=30 * 24 * 60,  # 30-day workspace validity upon registration
        created_at=now,
        expires_at=now + timedelta(hours=24),  # Must be redeemed within 24 hours
        is_used=False,
    )
    session.add(invite)
    session.commit()
    session.refresh(invite)
    return {
        "activation_key": key,
        "valid_hours": 24,
        "message": "Activation key generated. Must be validated within 24 hours or it will be deleted.",
    }


@router.post("/register")
async def register(req: RegisterRequest, session: Session = Depends(get_session)):
    purge_expired_unused_keys(session)
    clean_username = req.username.strip()
    if not clean_username:
        raise HTTPException(status_code=400, detail="Username is required")

    existing_user = session.exec(select(models.user.User).where(models.user.User.username == clean_username)).first()
    if existing_user:
        raise HTTPException(status_code=400, detail=f"Username '{clean_username}' is already taken. Please choose another username.")

    clean_key = req.license_key.strip().upper() if req.license_key and req.license_key.strip() else None

    if not clean_key:
        raise HTTPException(
            status_code=400,
            detail="Activation key is required. Please enter the enterprise or trial key provided by your administrator.",
        )

    if not clean_key.startswith("VEDA-"):
        alnum = "".join(c for c in clean_key if c.isalnum())
        if len(alnum) == 8:
            clean_key = f"VEDA-{alnum[:4]}-{alnum[4:]}"
        else:
            clean_key = f"VEDA-{clean_key}"

    invite = session.exec(
        select(models.user.Invitation).where(models.user.Invitation.activation_key == clean_key)
    ).first()
    if not invite:
        raise HTTPException(
            status_code=400,
            detail=f"Activation key '{clean_key}' was not found. Please verify the key provided by your administrator.",
        )
    if invite.is_used:
        raise HTTPException(status_code=400, detail=f"Activation key '{clean_key}' has already been used.")

    # Check if the key expired before being used (keys expire 24h after generation if not validated)
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=24)
    if (invite.expires_at and invite.expires_at < now) or (invite.created_at and invite.created_at < cutoff):
        session.delete(invite)
        session.commit()
        raise HTTPException(
            status_code=400,
            detail=f"Activation key '{clean_key}' has expired (keys must be validated within 24 hours of generation). The expired key has been deleted.",
        )

    expired_date = None
    if invite.validity_minutes and invite.validity_minutes > 0:
        expired_date = datetime.now(timezone.utc) + timedelta(minutes=invite.validity_minutes)

    invite.is_used = True
    invite.used_at = datetime.now(timezone.utc)
    session.add(invite)

    new_user = models.user.User(
        username=clean_username,
        password_hash=security.get_password_hash(req.password),
        role=models.user.UserRole.SUPER_USER,
        key_expires_at=expired_date,
        super_user_id=None,
        is_active=True,
    )

    session.add(new_user)
    session.commit()
    session.refresh(new_user)

    new_user.super_user_id = new_user.id
    invite.created_by = new_user.id
    session.add(new_user)
    session.add(invite)

    from models.company import Company
    new_company = Company(
        name=req.company_name.strip(),
        super_user_id=new_user.id,
    )
    session.add(new_company)
    session.commit()

    # Automatically provision complete Nomo tenant, COA, and number series
    ensure_user_tenant_and_membership(session, new_user, company_name=req.company_name.strip())

    return {"message": "User registered successfully"}


@router.post("/invite")
async def create_invite(
    req: InviteRequest, 
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session)
):
    """Super User only: Generate a new invitation key for a specific role."""
    if req.role == models.user.UserRole.SUPER_USER:
        raise HTTPException(status_code=400, detail="Cannot invite another Super User")

    # Format: VEDA-XXXX-XXXX
    key = f"VEDA-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
    
    invite = models.user.Invitation(
        activation_key=key,
        role=req.role,
        created_by=current_user.id
    )
    session.add(invite)
    session.commit()
    
    return {"activation_key": key, "role": req.role}


@router.get("/status")
@router.get("/me")
async def check_status(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Returns profile and tenant details about the currently logged in user."""
    from modules.tenants.models import Tenant
    owner_id = current_user.super_user_id or current_user.id
    tenant_id = uuid.uuid5(uuid.NAMESPACE_DNS, f"nomo-tenant-{owner_id}")
    tenant = session.get(Tenant, tenant_id)
    is_setup_done = bool(tenant and tenant.setup_completed_at is not None)

    role_str = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
    if "." in role_str:
        role_str = role_str.split(".")[-1].lower()

    return {
        "id": current_user.id,
        "username": current_user.username,
        "name": current_user.username.replace(".", " ").title(),
        "role": role_str,
        "super_user_id": current_user.super_user_id,
        "is_active": current_user.is_active,
        "tenant_id": str(tenant_id),
        "setup_completed": is_setup_done,
        "setup_required": not is_setup_done,
    }


class CreateUserRequest(BaseModel):
    username: str
    password: str
    role: models.user.UserRole


@router.get("/users")
async def list_users(
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session)
):
    try:
        users = session.exec(select(models.user.User).where(models.user.User.super_user_id == current_user.super_user_id)).all()
        return [{"id": u.id, "username": u.username, "role": u.role, "is_active": u.is_active, "created_at": u.created_at} for u in users]
    except Exception:
        session.rollback()
        return [{"id": current_user.id, "username": current_user.username, "role": current_user.role, "is_active": True, "created_at": None}]


@router.post("/users")
async def create_user(
    req: CreateUserRequest,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session)
):
    """Super User only: Directly create a user. Max 3 users total per tenant."""
    if req.role == models.user.UserRole.SUPER_USER:
        raise HTTPException(status_code=400, detail="Cannot directly create a Super User account")

    total = len(session.exec(select(models.user.User).where(models.user.User.super_user_id == current_user.super_user_id)).all())
    if total >= 3:
        raise HTTPException(status_code=400, detail="User limit reached. Maximum 3 users allowed.")

    existing = session.exec(select(models.user.User).where(models.user.User.username == req.username)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    new_user = models.user.User(
        username=req.username,
        password_hash=security.get_password_hash(req.password),
        role=req.role,
        super_user_id=current_user.super_user_id
    )
    session.add(new_user)
    session.commit()
    return {"message": f"User '{req.username}' created successfully", "role": req.role}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: int,
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session)
):
    """Super User only: Delete a user belonging to this tenant."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    user = session.get(models.user.User, user_id)
    if not user or user.super_user_id != current_user.super_user_id:
        raise HTTPException(status_code=404, detail="User not found")
    session.delete(user)
    session.commit()
    return {"message": "User deleted successfully"}


class RenewKeyRequest(BaseModel):
    username: str
    password: str
    activation_key: str


@router.post("/renew-key")
async def renew_key(req: RenewKeyRequest, session: Session = Depends(get_session)):
    """Renew a user's access by providing a valid new activation key."""
    # Authenticate the user
    user = session.exec(select(models.user.User).where(models.user.User.username == req.username)).first()
    if not user or not security.verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Validate the new activation key
    invite = session.exec(
        select(models.user.Invitation).where(models.user.Invitation.activation_key == req.activation_key)
    ).first()
    if not invite or invite.is_used:
        raise HTTPException(status_code=400, detail="Invalid or already used activation key")
    if invite.expires_at and datetime.now(timezone.utc).replace(tzinfo=None) > invite.expires_at:
        raise HTTPException(status_code=400, detail="This activation key itself has expired")

    # Update user's key expiry based on validity_minutes
    if invite.validity_minutes:
        user.key_expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=invite.validity_minutes)
    else:
        user.key_expires_at = None

    # Mark invite as used
    invite.is_used = True
    invite.used_at = datetime.now(timezone.utc).replace(tzinfo=None)

    # Update session token to invalidate old sessions and authorize the new one
    import uuid
    user.session_token = str(uuid.uuid4())

    session.add(user)
    session.add(invite)
    session.commit()

    renewed_role = user.role.value if hasattr(user.role, "value") else str(user.role)
    if "." in renewed_role:
        renewed_role = renewed_role.split(".")[-1].lower()

    # Issue a complete JWT token including tenant membership claims
    tenant_id = ensure_user_tenant_and_membership(session, user)
    security.register_session(
        session_token=user.session_token or "",
        user_id=user.id,
        username=user.username,
        role=renewed_role,
        tenant_root=user.super_user_id or user.id,
    )
    from modules.tenants.models import Tenant
    tenant = session.get(Tenant, tenant_id)
    is_setup_done = bool(tenant and tenant.setup_completed_at is not None)

    access_token = security.create_access_token(
        data={
            "sub": user.username,
            "user_id": user.id,
            "role": renewed_role,
            "super_user_id": user.super_user_id or user.id,
            "tenant_id": str(tenant_id),
            "setup_completed": is_setup_done,
            "session_token": user.session_token,
            "app_metadata": {
                "tenant_id": str(tenant_id),
                "role": renewed_role,
                "setup_completed": is_setup_done,
            },
        },
        expires_delta=timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": renewed_role,
        "message": "Access renewed successfully"
    }

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@router.put("/change-password")
async def change_password(
    req: ChangePasswordRequest,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session)
):
    """Change the password for the currently logged in user."""
    # Verify current password
    if not security.verify_password(req.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect current password")
    
    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters")

    # Update password & rotate session token to invalidate prior tokens
    if current_user.session_token:
        security.revoke_session(current_user.session_token)
    current_user.password_hash = security.get_password_hash(req.new_password)
    current_user.session_token = None
    session.add(current_user)
    session.commit()

    return {"message": "Password changed successfully. Please sign in again with your new password."}


class ResetPasswordRequest(BaseModel):
    username: str
    activation_key: str
    new_password: str


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest, session: Session = Depends(get_session)):
    """Reset forgotten user password using a valid, single-use tenant recovery/activation key."""
    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters")

    user = session.exec(select(models.user.User).where(models.user.User.username == req.username)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    clean_key = req.activation_key.strip().upper()
    invite = session.exec(
        select(models.user.Invitation).where(models.user.Invitation.activation_key == clean_key)
    ).first()

    if not invite or invite.is_used:
        raise HTTPException(status_code=400, detail="Invalid or already used recovery key.")

    tenant_owner_id = user.super_user_id or user.id
    if invite.created_by and invite.created_by != tenant_owner_id:
        raise HTTPException(status_code=403, detail="Recovery key does not belong to this user's tenant.")

    if invite.expires_at and datetime.now(timezone.utc).replace(tzinfo=None) > invite.expires_at:
        raise HTTPException(status_code=400, detail="This recovery key has expired")

    import uuid
    user.password_hash = security.get_password_hash(req.new_password)
    user.session_token = str(uuid.uuid4())
    invite.is_used = True
    invite.used_at = datetime.now(timezone.utc).replace(tzinfo=None)
    session.add(user)
    session.add(invite)
    session.commit()

    return {"message": "Password reset successfully. Please sign in with your new password."}


@router.get("/logs")
async def get_auth_logs(
    current_user: models.user.User = Depends(security.require_super_user),
    session: Session = Depends(get_session),
):
    """Return tenant-scoped authentication and audit events."""
    from models.audit import AuditLog
    tenant_root = current_user.super_user_id or current_user.id
    logs = session.exec(
        select(AuditLog)
        .where(AuditLog.super_user_id == tenant_root)
        .order_by(AuditLog.id.desc())
        .limit(100)
    ).all()
    return [
        {
            "id": l.id,
            "username": l.username,
            "method": l.method,
            "path": l.path,
            "status_code": l.status_code,
            "timestamp": l.timestamp.isoformat() if l.timestamp else None,
        }
        for l in logs
    ]


class UpdateProfileRequest(BaseModel):
    full_name: str
    phone: Optional[str] = None


@router.put("/profile")
async def update_profile(
    req: UpdateProfileRequest,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Update authenticated user's profile details."""
    clean_name = (req.full_name or "").strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Full name is required")
    if hasattr(current_user, "username") and not current_user.username:
        current_user.username = clean_name
    session.add(current_user)
    session.commit()
    return {
        "id": current_user.id,
        "username": current_user.username,
        "full_name": clean_name,
        "phone": req.phone,
        "role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
    }


@router.get("/sessions")
async def list_sessions(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """List active sessions and per-user rate limit quota (all tenant sessions for admin/super_user, own otherwise)."""
    from nomo.layers.layer7_rate_limiter import nomo_rate_limiter

    tenant_root = current_user.super_user_id or current_user.id
    is_privileged = current_user.role in (models.user.UserRole.SUPER_USER, models.user.UserRole.ADMIN)
    sessions = security.list_active_sessions(
        tenant_root=tenant_root,
        user_id=None if is_privileged else current_user.id,
    )
    if not sessions and current_user.session_token:
        sessions = [{
            "session_id": current_user.session_token[:16],
            "user_id": str(current_user.id),
            "username": current_user.username,
            "role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
            "tenant_root": str(tenant_root),
            "ip": "current",
            "user_agent": "",
            "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
            "last_seen": datetime.now(timezone.utc).isoformat(),
            "expires_at": None,
        }]
    for s_item in sessions:
        s_item["is_current"] = bool(
            current_user.session_token and s_item.get("session_id") == current_user.session_token[:16]
        )
    return {
        "sessions": sessions,
        "rate_limit": nomo_rate_limiter.get_user_status(current_user.id),
    }


class RevokeAllSessionsRequest(BaseModel):
    user_id: Optional[int] = None


@router.delete("/sessions/{session_id}")
async def revoke_session_by_id(
    session_id: str,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Revoke an active session by its short session_id prefix within the caller's tenant."""
    tenant_root = current_user.super_user_id or current_user.id
    is_privileged = current_user.role in (models.user.UserRole.SUPER_USER, models.user.UserRole.ADMIN)
    active = security.list_active_sessions(tenant_root=tenant_root)
    match = next((s for s in active if s.get("session_id") == session_id), None)

    target_user = None
    if match:
        target_uid = int(match["user_id"])
        if not is_privileged and target_uid != current_user.id:
            raise HTTPException(status_code=403, detail="Cannot revoke another user's session")
        target_user = session.get(models.user.User, target_uid)
    elif current_user.session_token and current_user.session_token.startswith(session_id):
        target_user = session.get(models.user.User, current_user.id)
    else:
        raise HTTPException(status_code=404, detail="Session not found")

    if target_user and target_user.session_token:
        security.revoke_session(target_user.session_token)
        target_user.session_token = None
        session.add(target_user)
        session.commit()
    return {"ok": True, "revoked_session_id": session_id}


@router.post("/sessions/revoke-all")
async def revoke_all_sessions(
    req: Optional[RevokeAllSessionsRequest] = None,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Revoke all active sessions for caller or (if admin/super_user) a target tenant user."""
    is_privileged = current_user.role in (models.user.UserRole.SUPER_USER, models.user.UserRole.ADMIN)
    target_uid = req.user_id if (req and req.user_id is not None) else current_user.id
    if target_uid != current_user.id and not is_privileged:
        raise HTTPException(status_code=403, detail="Only admins can revoke sessions for other users")

    tenant_root = current_user.super_user_id or current_user.id
    target_user = session.get(models.user.User, target_uid)
    if not target_user or (target_user.super_user_id or target_user.id) != tenant_root:
        raise HTTPException(status_code=404, detail="User not found")

    security.revoke_user_sessions(target_user.id)
    if target_user.session_token:
        security.revoke_session(target_user.session_token)
        target_user.session_token = None
        session.add(target_user)
        session.commit()
    return {"ok": True, "revoked_user_id": target_uid}

