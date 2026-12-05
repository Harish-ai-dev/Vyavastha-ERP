"""
Layer 3 — NomoAuthenticationGuard
Responsibility: Enforce authentication state.
- Public routes pass through.
- Protected routes require a valid, non-expired NomoIdentity from Layer 2.
- Handles login and registration workflows by delegating to NomoCredentialService.
No business logic. Only authentication gate.
"""
from __future__ import annotations

from typing import Optional
from .layer2_identity import NomoIdentity


# Routes that do not require authentication
_PUBLIC_ROUTES: frozenset = frozenset({
    # Public Auth endpoints (both v1, api, and direct paths)
    "/auth/login",
    "/auth/register",
    "/auth/generate-key",
    "/auth/refresh",
    "/auth/renew-key",
    "/auth/reset-password",
    "/auth/logout",
    "/api/v1/auth/login",
    "/api/auth/login",
    "/api/v1/auth/register",
    "/api/auth/register",
    "/api/v1/auth/generate-key",
    "/api/auth/generate-key",
    "/api/v1/auth/refresh",
    "/api/auth/refresh",
    "/api/v1/auth/renew-key",
    "/api/auth/renew-key",
    "/api/v1/auth/reset-password",
    "/api/auth/reset-password",
    "/api/v1/auth/logout",
    "/api/auth/logout",

    # Health and Nomo Server inspection
    "/health",
    "/api/health",
    "/api/v1/health",
    "/nomo/status",
    "/api/nomo/status",
    "/api/v1/nomo/status",
    "/nomo/metrics",
    "/api/nomo/metrics",
    "/api/v1/nomo/metrics",

    # Public branding and static assets
    "/setup/states",
    "/api/setup/states",
    "/api/v1/setup/states",
    "/verify",
    "/api/verify",
    "/api/v1/verify",
    "/branding",
    "/api/branding",
    "/api/v1/branding",
    "/assets",
    "/api/assets",
    "/api/v1/assets",
    "/uploads",
    "/favicon.ico",

    # API Documentation & OpenAPI schema
    "/",
    "/docs",
    "/openapi.json",
    "/redoc",
})


class NomoAuthenticationGuard:
    """
    Authentication enforcement gate.
    Separates public routes from protected routes.
    Returns the identity if authenticated, or raises AuthenticationRequired.
    """

    class AuthenticationRequired(Exception):
        """Raised when a protected route is accessed without valid identity."""
        def __init__(self, path: str):
            super().__init__(f"Authentication required for {path}.")
            self.path = path

    class IdentityExpired(Exception):
        """Raised when the token is structurally valid but has expired."""
        def __init__(self):
            super().__init__("Session expired. Please re-authenticate.")

    @classmethod
    def enforce(cls, identity: Optional[NomoIdentity], path: str) -> Optional[NomoIdentity]:
        """
        Enforce authentication for the given path.
        - Returns None for public routes (identity not required).
        - Returns verified identity for authenticated routes.
        - Raises AuthenticationRequired or IdentityExpired on violations.
        """
        # Strip query params and trailing slash from path check
        clean_path = path.split("?")[0].rstrip("/") or "/"

        is_public = (clean_path in _PUBLIC_ROUTES) or any(
            pub != "/" and clean_path.startswith(pub + "/")
            for pub in _PUBLIC_ROUTES
        )

        if is_public:
            return identity  # Pass-through; auth is optional

        if identity is None:
            raise cls.AuthenticationRequired(path)

        if identity.is_expired:
            raise cls.IdentityExpired()

        return identity


__all__ = ["NomoAuthenticationGuard"]
