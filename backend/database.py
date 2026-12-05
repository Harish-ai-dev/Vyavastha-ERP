"""
Enterprise Data Engine & Persistence Gateway.
Powered by Nomo Framework on Supabase / PostgreSQL 15+.
Strict /ponytail discipline: minimal, standard library first, zero bloat, high performance.
Strict enterprise Supabase / PostgreSQL 15+ persistence engine.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import text, create_engine

# Load environment variables (.env in backend directory or workspace root)
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(env_path)
load_dotenv()

# ── Database Configuration ──────────────────────────────────────────────────
# Default to local Supabase / PostgreSQL on 127.0.0.1:5432/nomo-erp
DEFAULT_PG_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nomo-erp"
DATABASE_URL = os.getenv("DATABASE_URL") or DEFAULT_PG_URL


def _prepare_db_url_and_args(url: str):
    """
    Ensures safe PostgreSQL driver selection.
    If using standard postgresql:// URL and psycopg2 is blocked by Windows Application Control
    or missing C-extension binaries (e.g. on Python 3.14 on Windows), automatically falls back
    to the pure-Python pg8000 driver.
    """
    driver_url = url
    if driver_url.startswith("postgresql://") and not driver_url.startswith("postgresql+"):
        use_pg8000 = False
        try:
            import psycopg2  # noqa: F401
        except Exception:
            use_pg8000 = True

        if use_pg8000:
            driver_url = driver_url.replace("postgresql://", "postgresql+pg8000://", 1)

    connect_args = {"timeout": 5} if "pg8000" in driver_url else {"connect_timeout": 5}
    return driver_url, connect_args


def _init_engine():
    global DATABASE_URL
    target_url, connect_args = _prepare_db_url_and_args(DATABASE_URL)
    try:
        pg_engine = create_engine(
            target_url,
            echo=False,
            pool_pre_ping=True,
            pool_size=10,
            max_overflow=20,
            connect_args=connect_args,
        )
        with pg_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        print(f"[NOMO DATABASE] Connected to Supabase PostgreSQL: {target_url}")
        return pg_engine
    except Exception as exc:
        print(f"[NOMO DATABASE] Initializing connection to Supabase PostgreSQL at {target_url} ({exc})")
        retry_args = {"timeout": 2} if "pg8000" in target_url else {"connect_timeout": 2}
        return create_engine(
            target_url,
            echo=False,
            pool_pre_ping=True,
            pool_size=10,
            max_overflow=20,
            connect_args=retry_args,
        )


engine = _init_engine()

from nomo.db import NomoModel, Session, nomo_metadata


def get_session():
    """FastAPI dependency: yields a NomoSession."""
    with Session(engine) as session:
        yield session


# ── Import all models so Nomo registers them before create_all ────────────
# Core & legacy models (no circular dependency with core.database)
import models.user
import models.client
import models.company
import models.product
import models.quotation
import models.quote_template
import models.audit
import models.trust


def sync_database_schema(target_engine=None):
    """
    Automated zero-downtime database schema synchronizer.
    Inspects all declared tables in nomo_metadata and ensures every defined column
    exists in PostgreSQL, issuing ALTER TABLE ... ADD COLUMN IF NOT EXISTS.
    Ensures that any model updates or added columns (e.g. irn, ack_no, ack_date, etc.)
    are automatically synchronized into PostgreSQL on startup or on demand.
    """
    from decimal import Decimal
    from sqlalchemy import inspect, text
    from sqlalchemy.dialects import postgresql
    pg_dialect = postgresql.dialect()
    eng = target_engine or engine

    try:
        with eng.connect() as conn:
            # 1. Run immediate statutory patches for sales_invoice, party, tenant, and sales tables
            core_patches = [
                # tenant onboarding pre-setup nullability
                'ALTER TABLE tenant ALTER COLUMN pan DROP NOT NULL;',
                'ALTER TABLE tenant ALTER COLUMN address_line1 DROP NOT NULL;',
                'ALTER TABLE tenant ALTER COLUMN city DROP NOT NULL;',
                'ALTER TABLE tenant ALTER COLUMN state DROP NOT NULL;',
                'ALTER TABLE tenant ALTER COLUMN pincode DROP NOT NULL;',
                # sales_invoice
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS irn VARCHAR(64);',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS ack_no VARCHAR(32);',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS ack_date TIMESTAMP WITH TIME ZONE;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS signed_invoice_qr TEXT;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS eway_bill_no VARCHAR(16);',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS eway_bill_date TIMESTAMP WITH TIME ZONE;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS is_reverse_charge BOOLEAN NOT NULL DEFAULT FALSE;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS is_export BOOLEAN NOT NULL DEFAULT FALSE;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS billing_address TEXT;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS shipping_address TEXT;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS notes TEXT;',
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS amount_residual NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                "ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID';",
                "ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'POSTED';",
                'ALTER TABLE sales_invoice ADD COLUMN IF NOT EXISTS quotation_id UUID;',
                # sales_order
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS branch_id UUID;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS quotation_id UUID;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS customer_po_number VARCHAR(64);',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS customer_po_date DATE;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS cess_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS advance_paid NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                "ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(20) NOT NULL DEFAULT 'NOT_DELIVERED';",
                "ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS billing_status VARCHAR(20) NOT NULL DEFAULT 'NOT_BILLED';",
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS payment_terms TEXT;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS notes TEXT;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS terms_and_conditions TEXT;',
                'ALTER TABLE sales_order ADD COLUMN IF NOT EXISTS created_by UUID;',
                # delivery_note
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS branch_id UUID;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS sales_order_id UUID;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS transporter_name VARCHAR(128);',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS vehicle_number VARCHAR(32);',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS lr_rr_number VARCHAR(64);',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS lr_rr_date DATE;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS eway_bill_number VARCHAR(16);',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS dispatch_from TEXT;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS ship_to TEXT;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS total_packages INTEGER NOT NULL DEFAULT 1;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS total_weight NUMERIC(10, 3);',
                "ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'DISPATCHED';",
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS notes TEXT;',
                'ALTER TABLE delivery_note ADD COLUMN IF NOT EXISTS created_by UUID;',
                # credit_note
                'ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS branch_id UUID;',
                'ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS invoice_id UUID;',
                "ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS reason VARCHAR(32) NOT NULL DEFAULT 'SALES_RETURN';",
                'ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS cess_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                "ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'POSTED';",
                'ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS notes TEXT;',
                'ALTER TABLE credit_note ADD COLUMN IF NOT EXISTS created_by UUID;',
                # party
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS contact_person VARCHAR(128);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS mobile VARCHAR(20);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS website VARCHAR(255);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_address_line1 TEXT;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_address_line2 TEXT;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_city VARCHAR(64);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_state VARCHAR(64);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_state_code VARCHAR(2);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_pincode VARCHAR(6);',
                "ALTER TABLE party ADD COLUMN IF NOT EXISTS shipping_country VARCHAR(64) NOT NULL DEFAULT 'India';",
                "ALTER TABLE party ADD COLUMN IF NOT EXISTS gst_treatment VARCHAR(32) NOT NULL DEFAULT 'REGULAR';",
                "ALTER TABLE party ADD COLUMN IF NOT EXISTS msme_type VARCHAR(16) NOT NULL DEFAULT 'NONE';",
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                "ALTER TABLE party ADD COLUMN IF NOT EXISTS dr_cr VARCHAR(2) NOT NULL DEFAULT 'DR';",
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS tds_applicable BOOLEAN NOT NULL DEFAULT FALSE;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS tds_section VARCHAR(16);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS tcs_applicable BOOLEAN NOT NULL DEFAULT FALSE;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_name VARCHAR(128);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_acc_no VARCHAR(34);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_ifsc VARCHAR(11);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS bank_branch VARCHAR(128);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS upi_id VARCHAR(64);',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(14, 2) NOT NULL DEFAULT 0.00;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS credit_days INTEGER NOT NULL DEFAULT 30;',
                'ALTER TABLE party ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;',
                # item.category_id INTEGER -> UUID alignment with Item ORM model
                "DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'item' AND column_name = 'category_id' AND data_type <> 'uuid') THEN ALTER TABLE item ALTER COLUMN category_id TYPE UUID USING NULL; END IF; END $$;",
            ]
            for stmt in core_patches:
                try:
                    conn.execute(text(stmt))
                except Exception:
                    pass
            conn.commit()

            # 2. Dynamic multi-table scanner across ALL tables in nomo_metadata
            try:
                inspector = inspect(conn)
                existing_tables = set(inspector.get_table_names())
            except Exception:
                existing_tables = set()

            for table_name, table in nomo_metadata.tables.items():
                if table_name not in existing_tables:
                    continue

                try:
                    existing_cols = {col["name"].lower() for col in inspector.get_columns(table_name)}
                except Exception:
                    continue

                for c in table.columns:
                    if c.name.lower() not in existing_cols:
                        try:
                            col_type_str = str(c.type.compile(dialect=pg_dialect))
                            default_clause = ""
                            if c.default is not None and hasattr(c.default, "arg") and not callable(c.default.arg):
                                val = c.default.arg
                                if isinstance(val, bool):
                                    default_clause = f" DEFAULT {'TRUE' if val else 'FALSE'}"
                                elif isinstance(val, (int, float, Decimal)):
                                    default_clause = f" DEFAULT {val}"
                                elif isinstance(val, str):
                                    default_clause = f" DEFAULT '{val}'"
                            elif not c.nullable:
                                up = col_type_str.upper()
                                if "INT" in up or "NUMERIC" in up or "FLOAT" in up:
                                    default_clause = " DEFAULT 0"
                                elif "BOOL" in up:
                                    default_clause = " DEFAULT FALSE"
                                elif "CHAR" in up or "TEXT" in up:
                                    default_clause = " DEFAULT ''"

                            alter_sql = f'ALTER TABLE "{table_name}" ADD COLUMN IF NOT EXISTS "{c.name}" {col_type_str}{default_clause};'
                            conn.execute(text(alter_sql))
                            conn.commit()
                            print(f"[NOMO SCHEMA SYNC] Added missing column {table_name}.{c.name} ({col_type_str})")
                        except Exception as err:
                            print(f"[NOMO SCHEMA SYNC] Column add error on {table_name}.{c.name}: {err}")
    except Exception as exc:
        print(f"[NOMO SCHEMA SYNC] Schema synchronization note: {exc}")


def create_db_and_tables():
    """
    Safely initialize and verify Supabase PostgreSQL schema.
    Adheres strictly to Hard Rule 1: NO HARDCODED BUSINESS DATA.
    No seeded user, company name, or default client accounts in code.
    """
    # Import modular domain models so NomoModel metadata registers all 42 ERP tables
    import modules.tenants.models
    import modules.parties.models
    import modules.inventory.models
    import modules.accounting.models
    import modules.quotations.models
    import modules.sales.models
    import modules.purchases.models
    import modules.payments.models
    import modules.hr.models
    import modules.manufacturing.models
    import modules.crm.models
    import modules.assets.models
    import modules.tenders.models
    import modules.rma.models
    import modules.statutory.models
    import modules.documents.models

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        nomo_metadata.create_all(engine)
        
        # Synchronize all table columns to ensure zero UndefinedColumn exceptions
        sync_database_schema(engine)

        with engine.connect() as conn:
            try:
                # Clean up any dummy statutory values seeded by old bug so real statutory setup is required
                conn.execute(text(
                    "UPDATE tenant SET setup_completed_at = NULL, gstin = NULL, pan = NULL "
                    "WHERE gstin = '27AABCU9603R1ZM' OR address_line1 = 'Corporate Park, Sector 4';"
                ))
                conn.commit()
            except Exception:
                pass
        print("[NOMO DATABASE] Supabase PostgreSQL operational.")
    except Exception as e:
        print(f"[NOMO DATABASE] Supabase connection note: {e}")
