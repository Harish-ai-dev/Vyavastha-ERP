"""
Layer 5 — NomoTenantIsolationBarrier
Responsibility: Multi-tenant boundary enforcement.
Ensures that every request is scoped to exactly one tenant.
Prevents cross-tenant data leakage at the layer level, before any DB access.
"""
from __future__ import annotations

from typing import Optional
from .layer2_identity import NomoIdentity


class NomoTenantIsolationBarrier:
    """
    Tenant isolation enforcer.
    Extracts the canonical tenant_id from the identity and validates
    that any path-encoded tenant namespace matches.
    Returns the resolved tenant_id for downstream layers to use.
    """

    class TenantViolation(Exception):
        """Raised when path-encoded tenant does not match identity tenant."""
        def __init__(self, detail: str):
            super().__init__(detail)

    class NoTenantContext(Exception):
        """Raised when a protected route has no resolvable tenant."""
        def __init__(self):
            super().__init__("Request has no resolvable tenant context.")

    @classmethod
    def resolve_tenant(
        cls,
        identity: Optional[NomoIdentity],
        path: str,
    ) -> Optional[int]:
        """
        Resolve and validate the tenant_id for this request.
        - Public routes → returns None (no tenant required).
        - Authenticated routes → returns identity.tenant_id.
        - Raises TenantViolation if path encodes a different tenant namespace.
        """
        if identity is None:
            return None

        tenant_id = identity.tenant_id
        clean_path = path.split("?")[0].rstrip("/") or "/"
        is_bootstrap_path = clean_path.startswith(("/api/v1/me", "/api/v1/setup", "/api/me", "/api/setup"))
        if not tenant_id:
            if is_bootstrap_path:
                return None
            raise cls.NoTenantContext()

        # If the URL path contains /users/{username}/ validate strict tenant namespace
        # No user — not even super_user/owner — may cross into another tenant's username path
        path_parts = [p for p in clean_path.split("/") if p]
        if "users" in path_parts:
            try:
                username_idx = path_parts.index("users") + 1
                path_username = path_parts[username_idx] if username_idx < len(path_parts) else None
                if path_username and path_username != identity.username:
                    raise cls.TenantViolation(
                        f"Cross-tenant access denied: "
                        f"identity is '{identity.username}' but path encodes '{path_username}'."
                    )
            except (ValueError, IndexError):
                pass

        return tenant_id


__all__ = ["NomoTenantIsolationBarrier"]
