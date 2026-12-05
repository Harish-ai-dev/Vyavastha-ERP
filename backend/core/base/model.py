"""
Tenant Base Model adhering to Hard Rule 10.
Every multi-tenant entity inherits from TenantBaseModel, guaranteeing
id, tenant_id, created_at, and updated_at.
"""

from datetime import datetime, timezone
from typing import Optional
from uuid import UUID, uuid4
from nomo.db import NomoModel, Field


class TenantBaseModel(NomoModel):
    """
    Base model for all tenant-scoped database entities.
    Enforces UUID primary keys, mandatory tenant isolation field, and UTC timestamps.
    """
    __abstract__ = True

    id: UUID = Field(
        default_factory=uuid4,
        primary_key=True,
        index=True,
        nullable=False,
    )
    tenant_id: UUID = Field(
        index=True,
        nullable=False,
        description="Tenant boundary identifier; enforced by PostgreSQL Row-Level Security (RLS).",
    )
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = ["TenantBaseModel"]
