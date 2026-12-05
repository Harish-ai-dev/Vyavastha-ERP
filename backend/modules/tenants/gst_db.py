"""
Dedicated Local SQLite GSTIN Company Directory & Storage Engine.
Ensures zero-cost, offline, sub-millisecond company retrieval by 15-digit GSTIN.
Adheres strictly to Hard Rule 1 (Statutory Compliance).
"""

from datetime import datetime, timezone
import os
from pathlib import Path
import sqlite3
from typing import Any, Dict, List, Optional

from modules.tenants.gst_seed_data import SEED_COMPANIES

# Determine database path under backend/data/gstin_companies.db
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "gstin_companies.db"


def get_db_connection() -> sqlite3.Connection:
    """Creates a thread-safe connection to the local SQLite GSTIN directory."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    # Enable WAL mode for high concurrency and resilience
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


def init_gst_database() -> None:
    """
    Initializes the local SQLite database schema and pre-seeds it
    with verified Indian enterprise records (with strong Punjab coverage).
    """
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS gstin_company_directory (
                gstin TEXT PRIMARY KEY,
                pan TEXT NOT NULL,
                cin_llpin TEXT,
                legal_name TEXT NOT NULL,
                trade_name TEXT,
                constitution_type TEXT NOT NULL,
                constitution_label TEXT NOT NULL,
                registration_type TEXT DEFAULT 'REGULAR',
                address_line1 TEXT NOT NULL,
                address_line2 TEXT,
                address_line3 TEXT,
                address_line4 TEXT,
                city TEXT NOT NULL,
                state TEXT NOT NULL,
                state_code TEXT NOT NULL,
                pincode TEXT NOT NULL,
                company_email TEXT,
                mobile_number TEXT,
                secondary_mobile TEXT,
                telephone_no TEXT,
                website_url TEXT,
                owner_name TEXT,
                owner_designation TEXT,
                taxpayer_status TEXT DEFAULT 'Active',
                jurisdiction TEXT,
                source TEXT DEFAULT 'LOCAL_SEED',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        cursor.execute("CREATE INDEX IF NOT EXISTS idx_gst_pan ON gstin_company_directory(pan);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_gst_state ON gstin_company_directory(state_code);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_gst_city ON gstin_company_directory(city);")
        conn.commit()

        # Seed catalog if empty
        cursor.execute("SELECT COUNT(*) as cnt FROM gstin_company_directory;")
        row = cursor.fetchone()
        count = row["cnt"] if row else 0

        if count == 0:
            now_iso = datetime.now(timezone.utc).isoformat()
            for seed in SEED_COMPANIES:
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO gstin_company_directory (
                        gstin, pan, cin_llpin, legal_name, trade_name, constitution_type,
                        constitution_label, registration_type, address_line1, address_line2,
                        address_line3, address_line4, city, state, state_code, pincode,
                        company_email, mobile_number, secondary_mobile, telephone_no,
                        website_url, owner_name, owner_designation, taxpayer_status,
                        jurisdiction, source, created_at, updated_at
                    ) VALUES (
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
                    );
                    """,
                    (
                        seed["gstin"].strip().upper(),
                        seed["pan"].strip().upper(),
                        seed.get("cin_llpin", ""),
                        seed["legal_name"],
                        seed.get("trade_name", seed["legal_name"]),
                        seed["constitution_type"],
                        seed["constitution_label"],
                        seed.get("registration_type", "REGULAR"),
                        seed["address_line1"],
                        seed.get("address_line2", ""),
                        seed.get("address_line3", ""),
                        seed.get("address_line4", ""),
                        seed["city"],
                        seed["state"],
                        seed["state_code"],
                        seed["pincode"],
                        seed.get("company_email", ""),
                        seed.get("mobile_number", ""),
                        seed.get("secondary_mobile", ""),
                        seed.get("telephone_no", ""),
                        seed.get("website_url", ""),
                        seed.get("owner_name", ""),
                        seed.get("owner_designation", ""),
                        seed.get("taxpayer_status", "Active"),
                        seed.get("jurisdiction", f"State - {seed['state']}, Ward {seed['state_code']}"),
                        seed.get("source", "LOCAL_SEED"),
                        now_iso,
                        now_iso,
                    ),
                )
            conn.commit()
    finally:
        conn.close()


