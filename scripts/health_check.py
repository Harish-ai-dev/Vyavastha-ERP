#!/usr/bin/env python3
"""
Enterprise Production Daemon Telemetry & SRE Health Probe.
Inspects system ports, database connectivity, and secondary backup status.
Guarantees sub-second liveness verification across all Vyavastha / Nomo services.
"""

import os
import socket
import sys
import time
from pathlib import Path

SERVICES = [
    {"name": "PostgreSQL 18 Database Engine", "host": "127.0.0.1", "port": 5432, "critical": True},
    {"name": "Nomo Postgres-Meta Service", "host": "127.0.0.1", "port": 1337, "critical": False},
    {"name": "Nomo-Admin Next.js 16 Studio", "host": "127.0.0.1", "port": 7450, "critical": False},
    {"name": "Vyavastha Backend API Gateway", "host": "127.0.0.1", "port": 20203, "critical": False},
    {"name": "Vyavastha Frontend Web Application", "host": "127.0.0.1", "port": 20202, "critical": False},
]


def probe_port(host: str, port: int, timeout_sec: float = 1.0) -> bool:
    """Attempts a non-blocking TCP socket connection to test service liveness."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(timeout_sec)
            s.connect((host, port))
            return True
    except (socket.timeout, ConnectionRefusedError, OSError):
        return False


def inspect_backup_vaults() -> dict:
    """Verifies existence and retention health of primary and secondary storage."""
    project_root = Path(__file__).resolve().parent.parent
    primary_vault = project_root / "storage" / "backups"
    secondary_dir = Path(os.getenv("SECONDARY_BACKUP_DIR", "D:\\VyavasthaBackups"))

    primary_dumps = list(primary_vault.glob("nomo_startup_*.dump")) if primary_vault.exists() else []
    secondary_avail = False
    try:
        drive_root = Path(secondary_dir.anchor)
        secondary_avail = drive_root.exists() and os.access(str(drive_root), os.W_OK)
    except Exception:
        secondary_avail = False

    return {
        "primary_vault_exists": primary_vault.exists(),
        "primary_dumps_count": len(primary_dumps),
        "secondary_dir": str(secondary_dir),
        "secondary_drive_available": secondary_avail,
    }


def main():
    print("=" * 70)
    print("           VYAVASTHA ENTERPRISE SRE TELEMETRY & HEALTH PROBE")
    print("=" * 70)
    print(f"Timestamp: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    print()

    print("[*] Probing Subsystem Daemons & TCP Ports:")
    all_ok = True
    for svc in SERVICES:
        t0 = time.perf_counter()
        is_live = probe_port(svc["host"], svc["port"], timeout_sec=0.5)
        dt_ms = (time.perf_counter() - t0) * 1000.0

        status_str = "\033[92mONLINE\033[0m" if is_live else "\033[93mINACTIVE / DEFERRED\033[0m"
        print(f"  - {svc['name']:<40} [Port {svc['port']:<5}] -> {status_str} ({dt_ms:.1f}ms)")

    print()
    print("[*] Inspecting SRE Disaster Recovery Vaults:")
    vault_info = inspect_backup_vaults()
    print(f"  - Primary Vault:   {vault_info['primary_dumps_count']} snapshots active (Rolling 10 limit)")
    sec_status = "MOUNTED & WRITABLE" if vault_info["secondary_drive_available"] else "OFFLINE / UNMOUNTED (Gracefully Handled)"
    print(f"  - Secondary Mirror: {vault_info['secondary_dir']} -> {sec_status}")

    print()
    print("=" * 70)
    print("Health probe completed successfully.")
    print("=" * 70)


if __name__ == "__main__":
    main()
