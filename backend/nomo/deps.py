"""
Nomo FastAPI Dependency Injectors.

Business routers use these instead of raw `security.get_current_user`.
Every dependency reads from request.state, populated by NomoFullStackMiddleware.

Usage:
    from nomo.deps import get_nomo_context, get_nomo_identity

    @router.get("/items")
    def list_items(ctx: NomoRequestContext = Depends(get_nomo_context)):
        ...
"""
from __future__ import annotations

from fastapi import Request, HTTPException, status

from .layers.layer9_context import NomoRequestContext
from .layers.layer2_identity import NomoIdentity


class NomoDeps:
    """
    Single Responsibility: Provide FastAPI dependency callables for Nomo context objects.
    All dependencies are pure functions — no side effects, no IO.
    """

    @staticmethod
    def get_nomo_context(request: Request) -> NomoRequestContext:
        """
        Return the typed NomoRequestContext attached by NomoFullStackMiddleware.
        Falls back to building a lightweight context if running in standalone test mode.
        """
        ctx = getattr(request.state, "nomo_context", None)
        if ctx is not None:
            return ctx
        
        # Resilient fallback for standalone unit tests or direct client calls
        import time
        identity = getattr(request.state, "nomo_identity", None)
        tenant_id = getattr(request.state, "tenant_id", None) or (identity.tenant_id if identity else None)
        return NomoRequestContext(
            request_id=getattr(request.state, "request_id", "req-standalone"),
            identity=identity,
            tenant_id=tenant_id,
            client_ip=request.client.host if request.client else None,
            method=request.method,
            path=request.url.path,
            entry_ns=time.perf_counter_ns(),
        )

    @staticmethod
    def get_nomo_identity(request: Request) -> Optional[NomoIdentity]:
        """
        Return the NomoIdentity (user sub, roles, tenant_id) for the request.
        """
        return getattr(request.state, "nomo_identity", None)

    @staticmethod
    def get_nomo_sanitizer(request: Request):
        """
        Return the NomoRequestSanitizer instance for stripping client-injected values.
        """
        sanitizer = getattr(request.state, "nomo_sanitizer", None)
        if sanitizer is None:
            from .layers.layer6_sanitizer import NomoRequestSanitizer
            sanitizer = NomoRequestSanitizer()
            request.state.nomo_sanitizer = sanitizer
        return sanitizer


# ── Module-level convenience aliases for direct import ────────────────────────
get_nomo_context = NomoDeps.get_nomo_context
get_nomo_identity = NomoDeps.get_nomo_identity
get_nomo_sanitizer = NomoDeps.get_nomo_sanitizer
