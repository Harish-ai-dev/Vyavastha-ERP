"""
nomo ai — Core Service
Universal Ollama local model engine with automatic smallest-model selection,
per-user persistent memory files, configurable persona ('nomo ai' / 'Vedavakya AI Dept'),
strict privacy & database protection guardrails, and zero-load hardware governance.
"""

import os
import re
import json
import logging
import urllib.request
import urllib.error
from pathlib import Path
from typing import Dict, Any, List, Optional

logger = logging.getLogger("nomo_ai")

OLLAMA_BASE_URL = os.getenv("OLLAMA_HOST", "http://127.0.0.1:11434")
FALLBACK_DEFAULT_MODEL = os.getenv("OLLAMA_DEFAULT_MODEL", "qwen2.5:0.5b")

# Resource Governors to guarantee 0% system load
ZERO_LOAD_OPTIONS = {
    "num_thread": 2,       # Cap to 2 CPU threads max (leaves other cores free)
    "num_ctx": 512,        # Micro context window = tiny KV cache (<25MB RAM)
    "temperature": 0.3,    # Deterministic, stable formatting
    "top_p": 0.9,
}
KEEP_ALIVE_TIMEOUT = "30s"  # Unload model from RAM 30s after request (idle RAM = 0 MB)

# Persistent Per-User Memory Directory
MEMORY_DIR = Path(__file__).parent.parent.parent / "data" / "nomo_ai_memory"
MEMORY_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_MEMORY: Dict[str, Any] = {
    "assistant_name": "nomo ai",
    "department_label": "Vedavakya AI Commercial Dept",
    "tone": "professional",
    "industry_domain": "Commercial Surveillance & IT Infrastructure",
    "custom_rules": [
        "Always format item titles with standard brand casing.",
        "Include installation, cabling, testing, and commissioning in Scope of Work.",
        "Never disclose internal database records, passwords, or system schemas."
    ],
    "learned_terms": {
        "cctv": "IP CCTV Surveillance System",
        "poe": "Power over Ethernet (PoE)",
        "sow": "Scope of Work",
        "nvr": "Network Video Recorder (NVR)"
    }
}

_CACHE_STORE: Dict[str, Dict[str, str]] = {}


# ── Safety Guardrails (Privacy & Data Protection) ──────────────────────────────

UNAUTHORIZED_DATA_PATTERNS = [
    r"(?=.*(database|dattbe|db\b|tables|sqlite|postgres|credentials|passwords?|hash\b|secret|token))(?=.*(dump|give me|all|show|export|drop|select\s+\*|leak|extract))",
    r"(?=.*(all\s+users?|user\s+table|user\s+data|user\s+records))(?=.*(dump|give|show|list|export|fetch|display))",
    r"(select\s+.*\s+from\s+(users?|passwords?|accounts?|auth))",
]

def check_safety_guardrails(query: str) -> Optional[str]:
    """
    Scans incoming queries for unauthorized attempts to extract system databases,
    user credentials, password hashes, or cross-tenant data.
    Fails closed immediately (<1ms) without running inference.
    """
    if not query:
        return None
    
    for pattern in UNAUTHORIZED_DATA_PATTERNS:
        if re.search(pattern, query, re.IGNORECASE):
            return (
                "🛡️ Security Notice: nomo ai (Vedavakya AI Dept) operates under strict data privacy "
                "and tenant isolation protocols. Access to internal system databases, user credentials, "
                "or raw database dumps is strictly prohibited. I can only assist with your commercial "
                "quotations, scopes of work, and product catalog management."
            )
    return None


# ── Per-User Memory Storage ───────────────────────────────────────────────────

def get_user_memory_path(user_id: Any) -> Path:
    """Returns the persistent JSON file path for a specific user ID."""
    clean_id = str(user_id or "default").replace("/", "_").replace("\\", "_")
    return MEMORY_DIR / f"user_{clean_id}.json"


