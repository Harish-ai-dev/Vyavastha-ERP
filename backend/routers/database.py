"""
Database Studio & Table Explorer Router for Nomo Supabase PostgreSQL.
Adheres strictly to Encapsulation, Abstraction, and the Nomo Zero Direct DB Access Policy:
- The user NEVER has direct access to the database under any condition.
- Direct raw SQL execution from API endpoints is permanently BLOCKED.
- All operations must proceed through high-level verification in Nomo layers.
"""

from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from nomo.supabase import supabase
from nomo.db_gate import NomoDatabaseGate, DirectDatabaseAccessForbiddenException
import security
import models.user

router = APIRouter(prefix="/database", tags=["Database Studio"])


class SqlQueryRequest(BaseModel):
    query: str
    limit: Optional[int] = 100


@router.get("/overview")
def get_database_overview(
    current_user: models.user.User = Depends(security.get_current_user),
) -> Dict[str, Any]:
    """Returns database telemetry, active tables, row counts, and health status in a disconnected snapshot."""
    NomoDatabaseGate.verify_request_context(current_user)
    try:
        return supabase.get_database_overview()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database telemetry error: {str(e)}")


@router.get("/tables/{table_name}")
def get_table_details(
    table_name: str,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: models.user.User = Depends(security.get_current_user),
) -> Dict[str, Any]:
    """Returns table column metadata and paginated live rows via disconnected read."""
    NomoDatabaseGate.verify_request_context(current_user)
    try:
        return supabase.get_table_details(table_name=table_name, page=page, limit=limit)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error inspecting table '{table_name}': {str(e)}")


@router.post("/query")
def execute_sql_query(
    req: SqlQueryRequest,
    current_user: models.user.User = Depends(security.get_current_user),
) -> Dict[str, Any]:
    """
    Direct user access to raw database execution is strictly forbidden.
    All data operations must proceed through verified Nomo domain services.
    """
    NomoDatabaseGate.assert_no_direct_sql(req.query)
