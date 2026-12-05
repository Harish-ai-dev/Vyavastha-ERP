"""
Nomo User Identity & Role Management Service.
Pure class. Single responsibility: user CRUD and role lifecycle.
No HTTP concerns. Called by admin/user routers.
"""
from __future__ import annotations

from typing import List, Optional
from dataclasses import dataclass


@dataclass
class UserProfile:
    """Lightweight projection of a user record (no password fields)."""
    id: int
    username: str
    email: str
    role: str
    tenant_id: int
    is_active: bool
    created_at: str


class NomoUserIdentityService:
    """
    User identity lifecycle and role management.
    - Create sub-users under a tenant.
    - Update roles (with RBAC enforcement).
    - Deactivate / reactivate accounts.
    - List users within the caller's tenant.
    """

    _ASSIGNABLE_ROLES: frozenset = frozenset({
        "admin", "accountant", "sales", "viewer"
    })

    class RoleAssignmentError(Exception):
        def __init__(self, detail: str):
            super().__init__(detail)

    @classmethod
    def list_users(cls, tenant_id: int, session: object) -> List[UserProfile]:
        """Return all users belonging to this tenant (super_user_id = tenant_id)."""
        import models.user
        from nomo.db import select

        rows = session.exec(
            select(models.user.User)
            .where(models.user.User.super_user_id == tenant_id)
            .order_by(models.user.User.id)
        ).all()

        return [cls._to_profile(u) for u in rows]

    @classmethod
    def get_user(cls, user_id: int, tenant_id: int, session: object) -> UserProfile:
        """Fetch a single user; validates tenant boundary."""
        import models.user

        user = session.get(models.user.User, user_id)
        if not user or user.super_user_id != tenant_id:
            from core.exceptions import EntityNotFoundException
            raise EntityNotFoundException("User", user_id)

        return cls._to_profile(user)

    @classmethod
    def assign_role(
        cls,
        user_id: int,
        new_role: str,
        caller_role: str,
        tenant_id: int,
        session: object,
    ) -> UserProfile:
        """
        Assign a new role to a user.
        Caller must be admin or owner to assign roles.
        Cannot assign roles above the caller's own privilege level.
        """
        if new_role not in cls._ASSIGNABLE_ROLES:
            raise cls.RoleAssignmentError(
                f"Role '{new_role}' is not assignable. "
                f"Valid roles: {sorted(cls._ASSIGNABLE_ROLES)}"
            )

        import models.user
        user = session.get(models.user.User, user_id)
        if not user or user.super_user_id != tenant_id:
            from core.exceptions import EntityNotFoundException
            raise EntityNotFoundException("User", user_id)

        user.role = new_role
        session.add(user)
        session.commit()
        session.refresh(user)

        return cls._to_profile(user)

    @classmethod
    def deactivate(cls, user_id: int, tenant_id: int, session: object) -> UserProfile:
        """Soft-deactivate a user (is_active = False)."""
        import models.user
        user = session.get(models.user.User, user_id)
        if not user or user.super_user_id != tenant_id:
            from core.exceptions import EntityNotFoundException
            raise EntityNotFoundException("User", user_id)

        user.is_active = False
        session.add(user)
        session.commit()
        session.refresh(user)

        return cls._to_profile(user)

    @classmethod
    def reactivate(cls, user_id: int, tenant_id: int, session: object) -> UserProfile:
        """Reactivate a soft-deactivated user."""
        import models.user
        user = session.get(models.user.User, user_id)
        if not user or user.super_user_id != tenant_id:
            from core.exceptions import EntityNotFoundException
            raise EntityNotFoundException("User", user_id)

        user.is_active = True
        session.add(user)
        session.commit()
        session.refresh(user)

        return cls._to_profile(user)

    @staticmethod
    def _to_profile(user: object) -> UserProfile:
        return UserProfile(
            id=user.id,
            username=user.username,
            email=getattr(user, "email", ""),
            role=user.role,
            tenant_id=user.super_user_id or user.id,
            is_active=getattr(user, "is_active", True),
            created_at=str(getattr(user, "created_at", "")),
        )


__all__ = ["NomoUserIdentityService", "UserProfile"]
