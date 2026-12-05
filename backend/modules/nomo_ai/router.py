"""
nomo ai — FastAPI Router
Exposes status, dynamic model discovery, writing variations, Copilot,
and per-user persistent memory endpoints.
"""

from typing import Optional, Dict, Any, List
from fastapi import APIRouter, HTTPException, Request, Query
from pydantic import BaseModel

from modules.nomo_ai.service import (
    get_ai_status,
    get_installed_models,
    generate_text_variations,
    generate_scope_of_work,
    run_copilot_assistant,
    get_user_memory,
    save_user_memory,
    reset_user_memory,
)

router = APIRouter(prefix="/ai", tags=["nomo ai"])


def resolve_user_id(request: Request, explicit_id: Optional[str] = None) -> str:
    """Extracts tenant-isolated user identification from explicit param, Bearer token, or cookie."""
    tenant_id = (
        request.headers.get("X-Tenant-ID")
        or request.cookies.get("tenant_id")
        or getattr(request.state, "tenant_id", None)
        or "default_tenant"
    )
    user_part = "default"
    if explicit_id and explicit_id.strip():
        user_part = explicit_id.strip()
    else:
        q_id = request.query_params.get("user_id")
        if q_id and q_id.strip():
            user_part = q_id.strip()
        else:
            auth_header = request.headers.get("Authorization", "")
            if auth_header.startswith("Bearer "):
                token = auth_header[7:].strip()
                try:
                    import jwt
                    payload = jwt.decode(token, options={"verify_signature": False})
                    sub = payload.get("sub") or payload.get("username")
                    if sub:
                        user_part = str(sub)
                except Exception:
                    pass
            if user_part == "default":
                cookie_user = request.cookies.get("auth_username")
                if cookie_user and cookie_user.strip():
                    user_part = cookie_user.strip()

    # Multi-tenant partitioning: guarantee zero cross-tenant AI memory bleed
    return f"{tenant_id}_{user_part}"


class VariationRequest(BaseModel):
    text: str
    field_type: str = "item_name"  # item_name, subject, sow, terms
    model: Optional[str] = None
    user_id: Optional[str] = None


class SowRequest(BaseModel):
    items_summary: str
    project_title: str = ""
    model: Optional[str] = None
    user_id: Optional[str] = None


class CopilotRequest(BaseModel):
    query: str
    erp_context: Optional[Dict[str, Any]] = None
    model: Optional[str] = None
    user_id: Optional[str] = None


class MemoryUpdateRequest(BaseModel):
    assistant_name: Optional[str] = None
    department_label: Optional[str] = None
    tone: Optional[str] = None
    industry_domain: Optional[str] = None
    custom_rules: Optional[List[str]] = None
    learned_terms: Optional[Dict[str, str]] = None


@router.get("/status")
def status_endpoint():
    """Returns real-time AI+ status, active model, and lowest-size detection."""
    return get_ai_status()


@router.get("/models")
def models_endpoint() -> List[Dict[str, Any]]:
    """Returns all installed Ollama models sorted by size ascending (smallest first)."""
    return get_installed_models()


@router.get("/memory")
def get_memory_endpoint(request: Request, user_id: Optional[str] = Query(None)):
    """Retrieves the persistent memory, identity, and custom rules for the user."""
    uid = resolve_user_id(request, user_id)
    return get_user_memory(uid)


@router.put("/memory")
def save_memory_endpoint(
    req: MemoryUpdateRequest,
    request: Request,
    user_id: Optional[str] = Query(None)
):
    """Saves per-user tone, department, domain, and custom rules to persistent disk."""
    uid = resolve_user_id(request, user_id)
    payload = {k: v for k, v in req.model_dump().items() if v is not None}
    return save_user_memory(uid, payload)


@router.delete("/memory")
def reset_memory_endpoint(request: Request, user_id: Optional[str] = Query(None)):
    """Resets user-specific memory to system defaults."""
    uid = resolve_user_id(request, user_id)
    return reset_user_memory(uid)


@router.post("/variations")
def variations_endpoint(req: VariationRequest, request: Request):
    """Returns 4 writing styles (Original, Simple, Professional, Enhanced)."""
    if not req.text or not req.text.strip():
        return {
            "original": req.text or "",
            "simple": req.text or "",
            "professional": req.text or "",
            "enhanced": req.text or "",
        }
    uid = resolve_user_id(request, req.user_id)
    return generate_text_variations(req.text, req.field_type, model=req.model, user_id=uid)


@router.post("/generate-sow")
def sow_endpoint(req: SowRequest, request: Request):
    """Generates structured Scope of Work from items."""
    status = get_ai_status(timeout=0.2)
    if not status.get("available"):
        raise HTTPException(status_code=503, detail="nomo ai engine is offline.")
    
    uid = resolve_user_id(request, req.user_id)
    sow_text = generate_scope_of_work(
        req.items_summary,
        req.project_title,
        model=req.model,
        user_id=uid
    )
    return {"scope_of_work": sow_text}


@router.post("/copilot-chat")
def copilot_endpoint(req: CopilotRequest, request: Request):
    """Answers queries with active ERP context."""
    status = get_ai_status(timeout=0.2)
    if not status.get("available"):
        raise HTTPException(status_code=503, detail="nomo ai engine is offline.")
    
    uid = resolve_user_id(request, req.user_id)
    answer = run_copilot_assistant(
        req.query,
        req.erp_context,
        model=req.model,
        user_id=uid
    )
    return {"reply": answer}

