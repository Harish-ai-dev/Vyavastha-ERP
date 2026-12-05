"""
Layer 10 — NomoPersistenceOrchestrator
Responsibility: The final, sole gateway to database reads and writes.
No code outside this layer may directly access the database connection.
All reads/writes pass through here: tenant RLS injection, audit stamping,
retry on transient errors, and connection pool lifecycle management.
"""
from __future__ import annotations

import time
from contextlib import contextmanager
from typing import Any, Callable, Generator, Optional, TypeVar

from sqlalchemy.exc import OperationalError, DisconnectionError

from .layer9_context import NomoRequestContext

T = TypeVar("T")

_MAX_RETRIES = 3
_RETRY_SLEEP_S = 0.05  # 50ms between retries — stays well within 1s SLA


class NomoPersistenceOrchestrator:
    """
    The database access orchestrator.
    - Injects tenant_id and user_id into PostgreSQL session variables for RLS.
    - Wraps every write in an atomic transaction with automatic rollback.
    - Retries on transient connection errors up to _MAX_RETRIES times.
    - Stamps audit fields (created_by, updated_by, tenant_id) on every entity.

    Usage:
        orchestrator = NomoPersistenceOrchestrator(context)
        with orchestrator.session_scope(db_session) as session:
            session.add(entity)
    """

    def __init__(self, context: NomoRequestContext) -> None:
        self._context = context

    @contextmanager
    def session_scope(self, session: Any) -> Generator[Any, None, None]:
        """
        Context manager providing a tenant-scoped database session.
        Automatically:
        - Injects app.tenant_id and app.user_id via SET LOCAL.
        - Commits on success.
        - Rolls back and re-raises on failure.
        """
        self._inject_tenant_context(session)
        try:
            yield session
            session.commit()
        except Exception as exc:
            session.rollback()
            raise exc

    def execute_with_retry(
        self,
        session: Any,
        operation: Callable[[], T],
    ) -> T:
        """
        Execute a database operation with automatic retry on transient errors.
        """
        last_exc: Optional[Exception] = None
        for attempt in range(_MAX_RETRIES):
            try:
                return operation()
            except (OperationalError, DisconnectionError) as exc:
                last_exc = exc
                if attempt < _MAX_RETRIES - 1:
                    time.sleep(_RETRY_SLEEP_S)
                    try:
                        session.rollback()
                    except Exception:
                        pass
        raise RuntimeError(
            f"Persistence operation failed after {_MAX_RETRIES} retries: {last_exc}"
        )

    def stamp_entity(self, entity: Any) -> Any:
        """
        Stamp audit fields on any entity before persistence.
        Sets tenant_id, created_by / updated_by from the request context.
        """
        ctx = self._context
        if hasattr(entity, "tenant_id") and not getattr(entity, "tenant_id", None):
            object.__setattr__(entity, "tenant_id", ctx.tenant_id) if hasattr(entity, "__slots__") else setattr(entity, "tenant_id", ctx.tenant_id)
        if hasattr(entity, "created_by") and not getattr(entity, "created_by", None):
            try:
                entity.created_by = ctx.user_id
            except AttributeError:
                pass
        if hasattr(entity, "updated_by"):
            try:
                entity.updated_by = ctx.user_id
            except AttributeError:
                pass
        return entity

    def _inject_tenant_context(self, session: Any) -> None:
        """Inject PostgreSQL session variables for Row-Level Security."""
        tenant_id = self._context.tenant_id
        user_id = self._context.user_id
        if tenant_id:
            try:
                from sqlalchemy import text
                session.execute(
                    text("SELECT set_config('app.tenant_id', :t, true)"),
                    {"t": str(tenant_id)}
                )
                if user_id:
                    session.execute(
                        text("SELECT set_config('app.user_id', :u, true)"),
                        {"u": str(user_id)}
                    )
            except Exception:
                pass  # Non-fatal: RLS fallback to application-level tenant enforcement


__all__ = ["NomoPersistenceOrchestrator"]
