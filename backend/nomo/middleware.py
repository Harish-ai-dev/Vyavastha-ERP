"""
Nomo Full-Stack Layer Orchestrator (ASGI Middleware).
This is the single middleware that runs ALL 11 layers in sequence
for every HTTP request entering the system.

Execution order (strict):
 L1  NomoTransportGateway      – path safety, request-id, latency stamp
 L2  NomoIdentityResolver      – JWT decode → NomoIdentity
 L3  NomoAuthenticationGuard   – public/protected enforcement
 L4  NomoRoleAuthorizationMatrix – RBAC
 L5  NomoTenantIsolationBarrier – multi-tenant boundary
 L6  NomoRequestSanitizer      – strip client-injected calculations
 L7  NomoRateLimiter           – per-identity token bucket
 L8  NomoLazyModuleDispatcher  – lazy module load (non-blocking)
 L9  NomoContextAssembler      – build typed NomoRequestContext
 L10 NomoPersistenceOrchestrator – scope is per-request via dep injection
 L11 NomoAuditOrchestrator     – append-only audit on every write

Layers 10 and 11 are invoked by the business services, not this middleware.
This middleware handles Layers 1-9 and injects context into request.state.
"""
from __future__ import annotations

import json
from typing import Callable, Awaitable

from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from .layers.layer2_identity import NomoIdentityResolver
from .layers.layer3_auth_guard import NomoAuthenticationGuard
from .layers.layer4_rbac import NomoRoleAuthorizationMatrix
from .layers.layer5_tenant import NomoTenantIsolationBarrier
from .layers.layer6_sanitizer import NomoRequestSanitizer
from .layers.layer7_rate_limiter import nomo_rate_limiter
from .layers.layer8_dispatcher import nomo_dispatcher
from .layers.layer9_context import NomoContextAssembler


class NomoFullStackMiddleware(BaseHTTPMiddleware):
    """
    Executes Nomo Layers 2–9 for every HTTP request.
    Layer 1 (NomoTransportGateway) wraps this as the outermost ASGI app.
    Attaches the verified NomoRequestContext to request.state.nomo_context.
    """

    async def dispatch(self, request: Request, call_next: Callable) -> JSONResponse:
        path = request.url.path
        method = request.method.upper()
        request_id = request.scope.get("nomo_request_id", "unknown")
        entry_ns = request.scope.get("nomo_entry_ns", 0)
        client_ip = request.client.host if request.client else None

        # ── L2: Resolve identity from JWT or HttpOnly Cookie ──────────────────
        try:
            identity = NomoIdentityResolver.resolve(
                request.headers.get("Authorization"), path, cookies=request.cookies
            )
        except ValueError as exc:
            return self._problem(401, "TOKEN_INVALID", str(exc), path)

        # ── L3: Authentication enforcement ────────────────────────────────────
        try:
            identity = NomoAuthenticationGuard.enforce(identity, path)
        except NomoAuthenticationGuard.AuthenticationRequired:
            return self._problem(401, "AUTHENTICATION_REQUIRED",
                                 "This endpoint requires authentication.", path)
        except NomoAuthenticationGuard.IdentityExpired:
            return self._problem(401, "SESSION_EXPIRED",
                                 "Session expired. Re-authenticate.", path)

        if identity and identity.session_token:
            import security as legacy_sec
            if legacy_sec.is_session_revoked(identity.session_token):
                return self._problem(401, "SESSION_REVOKED",
                                     "Session has been revoked or logged out. Re-authenticate.", path)
            legacy_sec.touch_session(identity.session_token)

        # ── L4: RBAC enforcement ───────────────────────────────────────────────
        try:
            NomoRoleAuthorizationMatrix.enforce(identity, method, path)
        except NomoRoleAuthorizationMatrix.AccessDenied as exc:
            return self._problem(403, "ACCESS_DENIED", str(exc), path)

        # ── L5: Tenant isolation ───────────────────────────────────────────────
        try:
            tenant_id = NomoTenantIsolationBarrier.resolve_tenant(identity, path)
        except NomoTenantIsolationBarrier.TenantViolation as exc:
            return self._problem(403, "TENANT_VIOLATION", str(exc), path)
        except NomoTenantIsolationBarrier.NoTenantContext as exc:
            return self._problem(403, "NO_TENANT_CONTEXT", str(exc), path)

        # ── L6: Payload sanitization (non-blocking; body read later by handler) ─
        # Sanitizer is exposed via request.state for handlers to use.
        # We do NOT eagerly read the body here — let FastAPI handle body parsing.

        # ── L7: Rate limiting ─────────────────────────────────────────────────
        try:
            rl_limit, rl_remaining, rl_reset = nomo_rate_limiter.check(identity, client_ip, method, path=path)
        except nomo_rate_limiter.RateLimitExceeded as exc:
            resp = self._problem(429, "RATE_LIMIT_EXCEEDED", str(exc), path)
            resp.headers["Retry-After"] = str(getattr(exc, "retry_after", 60))
            return resp

        # ── L8: Lazy module pre-warm (non-blocking background effect) ─────────
        # Just trigger the lookup; dispatch happens normally via FastAPI routing.
        nomo_dispatcher.resolve_module(path)

        # ── L9: Assemble typed context ─────────────────────────────────────────
        context = NomoContextAssembler.assemble(
            request_id=request_id,
            identity=identity,
            tenant_id=tenant_id,
            client_ip=client_ip,
            method=method,
            path=path,
            entry_ns=entry_ns,
        )

        # Inject into request state for FastAPI deps and services
        request.state.nomo_context = context
        request.state.nomo_identity = identity
        request.state.nomo_sanitizer = NomoRequestSanitizer

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(rl_limit)
        response.headers["X-RateLimit-Remaining"] = str(rl_remaining)
        response.headers["X-RateLimit-Reset"] = str(rl_reset)
        return response

    @staticmethod
    def _problem(status: int, code: str, detail: str, path: str) -> JSONResponse:
        return JSONResponse(
            status_code=status,
            content={
                "ok": False,
                "error": {
                    "code": code,
                    "detail": detail,
                    "status": status,
                    "path": path,
                    "type": f"urn:nomo:error:{code.lower()}",
                }
            },
            media_type="application/problem+json",
        )


__all__ = ["NomoFullStackMiddleware"]
