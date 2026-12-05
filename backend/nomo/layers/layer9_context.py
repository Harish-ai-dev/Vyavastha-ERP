"""
Layer 9 — NomoRequestContext
Responsibility: Assemble and propagate the verified request context to business logic.
This is the handoff point from the security pipeline to the business domain.
Every service and repository receives a NomoRequestContext — never raw user data.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any, Dict, Optional

from .layer2_identity import NomoIdentity


@dataclass(frozen=True, slots=True)
class NomoRequestContext:
    """
    Immutable, frozen context handed to every business service.
    Contains verified identity, tenant, timing, and request metadata.
    Business logic must not inspect raw HTTP — it uses this context only.
    """
    request_id: str
    identity: Optional[NomoIdentity]
    tenant_id: Optional[Any] = None
    client_ip: Optional[str] = None
    method: str = "GET"
    path: str = "/"
    entry_ns: int = 0                  # perf_counter_ns at request start
    metadata: Dict[str, Any] = field(default_factory=dict)

    @property
    def user_id(self) -> Optional[int]:
        return self.identity.user_id if self.identity else None

    @property
    def username(self) -> Optional[str]:
        return self.identity.username if self.identity else None

    @property
    def role(self) -> str:
        return self.identity.role if self.identity else "anonymous"

    @property
    def is_authenticated(self) -> bool:
        return self.identity is not None

    @property
    def elapsed_ms(self) -> float:
        """Wall-clock milliseconds since request entry."""
        return round((time.perf_counter_ns() - self.entry_ns) / 1_000_000, 3)

    def as_audit_dict(self) -> Dict[str, Any]:
        """Serializable audit representation of the context."""
        return {
            "request_id": self.request_id,
            "user_id": self.user_id,
            "username": self.username,
            "tenant_id": self.tenant_id,
            "role": self.role,
            "method": self.method,
            "path": self.path,
            "client_ip": self.client_ip,
            "elapsed_ms": self.elapsed_ms,
        }


class NomoContextAssembler:
    """
    Assembles a NomoRequestContext from the verified outputs of Layers 1–7.
    Called once per request after all security layers pass.
    """

    @classmethod
    def assemble(
        cls,
        request_id: str,
        identity: Optional[NomoIdentity],
        tenant_id: Optional[int],
        client_ip: Optional[str],
        method: str,
        path: str,
        entry_ns: int,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> NomoRequestContext:
        return NomoRequestContext(
            request_id=request_id,
            identity=identity,
            tenant_id=tenant_id,
            client_ip=client_ip,
            method=method,
            path=path,
            entry_ns=entry_ns,
            metadata=metadata or {},
        )


__all__ = ["NomoRequestContext", "NomoContextAssembler"]
