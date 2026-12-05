"""
Layer: Nomo Telemetry Collector
Responsibility: High-performance, lock-minimized aggregation of per-layer execution latencies,
throughput, error rates, and hardware security seals.
One class. One responsibility. No business logic.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Dict, Any, Optional
import threading


@dataclass
class LayerTimingMetric:
    """Tracks latency statistics for an individual Nomo layer."""
    layer_name: str
    total_calls: int = 0
    total_time_ns: int = 0
    min_time_ns: int = 999_999_999
    max_time_ns: int = 0

    def record(self, elapsed_ns: int) -> None:
        self.total_calls += 1
        self.total_time_ns += elapsed_ns
        if elapsed_ns < self.min_time_ns:
            self.min_time_ns = elapsed_ns
        if elapsed_ns > self.max_time_ns:
            self.max_time_ns = elapsed_ns

    @property
    def avg_ms(self) -> float:
        if self.total_calls == 0:
            return 0.0
        return round((self.total_time_ns / self.total_calls) / 1_000_000, 4)

    @property
    def avg_us(self) -> float:
        if self.total_calls == 0:
            return 0.0
        return round((self.total_time_ns / self.total_calls) / 1_000, 2)


class NomoTelemetryCollector:
    """
    Sub-millisecond telemetry and operational metric aggregator.
    Maintains running counters for request counts, error codes, and per-layer overhead.
    """

    _instance: Optional[NomoTelemetryCollector] = None
    _lock = threading.Lock()

    def __new__(cls) -> NomoTelemetryCollector:
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._init_metrics()
            return cls._instance

    def _init_metrics(self) -> None:
        self.boot_time = time.time()
        self.boot_ns = time.perf_counter_ns()
        self.total_requests = 0
        self.successful_requests = 0
        self.client_errors = 0   # 4xx
        self.server_errors = 0   # 5xx
        self.rate_limited_count = 0
        self.direct_db_blocked_count = 0

        # Layer-specific counters
        self.layers: Dict[str, LayerTimingMetric] = {
            "L1_transport": LayerTimingMetric("L1_transport"),
            "L2_identity": LayerTimingMetric("L2_identity"),
            "L3_auth_guard": LayerTimingMetric("L3_auth_guard"),
            "L4_rbac": LayerTimingMetric("L4_rbac"),
            "L5_tenant": LayerTimingMetric("L5_tenant"),
            "L6_sanitizer": LayerTimingMetric("L6_sanitizer"),
            "L7_rate_limiter": LayerTimingMetric("L7_rate_limiter"),
            "L8_dispatcher": LayerTimingMetric("L8_dispatcher"),
            "L9_context": LayerTimingMetric("L9_context"),
            "L10_persistence": LayerTimingMetric("L10_persistence"),
            "L11_audit": LayerTimingMetric("L11_audit"),
        }

    def record_request(
        self,
        status_code: int,
        total_latency_ns: int,
        layer_breakdown_ns: Optional[Dict[str, int]] = None,
    ) -> None:
        """Records an incoming request lifecycle metrics."""
        self.total_requests += 1

        if 200 <= status_code < 400:
            self.successful_requests += 1
        elif 400 <= status_code < 500:
            self.client_errors += 1
            if status_code == 429:
                self.rate_limited_count += 1
            elif status_code == 403:
                self.direct_db_blocked_count += 1
        else:
            self.server_errors += 1

        # Record L1 overall transport
        self.layers["L1_transport"].record(total_latency_ns)

        if layer_breakdown_ns:
            for l_name, l_ns in layer_breakdown_ns.items():
                if l_name in self.layers:
                    self.layers[l_name].record(l_ns)

    def get_snapshot(self) -> Dict[str, Any]:
        """Returns JSON-serializable operational telemetry snapshot."""
        now = time.time()
        uptime_seconds = round(now - self.boot_time, 2)
        rps = round(self.total_requests / max(uptime_seconds, 1.0), 2)

        from nomo.wall import wall

        layer_stats = {}
        total_middleware_avg_ms = 0.0
        for name, metric in self.layers.items():
            avg_m = metric.avg_ms
            layer_stats[name] = {
                "calls": metric.total_calls,
                "avg_ms": avg_m,
                "avg_us": metric.avg_us,
                "min_us": round(metric.min_time_ns / 1_000, 2) if metric.total_calls > 0 else 0.0,
                "max_us": round(metric.max_time_ns / 1_000, 2) if metric.total_calls > 0 else 0.0,
            }
            if name not in ("L1_transport", "L10_persistence", "L11_audit"):
                total_middleware_avg_ms += avg_m

        return {
            "server": "Nomo Enterprise Server",
            "uptime_seconds": uptime_seconds,
            "requests_per_second": rps,
            "hardware_seal": wall.seal_id,
            "counters": {
                "total_requests": self.total_requests,
                "successful_2xx_3xx": self.successful_requests,
                "client_errors_4xx": self.client_errors,
                "server_errors_5xx": self.server_errors,
                "rate_limited_429": self.rate_limited_count,
                "direct_db_blocked_403": self.direct_db_blocked_count,
            },
            "sla": {
                "per_layer_target_ms": 1.0,
                "composite_middleware_avg_ms": round(total_middleware_avg_ms, 4),
                "sub_millisecond_compliant": total_middleware_avg_ms < 1.0,
            },
            "layers": layer_stats,
        }


nomo_telemetry = NomoTelemetryCollector()

__all__ = ["NomoTelemetryCollector", "nomo_telemetry"]
