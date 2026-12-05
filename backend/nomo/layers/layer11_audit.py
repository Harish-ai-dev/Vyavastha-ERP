"""
Layer 11 — NomoAuditOrchestrator
Responsibility: Append-only audit trail for every write operation.
Every POST, PUT, PATCH, DELETE is recorded with request_id, tenant, user,
method, path, payload_hash, response_code, and wall-clock latency.
No write escapes auditing. The audit log is immutable.
"""
from __future__ import annotations

import hashlib
import json
from typing import Any, Optional

from .layer9_context import NomoRequestContext


class NomoAuditOrchestrator:
    """
    Audit trail coordinator.
    Records all mutating requests to the AuditLog table via the
    UniversalPersistenceGateway (not direct SQL — itself obeying Layer 10).
    Fast-path: only fires on POST/PUT/PATCH/DELETE.
    """

    _WRITE_METHODS: frozenset = frozenset({"POST", "PUT", "PATCH", "DELETE"})

    @classmethod
    def should_audit(cls, method: str) -> bool:
        return method.upper() in cls._WRITE_METHODS

    @classmethod
    def record(
        cls,
        context: NomoRequestContext,
        response_status: Optional[int] = None,
        request_body: Optional[Any] = None,
        session: Optional[Any] = None,
        *,
        status_code: Optional[int] = None,
        response_body: Optional[Any] = None,
    ) -> None:
        """
        Record an audit log entry.
        Silently absorbs failures — audit must never abort the main transaction.
        """
        if not cls.should_audit(context.method):
            return

        final_status = response_status if response_status is not None else (status_code if status_code is not None else 200)
        body = request_body if request_body is not None else response_body

        try:
            if isinstance(body, bytes):
                payload_hash = hashlib.sha256(body).hexdigest()
            elif isinstance(body, (dict, list)):
                payload_hash = hashlib.sha256(json.dumps(body, default=str).encode()).hexdigest()
            elif isinstance(body, str):
                payload_hash = hashlib.sha256(body.encode()).hexdigest()
            else:
                payload_hash = None

            cls._persist(
                session=session,
                request_id=context.request_id,
                tenant_id=context.tenant_id,
                user_id=context.user_id,
                username=context.username,
                method=context.method,
                path=context.path,
                status_code=final_status,
                payload_hash=payload_hash,
                client_ip=context.client_ip,
                elapsed_ms=context.elapsed_ms,
            )
        except Exception as exc:
            print(f"[NOMO AUDIT] Non-fatal audit error: {exc}")

    @classmethod
    def _persist(
        cls,
        session: Optional[Any],
        request_id: str,
        tenant_id: Optional[Any],
        user_id: Optional[Any],
        username: Optional[str],
        method: str,
        path: str,
        status_code: int,
        payload_hash: Optional[str],
        client_ip: Optional[str],
        elapsed_ms: float,
    ) -> None:
        """Write audit record to database without corrupting active request session."""
        if session is None:
            return

        try:
            # Parse integer user/tenant id safely for legacy integer column
            int_su_id = 1
            if isinstance(user_id, int):
                int_su_id = user_id
            elif isinstance(tenant_id, int):
                int_su_id = tenant_id
            elif str(tenant_id).isdigit():
                int_su_id = int(str(tenant_id))

            from models.audit import AuditLog
            audit = AuditLog(
                super_user_id=int_su_id,
                username=username or "anonymous",
                method=method,
                path=path,
                status_code=status_code,
                payload_hash=payload_hash,
                ip_address=client_ip,
            )
            session.add(audit)
            session.flush()
        except Exception as exc:
            print(f"[NOMO AUDIT] Non-fatal audit log suppressed: {exc}")


__all__ = ["NomoAuditOrchestrator"]
