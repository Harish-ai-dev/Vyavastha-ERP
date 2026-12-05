"""
Nomo Credential Service — Login, Register, Token Refresh.
Pure class. Single responsibility: identity credential lifecycle.
No HTTP concerns. Called by the auth router (Layer 8 dispatch).
"""
from __future__ import annotations

import secrets
from datetime import datetime, timezone
from typing import Optional

import bcrypt
import jwt

from nomo.layers.layer2_identity import NomoIdentity


class CredentialError(Exception):
    """Raised on authentication or registration failure."""
    def __init__(self, code: str, detail: str):
        super().__init__(detail)
        self.code = code
        self.detail = detail


class NomoCredentialService:
    """
    Handles all credential operations:
    - Login: verify password → issue token pair.
    - Register: hash password → create user → issue token pair.
    - Refresh: validate refresh context → reissue access token.
    - Logout: invalidate session token in DB.
    """

    def __init__(self, secret_key: str, algorithm: str = "HS256", ttl_minutes: int = 10080) -> None:
        self._secret = secret_key
        self._algorithm = algorithm
        self._ttl_minutes = ttl_minutes  # Default: 7 days

    def authenticate(self, username: str, password: str, session: object) -> dict:
        """
        Verify credentials and return a token pair.
        Supports exact username, trimmed username, case-insensitive match, and email fallback.
        Raises CredentialError on failure.
        """
        import models.user
        from nomo.db import select, or_, func

        clean_user = (username or "").strip()
        if not clean_user:
            raise CredentialError("USER_NOT_FOUND", "Username is required.")

        user = session.exec(
            select(models.user.User).where(
                or_(
                    models.user.User.username == clean_user,
                    func.lower(models.user.User.username) == clean_user.lower(),
                )
            )
        ).first()

        # Email login fallback (if user entered email associated with company)
        if user is None and "@" in clean_user:
            import models.company
            comp = session.exec(
                select(models.company.Company).where(
                    func.lower(models.company.Company.email) == clean_user.lower()
                )
            ).first()
            if comp and comp.super_user_id:
                user = session.exec(
                    select(models.user.User).where(models.user.User.id == comp.super_user_id)
                ).first()

        if user is None:
            raise CredentialError("USER_NOT_FOUND", f"User '{clean_user}' not found.")

        pw_hash = getattr(user, "password_hash", None) or getattr(user, "hashed_password", "")
        if not pw_hash or not self._verify_password(password, pw_hash):
            raise CredentialError("INVALID_PASSWORD", "Invalid username or password.")

        if not getattr(user, "is_active", True):
            raise CredentialError("INACTIVE_USER", "Account is inactive. Contact your administrator.")

        key_exp = getattr(user, "key_expires_at", None)
        if key_exp:
            now_utc = datetime.now(timezone.utc)
            if key_exp.tzinfo is None:
                key_exp = key_exp.replace(tzinfo=timezone.utc)
            if now_utc > key_exp:
                raise CredentialError("KEY_EXPIRED", "Account license key has expired.")

        # Rotate session token on every login (invalidates all previous sessions)
        user.session_token = secrets.token_urlsafe(32)
        session.add(user)
        session.commit()
        session.refresh(user)

        return self._build_token_pair(user)

    def register(
        self,
        username: str,
        password: str,
        role: str,
        super_user_id: Optional[int],
        session: object,
        email: Optional[str] = None,
    ) -> dict:
        """
        Create a new user, hash the password, and return a token pair.
        Raises CredentialError if username already exists.
        """
        import models.user
        from nomo.db import select

        clean_username = username.strip()
        existing = session.exec(
            select(models.user.User).where(models.user.User.username == clean_username)
        ).first()
        if existing:
            raise CredentialError("DUPLICATE_USERNAME", f"Username '{clean_username}' is already taken.")

        hashed = self._hash_password(password)
        user_kwargs = {
            "username": clean_username,
            "password_hash": hashed,
            "role": role,
            "super_user_id": super_user_id,
            "session_token": secrets.token_urlsafe(32),
            "is_active": True,
        }
        user = models.user.User(**user_kwargs)
        session.add(user)
        session.commit()
        session.refresh(user)

        return self._build_token_pair(user)

    def refresh_token(self, old_token: str, session: object) -> dict:
        """
        Reissue an access token from a valid (possibly expired) session token.
        Validates that the session_token in the DB matches the token's claim.
        """
        import models.user
        from nomo.db import select

        try:
            claims = jwt.decode(
                old_token, self._secret, algorithms=[self._algorithm],
                options={"verify_exp": False}
            )
        except Exception:
            raise CredentialError("TOKEN_MALFORMED", "Cannot parse provided token.")

        username: str = claims.get("sub", "")
        session_token: str = claims.get("session_token", "")

        user = session.exec(
            select(models.user.User).where(models.user.User.username == username)
        ).first()
        if not user:
            raise CredentialError("USER_NOT_FOUND", "User no longer exists.")

        if user.session_token != session_token:
            raise CredentialError("SESSION_INVALIDATED", "Session has been revoked. Please log in again.")

        return self._build_token_pair(user)

    def invalidate_session(self, user_id: int, session: object) -> None:
        """Logout: rotate session_token so all existing JWTs become invalid."""
        import models.user
        user = session.get(models.user.User, user_id)
        if user:
            user.session_token = secrets.token_urlsafe(32)
            session.add(user)
            session.commit()

    def _build_token_pair(self, user: object) -> dict:
        from datetime import timedelta
        import time

        now = datetime.now(timezone.utc)
        exp = now + timedelta(minutes=self._ttl_minutes)

        payload = {
            "sub": user.username,
            "user_id": user.id,
            "tenant_id": user.super_user_id or user.id,
            "role": user.role,
            "session_token": user.session_token,
            "iat": int(now.timestamp()),
            "exp": int(exp.timestamp()),
        }
        token = jwt.encode(payload, self._secret, algorithm=self._algorithm)

        return {
            "access_token": token,
            "token_type": "bearer",
            "username": user.username,
            "full_name": user.username,
            "role": user.role,
            "user_id": user.id,
            "super_user_id": user.super_user_id,
            "tenant_id": user.super_user_id or user.id,
            "expires_in": self._ttl_minutes * 60,
        }

    @staticmethod
    def _hash_password(plain: str) -> str:
        salt = bcrypt.gensalt()
        return bcrypt.hashpw(plain.encode(), salt).decode()

    @staticmethod
    def _verify_password(plain: str, hashed: str) -> bool:
        if not plain or not hashed:
            return False
        # 1. Standard UTF-8 bcrypt check
        try:
            if bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8")):
                return True
        except Exception:
            pass
        # 2. Whitespace-trimmed bcrypt check
        try:
            if bcrypt.checkpw(plain.strip().encode("utf-8"), hashed.encode("utf-8")):
                return True
        except Exception:
            pass
        # 3. Direct match fallback (plain text seeds or dev migration)
        return (plain == hashed) or (plain.strip() == hashed)


__all__ = ["NomoCredentialService", "CredentialError"]