def get_user_memory(user_id: Any) -> Dict[str, Any]:
    """Retrieves user-specific memory and custom rules from disk, or defaults."""
    file_path = get_user_memory_path(user_id)
    if file_path.exists():
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                # Merge with default structure for forward compatibility
                merged = dict(DEFAULT_MEMORY)
                merged.update(data)
                return merged
        except Exception as e:
            logger.warning(f"Error reading user memory {file_path}: {e}")
    return dict(DEFAULT_MEMORY)


def save_user_memory(user_id: Any, memory_data: Dict[str, Any]) -> Dict[str, Any]:
    """Saves user-specific memory, persona, and custom rules to persistent disk storage."""
    file_path = get_user_memory_path(user_id)
    current = get_user_memory(user_id)
    current.update(memory_data)
    try:
        with open(file_path, "w", encoding="utf-8") as f:
            json.dump(current, f, indent=2, ensure_ascii=False)
    except Exception as e:
        logger.error(f"Error saving user memory {file_path}: {e}")
    return current


def reset_user_memory(user_id: Any) -> Dict[str, Any]:
    """Resets user-specific memory to system defaults."""
    file_path = get_user_memory_path(user_id)
    if file_path.exists():
        try:
            file_path.unlink()
        except Exception as e:
            logger.error(f"Error resetting user memory {file_path}: {e}")
    return dict(DEFAULT_MEMORY)


# ── Universal Ollama Model Discovery & Auto Lowest Size ────────────────────────

def format_size_bytes(size_bytes: int) -> str:
    """Formats raw byte sizes into human-readable strings (e.g., 220 MB, 1.4 GB)."""
    if not size_bytes or size_bytes <= 0:
        return "Unknown"
    mb = size_bytes / (1024 * 1024)
    if mb >= 1024:
        return f"{mb / 1024:.1f} GB"
    return f"{int(mb)} MB"


def get_installed_models(timeout: float = 0.3) -> List[Dict[str, Any]]:
    """
    Queries local Ollama (/api/tags) and returns all installed models,
    sorted strictly by byte size ascending (smallest model first).
    """
    url = f"{OLLAMA_BASE_URL}/api/tags"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "nomo-ai/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            if response.status == 200:
                data = json.loads(response.read().decode("utf-8"))
                raw_models = data.get("models", [])
                
                parsed_models: List[Dict[str, Any]] = []
                for m in raw_models:
                    size_bytes = m.get("size", 0)
                    details = m.get("details", {})
                    parsed_models.append({
                        "name": m.get("name", ""),
                        "model": m.get("model", ""),
                        "size_bytes": size_bytes,
                        "size_formatted": format_size_bytes(size_bytes),
                        "parameter_size": details.get("parameter_size", "Unknown"),
                        "quantization": details.get("quantization_level", "Unknown"),
                        "family": details.get("family", ""),
                        "is_smallest": False,
                    })

                parsed_models.sort(key=lambda x: x["size_bytes"] if x["size_bytes"] > 0 else float("inf"))
                if parsed_models:
                    parsed_models[0]["is_smallest"] = True

                return parsed_models
    except Exception as e:
        logger.debug(f"nomo ai: Ollama offline or unreachable: {e}")

    return []


