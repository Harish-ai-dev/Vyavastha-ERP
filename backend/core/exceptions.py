"""
Core ERP Exception Hierarchy adhering strictly to RFC 7807 Problem Details.
Strict /ponytail discipline: clean, minimal, standard library first, zero bloat.
Hard Rule 11: Every error is RFC 7807 via the exception hierarchy in core/exceptions.py. No bare 500s.
Hard Rule 2: 428 SETUP_REQUIRED.
Hard Rule 9: MONEY is Decimal in Python and NUMERIC in Postgres.
"""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Union


class ERPException(Exception):
    """
    Base exception for ERP system adhering to RFC 7807 Problem Details.

    Attributes:
        title: Short, human-readable summary of the problem type.
        detail: Human-readable explanation specific to this occurrence.
        status_code: HTTP status code.
        error_code: Application-specific error code string.
        type_uri: URI reference identifying the problem type.
        invalid_params: List of invalid parameters or field errors.
    """

    def __init__(
        self,
        title: str,
        detail: str,
        status_code: int = 400,
        error_code: str = "BAD_REQUEST",
        type_uri: Optional[str] = None,
        invalid_params: Optional[List[Dict[str, str]]] = None,
    ):
        super().__init__(detail)
        self.title = title
        self.detail = detail
        self.status_code = status_code
        self.error_code = error_code
        self.type_uri = type_uri or f"urn:problem-type:{error_code.lower().replace('_', '-')}"
        self.invalid_params = invalid_params or []

    def to_problem_details(
        self,
        instance: Optional[str] = None,
        request_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Serialize exception to RFC 7807 Problem Details JSON format."""
        return {
            "type": self.type_uri,
            "title": self.title,
            "status": self.status_code,
            "detail": self.detail,
            "error_code": self.error_code,
            "instance": instance or "",
            "request_id": request_id or "",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "invalid_params": self.invalid_params,
        }


class EntityNotFoundException(ERPException):
    """Raised when a requested resource entity is not found (HTTP 404)."""

    def __init__(self, resource: str, identifier: Any):
        super().__init__(
            title="Entity Not Found",
            detail=f"{resource} with identifier '{identifier}' was not found.",
            status_code=404,
            error_code="NOT_FOUND",
            type_uri="urn:problem-type:not-found",
        )


class StatutoryValidationException(ERPException):
    """Raised when statutory / GST compliance validation fails (HTTP 422)."""

    def __init__(
        self,
        detail: str = "Statutory GST validation failed.",
        field_errors: Optional[List[Dict[str, str]]] = None,
    ):
        normalized = []
        for fe in field_errors or []:
            field = fe.get("field") or fe.get("name") or "unknown"
            msg = fe.get("message") or fe.get("reason") or "Statutory error"
            normalized.append({"field": field, "name": field, "message": msg, "reason": msg})

        super().__init__(
            title="Statutory Validation Failed",
            detail=detail,
            status_code=422,
            error_code="GST_STATUTORY_VALIDATION_FAILED",
            type_uri="urn:problem-type:gst-statutory-validation-failed",
            invalid_params=normalized,
        )


class InsufficientStockException(ERPException):
    """Raised when an inventory operation exceeds available physical stock (HTTP 409)."""

    def __init__(self, item_name: str, requested: Decimal, available: Decimal):
        super().__init__(
            title="Insufficient Stock",
            detail=f"Insufficient stock for item '{item_name}'. Requested: {requested}, Available: {available}.",
            status_code=409,
            error_code="INSUFFICIENT_STOCK",
            type_uri="urn:problem-type:insufficient-stock",
            invalid_params=[
                {
                    "name": "quantity",
                    "reason": f"Requested {requested} exceeds available {available}",
                }
            ],
        )


class UnbalancedJournalException(ERPException):
    """
    Raised when a double-entry accounting journal transaction debit != credit (HTTP 422).
    Hard Rule 9: MONEY is Decimal in Python and NUMERIC in Postgres. Every journal must balance before commit.
    """

    def __init__(self, total_debit: Union[Decimal, str], total_credit: Union[Decimal, str]):
        d = Decimal(str(total_debit))
        c = Decimal(str(total_credit))
        diff = abs(d - c)
        super().__init__(
            title="Unbalanced Journal Entry",
            detail=f"Journal entry debits ({d:.2f}) do not match credits ({c:.2f}). Difference: {diff:.2f}.",
            status_code=422,
            error_code="UNBALANCED_JOURNAL_ENTRY",
            type_uri="urn:problem-type:unbalanced-journal-entry",
            invalid_params=[
                {"name": "total_debit", "reason": f"Debit sum: {d:.2f}"},
                {"name": "total_credit", "reason": f"Credit sum: {c:.2f}"},
                {"name": "difference", "reason": f"Imbalance: {diff:.2f}"},
            ],
        )


class SetupRequiredException(ERPException):
    """
    Raised when accessing business routes before organization setup is completed (HTTP 428).
    Hard Rule 2: Every business route except /me, /setup and /health returns 428 SETUP_REQUIRED.
    """

    def __init__(
        self,
        detail: str = "Organization setup is required before accessing business operations.",
    ):
        super().__init__(
            title="Setup Required",
            detail=detail,
            status_code=428,
            error_code="SETUP_REQUIRED",
            type_uri="urn:problem-type:setup-required",
        )


class AuthenticationException(ERPException):
    """Raised when authentication fails or token is invalid/expired (HTTP 401)."""

    def __init__(self, detail: str = "Authentication credentials required or invalid."):
        super().__init__(
            title="Authentication Failed",
            detail=detail,
            status_code=401,
            error_code="UNAUTHORIZED",
            type_uri="urn:problem-type:unauthorized",
        )


class PermissionDeniedException(ERPException):
    """Raised when user lacks required RBAC permission or tenant scope (HTTP 403)."""

    def __init__(self, required_permission: str):
        super().__init__(
            title="Permission Denied",
            detail=f"Permission '{required_permission}' is required to perform this action.",
            status_code=403,
            error_code="PERMISSION_DENIED",
            type_uri="urn:problem-type:permission-denied",
        )


class IdempotencyConflictException(ERPException):
    """Raised when an idempotency conflict occurs on concurrent or replayed mutation (HTTP 409)."""

    def __init__(self, idempotency_key: str):
        super().__init__(
            title="Idempotency Conflict",
            detail=f"A request with idempotency key '{idempotency_key}' is already processing or has conflicting parameters.",
            status_code=409,
            error_code="IDEMPOTENCY_CONFLICT",
            type_uri="urn:problem-type:idempotency-conflict",
        )


class PrintRenderException(ERPException):
    """Raised when document print template rendering fails (HTTP 500)."""

    def __init__(self, detail: str):
        super().__init__(
            title="Print Render Error",
            detail=detail,
            status_code=500,
            error_code="PRINT_RENDER_ERROR",
            type_uri="urn:problem-type:print-render-error",
        )


class SecurityClawViolationException(ERPException):
    """Raised when a path traversal or boundary escape is detected (HTTP 400)."""

    def __init__(self, detail: str = "Path traversal or illegal storage boundary access detected."):
        super().__init__(
            title="Security Claw Violation",
            detail=detail,
            status_code=400,
            error_code="SECURITY_CLAW_PATH_VIOLATION",
            type_uri="urn:problem-type:security-claw-violation",
        )


class InvalidHsnCodeException(ERPException):
    """Raised when statutory GST HSN or SAC code validation fails (HTTP 422)."""

    def __init__(self, hsn_code: str, detail: str = "Invalid statutory HSN/SAC code."):
        super().__init__(
            title="Invalid HSN Code",
            detail=f"{detail} Provided: '{hsn_code}'. Must be 4, 6, or 8 digits for HSN or 6 digits for SAC.",
            status_code=422,
            error_code="INVALID_HSN_CODE",
            type_uri="urn:problem-type:invalid-hsn-code",
            invalid_params=[{"name": "hsn_code", "reason": detail}],
        )


class ServerAuthoritativeComputeException(ERPException):
    """Raised when client tries to manipulate or bypass server-calculated amounts (HTTP 400)."""

    def __init__(self, detail: str = "Calculations must be performed on the Nomo Server."):
        super().__init__(
            title="Server Authoritative Compute Violation",
            detail=detail,
            status_code=400,
            error_code="SERVER_COMPUTE_TAMPER_DETECTED",
            type_uri="urn:problem-type:server-compute-tamper-detected",
        )


class SequenceAllocationException(ERPException):
    """Raised when sequential numbering lock fails or sequence is exhausted (HTTP 409)."""

    def __init__(self, entity_type: str, detail: str = "Failed to allocate next atomic sequence number."):
        super().__init__(
            title="Sequence Allocation Failed",
            detail=f"{detail} for entity type '{entity_type}'.",
            status_code=409,
            error_code="SEQUENCE_ALLOCATION_FAILED",
            type_uri="urn:problem-type:sequence-allocation-failed",
        )


class DatabaseIntegrityException(ERPException):
    """Raised on database constraint, foreign key, or unique violation (HTTP 409)."""

    def __init__(self, detail: str = "A database integrity constraint was violated."):
        super().__init__(
            title="Database Integrity Violation",
            detail=detail,
            status_code=409,
            error_code="DATABASE_INTEGRITY_VIOLATION",
            type_uri="urn:problem-type:database-integrity-violation",
        )


__all__ = [
    "ERPException",
    "EntityNotFoundException",
    "StatutoryValidationException",
    "InsufficientStockException",
    "UnbalancedJournalException",
    "SetupRequiredException",
    "AuthenticationException",
    "PermissionDeniedException",
    "IdempotencyConflictException",
    "PrintRenderException",
    "SecurityClawViolationException",
    "InvalidHsnCodeException",
    "ServerAuthoritativeComputeException",
    "SequenceAllocationException",
    "DatabaseIntegrityException",
]
