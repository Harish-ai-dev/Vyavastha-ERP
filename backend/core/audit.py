"""
Universal Audit Coordinator.
Autonomous Change Data Capture (CDC) and user attribution logging for Vyavastha ERP.
Logs entity mutations transparently during UniversalPersistenceGateway commits.
"""

import json
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Union
from sqlalchemy import text
from sqlalchemy.orm import Session


class UniversalAuditCoordinator:
    """
    Coordinates enterprise audit logging.
    Records who changed what, when, and the exact diff payload.
    """

    @classmethod
    def ensure_table(cls, session: Session) -> None:
        """Ensures the audit_logs table exists."""
        try:
            session.exec(text("""
                CREATE TABLE IF NOT EXISTS audit_logs (
                    id SERIAL PRIMARY KEY,
                    super_user_id INT NOT NULL,
                    user_id Optional[INT],
                    entity_name VARCHAR(64) NOT NULL,
                    record_id VARCHAR(64) NOT NULL,
                    action VARCHAR(16) NOT NULL,
                    changes_json JSONB,
                    ip_address VARCHAR(45),
                    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );
            """))
            session.commit()
        except Exception:
            session.rollback()

    @classmethod
    def record_change(
        cls,
        session: Session,
        tenant_id: Union[int, str, Any],
        user_id: Optional[Union[int, str, Any]],
        entity_name: str,
        record_id: str,
        action: str,  # 'CREATE', 'UPDATE', 'DELETE'
        diff: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None
    ) -> None:
        """
        Records an audit event within the active transaction or sub-transaction.
        Uses a nested savepoint to ensure telemetry never aborts business transactions.
        """
        try:
            with session.begin_nested():
                session.execute(
                    text("""
                        INSERT INTO audit_logs (super_user_id, user_id, entity_name, record_id, action, changes_json, ip_address, timestamp)
                        VALUES (:tenant, :user, :entity, :rec, :action, :changes, :ip, NOW());
                    """),
                    {
                        "tenant": str(tenant_id),
                        "user": str(user_id) if user_id is not None else None,
                        "entity": entity_name,
                        "rec": str(record_id),
                        "action": action.upper(),
                        "changes": json.dumps(diff or {}),
                        "ip": ip_address
                    }
                )
        except Exception:
            # Audit logging operates as non-blocking telemetry; savepoint prevents transaction corruption
            pass


__all__ = ["UniversalAuditCoordinator"]