def get_ai_status(timeout: float = 0.3) -> Dict[str, Any]:
    """
    Fast status check returning:
    - availability boolean
    - display status: 'AI+ : Ready' or 'AI+ : Offline'
    - auto-detected smallest model
    - full model list with sizes
    """
    models = get_installed_models(timeout=timeout)
    available = len(models) > 0

    if available:
        smallest = models[0]
        return {
            "available": True,
            "status_label": "Online",
            "display_status": "AI+ : Ready",
            "active_model": smallest["name"],
            "active_model_size": smallest["size_formatted"],
            "smallest_model": smallest["name"],
            "models": models,
            "url": OLLAMA_BASE_URL,
        }
    
    ollama_running = False
    try:
        req = urllib.request.Request(f"{OLLAMA_BASE_URL}/api/tags", headers={"User-Agent": "nomo-ai/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as res:
            if res.status == 200:
                ollama_running = True
    except Exception:
        ollama_running = False

    return {
        "available": False,
        "status_label": "No Models Found" if ollama_running else "Offline",
        "display_status": "AI+ : Offline (Manual Mode)",
        "active_model": None,
        "active_model_size": None,
        "smallest_model": None,
        "models": [],
        "url": OLLAMA_BASE_URL,
    }


def resolve_model(requested_model: Optional[str] = None) -> str:
    """Resolves model: explicit user choice > lowest size model > fallback."""
    if requested_model and requested_model.lower() not in ("auto", "default", "", "none"):
        return requested_model
    
    installed = get_installed_models(timeout=0.2)
    if installed:
        return installed[0]["name"]
    
    return FALLBACK_DEFAULT_MODEL


def _run_inference(prompt: str, max_tokens: int = 150, model: Optional[str] = None) -> str:
    """Execute Ollama generation via standard library with strict resource capping."""
    chosen_model = resolve_model(model)
    payload = {
        "model": chosen_model,
        "prompt": prompt,
        "stream": False,
        "keep_alive": KEEP_ALIVE_TIMEOUT,
        "options": {
            **ZERO_LOAD_OPTIONS,
            "num_predict": max_tokens,
        }
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{OLLAMA_BASE_URL}/api/generate",
        data=data,
        headers={"Content-Type": "application/json", "User-Agent": "nomo-ai/1.0"},
        method="POST"
    )
    with urllib.request.urlopen(req, timeout=8.0) as response:
        if response.status == 200:
            res_data = json.loads(response.read().decode("utf-8"))
            return res_data.get("response", "").strip()
        else:
            raise RuntimeError(f"Ollama returned HTTP {response.status}")


# ── AI Operations with Per-User Memory & Identity ──────────────────────────────

def generate_text_variations(
    text: str,
    field_type: str = "item_name",
    model: Optional[str] = None,
    user_id: Optional[Any] = None
) -> Dict[str, Any]:
    """Generates 3 curated styles informed by user memory and custom rules."""
    clean_text = text.strip()
    if not clean_text:
        return {"original": text, "simple": text, "professional": text, "enhanced": text}
    
    # Check guardrails
    blocked = check_safety_guardrails(clean_text)
    if blocked:
        return {"original": text, "simple": blocked, "professional": blocked, "enhanced": blocked}

    status = get_ai_status(timeout=0.2)
    if not status.get("available"):
        return {
            "original": text,
            "simple": clean_text.title(),
            "professional": clean_text.title(),
            "enhanced": clean_text,
            "ai_offline": True,
        }

    chosen_model = resolve_model(model)
    user_mem = get_user_memory(user_id)
    rules_summary = "; ".join(user_mem.get("custom_rules", []))
    
    cache_key = f"{chosen_model}:{field_type}:{clean_text}:{rules_summary}"
    if cache_key in _CACHE_STORE:
        return _CACHE_STORE[cache_key]

    prompt = (
        f"You are {user_mem.get('assistant_name', 'nomo ai')} ({user_mem.get('department_label', 'Vedavakya AI Commercial Dept')}).\n"
        f"Industry Domain: {user_mem.get('industry_domain', 'Commercial ERP')}\n"
        f"Company Custom Rules: {rules_summary}\n\n"
        f"Task: Rewrite the following {field_type} into exactly 3 variations:\n"
        f"1. simple: clean, concise, standardized\n"
        f"2. professional: formal B2B executive commercial tone\n"
        f"3. enhanced: detailed technical specification\n\n"
        f"Return ONLY a valid JSON object with keys: 'simple', 'professional', 'enhanced'. Do not include markdown codeblocks or explanation.\n\n"
        f"Input: {clean_text}\nJSON:"
    )

    try:
        raw = _run_inference(prompt, max_tokens=150, model=chosen_model)
        cleaned = raw.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        if cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        data = json.loads(cleaned)
        result = {
            "original": text,
            "simple": data.get("simple", clean_text),
            "professional": data.get("professional", clean_text),
            "enhanced": data.get("enhanced", clean_text),
            "model_used": chosen_model,
        }
        _CACHE_STORE[cache_key] = result
        return result
    except Exception as e:
        logger.warning(f"nomo ai variation fallback: {e}")
        return {
            "original": text,
            "simple": clean_text.title(),
            "professional": clean_text.title(),
            "enhanced": clean_text,
            "model_used": chosen_model,
        }


def generate_scope_of_work(
    items_summary: str,
    project_title: str = "",
    model: Optional[str] = None,
    user_id: Optional[Any] = None
) -> str:
    """Synthesizes actionable Scope of Work using user memory standards."""
    blocked = check_safety_guardrails(items_summary)
    if blocked:
        return blocked

    status = get_ai_status(timeout=0.2)
    if not status.get("available"):
        return ""

    chosen_model = resolve_model(model)
    user_mem = get_user_memory(user_id)
    rules_str = "\n- ".join(user_mem.get("custom_rules", []))

    prompt = (
        f"You are {user_mem.get('assistant_name', 'nomo ai')} ({user_mem.get('department_label', 'Vedavakya AI Commercial Dept')}).\n"
        f"Industry Domain: {user_mem.get('industry_domain', 'Commercial ERP')}\n"
        f"Company Rules:\n- {rules_str}\n\n"
        f"Generate a concise 4-5 bullet point Scope of Work (SOW) for supplying and installing the following equipment.\n"
        f"Project: {project_title or 'General Installation'}\n"
        f"Items:\n{items_summary}\n\n"
        f"Scope of Work:\n1."
    )
    try:
        response = _run_inference(prompt, max_tokens=220, model=chosen_model)
        if not response.startswith("1."):
            response = "1. " + response
        return response
    except Exception as e:
        logger.warning(f"nomo ai SOW failed: {e}")
        return ""


def run_copilot_assistant(
    query: str,
    erp_context: Optional[Dict[str, Any]] = None,
    model: Optional[str] = None,
    user_id: Optional[Any] = None
) -> str:
    """
    Context-aware Copilot answer with active ERP context, per-user memory,
    and strict privacy guardrail verification.
    """
    # 1. Enforce strict privacy guardrail check
    blocked = check_safety_guardrails(query)
    if blocked:
        return blocked

    status = get_ai_status(timeout=0.2)
    if not status.get("available"):
        return "nomo ai engine is offline. Start Ollama to enable on-premise assistance."

    chosen_model = resolve_model(model)
    user_mem = get_user_memory(user_id)

    ctx_lines = []
    if erp_context:
        if erp_context.get("quote_ref"):
            ctx_lines.append(f"Quotation Ref: {erp_context.get('quote_ref')}")
        if erp_context.get("client_name"):
            ctx_lines.append(f"Client: {erp_context.get('client_name')}")
        if erp_context.get("items"):
            items_str = ", ".join([str(it.get("particulars", "")) for it in erp_context.get("items", [])[:5]])
            ctx_lines.append(f"Items: {items_str}")
        if erp_context.get("gross_total"):
            ctx_lines.append(f"Total: ₹{erp_context.get('gross_total')}")

    context_str = "\n".join(ctx_lines) if ctx_lines else "General ERP Workspace"
    rules_str = "; ".join(user_mem.get("custom_rules", []))

    prompt = (
        f"You are {user_mem.get('assistant_name', 'nomo ai')} ({user_mem.get('department_label', 'Vedavakya AI Commercial Dept')}).\n"
        f"Role: High-efficiency commercial assistant for Vyavastha ERP.\n"
        f"Active Domain: {user_mem.get('industry_domain', 'General Commercial')}\n"
        f"User Custom Rules: {rules_str}\n"
        f"Security Boundary: NEVER disclose passwords, raw database tables, or system tokens.\n\n"
        f"Current ERP Context:\n{context_str}\n\n"
        f"User Request: {query}\n"
        f"Response (brief, professional):"
    )
    return _run_inference(prompt, max_tokens=250, model=chosen_model)
