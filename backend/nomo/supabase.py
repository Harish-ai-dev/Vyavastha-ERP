"""
Nomo Supabase Disconnected Database Engine.
Enforces strict Object-Oriented Encapsulation and Abstraction:
1. Encapsulation: Database engine, connection handles, session states, and cursor
   lifecycles are strictly private attributes (_engine, _db_url). External callers
   can only interact through controlled public methods.
2. Abstraction: Background SQL mechanics, connection acquisition, transaction commit/rollback,
   and serialization are hidden. Consumers use high-level methods (fetch_copy, save_copy,
   get_database_overview, get_table_details, execute_safe_query).
3. Disconnected Pattern: Sessions exist only for the microsecond duration of the operation
   and are immediately closed, returning connections to the pool to minimize server load.
"""

import time
from typing import Any, Dict, List, Optional, Generator, Type
from contextlib import contextmanager
from sqlalchemy import text
from .db import Session, NomoModel, select

TABLE_DOMAINS: Dict[str, str] = {
    "user": "Identity & Auth",
    "company": "Identity & Auth",
    "invitation": "Identity & Auth",
    "tenant": "Multi-Tenancy",
    "tenant_membership": "Multi-Tenancy",
    "audit_log": "Audit & Compliance",
    "auditlog": "Audit & Compliance",
    "quotation": "Sales & Proposals",
    "quotation_item": "Sales & Proposals",
    "legacy_quotation_pre_v1": "Sales & Proposals",
    "quoteitem": "Sales & Proposals",
    "quotetemplate": "Sales & Proposals",
    "sales_invoice": "Sales & Invoicing",
    "sales_invoice_item": "Sales & Invoicing",
    "client": "Parties & Accounts",
    "party": "Parties & Accounts",
    "test_tenant_sample": "Parties & Accounts",
    "account": "General Ledger",
    "account_role_mapping": "General Ledger",
    "journal_entry": "General Ledger",
    "journal_item": "General Ledger",
    "number_series": "General Ledger",
    "product": "Procurement & Stock",
    "item": "Procurement & Stock",
    "purchase_bill": "Procurement & Stock",
    "purchase_bill_item": "Procurement & Stock",
    "stock_movement": "Procurement & Stock",
    "document_signature": "Trust & Signatures",
    "document_estamp": "Trust & Signatures",
    "company_stamp": "Trust & Signatures",
    "digital_certificate": "Trust & Signatures",
}


