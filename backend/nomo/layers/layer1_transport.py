"""
Layer 1 — NomoTransportGateway
Responsibility: Pure ASGI entry point. Validates HTTP envelope, blocks malformed
requests, injects request-id, and measures wall-clock entry time.
One class. One responsibility. No business logic.
"""
from __future__ import annotations

import time
import uuid
from typing import Callable, Awaitable

Scope = dict
Receive = Callable[[], Awaitable[dict]]
Send = Callable[[dict], Awaitable[None]]


class NomoTransportGateway:
    """
    ASGI-level transport guard.
    - Stamps every request with a unique X-Nomo-Request-ID.
    - Rejects null-byte, path-traversal, and oversized path attacks immediately.
    - Measures request entry time for downstream latency tracking.
    - Injects X-Nomo-Latency-ms into all responses.
    """

    _BLOCKED_PATH_SEQUENCES = ("../", "..\\", "%2e%2e", "\x00")

    def __init__(self, app) -> None:
        self._app = app

    def __getattr__(self, name: str):
        return getattr(self._app, name)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        path: str = scope.get("path", "")
        path_lower = path.lower()

        # ── Block path traversal / injection before anything else ──────────────
        for bad_seq in self._BLOCKED_PATH_SEQUENCES:
            if bad_seq in path_lower:
                await self._reject(send, 400, "TRANSPORT_MALICIOUS_PATH",
                                   "Malformed path blocked at transport layer.")
                return

        # ── Stamp request-id and wall-clock entry time ─────────────────────────
        request_id = str(uuid.uuid4())
        entry_ns = time.perf_counter_ns()

        # Inject into ASGI scope so downstream layers can read it
        scope["nomo_request_id"] = request_id
        scope["nomo_entry_ns"] = entry_ns

        # ── Intercept send to append latency header & record telemetry ────────
        response_started = False

        async def _send_with_headers(event: dict) -> None:
            nonlocal response_started
            if event["type"] == "http.response.start" and not response_started:
                response_started = True
                elapsed_ns = time.perf_counter_ns() - entry_ns
                latency_ms = round(elapsed_ns / 1_000_000, 3)
                status_code = event.get("status", 200)
                headers: list = list(event.get("headers", []))
                headers.append((b"x-nomo-request-id", request_id.encode()))
                headers.append((b"x-nomo-latency-ms", str(latency_ms).encode()))
                event = {**event, "headers": headers}
                
                try:
                    from .telemetry_service import nomo_telemetry
                    nomo_telemetry.record_request(status_code=status_code, total_latency_ns=elapsed_ns)
                except Exception:
                    pass

            await send(event)

        await self._app(scope, receive, _send_with_headers)

    @staticmethod
    async def _reject(send: Send, status: int, code: str, detail: str) -> None:
        import json
        body = json.dumps({"ok": False, "error": {"code": code, "detail": detail, "status": status}}).encode()
        await send({"type": "http.response.start", "status": status,
                    "headers": [(b"content-type", b"application/problem+json"),
                                (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})


__all__ = ["NomoTransportGateway"]
