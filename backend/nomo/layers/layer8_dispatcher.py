"""
Layer 8 — NomoLazyModuleDispatcher
Responsibility: Lazy-load business modules on first access.
Modules are NOT imported at startup. They are imported on first request to their path prefix.
This guarantees <1ms cold-path overhead after the first access per module.
Memory footprint is minimal at startup.
"""
from __future__ import annotations

import importlib
import threading
from typing import Callable, Optional


class NomoLazyModuleDispatcher:
    """
    Lazy module registry.
    Maps URL path prefixes to Python module paths.
    Modules are imported once (singleton) on first access.
    Thread-safe via double-checked locking.
    """

    # Maps path_prefix → module_dotpath
    _ROUTE_REGISTRY: dict[str, str] = {
        "/api/v1/auth":         "modules.auth",
        "/api/v1/sales":        "modules.sales",
        "/api/v1/quotations":   "modules.quotations",
        "/api/v1/inventory":    "modules.inventory",
        "/api/v1/parties":      "modules.parties",
        "/api/v1/accounting":   "modules.accounting",
        "/api/v1/credit-notes": "modules.credit_notes",
        "/api/v1/tenders":      "modules.tenders",
        "/api/v1/admin":        "modules.admin",
        "/api/v1/reports":      "modules.reports",
    }

    def __init__(self) -> None:
        self._loaded: dict[str, object] = {}
        self._lock = threading.Lock()

    def resolve_module(self, path: str) -> Optional[object]:
        """
        Return the already-imported module for this path prefix.
        Import it on first access (lazy). Return None if no match.
        """
        prefix = self._match_prefix(path)
        if prefix is None:
            return None

        if prefix in self._loaded:
            return self._loaded[prefix]

        with self._lock:
            if prefix not in self._loaded:
                module_path = self._ROUTE_REGISTRY[prefix]
                try:
                    self._loaded[prefix] = importlib.import_module(module_path)
                except ImportError as exc:
                    # Module not yet implemented — return None, route will 404 normally
                    print(f"[NOMO LAZY DISPATCH] Module '{module_path}' not found: {exc}")
                    return None
            return self._loaded[prefix]

    def is_registered(self, path: str) -> bool:
        """Check whether path matches any registered module prefix."""
        return self._match_prefix(path) is not None

    def _match_prefix(self, path: str) -> Optional[str]:
        """Find the longest matching prefix."""
        best = ""
        for prefix in self._ROUTE_REGISTRY:
            if path.startswith(prefix) and len(prefix) > len(best):
                best = prefix
        return best or None


# Singleton dispatcher
nomo_dispatcher = NomoLazyModuleDispatcher()

__all__ = ["NomoLazyModuleDispatcher", "nomo_dispatcher"]
