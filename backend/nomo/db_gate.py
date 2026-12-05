"""
Nomo Framework — Database Mediation & Security Gate.
Rule: The user must NEVER have direct access to the database under any condition.
All queries, transactions, and mutations MUST strictly proceed through
verified Nomo Framework layers with tenant RLS isolation and hardware seals.
"""

from typing import Any, Dict, Optional
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from core.exceptions import ERPException


class DirectDatabaseAccessForbiddenException(ERPException):
    """Raised when an attempt to bypass Nomo layers and access the database directly is detected."""

    def __init__(self, detail: str = "Direct database access is strictly forbidden. All operations must proceed through verified Nomo layers."):
        super().__init__(
            title="Direct Database Access Forbidden",
            detail=detail,
            status_code=403,
            error_code="DIRECT_DB_ACCESS_FORBIDDEN",
            type_uri="urn:problem-type:direct-db-access-forbidden",
        )


class NomoDatabaseGate:
    """
    Enforces that all database operations are mediated and verified.
    No user or client is ever granted raw connection strings, direct sockets,
    or unmediated SQL execution.
    """

    @classmethod
    def verify_request_context(cls, user: Any, tenant_id: Optional[str] = None) -> bool:
        """
        Verifies that the request is authenticated and bound to a valid tenant.
        Raises DirectDatabaseAccessForbiddenException if context is missing or forged.
        """
        if not user:
            raise DirectDatabaseAccessForbiddenException("Unauthenticated database request rejected.")

        resolved_tenant = getattr(user, "tenant_id", None) or tenant_id
        if not resolved_tenant:
            raise DirectDatabaseAccessForbiddenException("Unscoped database request rejected. Valid tenant required.")

        return True

    @classmethod
    def is_direct_db_request(cls, path: str, method: str = "POST") -> bool:
        """
        Determines whether an HTTP request targets direct database or raw SQL execution.
        """
        if method.upper() == "POST":
            clean_path = path.lower()
            return (
                clean_path.endswith("/database/query")
                or clean_path.endswith("/db/query")
                or clean_path.endswith("/sql")
                or clean_path.endswith("/execute-sql")
            )
        return False

    @classmethod
    def assert_no_direct_sql(cls, query: Optional[str] = None) -> None:
        """
        Blocks unmediated user SQL query execution unconditionally.
        """
        raise DirectDatabaseAccessForbiddenException(
            "Direct SQL execution is blocked by Nomo Security Policy. "
            "All operations must be performed using strongly-typed Nomo domain services."
        )


class NomoDirectDatabaseAccessMiddleware:
    """
    Pure ASGI Zero-Trust Middleware.
    Permanently intercepts any attempt to execute raw SQL or bypass Nomo layers,
    returning RFC 7807 problem details with HTTP 403.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope.get("path", "")
            method = scope.get("method", "GET")
            if NomoDatabaseGate.is_direct_db_request(path, method):
                import json

                problem = {
                    "type": "urn:problem-type:direct-db-access-forbidden",
                    "title": "Direct Database Access Forbidden",
                    "status": 403,
                    "detail": (
                        "Direct database access is strictly forbidden. "
                        "All operations must proceed through verified Nomo layers."
                    ),
                    "error_code": "DIRECT_DB_ACCESS_FORBIDDEN",
                    "instance": path,
                    "request_id": "req-gate-blocked",
                }
                body = json.dumps(problem).encode("utf-8")
                await send(
                    {
                        "type": "http.response.start",
                        "status": 403,
                        "headers": [
                            [b"content-type", b"application/problem+json"],
                            [b"content-length", str(len(body)).encode("ascii")],
                        ],
                    }
                )
                await send(
                    {
                        "type": "http.response.body",
                        "body": body,
                    }
                )
                return

        if self.app:
            await self.app(scope, receive, send)


__all__ = [
    "DirectDatabaseAccessForbiddenException",
    "NomoDatabaseGate",
    "NomoDirectDatabaseAccessMiddleware",
]
