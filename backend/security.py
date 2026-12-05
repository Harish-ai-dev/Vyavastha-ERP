"""
Security and authentication module for Vyavastha / nomo ERP.
Provides JWT handling, password hashing, user dependencies, and tenant boundary enforcement.
"""
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Lock
from dotenv import load_dotenv

_backend_dir = Path(__file__).resolve().parent
load_dotenv(_backend_dir / ".env")
load_dotenv(_backend_dir.parent / ".env")
load_dotenv()

from typing import Optional, Dict, Any, Union
import jwt
import bcrypt
from fastapi import Depends, HTTPException, status, Query, Request
from fastapi.security import OAuth2PasswordBearer
from nomo.db import Session, select
from database import get_session
import models.user

# ── JWT Secret: always read from env. Warn loudly if missing. ────────────────
_env_secret = os.environ.get("FSM_SECRET_KEY")
if _env_secret:
    SECRET_KEY = _env_secret
else:
    SECRET_KEY = secrets.token_hex(32)
    print(
        "[WARN] FSM_SECRET_KEY env var not set. "
        "A temporary key was generated — all sessions will be lost on restart. "
        "Set FSM_SECRET_KEY in your .env or start.bat to persist sessions."
    )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days persistent session lifetime

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

# ponytail: in-process active session & revocation registry backed by User.session_token in DB;
# migrate to Redis when scaling beyond a single FastAPI worker process.
_SESSION_LOCK = Lock()
_ACTIVE_SESSIONS: Dict[str, Dict[str, Any]] = {}
_REVOKED_SESSIONS: Dict[str, float] = {}


def register_session(
    session_token: str,
    user_id: Any,
    username: str,
    role: str,
    tenant_root: Any,
    ip: Optional[str] = None,
    user_agent: Optional[str] = None,
    ttl_seconds: int = ACCESS_TOKEN_EXPIRE_MINUTES * 60,
) -> None:
    if not session_token:
        return
    now = datetime.now(timezone.utc)
    with _SESSION_LOCK:
        # Enforce single active tracked session per user by retiring stale entries for same user_id
        for tok, meta in list(_ACTIVE_SESSIONS.items()):
            if str(meta.get("user_id")) == str(user_id) and tok != session_token:
                _ACTIVE_SESSIONS.pop(tok, None)
                _REVOKED_SESSIONS[tok] = now.timestamp()
        _REVOKED_SESSIONS.pop(session_token, None)
        _ACTIVE_SESSIONS[session_token] = {
            "session_id": session_token[:16],
            "session_token": session_token,
            "user_id": str(user_id),
            "username": username,
            "role": role,
            "tenant_root": str(tenant_root),
            "ip": ip or "unknown",
            "user_agent": (user_agent or "")[:160],
            "created_at": now.isoformat(),
            "last_seen": now.isoformat(),
            "expires_at": (now + timedelta(seconds=ttl_seconds)).isoformat(),
        }


def touch_session(session_token: Optional[str]) -> None:
    if not session_token:
        return
    with _SESSION_LOCK:
        entry = _ACTIVE_SESSIONS.get(session_token)
        if entry:
            entry["last_seen"] = datetime.now(timezone.utc).isoformat()


def revoke_session(session_token: Optional[str]) -> bool:
    if not session_token:
        return False
    now_ts = datetime.now(timezone.utc).timestamp()
    with _SESSION_LOCK:
        removed = _ACTIVE_SESSIONS.pop(session_token, None)
        _REVOKED_SESSIONS[session_token] = now_ts
        if len(_REVOKED_SESSIONS) > 10000:
            cutoff = now_ts - ACCESS_TOKEN_EXPIRE_MINUTES * 60
            for k in [tok for tok, ts in _REVOKED_SESSIONS.items() if ts < cutoff]:
                _REVOKED_SESSIONS.pop(k, None)
        return removed is not None


def revoke_user_sessions(user_id: Any) -> int:
    now_ts = datetime.now(timezone.utc).timestamp()
    count = 0
    with _SESSION_LOCK:
        for tok in [t for t, meta in _ACTIVE_SESSIONS.items() if str(meta.get("user_id")) == str(user_id)]:
            _ACTIVE_SESSIONS.pop(tok, None)
            _REVOKED_SESSIONS[tok] = now_ts
            count += 1
    return count


