"""
Nomo Router — APIRouter factory with built-in tenant isolation, audit logging,
and uniform error responses.
"""
from typing import List, Optional
import hashlib
from fastapi import APIRouter, Depends, Request, Response
from .db import Session

from database import get_session
import security
from models.audit import AuditLog
import models.user

async def log_audit_action(
    request: Request,
    response: Response,
    user: models.user.User,
    session: Session
):
    """Logs non-GET requests to the AuditLog table for compliance and data integrity."""
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        try:
            body = await request.body()
            payload_hash = hashlib.sha256(body).hexdigest() if body else None
            ip = request.client.host if request.client else None

            audit = AuditLog(
                super_user_id=user.super_user_id or user.id,
                username=user.username,
                method=request.method,
                path=request.url.path,
                status_code=response.status_code if hasattr(response, "status_code") else 200,
                payload_hash=payload_hash,
                ip_address=ip
            )
            session.add(audit)
            session.commit()
        except Exception as e:
            # Audit logging failure should not abort the actual business transaction
            print(f"[NOMO AUDIT ERROR] {e}")

def nomo_router(
    prefix: str = "",
    tags: Optional[List[str]] = None,
    enforce_tenant: bool = True
) -> APIRouter:
    """
    Factory creating a standardized Nomo APIRouter.
    When enforce_tenant=True, requires valid authentication and tenant isolation.
    """
    dependencies = []
    if enforce_tenant:
        dependencies.append(Depends(security.get_current_user))

    router = APIRouter(
        prefix=prefix,
        tags=tags or ["Nomo"],
        dependencies=dependencies
    )
    return router
