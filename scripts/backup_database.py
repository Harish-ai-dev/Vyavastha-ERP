"""
Automated PostgreSQL / Supabase Backup & Rotation Vault.
Saves compressed snapshots to storage/backups/ and maintains a 10-backup retention window.
"""

import os
import sys
import glob
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Optional

# Paths
ROOT_DIR = Path(__file__).resolve().parent.parent
STORAGE_BACKUPS = ROOT_DIR / "storage" / "backups"
STORAGE_BACKUPS.mkdir(parents=True, exist_ok=True)

MAX_BACKUPS_RETAINED = 10


def find_pg_dump() -> Optional[str]:
    candidate_paths = [
        r"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe",
        r"C:\Program Files\PostgreSQL\17\bin\pg_dump.exe",
        r"C:\Program Files\PostgreSQL\16\bin\pg_dump.exe",
        r"C:\Program Files\PostgreSQL\15\bin\pg_dump.exe",
        "pg_dump",
    ]
    for p in candidate_paths:
        if os.path.exists(p):
            return p
        # Check PATH
        which = shutil.which(p)
        if which:
            return which
    return None


def run_backup():
    pg_dump = find_pg_dump()
    if not pg_dump:
        print("[BACKUP NOTE] pg_dump not found in system paths. Backup skipped.")
        return False

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_file = STORAGE_BACKUPS / f"nomo_startup_{timestamp}.dump"

    env = os.environ.copy()
    if "PGPASSWORD" not in env:
        env["PGPASSWORD"] = "postgres"

    host = env.get("PGHOST", "127.0.0.1")
    port = env.get("PGPORT", "5432")
    user = env.get("PGUSER", "postgres")
    dbname = env.get("PGDATABASE", "nomo-erp")

    cmd = [
        pg_dump,
        "-U", user,
        "-h", host,
        "-p", port,
        "-d", dbname,
        "-F", "c",
        "-b",
        "-f", str(backup_file),
    ]

    try:
        print(f"[*] Creating automated startup snapshot of '{dbname}' database...")
        res = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=60)
        if res.returncode == 0 and backup_file.exists() and backup_file.stat().st_size > 0:
            print(f"[BACKUP OK] Database snapshot secured: {backup_file.name} ({backup_file.stat().st_size} bytes)")
        else:
            if backup_file.exists():
                backup_file.unlink(missing_ok=True)
            print(f"[BACKUP NOTE] Database offline or empty: {res.stderr.strip() or 'PostgreSQL port 5432 unreachable'}")
            return False
    except Exception as e:
        print(f"[BACKUP ERROR] Snapshot failed: {e}")
        return False

    # Rotate old backups
    rotate_backups()
    return True


def rotate_backups():
    all_backups = sorted(
        STORAGE_BACKUPS.glob("nomo_startup_*.dump"),
        key=lambda f: f.stat().st_mtime,
        reverse=True
    )
    if len(all_backups) > MAX_BACKUPS_RETAINED:
        to_purge = all_backups[MAX_BACKUPS_RETAINED:]
        for old in to_purge:
            try:
                old.unlink()
                print(f"[ROTATION] Purged older snapshot: {old.name}")
            except Exception:
                pass


if __name__ == "__main__":
    from typing import Optional
    import shutil
    run_backup()
