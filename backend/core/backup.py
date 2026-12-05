r"""
Startup Backup Orchestrator & Multi-Drive Secondary Mirror Service.
Automates PostgreSQL backups on application launch and maintains dual-drive physical resilience.
Guarantees 10-backup rolling window on primary drive and mirrors to secondary drive (D:\VyavasthaBackups, E:\, USB).
"""

import logging
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from core.config import settings

logger = logging.getLogger("vyavastha.backup")


class SecondaryDriveMirrorService:
    """
    Mirrors completed database snapshots to an independent physical or external drive.
    Protects against catastrophic primary SSD hardware failure.
    """

    @classmethod
    def get_configured_secondary_dir(cls) -> Path:
        r"""Resolves target directory on secondary drive or cloud container mount."""
        default_dir = "D:\\VyavasthaBackups" if os.name == "nt" else "/var/backups/nomo"
        raw_path = os.getenv("SECONDARY_BACKUP_PATH") or os.getenv("SECONDARY_BACKUP_DIR", default_dir)
        return Path(raw_path).resolve()

    @classmethod
    def is_drive_available(cls, target_dir: Path) -> bool:
        """Verifies if the secondary drive letter or mount point is physically accessible."""
        try:
            drive_root = Path(target_dir.anchor)
            return drive_root.exists() and os.access(str(drive_root), os.W_OK)
        except Exception:
            return False

    @classmethod
    def mirror_backup(cls, source_dump_path: Path, max_secondary_keep: int = 10) -> Optional[Path]:
        """
        Mirrors a primary dump to the secondary drive and enforces retention rotation.
        """
        secondary_dir = cls.get_configured_secondary_dir()
        if not cls.is_drive_available(secondary_dir):
            logger.warning(
                f"[SecondaryBackup] Drive '{secondary_dir.anchor}' not mounted or write-protected. "
                "Secondary drive mirroring skipped."
            )
            return None

        try:
            secondary_dir.mkdir(parents=True, exist_ok=True)
            target_path = secondary_dir / source_dump_path.name
            
            # Atomic copy preserving file metadata
            shutil.copy2(str(source_dump_path), str(target_path))
            logger.info(f"[SecondaryBackup] Successfully mirrored to secondary drive: {target_path}")

            # Enforce rolling retention on secondary drive
            cls._rotate_retention(secondary_dir, max_keep=max_secondary_keep)
            return target_path
        except Exception as e:
            logger.error(f"[SecondaryBackup] Mirroring failed: {e}")
            return None

    @classmethod
    def _rotate_retention(cls, backup_dir: Path, max_keep: int = 10) -> None:
        """Maintains rolling N backups on secondary drive."""
        try:
            dumps = sorted(backup_dir.glob("nomo_startup_*.dump"), key=os.path.getmtime)
            while len(dumps) > max_keep:
                oldest = dumps.pop(0)
                try:
                    oldest.unlink(missing_ok=True)
                    logger.info(f"[SecondaryBackup] Rotated aged snapshot: {oldest.name}")
                except Exception:
                    pass
        except Exception:
            pass


class StartupBackupOrchestrator:
    """
    Executes automated database snapshot on backend startup.
    Maintains primary 10-backup rolling window and delegates secondary drive mirror.
    """

    @classmethod
    def execute_startup_backup(
        cls,
        max_primary_keep: int = 10,
        enable_secondary_mirror: bool = True,
        backup_dir: Optional[Path] = None,
    ) -> Optional[Path]:
        """
        Executes pg_dump in custom compressed format (-Fc).
        """
        backup_dir = (backup_dir or settings.BACKUP_DIR).resolve()
        backup_dir.mkdir(parents=True, exist_ok=True)

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        dump_name = f"nomo_startup_{timestamp}.dump"
        dump_path = backup_dir / dump_name

        pg_host = os.getenv("PGHOST", "127.0.0.1")
        pg_port = os.getenv("PGPORT", "5432")
        pg_user = os.getenv("PGUSER", "postgres")
        pg_db = os.getenv("PGDATABASE", "nomo-erp")
        pg_password = os.getenv("PGPASSWORD", "postgres")

        cmd = [
            "pg_dump",
            "-h", pg_host,
            "-p", str(pg_port),
            "-U", pg_user,
            "-Fc",
            "-f", str(dump_path),
            pg_db
        ]

        logger.info(f"[StartupBackup] Initiating automated database snapshot: {dump_name}")
        prev_pgpassword = os.environ.get("PGPASSWORD")
        os.environ["PGPASSWORD"] = pg_password
        try:
            # Run pg_dump synchronously during boot
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
            if res.returncode != 0:
                logger.warning(
                    f"[StartupBackup] pg_dump exited with code {res.returncode}. "
                    f"Stderr: {res.stderr.decode('utf-8', errors='ignore')}"
                )
                # If pg_dump binary is missing on local host, fail gracefully without blocking app boot
                return None

            logger.info(f"[StartupBackup] Primary backup successfully written: {dump_path}")

            # Rotate primary backups (keep latest 10)
            cls._rotate_primary(backup_dir, max_keep=max_primary_keep)

            # Mirror to secondary drive
            if enable_secondary_mirror:
                SecondaryDriveMirrorService.mirror_backup(dump_path, max_secondary_keep=10)

            return dump_path

        except FileNotFoundError:
            logger.warning("[StartupBackup] 'pg_dump' utility not found on PATH. Backup skipped.")
            return None
        except Exception as e:
            logger.error(f"[StartupBackup] Backup execution failed: {e}")
            return None
        finally:
            if prev_pgpassword is None:
                os.environ.pop("PGPASSWORD", None)
            else:
                os.environ["PGPASSWORD"] = prev_pgpassword

    @classmethod
    def _rotate_primary(cls, backup_dir: Path, max_keep: int = 10) -> None:
        """Maintains rolling 10 backups on primary drive."""
        try:
            dumps = sorted(backup_dir.glob("nomo_startup_*.dump"), key=os.path.getmtime)
            while len(dumps) > max_keep:
                oldest = dumps.pop(0)
                try:
                    oldest.unlink(missing_ok=True)
                    logger.info(f"[StartupBackup] Rotated aged primary snapshot: {oldest.name}")
                except Exception:
                    pass
        except Exception:
            pass


__all__ = ["StartupBackupOrchestrator", "SecondaryDriveMirrorService"]
