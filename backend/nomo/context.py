"""
Nomo Context — AI Agent Memory & Context Engineering Layer.
Implements the filesystem-based context pattern from context-engineering-collection.
Provides scratchpad, long-term memory, and event trails per tenant.
"""
import json
from pathlib import Path
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

BASE_CONTEXT_DIR = Path(__file__).parent.parent / "nomo_context"

class NomoContext:
    """Manages agent context and memory for a specific tenant."""

    def __init__(self, tenant_id: int):
        self.tenant_id = tenant_id
        self.tenant_dir = BASE_CONTEXT_DIR / str(tenant_id)
        self.tenant_dir.mkdir(parents=True, exist_ok=True)
        self.scratch_file = self.tenant_dir / "scratch.json"
        self.knowledge_file = self.tenant_dir / "knowledge.json"
        self.log_file = self.tenant_dir / "agent_log.jsonl"
        self._ensure_files()

    def _ensure_files(self):
        if not self.scratch_file.exists():
            self.scratch_file.write_text("{}", encoding="utf-8")
        if not self.knowledge_file.exists():
            self.knowledge_file.write_text("[]", encoding="utf-8")
        if not self.log_file.exists():
            self.log_file.touch()

    def get_scratch(self, key: str, default: Any = None) -> Any:
        """Reads a key from short-term working scratchpad."""
        try:
            data = json.loads(self.scratch_file.read_text(encoding="utf-8"))
            return data.get(key, default)
        except Exception:
            return default

    def set_scratch(self, key: str, value: Any):
        """Sets a key in short-term working scratchpad."""
        try:
            data = json.loads(self.scratch_file.read_text(encoding="utf-8"))
        except Exception:
            data = {}
        data[key] = value
        self.scratch_file.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def remember(self, fact: str, category: str = "general", metadata: Optional[Dict] = None):
        """Stores a persistent fact into long-term knowledge memory."""
        try:
            knowledge = json.loads(self.knowledge_file.read_text(encoding="utf-8"))
        except Exception:
            knowledge = []
        entry = {
            "fact": fact,
            "category": category,
            "metadata": metadata or {},
            "recorded_at": datetime.now(timezone.utc).isoformat()
        }
        knowledge.append(entry)
        self.knowledge_file.write_text(json.dumps(knowledge, indent=2), encoding="utf-8")

    def recall(self, category: Optional[str] = None) -> List[Dict]:
        """Recalls knowledge, optionally filtered by category."""
        try:
            knowledge = json.loads(self.knowledge_file.read_text(encoding="utf-8"))
            if category:
                return [k for k in knowledge if k.get("category") == category]
            return knowledge
        except Exception:
            return []

    def log_event(self, action: str, details: Dict[str, Any]):
        """Appends an event to the append-only agent audit log."""
        record = {
            "action": action,
            "details": details,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        with open(self.log_file, "a", encoding="utf-8") as f:
            f.write(json.dumps(record) + "\n")

def get_tenant_context(tenant_id: int) -> NomoContext:
    """Factory helper to obtain the context manager for a tenant."""
    return NomoContext(tenant_id=tenant_id)
