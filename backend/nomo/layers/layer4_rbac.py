"""
Layer 4 — NomoRoleAuthorizationMatrix
Responsibility: Role-Based Access Control (RBAC) enforcement.
Declares what each role is allowed to do on each HTTP method.
No business logic. Pure policy matrix lookup.
"""
from __future__ import annotations

from typing import FrozenSet, Optional
from .layer2_identity import NomoIdentity


# ── Role hierarchy (highest wins) ─────────────────────────────────────────────
_ROLE_POWER: dict[str, int] = {
    "super_user": 100,
    "SUPER_USER": 100,
    "owner": 90,
    "admin": 80,
    "manager": 70,
    "accountant": 60,
    "account": 60,
    "sales": 50,
    "staff": 40,
    "viewer": 10,
    "guest": 0,
}

# ── Permission matrix: path_prefix → allowed_roles per method ─────────────────
# Format: { path_prefix: { method: frozenset(roles) } }
_ALL_AUTH_ROLES: FrozenSet[str] = frozenset({
    "viewer", "staff", "sales", "manager", "account", "accountant", "admin", "owner", "super_user"
})
_OPS_READ_ROLES: FrozenSet[str] = frozenset({
    "staff", "sales", "manager", "account", "accountant", "admin", "owner", "super_user"
})
_OPS_WRITE_ROLES: FrozenSet[str] = frozenset({
    "staff", "sales", "manager", "account", "accountant", "admin", "owner", "super_user"
})
_FINANCE_ROLES: FrozenSet[str] = frozenset({
    "account", "accountant", "manager", "admin", "owner", "super_user"
})
_ADMIN_ROLES: FrozenSet[str] = frozenset({
    "admin", "owner", "super_user"
})
_OWNER_ROLES: FrozenSet[str] = frozenset({
    "owner", "super_user"
})


def _crud(read: FrozenSet[str], write: FrozenSet[str], delete: FrozenSet[str] = _ADMIN_ROLES) -> dict[str, FrozenSet[str]]:
    return {"GET": read, "POST": write, "PUT": write, "PATCH": write, "DELETE": delete}


_PERMISSION_MATRIX: dict[str, dict[str, FrozenSet[str]]] = {
    "/api/v1/admin":        _crud(_ADMIN_ROLES, _ADMIN_ROLES, _OWNER_ROLES),
    "/api/v1/users":        {"GET": _ADMIN_ROLES, "POST": _OWNER_ROLES, "PUT": _ADMIN_ROLES, "PATCH": _ADMIN_ROLES, "DELETE": _OWNER_ROLES},
    "/api/v1/settings":     _crud(_ADMIN_ROLES, _ADMIN_ROLES, _OWNER_ROLES),
    "/api/v1/audit":        {"GET": _ADMIN_ROLES, "POST": _ADMIN_ROLES, "PUT": _OWNER_ROLES, "PATCH": _OWNER_ROLES, "DELETE": _OWNER_ROLES},
    "/api/v1/setup":        {"GET": _ALL_AUTH_ROLES, "POST": _ALL_AUTH_ROLES, "PUT": _ALL_AUTH_ROLES, "PATCH": _ALL_AUTH_ROLES, "DELETE": _OWNER_ROLES},
    "/api/v1/me":           {"GET": _ALL_AUTH_ROLES, "POST": _ALL_AUTH_ROLES, "PUT": _ALL_AUTH_ROLES, "PATCH": _ALL_AUTH_ROLES, "DELETE": _OWNER_ROLES},
    "/api/v1/sales":        _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/invoices":     _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/quotations":   _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/quotes":       _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/parties":      _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/clients":      _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/inventory":    _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/purchases":    _crud(_OPS_READ_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/scm":          _crud(_OPS_READ_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/accounting":   _crud(_FINANCE_ROLES, _FINANCE_ROLES),
    "/api/v1/finance":      _crud(_FINANCE_ROLES, _FINANCE_ROLES),
    "/api/v1/payments":     _crud(_FINANCE_ROLES, _FINANCE_ROLES),
    "/api/v1/gst":          _crud(_FINANCE_ROLES, _FINANCE_ROLES),
    "/api/v1/validation":   _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/hr":           _crud(_OPS_READ_ROLES, _ADMIN_ROLES, _OWNER_ROLES),
    "/api/v1/employees":    _crud(_ADMIN_ROLES, _ADMIN_ROLES, _OWNER_ROLES),
    "/api/v1/attendance":   _crud(_ALL_AUTH_ROLES, _ALL_AUTH_ROLES, _ADMIN_ROLES),
    "/api/v1/crm":          _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/assets":       _crud(_FINANCE_ROLES, _ADMIN_ROLES, _OWNER_ROLES),
    "/api/v1/tenders":      _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/rma":          _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/jobs":         _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/manufacturing": _crud(_ALL_AUTH_ROLES, _OPS_WRITE_ROLES),
    "/api/v1/ai":           _crud(_ALL_AUTH_ROLES, _ALL_AUTH_ROLES, _ADMIN_ROLES),
    "/api/v1/search":       _crud(_ALL_AUTH_ROLES, _ALL_AUTH_ROLES, _ADMIN_ROLES),
}

# Default: any authenticated user can read; write requires admin
_DEFAULT_READ_ROLES: FrozenSet[str] = _ALL_AUTH_ROLES
_DEFAULT_WRITE_ROLES: FrozenSet[str] = _ADMIN_ROLES


class NomoRoleAuthorizationMatrix:
    """
    RBAC matrix: fast prefix-lookup to determine if the identity's role
    permits the HTTP method on the target path.
    Pure computation. No I/O. Sub-microsecond.
    """

    class AccessDenied(Exception):
        """Raised when the role does not have permission for the action."""
        def __init__(self, role: str, method: str, path: str):
            super().__init__(f"Role '{role}' cannot {method} {path}.")
            self.role = role
            self.method = method
            self.path = path

    @classmethod
    def enforce(cls, identity: Optional[NomoIdentity], method: str, path: str) -> None:
        """
        Enforce RBAC. Raises AccessDenied on violation.
        Super users always pass. Anonymous skip (handled by Layer 3).
        """
        if identity is None:
            return  # Public route — Layer 3 already cleared it

        role = str(identity.role or "viewer").split(".")[-1].strip().lower()

        # Super users always pass
        if _ROLE_POWER.get(role, 0) >= 100:
            return

        # Find matching matrix entry by longest prefix match
        allowed_roles = cls._lookup(method, path)

        if role not in allowed_roles:
            raise cls.AccessDenied(role, method, path)

    @classmethod
    def _lookup(cls, method: str, path: str) -> FrozenSet[str]:
        """Return the allowed role set for this method+path combination."""
        best_prefix = ""
        best_roles: FrozenSet[str] = (
            _DEFAULT_READ_ROLES if method == "GET" else _DEFAULT_WRITE_ROLES
        )

        for prefix, method_map in _PERMISSION_MATRIX.items():
            if path.startswith(prefix) and len(prefix) > len(best_prefix):
                best_prefix = prefix
                best_roles = method_map.get(
                    method.upper(),
                    _DEFAULT_READ_ROLES if method == "GET" else _DEFAULT_WRITE_ROLES
                )

        return best_roles


__all__ = ["NomoRoleAuthorizationMatrix"]
