"""
Layer 7 — NomoRateLimiter
Responsibility: Per-identity and per-tenant rate limiting.
Uses in-process sliding window counters (token bucket).
Fast path: single dict lookup + atomic counter check.
No external Redis dependency for the basic tier.
"""
from __future__ import annotations

import time
from collections import defaultdict
from dataclasses import dataclass, field
from threading import Lock
from typing import Optional

from .layer2_identity import NomoIdentity


@dataclass
class _Bucket:
    """Sliding window rate limit bucket."""
    tokens: float
    last_refill: float = field(default_factory=time.monotonic)


class NomoRateLimiter:
    """
    In-process token-bucket rate limiter.
    - 300 requests/minute per identity (authenticated, configurable per-user).
    - 60 requests/minute per IP (anonymous).
    - 10 requests/minute per IP on credential endpoints (login/register/reset-password/renew-key).
    - Write operations (POST/PUT/PATCH/DELETE): consume 3 tokens (1 on auth endpoints).
    - Read operations (GET): consume 1 token.
    # ponytail: in-process buckets; swap _buckets/_user_limits_rpm to Redis for multi-worker API deployments.
    """

    _AUTHENTICATED_RPS: float = 5.0        # 300/min
    _ANONYMOUS_RPS: float = 1.0            # 60/min
    _AUTH_BRUTEFORCE_RPM: int = 10         # 10/min on login/register/reset/renew
    _BUCKET_CAPACITY: float = 300.0
    _WRITE_COST: float = 3.0
    _READ_COST: float = 1.0
    _AUTH_ENDPOINTS = frozenset({"login", "register", "reset-password", "renew-key"})
    _MAX_BUCKETS: int = 5000

    class RateLimitExceeded(Exception):
        def __init__(self, key: str, retry_after: int = 60):
            super().__init__(f"Rate limit exceeded for {key}. Retry after {retry_after} seconds.")
            self.key = key
            self.retry_after = retry_after

    def __init__(self) -> None:
        self._buckets: dict[str, _Bucket] = defaultdict(
            lambda: _Bucket(tokens=self._BUCKET_CAPACITY, last_refill=time.monotonic())
        )
        self._user_limits_rpm: dict[str, int] = {}
        self._lock = Lock()

    def set_user_limit(self, user_id: object, rpm: Optional[int]) -> Optional[int]:
        """Configure or clear a custom requests-per-minute cap for a user ID."""
        uid = str(user_id)
        with self._lock:
            if rpm is None or rpm <= 0:
                self._user_limits_rpm.pop(uid, None)
                return None
            bounded = max(10, min(int(rpm), 6000))
            self._user_limits_rpm[uid] = bounded
            # Reset existing user buckets so updated cap takes effect immediately
            for k in list(self._buckets.keys()):
                if k.startswith(f"user:{uid}:"):
                    self._buckets[k] = _Bucket(tokens=float(bounded), last_refill=time.monotonic())
            return bounded

    def get_user_status(self, user_id: object) -> dict[str, object]:
        """Return active RPM limit and remaining bucket tokens for a user."""
        uid = str(user_id)
        with self._lock:
            rpm = self._user_limits_rpm.get(uid, int(self._BUCKET_CAPACITY))
            rps = rpm / 60.0
            now = time.monotonic()
            remaining = float(rpm)
            for k, bucket in self._buckets.items():
                if k.startswith(f"user:{uid}:"):
                    elapsed = max(0.0, now - bucket.last_refill)
                    remaining = min(float(rpm), bucket.tokens + elapsed * rps)
                    break
            return {
                "user_id": uid,
                "limit_rpm": rpm,
                "custom_limit": uid in self._user_limits_rpm,
                "remaining": max(0, int(remaining)),
            }

    def reset_key(self, key_prefix: str) -> int:
        """Clear matching rate-limit buckets (e.g. 'user:42:' or 'auth:')."""
        with self._lock:
            keys = [k for k in self._buckets if k.startswith(key_prefix)]
            for k in keys:
                del self._buckets[k]
            return len(keys)

    def _evict_stale_locked(self, now: float) -> None:
        if len(self._buckets) <= self._MAX_BUCKETS:
            return
        stale = [k for k, b in self._buckets.items() if (now - b.last_refill) > 3600.0]
        for k in stale:
            del self._buckets[k]

    def check(
        self,
        identity: Optional[NomoIdentity],
        client_ip: Optional[str],
        method: str,
        path: str = "",
    ) -> tuple[int, int, int]:
        """
        Check and consume rate limit tokens.
        Returns (limit_rpm, remaining_tokens, reset_seconds).
        Raises RateLimitExceeded if the bucket is exhausted.
        """
        clean_path = (path or "").split("?")[0].rstrip("/")
        leaf = clean_path.rsplit("/", 1)[-1].lower() if clean_path else ""
        is_auth_sensitive = leaf in self._AUTH_ENDPOINTS and method.upper() == "POST"

        with self._lock:
            now = time.monotonic()
            self._evict_stale_locked(now)

            if is_auth_sensitive:
                key = f"auth:{client_ip or 'unknown'}:{leaf}"
                capacity = float(self._AUTH_BRUTEFORCE_RPM)
                rps = capacity / 60.0
                cost = 1.0
            elif identity:
                uid = str(identity.user_id)
                custom_rpm = self._user_limits_rpm.get(uid)
                capacity = float(custom_rpm) if custom_rpm else self._BUCKET_CAPACITY
                rps = capacity / 60.0
                key = f"user:{identity.user_id}:tenant:{identity.tenant_id}"
                cost = self._WRITE_COST if method.upper() in ("POST", "PUT", "PATCH", "DELETE") else self._READ_COST
            else:
                key = f"anon:{client_ip or 'unknown'}"
                capacity = 60.0
                rps = self._ANONYMOUS_RPS
                cost = self._WRITE_COST if method.upper() in ("POST", "PUT", "PATCH", "DELETE") else self._READ_COST

            bucket = self._buckets.get(key)
            if bucket is None:
                bucket = _Bucket(tokens=capacity, last_refill=now)
                self._buckets[key] = bucket

            elapsed = max(0.0, now - bucket.last_refill)
            bucket.tokens = min(capacity, bucket.tokens + elapsed * rps)
            bucket.last_refill = now

            if bucket.tokens < cost:
                retry_after = max(1, int((cost - bucket.tokens) / max(rps, 0.01)) + 1)
                raise self.RateLimitExceeded(key, retry_after=retry_after)

            bucket.tokens -= cost
            remaining = max(0, int(bucket.tokens))
            reset_seconds = max(1, int((capacity - bucket.tokens) / max(rps, 0.01))) if bucket.tokens < capacity else 0
            return int(capacity), remaining, reset_seconds

    @staticmethod
    def _resolve_key(
        identity: Optional[NomoIdentity],
        client_ip: Optional[str],
    ) -> tuple[str, float]:
        if identity:
            return f"user:{identity.user_id}:tenant:{identity.tenant_id}", NomoRateLimiter._AUTHENTICATED_RPS
        return f"anon:{client_ip or 'unknown'}", NomoRateLimiter._ANONYMOUS_RPS


# Singleton shared across all requests
nomo_rate_limiter = NomoRateLimiter()

__all__ = ["NomoRateLimiter", "nomo_rate_limiter"]
