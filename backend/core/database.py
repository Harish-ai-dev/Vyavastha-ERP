"""
Database Session Management adhering to Hard Rule 7 and Hard Rule 8.
Hard Rule 7: set `set_config('app.tenant_id', :t, true)` inside the SAME session
and transaction the request uses (a get_db dependency after the principal is verified).
Never in a separate middleware session.
Enforces pure Nomo Framework on PostgreSQL 18.
"""

from typing import Generator
from fastapi import Request
from sqlalchemy import text
from nomo.db import Session
from database import engine


def get_db(request: Request) -> Generator[Session, None, None]:
    """
    FastAPI dependency yielding a Session inside an atomic transaction.
    Hard Rule 7: Executes set_config('app.tenant_id', :t, true) inside the
    SAME session and transaction that the request uses.
    Scoped exclusively to PostgreSQL 18.
    """
    with Session(engine) as session:
        principal = getattr(request.state, "principal", None)
        if not principal:
            auth_header = request.headers.get("Authorization") or request.headers.get("authorization")
            raw_token = None
            if auth_header and auth_header.startswith("Bearer "):
                raw_token = auth_header.split(" ", 1)[1].strip()
            elif "access_token" in request.cookies:
                raw_token = request.cookies.get("access_token")
            elif "token" in request.cookies:
                raw_token = request.cookies.get("token")
            if raw_token:
                try:
                    from core.security import verify_es256_token
                    principal = verify_es256_token(raw_token)
                    request.state.principal = principal
                except Exception:
                    pass

        if engine.dialect.name == "postgresql":
            if principal and getattr(principal, "user_id", None):
                session.execute(
                    text("SELECT set_config('app.user_id', :u, true)"),
                    {"u": str(principal.user_id)},
                )
            if principal and getattr(principal, "tenant_id", None):
                session.execute(
                    text("SELECT set_config('app.tenant_id', :t, true)"),
                    {"t": str(principal.tenant_id)},
                )
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise


__all__ = ["engine", "get_db"]
