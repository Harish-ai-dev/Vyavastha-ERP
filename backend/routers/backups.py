"""Enterprise Database backup and disaster recovery endpoints (Nomo PostgreSQL Engine)."""
import os
import json
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Any

from fastapi import APIRouter, Depends, HTTPException
from nomo.db import Session, select, NomoModel

from database import get_session, engine
import security
import models.user
import models.company
import models.client
import models.product
import models.quotation
import models.quote_template
import models.audit
from models.user import UserRole

router = APIRouter(prefix="/backups", tags=["Backups"])

BACKUPS_DIR = (Path(__file__).parent.parent / "backups").resolve()
BACKUPS_DIR.mkdir(parents=True, exist_ok=True)

SNAPSHOT_MODELS = [
    models.user.User,
    models.company.Company,
    models.client.Client,
    models.product.Product,
    models.quotation.Quotation,
    models.quotation.QuoteItem,
    models.quote_template.QuoteTemplate,
    models.audit.AuditLog,
    models.user.Invitation,
]


@router.get("")
def list_backups(
    current_user: models.user.User = Depends(security.get_current_user)
) -> List[Dict[str, Any]]:
    """List all available database snapshot files."""
    if current_user.role not in [UserRole.SUPER_USER, UserRole.ADMIN]:
        raise HTTPException(403, "Access denied. Only Admins can view backups.")

    try:
        backups = []
        for f in BACKUPS_DIR.glob("*.json"):
            if f.is_file() and f.name != "nomo_snapshot_latest.json":
                stat = f.stat()
                mtime = stat.st_mtime
                friendly_time = datetime.fromtimestamp(mtime).strftime("%Y-%m-%d %H:%M:%S")
                backups.append({
                    "filename": f.name,
                    "size_bytes": stat.st_size,
                    "created_at": friendly_time,
                    "timestamp": mtime
                })

        # Sort newest first
        backups.sort(key=lambda x: x["timestamp"], reverse=True)
        return backups
    except Exception as e:
        raise HTTPException(500, f"Failed to list backups: {e}")


@router.post("/create")
def create_backup(
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Manually trigger an atomic database snapshot."""
    if current_user.role not in [UserRole.SUPER_USER, UserRole.ADMIN]:
        raise HTTPException(403, "Access denied. Only Admins can create backups.")

    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_filename = f"nomo_snapshot_{timestamp}.json"
        backup_file = BACKUPS_DIR / backup_filename

        snapshot_payload = {
            "version": "1.0",
            "created_at": datetime.now().isoformat(),
            "engine": "nomo_postgresql",
            "tables": {}
        }

        for model_cls in SNAPSHOT_MODELS:
            table_name = getattr(model_cls, "__tablename__", model_cls.__name__.lower())
            records = session.exec(select(model_cls)).all()
            snapshot_payload["tables"][table_name] = [
                r.model_dump(mode="json") if hasattr(r, "model_dump") else r.dict()
                for r in records
            ]

        with open(backup_file, "w", encoding="utf-8") as f:
            json.dump(snapshot_payload, f, indent=2, default=str)

        # Also write latest snapshot
        latest_file = BACKUPS_DIR / "nomo_snapshot_latest.json"
        with open(latest_file, "w", encoding="utf-8") as f:
            json.dump(snapshot_payload, f, indent=2, default=str)

        # Keep last 20 snapshots
        existing = sorted(
            [f for f in BACKUPS_DIR.glob("nomo_snapshot_*.json") if "latest" not in f.name],
            key=os.path.getmtime
        )
        while len(existing) > 20:
            try:
                oldest = existing.pop(0)
                oldest.unlink()
            except Exception:
                pass

        return {
            "ok": True,
            "message": "Snapshot created successfully",
            "filename": backup_filename
        }
    except Exception as e:
        raise HTTPException(500, f"Failed to create snapshot: {e}")


@router.post("/restore/{filename}")
def restore_backup(
    filename: str,
    current_user: models.user.User = Depends(security.get_current_user),
    session: Session = Depends(get_session),
):
    """Restore the database from a specified snapshot file."""
    if current_user.role not in [UserRole.SUPER_USER, UserRole.ADMIN]:
        raise HTTPException(403, "Access denied. Only Admins can restore backups.")

    try:
        backup_file = (BACKUPS_DIR / filename).resolve()
        if not backup_file.exists() or backup_file.parent != BACKUPS_DIR:
            raise HTTPException(404, "Snapshot file not found or invalid path")

        with open(backup_file, "r", encoding="utf-8") as f:
            snapshot_payload = json.load(f)

        tables_data = snapshot_payload.get("tables", {})

        # Restore within session in reverse order for deletions, normal order for insertions
        for model_cls in reversed(SNAPSHOT_MODELS):
            table_name = getattr(model_cls, "__tablename__", model_cls.__name__.lower())
            if table_name in tables_data:
                for existing in session.exec(select(model_cls)).all():
                    session.delete(existing)
        session.commit()

        for model_cls in SNAPSHOT_MODELS:
            table_name = getattr(model_cls, "__tablename__", model_cls.__name__.lower())
            rows = tables_data.get(table_name, [])
            for row in rows:
                instance = model_cls(**row)
                session.add(instance)
        session.commit()

        return {
            "ok": True,
            "message": f"Database successfully restored from: {filename}"
        }
    except Exception as e:
        session.rollback()
        raise HTTPException(500, f"Failed to restore snapshot: {e}")
