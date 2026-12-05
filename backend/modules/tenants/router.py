"""
Tenant and Setup API Router adhering to Hard Rule 2, 3, 4, and 5.
URL prefix: /api/v1 (zero tenant or username in URLs).
"""

from typing import Dict, List, Optional, Any
from fastapi import APIRouter, Depends, status
from nomo.db import Session

from core.database import get_db
from core.security import Principal, get_current_principal
from modules.tenants.schemas import (
    MeResponse,
    NumberPreviewRequest,
    NumberPreviewResponse,
    SetupRequest,
    SetupResponse,
)
from modules.tenants.services import TenantService
from modules.tenants.statutory import INDIA_STATE_CODES, lookup_gstin_details

router = APIRouter(prefix="/api/v1", tags=["Tenants & Setup"])


@router.get("/me", response_model=MeResponse)
def get_current_user_me(
    principal: Principal = Depends(get_current_principal),
    session: Session = Depends(get_db),
) -> MeResponse:
    """
    Hard Rule 2: Returns authenticated user profile and setup_required flag.
    If setup_required is true, the frontend guard forces navigation to /setup.
    """
    service = TenantService(session)
    return service.get_me(principal)


@router.post("/setup", response_model=SetupResponse, status_code=status.HTTP_201_CREATED)
def setup_organization(
    payload: SetupRequest,
    principal: Principal = Depends(get_current_principal),
    session: Session = Depends(get_db),
) -> SetupResponse:
    """
    Hard Rule 3 & 4:
    Executes idempotent organization setup in ONE atomic transaction.
    Initializes Tenant, Owner Membership, Number Series, and Chart of Accounts.
    """
    service = TenantService(session)
    return service.execute_setup(principal, payload)


@router.post("/setup/preview-number", response_model=NumberPreviewResponse)
def preview_number_series(
    payload: NumberPreviewRequest,
    principal: Principal = Depends(get_current_principal),
    session: Session = Depends(get_db),
) -> NumberPreviewResponse:
    """Live preview and validation of document numbering pattern."""
    service = TenantService(session)
    return service.preview_number_format(payload.format_pattern, payload.sequence)


@router.get("/setup/states", response_model=Dict[str, str])
def list_gst_states() -> Dict[str, str]:
    """Returns official GST State Codes and State Names."""
    return INDIA_STATE_CODES


@router.get("/setup/gstin-lookup")
def lookup_gstin(gstin: str) -> Dict[str, object]:
    """
    Returns auto-fetched and derived statutory profile for a 15-character GSTIN.
    Enables single-click onboarding form auto-population.
    """
    return lookup_gstin_details(gstin)


@router.get("/setup/gstin-directory")
def get_gstin_directory(state_code: Optional[str] = "03", limit: int = 50) -> List[Dict[str, Any]]:
    """
    Returns registered company profiles from the dedicated local SQLite directory.
    Defaults to Punjab ('03') with extensive enterprise coverage.
    """
    from modules.tenants.gst_db import list_companies_by_state, get_db_connection
    if state_code:
        return list_companies_by_state(state_code, limit=limit)
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM gstin_company_directory ORDER BY legal_name ASC LIMIT ?;", (limit,))
        return [dict(r) for r in cursor.fetchall()]
    finally:
        conn.close()


__all__ = ["router"]
