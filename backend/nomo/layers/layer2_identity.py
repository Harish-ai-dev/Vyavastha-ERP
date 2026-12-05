"""
Layer 2 — NomoIdentityResolver
Responsibility: Extract and verify identity claims from Bearer JWT token.
Produces a typed NomoIdentity (or None for public routes).
No DB hits. Pure cryptographic verification. Zero allocation on failure path.
"""
from __future__ import annotations

import os
import jwt
from dataclasses import dataclass, field
from typing import Optional, Any, Mapping
from datetime import datetime, timezone


ALGORITHM = "HS256"


def _get_secret() -> str:
    try:
        import security
        sec = getattr(security, "SECRET_KEY", None)
        if sec:
            return sec
    except Exception:
        pass
    secret = os.environ.get("FSM_SECRET_KEY", "").strip()
    if not secret:
        raise ValueError("SECURITY_MISCONFIGURED: FSM_SECRET_KEY is not configured.")
    return secret


@dataclass(frozen=True, slots=True)
class NomoIdentity:
    """Immutable, frozen identity extracted from a verified JWT."""
    user_id: Any
    username: str
    tenant_id: Any
    role: str
    session_token: Optional[str]
    expires_at: datetime
    raw_claims: dict = field(default_factory=dict, compare=False)

    @property
    def is_expired(self) -> bool:
        return datetime.now(timezone.utc) > self.expires_at

    @property
    def is_super_user(self) -> bool:
        return self.role in ("super_user", "owner")


class NomoIdentityResolver:
    """
    Pure-crypto JWT resolution. No database. No I/O for HS256; JWKS cache for ES256.
    Verifies signature strictly, extracts typed identity, fails closed.
    """

    @classmethod
    def resolve(
        cls,
        authorization_header: Optional[str],
        path: str,
        cookies: Optional[Mapping[str, str]] = None,
    ) -> Optional[NomoIdentity]:
        """
        Resolves identity from Authorization: Bearer <token> or HttpOnly access_token cookie.
        Returns None when no credential is presented so Layer 3 (AuthGuard) decides.
        Raises ValueError on malformed or invalid tokens.
        """
        raw_token: Optional[str] = None
        if authorization_header and authorization_header.startswith("Bearer "):
            raw_token = authorization_header[7:].strip()
        elif cookies:
            raw_token = cookies.get("access_token") or cookies.get("token")

        if not raw_token:
            return None

        return cls._decode(raw_token)

    @classmethod
    def _decode(cls, token: str) -> NomoIdentity:
        try:
            header = jwt.get_unverified_header(token)
        except Exception as exc:
            raise ValueError(f"TOKEN_INVALID: Malformed header ({exc})")

        alg = header.get("alg")
        if alg == "ES256":
            try:
                from core.security import get_jwks_client
                jwk = get_jwks_client().get_signing_key_from_jwt(token)
                claims = jwt.decode(
                    token,
                    jwk.key,
                    algorithms=["ES256"],
                    options={"verify_exp": True, "verify_aud": False},
                )
            except jwt.ExpiredSignatureError:
                raise ValueError("TOKEN_EXPIRED: JWT has expired.")
            except Exception as exc:
                raise ValueError(f"TOKEN_INVALID: {exc}")
        elif alg == ALGORITHM:
            secret = _get_secret()
            try:
                claims = jwt.decode(token, secret, algorithms=[ALGORITHM])
            except jwt.ExpiredSignatureError:
                raise ValueError("TOKEN_EXPIRED: JWT has expired.")
            except jwt.InvalidTokenError as exc:
                raise ValueError(f"TOKEN_INVALID: {exc}")
        else:
            raise ValueError(f"TOKEN_INVALID: Unsupported signing algorithm '{alg}'.")

        exp_ts = claims.get("exp", 0)
        exp_dt = (
            datetime.fromtimestamp(exp_ts, tz=timezone.utc)
            if exp_ts
            else datetime.max.replace(tzinfo=timezone.utc)
        )

        app_metadata = claims.get("app_metadata") if isinstance(claims.get("app_metadata"), dict) else {}
        raw_tenant = app_metadata.get("tenant_id") or claims.get("tenant_id") or claims.get("super_user_id", 0)
        try:
            resolved_tenant: Any = int(raw_tenant)
        except (ValueError, TypeError):
            resolved_tenant = str(raw_tenant) if raw_tenant else 0

        raw_user_id = claims.get("user_id", claims.get("sub_id", claims.get("sub", 0)))
        try:
            resolved_user_id: Any = int(raw_user_id)
        except (ValueError, TypeError):
            resolved_user_id = str(raw_user_id or 0)

        raw_role = str(app_metadata.get("role") or claims.get("role") or "viewer")
        if "." in raw_role:
            raw_role = raw_role.split(".")[-1]
        normalized_role = raw_role.strip().lower()

        return NomoIdentity(
            user_id=resolved_user_id,
            username=str(claims.get("sub", "")),
            tenant_id=resolved_tenant,
            role=normalized_role,
            session_token=claims.get("session_token"),
            expires_at=exp_dt,
            raw_claims=claims,
        )


__all__ = ["NomoIdentity", "NomoIdentityResolver"]
