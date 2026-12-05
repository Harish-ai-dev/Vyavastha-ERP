# Database Architecture & PostgreSQL 18 Manual

## 1. Unified Database Engine Specification

The Vyavastha ERP operational data layer is powered exclusively by **PostgreSQL 18 (x64)** (`nomo-erp`) under the Nomo Supabase Framework. Legacy file-based transactional SQLite databases (`vyavastha.db`, `quotepro.db`) have been decommissioned (only a read-only offline GSTIN reference directory lookup in `backend/data/gstin_companies.db` remains in `modules/tenants/gst_db.py`).

### Connection Parameters
| Parameter | Technical Setting | Purpose |
|---|---|---|
| **Engine** | PostgreSQL 18.4 (x64) | Enterprise relational core with MVCC row-level concurrency |
| **Host** | `127.0.0.1` | Loopback interface |
| **Port** | `5432` | Standard PostgreSQL port |
| **Database** | `nomo-erp` | Unified single source of truth |
| **App User** | `nomo_api` | Restricted application runtime user (`NOSUPERUSER`, `NOBYPASSRLS`) |
| **App Password**| `nomo_api_local` | Secure local credential |
| **Admin User** | `postgres` | Maintenance and schema introspection |
| **Connection URI** | `postgresql+pg8000://nomo_api:nomo_api_local@127.0.0.1:5432/nomo-erp` | Standard SQLAlchemy connection string |
| **Pool Config** | `pool_size=10, max_overflow=20, pool_pre_ping=True` | High-concurrency resilience with auto-recycling |

---

## 2. Entity-Relationship Diagram (Core Monorepo Schema)

```mermaid
erDiagram
    SUPER_USER ||--o{ USER : "provisions"
    SUPER_USER ||--o{ COMPANY : "owns"
    SUPER_USER ||--o{ QUOTATION : "creates"
    SUPER_USER ||--o{ SALES_INVOICE : "issues"
    SUPER_USER ||--o{ ACCOUNT : "defines"
    SUPER_USER ||--o{ ITEM : "catalogs"

    COMPANY ||--o{ BANK_ACCOUNT : "holds"
    
    QUOTATION ||--o{ QUOTE_ITEM : "contains"
    
    SALES_INVOICE ||--o{ SALES_INVOICE_ITEM : "contains"
    SALES_INVOICE ||--o{ PAYMENT_ALLOCATION : "clears"
    
    ACCOUNT ||--o{ JOURNAL_ITEM : "posts_to"
    JOURNAL_ENTRY ||--o{ JOURNAL_ITEM : "contains"
    
    ITEM ||--o{ STOCK_LEDGER_ENTRY : "moves"
    WAREHOUSE ||--o{ STOCK_LEDGER_ENTRY : "stores"

    SUPER_USER {
        int id PK
        string email UK
        string hardware_key
        string status
        datetime license_expires_at
    }

    USER {
        int id PK
        int super_user_id FK
        string username
        string password_hash
        string role
        boolean is_active
    }

    COMPANY {
        int id PK
        int super_user_id FK
        string name
        string gstin
        string pan
        string state_code
    }

    SALES_INVOICE {
        int id PK
        int super_user_id FK
        string invoice_number UK
        date invoice_date
        decimal grand_total
        decimal amount_residual
        string status
    }

    ACCOUNT {
        int id PK
        int super_user_id FK
        string code UK
        string name
        string account_type
        decimal balance
    }

    JOURNAL_ENTRY {
        int id PK
        int super_user_id FK
        string entry_number UK
        date entry_date
        string status
    }

    JOURNAL_ITEM {
        int id PK
        int journal_entry_id FK
        int account_id FK
        decimal debit
        decimal credit
    }
```

---

## 3. Schema & Domain Inventory

The `nomo` database organizes enterprise data across 6 cohesive functional domains:

### Domain 1: Identity, Auth & Multi-Tenancy
* **`super_user`**: Workspace owner accounts holding hardware-sealed activation licenses and company identities.
* **`user`**: Sub-users provisioned by the Super Admin with specific roles (`Accountant`, `SalesManager`, `InventoryClerk`, `Viewer`).
* **`company`**: Registered business entities storing statutory credentials (GSTIN, PAN, state code, registered address, and official logos).
* **`bank_account`**: Authorized commercial banking channels for invoice collections and NEFT/RTGS settlement.

### Domain 2: Sales, Invoicing & Quotations
* **`quotation`**: Formal commercial proposals containing versioning metadata, validity windows, and terms.
* **`quotation_item`**: Line items tracking product descriptions, HSN codes, unit quantities, rates, and itemized discounts.
* **`sales_invoice`**: Statutory GST Tax Invoices. Tracks `grand_total`, tax breakdown (CGST, SGST, IGST), and unpaid residual balance (`amount_residual`).
* **`sales_invoice_item`**: Invoice line items with statutory tax rates and itemized totals.
* **`payment_allocation`**: Cash/Bank reconciliation records allocating payments against specific invoice residual balances.