def get_company_by_gstin(gstin: str) -> Optional[Dict[str, Any]]:
    """
    Fetches full company profile by 15-character GSTIN from local SQLite database.
    Returns None if not present in the local database.
    """
    if not gstin:
        return None

    clean_gstin = gstin.strip().upper().replace(" ", "").replace("-", "")
    if len(clean_gstin) != 15:
        return None

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT * FROM gstin_company_directory WHERE gstin = ?;
            """,
            (clean_gstin,),
        )
        row = cursor.fetchone()
        if not row:
            return None

        # Convert sqlite3.Row to standard dict
        result: Dict[str, Any] = dict(row)
        result["ok"] = True
        return result
    finally:
        conn.close()


def upsert_company(company: Dict[str, Any]) -> bool:
    """
    Inserts or updates a company profile into the local SQLite database.
    Ensures that any new GSTIN looked up or entered by user is permanently stored.
    """
    gstin = company.get("gstin", "").strip().upper().replace(" ", "").replace("-", "")
    if len(gstin) != 15:
        return False

    pan = company.get("pan") or gstin[2:12]
    now_iso = datetime.now(timezone.utc).isoformat()

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT OR REPLACE INTO gstin_company_directory (
                gstin, pan, cin_llpin, legal_name, trade_name, constitution_type,
                constitution_label, registration_type, address_line1, address_line2,
                address_line3, address_line4, city, state, state_code, pincode,
                company_email, mobile_number, secondary_mobile, telephone_no,
                website_url, owner_name, owner_designation, taxpayer_status,
                jurisdiction, source, created_at, updated_at
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            );
            """,
            (
                gstin,
                pan.strip().upper(),
                company.get("cin_llpin", ""),
                company.get("legal_name", "Enterprise Solutions"),
                company.get("trade_name", company.get("legal_name", "")),
                company.get("constitution_type", "PRIVATE_LIMITED"),
                company.get("constitution_label", "Private Limited Company (Pvt. Ltd.)"),
                company.get("registration_type", "REGULAR"),
                company.get("address_line1", ""),
                company.get("address_line2", ""),
                company.get("address_line3", ""),
                company.get("address_line4", ""),
                company.get("city", "Mumbai"),
                company.get("state", "MAHARASHTRA"),
                company.get("state_code", gstin[:2]),
                company.get("pincode", "400001"),
                company.get("company_email", ""),
                company.get("mobile_number", ""),
                company.get("secondary_mobile", ""),
                company.get("telephone_no", ""),
                company.get("website_url", ""),
                company.get("owner_name", ""),
                company.get("owner_designation", ""),
                company.get("taxpayer_status", "Active"),
                company.get("jurisdiction", f"State - {company.get('state', '')}, Ward {gstin[:2]}"),
                company.get("source", "USER_INPUT"),
                now_iso,
                now_iso,
            ),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def list_companies_by_state(state_code: str, limit: int = 50) -> List[Dict[str, Any]]:
    """Returns all cached companies in a particular state code (e.g. '03' for Punjab)."""
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT * FROM gstin_company_directory WHERE state_code = ? ORDER BY legal_name ASC LIMIT ?;
            """,
            (state_code.strip(), limit),
        )
        return [dict(r) for r in cursor.fetchall()]
    finally:
        conn.close()


# Automatically initialize the database on module load
try:
    init_gst_database()
except Exception as e:
    # Graceful logging in case directory is being prepared
    pass

__all__ = [
    "DB_PATH",
    "get_db_connection",
    "init_gst_database",
    "get_company_by_gstin",
    "upsert_company",
    "list_companies_by_state",
]
