"""
Nomo Auth — Authentication, JWT token lifecycle, role-based access control,
and tenant validation middleware for the Nomo Framework.
"""
from typing import Optional, List, Callable
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status, Query, Request
from fastapi.security import OAuth2PasswordBearer
from .db import Session, select

import security
import models.user

def _get_session():
    import database
    yield from database.get_session()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

class NomoAuth:
    """Authentication and tenant isolation layer."""

    @staticmethod
    def get_current_user(
        token: Optional[str] = Depends(oauth2_scheme),
        session: Session = Depends(_get_session),
    ) -> models.user.User:
        """Enforces authenticated user from bearer token."""
        return security.get_current_user(token=token, session=session)

    @staticmethod
    def verify_tenant(
        username: str,
        current_user: models.user.User = Depends(security.get_current_user),
        session: Session = Depends(_get_session),
    ) -> models.user.User:
        """
        Ensures the {username} tenant namespace matches current user's tenant.
        Prevents tenant crossover and silent data leakage.
        """
        return security.verify_tenant_access(username=username, current_user=current_user, session=session)

    @staticmethod
    def require_roles(*roles: models.user.UserRole) -> Callable:
        """Dependency factory to require specific roles."""
        def role_checker(current_user: models.user.User = Depends(security.get_current_user)) -> models.user.User:
            if current_user.role not in roles and current_user.role != models.user.UserRole.SUPER_USER:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Insufficient permissions for this operation."
                )
            return current_user
        return role_checker

    @staticmethod
    def create_token_pair(user: models.user.User) -> dict:
        """Generates access token (JWT) and refresh payload."""
        access_token_expires = timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = security.create_access_token(
            data={"sub": user.username, "role": user.role, "session_token": user.session_token},
            expires_delta=access_token_expires
        )
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "username": user.username,
            "role": user.role,
            "super_user_id": user.super_user_id or user.id,
            "expires_in": security.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        }

auth = NomoAuth()
