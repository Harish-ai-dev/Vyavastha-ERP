"""
Audit log model for tracking state-changing actions across tenants.
"""
from datetime import datetime, timezone
from typing import Optional
from nomo.db import NomoModel, Field

class AuditLog(NomoModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    super_user_id: int = Field(index=True)
    username: str = Field(index=True)
    method: str
    path: str
    status_code: int
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    payload_hash: Optional[str] = None
    ip_address: Optional[str] = None