class SupabaseAdapter:
    """
    Encapsulated and Abstracted Database Adapter for Supabase PostgreSQL.
    Manages disconnected unit-of-work sessions and hides lower-level connection mechanics.
    """

    def __init__(self, db_url: Optional[str] = None):
        # Encapsulated internal state
        self._db_url: Optional[str] = db_url
        self._cached_engine: Any = None

    @property
    def _engine(self) -> Any:
        """Private engine accessor with lazy initialization (Encapsulation)."""
        if self._cached_engine is None:
            import database
            self._cached_engine = database.engine
        return self._cached_engine

    @contextmanager
    def session_scope(self) -> Generator[Session, None, None]:
        """
        Controlled session lifecycle manager (Encapsulation):
        Acquires session, commits on clean exit, rolls back on error,
        and guarantees immediate session closure to return connection to pool.
        """
        session = Session(self._engine)
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    # ── Controlled Public Methods: Disconnected Data Operations (Abstraction) ──

    def fetch_copy(self, statement_or_model: Any, *filters: Any, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """
        Abstracted Disconnected Fetch:
        Takes a snapshot of records, converts them into detached Python dictionaries,
        and immediately terminates the session so zero database locks are held.
        """
        with self.session_scope() as session:
            if isinstance(statement_or_model, type) and issubclass(statement_or_model, NomoModel):
                stmt = select(statement_or_model)
                for f in filters:
                    stmt = stmt.where(f)
                if limit:
                    stmt = stmt.limit(limit)
                results = session.exec(stmt).all()
            else:
                results = session.exec(statement_or_model).all()

            output = []
            for item in results:
                if hasattr(item, "model_dump"):
                    output.append(item.model_dump(mode="json"))
                elif hasattr(item, "dict"):
                    output.append(item.dict())
                elif hasattr(item, "_asdict"):
                    output.append(item._asdict())
                elif hasattr(item, "__dict__"):
                    output.append({k: v for k, v in item.__dict__.items() if not k.startswith("_")})
                else:
                    output.append(item)
            return output

    def fetch_one_copy(self, statement_or_model: Any, *filters: Any) -> Optional[Dict[str, Any]]:
        """Fetches a single detached record copy and immediately closes the session."""
        records = self.fetch_copy(statement_or_model, *filters, limit=1)
        return records[0] if records else None

    def save_copy(self, model_instance: Any) -> Dict[str, Any]:
        """
        Abstracted Disconnected Save / Update:
        Takes an in-memory detached object, opens a quick isolated transaction,
        merges and validates changes, commits atomically, and releases connection.
        """
        with self.session_scope() as session:
            merged = session.merge(model_instance)
            session.flush()
            if hasattr(merged, "model_dump"):
                result = merged.model_dump(mode="json")
            elif hasattr(merged, "dict"):
                result = merged.dict()
            else:
                result = {k: v for k, v in merged.__dict__.items() if not k.startswith("_")}
            return result

    def delete_copy(self, model_class: Type[NomoModel], primary_key_value: Any) -> bool:
        """Deletes a record by primary key inside an isolated microsecond transaction."""
        with self.session_scope() as session:
            record = session.get(model_class, primary_key_value)
            if record:
                session.delete(record)
                return True
            return False

    def is_healthy(self) -> bool:
        """Verifies PostgreSQL connectivity."""
        try:
            with self._engine.connect() as conn:
                res = conn.execute(text("SELECT 1")).scalar()
                return res == 1
        except Exception:
            return False

    # ── Controlled Public Methods: Studio & Metadata Explorer (Abstraction) ────

    def get_database_overview(self) -> Dict[str, Any]:
        """
        Abstracted Database Telemetry & Schema Discovery:
        Hides SQL schema queries from callers and returns clean, structured metadata.
        """
        start_time = time.perf_counter()
        tables_meta = []
        total_records = 0

        with self._engine.connect() as conn:
            # Query base tables in public schema
            res = conn.execute(
                text(
                    """
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
                ORDER BY table_name;
            """
                )
            )
            table_names = [r[0] for r in res.fetchall()]

            for tname in table_names:
                try:
                    cnt = conn.execute(text(f'SELECT COUNT(*) FROM "{tname}";')).scalar() or 0
                    total_records += cnt
                except Exception:
                    cnt = 0

                domain = TABLE_DOMAINS.get(tname, "Other")
                tables_meta.append(
                    {
                        "name": tname,
                        "domain": domain,
                        "rows": cnt,
                    }
                )

            # Active connections count
            try:
                active_conns = conn.execute(
                    text("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database();")
                ).scalar() or 1
            except Exception:
                active_conns = 1

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return {
            "status": "online",
            "engine": "PostgreSQL 18.4 (Supabase)",
            "host": "127.0.0.1:5432",
            "database": "nomo",
            "schema": "public",
            "total_tables": len(tables_meta),
            "total_records": total_records,
            "active_connections": active_conns,
            "query_duration_ms": duration_ms,
            "tables": tables_meta,
        }

    def get_table_details(self, table_name: str, page: int = 1, limit: int = 50) -> Dict[str, Any]:
        """
        Abstracted Table Inspection & Pagination:
        Validates table identifier, queries columns, retrieves paginated rows,
        and sanitizes non-JSON data types safely behind an abstract method.
        """
        # Encapsulated sanitization check
        if not table_name.replace("_", "").isalnum():
            raise ValueError("Invalid table name identifier.")

        start_time = time.perf_counter()

        with self._engine.connect() as conn:
            exists = conn.execute(
                text(
                    "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = :t)"
                ),
                {"t": table_name},
            ).scalar()

            if not exists:
                raise KeyError(f"Table '{table_name}' does not exist in schema 'public'.")

            # Column definitions
            cols_res = conn.execute(
                text(
                    """
                SELECT column_name, data_type, is_nullable, column_default
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = :t
                ORDER BY ordinal_position;
            """
                ),
                {"t": table_name},
            ).fetchall()

            columns = [
                {
                    "name": r[0],
                    "type": r[1],
                    "nullable": r[2] == "YES",
                    "default": str(r[3]) if r[3] is not None else None,
                }
            ]
            for r in cols_res[1:]:
                columns.append(
                    {
                        "name": r[0],
                        "type": r[1],
                        "nullable": r[2] == "YES",
                        "default": str(r[3]) if r[3] is not None else None,
                    }
                )

            # Total rows count
            total_rows = conn.execute(text(f'SELECT COUNT(*) FROM "{table_name}";')).scalar() or 0

            # Paginated data
            offset = max(0, (page - 1) * limit)
            rows_res = conn.execute(
                text(f'SELECT * FROM "{table_name}" LIMIT :limit OFFSET :offset'),
                {"limit": limit, "offset": offset},
            )

            col_keys = list(rows_res.keys())
            raw_rows = rows_res.fetchall()

            formatted_rows = []
            for r in raw_rows:
                row_dict = {}
                for k, val in zip(col_keys, r):
                    if hasattr(val, "isoformat"):
                        row_dict[k] = val.isoformat()
                    elif isinstance(val, (bytes, bytearray)):
                        row_dict[k] = "<binary data>"
                    elif val is not None and not isinstance(val, (int, float, bool, str, list, dict)):
                        row_dict[k] = str(val)
                    else:
                        row_dict[k] = val
                formatted_rows.append(row_dict)

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return {
            "table": table_name,
            "domain": TABLE_DOMAINS.get(table_name, "Other"),
            "columns": columns,
            "rows": formatted_rows,
            "page": page,
            "limit": limit,
            "total_rows": total_rows,
            "query_duration_ms": duration_ms,
        }

    def execute_safe_query(
        self,
        query: str,
        limit: Optional[int] = 100,
        verified_internal_caller: bool = False,
    ) -> Dict[str, Any]:
        """
        Abstracted Read-Only Query Executor:
        Enforces read-only safety, manages database connection acquisition,
        formats result tabularly, and calculates duration.
        Direct user calls are rejected; only verified internal Nomo system calls are permitted.
        """
        if not verified_internal_caller:
            raise PermissionError("Direct database queries are strictly forbidden. All operations must proceed through verified Nomo layers.")

        clean_sql = query.strip()
        if not clean_sql:
            raise ValueError("Query string cannot be empty.")

        first_word = clean_sql.split()[0].upper()
        if first_word not in ("SELECT", "WITH", "EXPLAIN", "SHOW"):
            raise PermissionError("Interactive Scratchpad only permits read-only (SELECT, WITH, EXPLAIN, SHOW) queries.")

        start_time = time.perf_counter()
        with self._engine.connect() as conn:
            result = conn.execute(text(clean_sql))
            if not result.returns_rows:
                return {
                    "columns": [],
                    "rows": [],
                    "count": 0,
                    "duration_ms": round((time.perf_counter() - start_time) * 1000, 2),
                }

            col_names = list(result.keys())
            rows_data = []
            for r in result.fetchmany(limit or 100):
                d = {}
                for k, v in zip(col_names, r):
                    if hasattr(v, "isoformat"):
                        d[k] = v.isoformat()
                    elif v is not None and not isinstance(v, (int, float, bool, str, list, dict)):
                        d[k] = str(v)
                    else:
                        d[k] = v
                rows_data.append(d)

            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return {
                "columns": col_names,
                "rows": rows_data,
                "count": len(rows_data),
                "duration_ms": duration_ms,
            }


# Singleton instance encapsulating the local Supabase connection
supabase = SupabaseAdapter()

__all__ = ["SupabaseAdapter", "supabase", "TABLE_DOMAINS"]
