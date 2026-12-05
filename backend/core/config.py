"""
Technical Configuration for Vyavastha / Nomo ERP.
HARD RULE 1: NO HARDCODED BUSINESS DATA.
No company name, username, GSTIN, banner text, invoice prefix, seeded user, or default account in code.
Code and env hold only technical settings (DB URL, Supabase URL, PUBLIC_BASE_URL).
"""

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv

# Load .env from backend/ or project root
_backend_dir = Path(__file__).resolve().parent.parent
load_dotenv(_backend_dir / ".env")
load_dotenv(_backend_dir.parent / ".env")
load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Technical-only application settings."""

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://nomo_api:nomo_api_local@127.0.0.1:5432/nomo-erp",
    )
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "http://127.0.0.1:54321")
    SUPABASE_JWKS_URL: Optional[str] = os.getenv("SUPABASE_JWKS_URL")
    PUBLIC_BASE_URL: str = os.getenv("PUBLIC_BASE_URL", "http://localhost:20202")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")

    # Enterprise Dedicated Storage & Cache Paths (Scalable to 1M+ Users)
    STORAGE_ROOT: Path = Path(os.getenv("STORAGE_ROOT", str(_backend_dir.parent / "storage"))).resolve()
    BACKUP_DIR: Path = Path(os.getenv("BACKUP_DIR", str(_backend_dir.parent / "storage" / "backups"))).resolve()
    CACHE_DIR: Path = Path(os.getenv("CACHE_DIR", str(_backend_dir.parent / "storage" / "cache"))).resolve()
    OUTPUT_DIR: Path = Path(os.getenv("OUTPUT_DIR", str(_backend_dir.parent / "storage" / "output"))).resolve()
    TEMP_DIR: Path = Path(os.getenv("TEMP_DIR", str(_backend_dir.parent / "storage" / "temp"))).resolve()

    @property
    def jwks_url(self) -> str:
        """Resolve Supabase JWKS endpoint for asymmetric ES256 key verification."""
        if self.SUPABASE_JWKS_URL:
            return self.SUPABASE_JWKS_URL
        return f"{self.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"


settings = Settings()

__all__ = ["settings", "Settings"]
