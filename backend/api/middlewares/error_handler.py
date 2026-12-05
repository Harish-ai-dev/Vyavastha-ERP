"""
RFC 7807 Problem Details Error Handler & Request-ID Middleware.
Strict /ponytail discipline: clean, minimal, standard library first, zero bloat, high performance for small PCs.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from core.exceptions import ERPException


class RequestIDMiddleware(BaseHTTPMiddleware):
    """
    Ensures every request has a unique correlation ID via the X-Request-ID header.
    Reuses client-supplied X-Request-ID if present; generates UUID4 if absent.
    Injects X-Request-ID into every response header.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


def get_request_id(request: Request) -> str:
    """Helper to retrieve or generate a request correlation ID."""
    return (
        getattr(request.state, "request_id", None)
        or request.headers.get("X-Request-ID")
        or str(uuid.uuid4())
    )


async def erp_exception_handler(request: Request, exc: ERPException) -> JSONResponse:
    """
    Intercepts ERPException instances and produces an RFC 7807 Problem Details response.
    """
    request_id = get_request_id(request)
    problem = {
        "type": exc.type_uri,
        "title": exc.title,
        "status": exc.status_code,
        "detail": exc.detail,
        "error_code": exc.error_code,
        "instance": str(request.url.path),
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "invalid_params": exc.invalid_params,
    }
    return JSONResponse(
        status_code=exc.status_code,
        content=problem,
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def request_validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    """
    Intercepts Pydantic validation errors and converts them into standard RFC 7807 Problem Details.
    """
    request_id = get_request_id(request)
    invalid_params: List[Dict[str, str]] = []

    for err in exc.errors():
        loc = [str(x) for x in err.get("loc", []) if x != "body"]
        name = ".".join(loc) if loc else "body"
        reason = err.get("msg", "Invalid value")
        invalid_params.append({
            "name": name,
            "reason": reason,
        })

    problem = {
        "type": "urn:problem-type:request-validation-failed",
        "title": "Request Validation Failed",
        "status": 422,
        "detail": "One or more request parameters or body fields failed validation.",
        "error_code": "REQUEST_VALIDATION_FAILED",
        "instance": str(request.url.path),
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "invalid_params": invalid_params,
    }
    return JSONResponse(
        status_code=422,
        content=problem,
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """
    Translates standard FastAPI / Starlette HTTPExceptions into RFC 7807 Problem Details.
    """
    request_id = get_request_id(request)
    code_map = {
        400: "BAD_REQUEST",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        409: "CONFLICT",
        422: "UNPROCESSABLE_ENTITY",
        428: "SETUP_REQUIRED",
    }
    error_code = code_map.get(exc.status_code, "HTTP_ERROR")
    title = error_code.replace("_", " ").title()
    detail = str(exc.detail) if exc.detail else "An HTTP error occurred."

    problem = {
        "type": f"urn:problem-type:{error_code.lower().replace('_', '-')}",
        "title": title,
        "status": exc.status_code,
        "detail": detail,
        "error_code": error_code,
        "instance": str(request.url.path),
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "invalid_params": [],
    }
    headers = getattr(exc, "headers", None) or {}
    headers["X-Request-ID"] = request_id
    return JSONResponse(
        status_code=exc.status_code,
        content=problem,
        media_type="application/problem+json",
        headers=headers,
    )


async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """
    Catches unhandled server exceptions and returns an RFC 7807 Problem Details response.
    Completely eliminates bare unformatted 500 error pages.
    """
    request_id = get_request_id(request)
    problem = {
        "type": "urn:problem-type:internal-server-error",
        "title": "Internal Server Error",
        "status": 500,
        "detail": "An unexpected error occurred. Please contact system support.",
        "error_code": "INTERNAL_SERVER_ERROR",
        "instance": str(request.url.path),
        "request_id": request_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "invalid_params": [],
    }
    return JSONResponse(
        status_code=500,
        content=problem,
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def security_claw_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catches SecurityClawViolationError and formats as RFC 7807 HTTP 400."""
    request_id = get_request_id(request)
    return JSONResponse(
        status_code=400,
        content={
            "type": "urn:problem-type:security-claw-violation",
            "title": "Security Claw Violation",
            "status": 400,
            "detail": str(exc),
            "error_code": "SECURITY_CLAW_PATH_VIOLATION",
            "instance": str(request.url.path),
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "invalid_params": [],
        },
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def invalid_hsn_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catches InvalidHsnCodeError and formats as RFC 7807 HTTP 422."""
    request_id = get_request_id(request)
    return JSONResponse(
        status_code=422,
        content={
            "type": "urn:problem-type:invalid-hsn-code",
            "title": "Invalid HSN Code",
            "status": 422,
            "detail": str(exc),
            "error_code": "INVALID_HSN_CODE",
            "instance": str(request.url.path),
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "invalid_params": [{"name": "hsn_code", "reason": str(exc)}],
        },
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def server_compute_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catches ServerAuthoritativeComputeError and formats as RFC 7807 HTTP 400."""
    request_id = get_request_id(request)
    return JSONResponse(
        status_code=400,
        content={
            "type": "urn:problem-type:server-compute-tamper-detected",
            "title": "Server Compute Tamper Detected",
            "status": 400,
            "detail": str(exc),
            "error_code": "SERVER_COMPUTE_TAMPER_DETECTED",
            "instance": str(request.url.path),
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "invalid_params": [],
        },
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


async def db_integrity_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catches database IntegrityError and returns safe RFC 7807 HTTP 409 without leaking SQL."""
    request_id = get_request_id(request)
    return JSONResponse(
        status_code=409,
        content={
            "type": "urn:problem-type:database-integrity-violation",
            "title": "Database Integrity Violation",
            "status": 409,
            "detail": "The requested operation conflicts with an existing record or violates a uniqueness/foreign key constraint.",
            "error_code": "DATABASE_INTEGRITY_VIOLATION",
            "instance": str(request.url.path),
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "invalid_params": [],
        },
        media_type="application/problem+json",
        headers={"X-Request-ID": request_id},
    )


def register_error_handlers(app: FastAPI) -> None:
    """
    Registers the RequestIDMiddleware and RFC 7807 Problem Details exception handlers on a FastAPI app.
    Idempotent: prevents duplicate middleware injection.
    """
    if getattr(app.state, "_error_handlers_registered", False):
        return
    app.state._error_handlers_registered = True

    # 1. Register Request-ID middleware
    app.add_middleware(RequestIDMiddleware)

    # 2. Register RFC 7807 exception handlers
    app.add_exception_handler(ERPException, erp_exception_handler)
    app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)

    # 3. Register Domain-Specific Exception Handlers for Universal Engines
    try:
        from core.vault import SecurityClawViolationError
        app.add_exception_handler(SecurityClawViolationError, security_claw_exception_handler)
    except ImportError:
        pass

    try:
        from modules.inventory.services.hsn_validator import InvalidHsnCodeError
        app.add_exception_handler(InvalidHsnCodeError, invalid_hsn_exception_handler)
    except ImportError:
        pass

    try:
        from nomo.policy import ServerAuthoritativeComputeError
        app.add_exception_handler(ServerAuthoritativeComputeError, server_compute_exception_handler)
    except ImportError:
        pass

    try:
        from sqlalchemy.exc import IntegrityError
        app.add_exception_handler(IntegrityError, db_integrity_exception_handler)
    except ImportError:
        pass

    # 4. Fallback Catch-All
    app.add_exception_handler(Exception, generic_exception_handler)


__all__ = [
    "RequestIDMiddleware",
    "get_request_id",
    "erp_exception_handler",
    "request_validation_exception_handler",
    "http_exception_handler",
    "generic_exception_handler",
    "security_claw_exception_handler",
    "invalid_hsn_exception_handler",
    "server_compute_exception_handler",
    "db_integrity_exception_handler",
    "register_error_handlers",
]
