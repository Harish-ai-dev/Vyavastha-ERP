"""
Migration API Router under /api/v1/migration.
Provides high-performance endpoints for generic desktop accounting data migration.
"""

from fastapi import APIRouter, Depends, status
from nomo.db import Session

from core.database import get_db
from core.security import Principal, require_setup_completed
from modules.migration.desktop_importer import DesktopDataImporter
from modules.migration.schemas import (
    DesktopMigrationPayload,
    DesktopMigrationResponse,
)

router = APIRouter(prefix="/api/v1/migration", tags=["Data Migration & Legacy Importers"])


@router.post("/desktop", response_model=DesktopMigrationResponse, status_code=status.HTTP_200_OK)
def migrate_desktop_accounting_data(
    payload: DesktopMigrationPayload,
    principal: Principal = Depends(require_setup_completed),
    session: Session = Depends(get_db),
) -> DesktopMigrationResponse:
    """
    Imports accounts, item catalog, parties, and opening balance journals
    from generic desktop accounting exports into the tenant organization.
    """
    result = DesktopDataImporter.import_all(
        session=session,
        tenant_id=principal.tenant_id,
        payload=payload.model_dump(),
    )

    return DesktopMigrationResponse(
        status="SUCCESS",
        tenant_id=principal.tenant_id,
        accounts_imported=result["accounts_imported"],
        items_imported=result["items_imported"],
        parties_imported=result["parties_imported"],
        opening_journal_id=result["opening_journal_id"],
        summary={
            "accounts_count": result["accounts_imported"],
            "items_count": result["items_imported"],
            "parties_count": result["parties_imported"],
        },
    )


__all__ = ["router"]