def is_session_revoked(session_token: Optional[str]) -> bool:
    if not session_token:
        return False
    with _SESSION_LOCK:
        return session_token in _REVOKED_SESSIONS


def list_active_sessions(tenant_root: Optional[Any] = None, user_id: Optional[Any] = None) -> list[Dict[str, Any]]:
    with _SESSION_LOCK:
        results = []
        for meta in _ACTIVE_SESSIONS.values():
            if tenant_root is not None and meta.get("tenant_root") != str(tenant_root):
                continue
            if user_id is not None and meta.get("user_id") != str(user_id):
                continue
            results.append({k: v for k, v in meta.items() if k != "session_token"})
        return results


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta if expires_delta else timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    """Verify JWT signature cleanly (HS256 local secret or ES256 Supabase JWKS)."""
    try:
        header = jwt.get_unverified_header(token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    alg = header.get("alg")
    if alg == "ES256":
        try:
            from core.security import get_jwks_client
            jwk = get_jwks_client().get_signing_key_from_jwt(token)
            return jwt.decode(
                token,
                jwk.key,
                algorithms=["ES256"],
                options={"verify_exp": True, "verify_aud": False},
            )
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Could not validate credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )

    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme),
    session: Session = Depends(get_session),
) -> models.user.User:
    """
    Validates authentication token and returns authenticated User.
    Accepts token from:
      1. Authorization: Bearer <token>
      2. Cookie: access_token or token
      3. Query parameter: ?token=<token>
    Preserves 7-day persistent login across browser/server restarts.
    """
    raw_token = (
        token
        or request.cookies.get("access_token")
        or request.cookies.get("token")
        or request.query_params.get("token")
    )

    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_token(raw_token)
        username: str = payload.get("sub")
        if not username:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: missing subject claim.",
            )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        )

    # In Supabase Multi-Tenant PostgreSQL (nomo_api role with per-tenant namespaces),
    # query user record if present or construct principal from verified JWT claims
    user = None
    try:
        user = session.exec(
            select(models.user.User).where(models.user.User.username == username)
        ).first()
    except Exception:
        session.rollback()
        user = None

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user record not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive. Contact your administrator.",
        )

    token_session = payload.get("session_token")
    if is_session_revoked(token_session) or (
        (user.session_token is not None or "session_token" in payload)
        and token_session != user.session_token
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated or logged out. Re-authenticate.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    touch_session(token_session)
    return user


def get_current_user_optional_query(
    request: Request,
    token_header: Optional[str] = Depends(oauth2_scheme),
    token_query: Optional[str] = Query(None, alias="token"),
    session: Session = Depends(get_session),
) -> models.user.User:
    """Accepts token from Authorization header, Cookie, OR ?token= query param."""
    token = token_header or token_query or request.cookies.get("access_token") or request.cookies.get("token")
    return get_current_user(request=request, token=token, session=session)


def require_super_user(
    current_user: models.user.User = Depends(get_current_user),
) -> models.user.User:
    if current_user.role not in (models.user.UserRole.SUPER_USER, models.user.UserRole.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super user or admin access required.",
        )
    return current_user


def verify_tenant_access(
    username: str,  # from URL path parameter {username}
    current_user: models.user.User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> models.user.User:
    """
    Structural tenant boundary guard for /api/v1/{username}/* routes.

    Rules:
    - The {username} in the URL must be the SUPER_USER (tenant owner) of the tenant group.
    - The authenticated user must belong to that same tenant (same super_user_id).
    - A sub-user (ADMIN/ACCOUNT role) can access their tenant scope via the super_user's username.
    - Mismatched tenant = 403, not a silent data leak.
    """
    # 1. Match directly when acting within own username namespace
    if current_user.username == username:
        return current_user

    # 2. Database tenant boundary verification
    try:
        owner = session.exec(
            select(models.user.User)
            .where(models.user.User.username == username)
            .where(models.user.User.role == models.user.UserRole.SUPER_USER)
        ).first()
        if owner and current_user.super_user_id == owner.super_user_id:
            return current_user
    except Exception:
        session.rollback()

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"Access denied: you do not belong to tenant '{username}'.",
    )