### Domain 3: General Ledger & Double-Entry Accounting
* **`account`**: Master Chart of Accounts (COA) classified into 5 root types: `Asset`, `Liability`, `Equity`, `Revenue`, and `Expense`.
* **`journal_entry`**: Immutable financial transactions containing narration, posting date, and voucher reference.
* **`journal_item`**: Individual debit and credit legs. Enforces $\sum \text{Debit} == \sum \text{Credit}$.
* **`number_series`**: Atomic sequence counters guaranteeing gap-free voucher numbering per fiscal year.

### Domain 4: Inventory & Procurement
* **`item`**: Product catalog maintaining SKUs, descriptions, HSN/SAC codes, and valuation rates.
* **`warehouse`**: Physical storage locations and depots.
* **`stock_ledger_entry`**: Immutable stock movement transactions recording inward and outward quantity changes and running valuations.
* **`purchase_order`**: Formal supplier procurement contracts.
* **`purchase_receipt`**: Goods receipt notes (GRN) triggering stock ledger additions.

### Domain 5: Trust, Signatures & Audit Logs
* **`audit_log`**: Immutable security log recording every critical action, timestamp, user ID, IP address, and changed payload.
* **`document_signature`**: Cryptographic HMAC hashes and digital signature verifications attached to finalized documents.

---

## 4. Multi-Tenant Row-Level Security (Hard Rules 7 & 8)

All tables partition data using `super_user_id` (the tenant identifier). Tenant boundary isolation is enforced strictly at the database connection layer via PostgreSQL transaction-scoped session parameters:

```sql
SELECT set_config('app.tenant_id', :tenant_id, true);
SELECT set_config('app.user_id', :user_id, true);
```

### Architectural Guarantees
1. **Third Argument (`true`)**: Scopes the configuration variable exclusively to the active transaction. When the transaction commits or rolls back, the variable is automatically reset.
2. **Zero Cross-Contamination**: Even under high-concurrency connection pooling, request A cannot see or mutate data belonging to request B.
3. **No Fallback File Databases**: All queries execute exclusively against this unified engine.

---

## 5. Indexing & Query Performance Optimization

To guarantee sub-millisecond query responses across 1,000,000+ records:

| Index Name | Table | Columns | Type | Purpose |
|---|---|---|---|---|
| `idx_user_tenant_username` | `user` | `(super_user_id, username)` | B-Tree Unique | Rapid sub-user login lookup |
| `idx_company_tenant` | `company` | `(super_user_id)` | B-Tree | Instant company profile resolution |
| `idx_quotation_tenant_ref` | `quotation` | `(super_user_id, ref_no)` | B-Tree | Instant quote search by reference |
| `idx_invoice_tenant_no` | `sales_invoice` | `(super_user_id, invoice_number)` | B-Tree Unique | Statutory unique invoice verification |
| `idx_journal_item_entry` | `journal_item` | `(journal_entry_id, account_id)` | B-Tree | Sub-millisecond ledger balance aggregation |
| `idx_sle_item_wh` | `stock_ledger_entry` | `(item_id, warehouse_id, timestamp)` | B-Tree | Real-time stock balance computation |

---

## 6. Automated Backup, Restoration & Maintenance

### Automated Startup Snapshot Vault
* Every launch of `start.bat` or `nomo.bat` runs `scripts/backup_database.bat`.
* Creates a compressed binary archive: `storage/backups/nomo_startup_%TIMESTAMP%.dump`.
* Enforces a **10-dump rolling retention window**, automatically deleting older files.

### Manual Backup Command
```powershell
pg_dump -U nomo_api -h 127.0.0.1 -p 5432 -d nomo -F c -b -f "storage\backups\manual_nomo_backup.dump"
```

### Disaster Recovery Restoration Command
```powershell
pg_restore -U postgres -h 127.0.0.1 -p 5432 -d nomo -c -v "storage\backups\nomo_startup_YYYYMMDD_HHMMSS.dump"
```

### Database Routine Maintenance (Run via NOMO-ADMIN on Port 7450)
1. **`VACUUM ANALYZE`**: Reclaims dead tuple storage caused by MVCC updates and refreshes query planner statistics.
2. **`REINDEX DATABASE nomo`**: Rebuilds bloated B-Tree indexes for optimal index seek performance.
3. **Idle Connection Termination**: Drops abandoned connections holding locks:
   ```sql
   SELECT pg_terminate_backend(pid) 
   FROM pg_stat_activity 
   WHERE state = 'idle in transaction' AND state_change < NOW() - INTERVAL '5 minutes';
   ```
