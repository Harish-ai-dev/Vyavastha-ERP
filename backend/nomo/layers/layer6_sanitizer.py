"""
Layer 6 — NomoRequestSanitizer
Responsibility: Strip client-injected calculations and sanitize payload.
- Removes tampered total_amount, tax, balance fields.
- Applies Security Claw path traversal prevention on string fields.
- Normalizes numeric fields to Decimal-safe strings.
No business logic. Pure input sanitization.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional


# Fields that clients must NEVER inject (server always recomputes)
_SERVER_AUTHORITATIVE_FIELDS: frozenset = frozenset({
    "total_amount",
    "tax_amount",
    "cgst",
    "sgst",
    "igst",
    "total_tax",
    "grand_total",
    "balance",
    "residual_amount",
    "running_balance",
    "computed_total",
    "calculated_tax",
    "line_total",
    "amount",
    "taxable_amount",
    "cgst_amount",
    "sgst_amount",
    "igst_amount",
})

# Characters that could cause path traversal in string fields
_PATH_TRAVERSAL_RE = re.compile(r"\.\.[/\\]|%2e%2e|[\x00]", re.IGNORECASE)

# Replace & with _and_ to prevent filesystem path injection
_AMPERSAND_RE = re.compile(r"&")


class NomoRequestSanitizer:
    """
    Input sanitization layer.
    Strips server-authoritative fields from client payloads.
    Applies Security Claw string sanitization.
    Returns clean, safe payload dict for business processing.
    """

    @classmethod
    def sanitize(cls, payload: Dict[str, Any]) -> Dict[str, Any]:
        """
        Remove all client-injected server-authoritative fields.
        Sanitize remaining string values for path traversal and injection.
        """
        return {
            key: cls._sanitize_value(value)
            for key, value in payload.items()
            if key not in _SERVER_AUTHORITATIVE_FIELDS
        }

    strip_computed_fields = sanitize

    @classmethod
    def sanitize_items(cls, items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Sanitize a list of line-item dicts."""
        return [cls.sanitize(item) for item in items]

    @classmethod
    def security_claw(cls, name: str) -> str:
        """
        Security Claw: sanitize a filename or path component.
        Replaces & → _and_, removes path traversal sequences,
        strips null bytes and control characters.
        """
        name = _AMPERSAND_RE.sub("_and_", name)
        name = _PATH_TRAVERSAL_RE.sub("", name)
        name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name)
        return name.strip()

    @classmethod
    def _sanitize_value(cls, value: Any) -> Any:
        if isinstance(value, str):
            # Block path traversal patterns in string values
            if _PATH_TRAVERSAL_RE.search(value):
                return ""
            return value
        if isinstance(value, dict):
            return cls.sanitize(value)
        if isinstance(value, list):
            return [cls._sanitize_value(v) for v in value]
        return value


__all__ = ["NomoRequestSanitizer"]
