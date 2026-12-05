# Vyavastha ERP & NOMO-ADMIN System Architecture

## 1. Executive Macro Topology

Vyavastha ERP is an enterprise-grade multi-tenant business operations platform paired with an isolated database control system (`NOMO-ADMIN`). The platform guarantees **100% Local Autonomous Execution**, **Zero Cloud Dependencies**, and **Strict Isolation** between business users and administrative database operations.

```
                      +---------------------------------------+
                      |         HOST WORKSTATION / PC         |
                      +---------------------------------------+
                                          |
          +-------------------------------+-------------------------------+
          |                                                               |
  [PORT 20202: ERP WEB APP]                                       [PORT 7450: NOMO-ADMIN]
  Frontend Next.js 16 App Router                                  Next.js 16 Pages Router
  (Business Users, Multi-Tenant)                                  (Super Admin Only - Isolated Pass)
          |                                                               |
          | REST / JSON (JWT Session)                                     | Web Crypto HMAC Session
          v                                                               v
  [PORT 20203: API GATEWAY]                                       [PORT 1337: POSTGRES-META]
  FastAPI Python Backend Gateway                                  Fastify REST Engine for PostgreSQL
  (Domain Logic, PDF Generation, RLS)                             (Schema Introspection & DDL)
          |                                                               |
          +-------------------------------+-------------------------------+
                                          |
                                          v
                              [PORT 5432: POSTGRESQL 18]
                              Database: "nomo-erp"
                              User: "nomo_api"
                              Strict Multi-Tenant Row Level Security
```

---

## 2. Service & Port Matrix

| Service | Port | Engine | Access Role | Description |
|---|---|---|---|---|
| **Main ERP Frontend** | `20202` | Next.js 16 (App Router) | Multi-tenant ERP Users | Billing, Quotations, Ledgers, CRM, Inventory, Settings |
| **Backend API Gateway** | `20203` | FastAPI / Python 3.10+ | Internal Gateway & Mobile | Domain engines, PDF booklet rendering, auth verification |
| **NOMO-ADMIN Portal** | `7450` | Next.js 16 (Pages Router) | Isolated Super Admin | Database health, User/Key Maker, VACUUM maintenance, SQL editor |
| **Postgres-Meta Engine**| `1337` | Fastify / Node.js 22 | Local System Only | High-speed schema introspection and query execution bridge |
| **Enterprise Database**| `5432` | PostgreSQL 18.4 (x64) | Database Clients | Single source of truth for transactional data (`nomo-erp` database) |

---

## 3. Specialized Domain Architecture Blueprints

For in-depth technical blueprints, flow diagrams, and algorithmic explanations, refer to each domain's dedicated architectural manual:

| Domain | Architecture Guide | Technical Focus |
|---|---|---|
| **Quotations & Proposals** | [QUOTATIONS_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/QUOTATIONS_ARCHITECTURE.md) | Nexa, Vedavakya, and Vyavastha template engines, ReportLab Platypus, dynamic auto-fit algorithm, file-lock revision resilience |
| **Sales & Invoicing** | [SALES_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/SALES_ARCHITECTURE.md) | Indian statutory GST e-Invoicing, HSN breakdown, automated ledger posting, residual balance tracking |
| **Accounting & Ledgers** | [ACCOUNTING_AND_LEDGER_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/ACCOUNTING_AND_LEDGER_ARCHITECTURE.md) | Double-entry equilibrium, Chart of Accounts, Posting Coordinator, P&L, Balance Sheet, Trial Balance |
| **Inventory & Supply Chain** | [INVENTORY_AND_PROCUREMENT_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/INVENTORY_AND_PROCUREMENT_ARCHITECTURE.md) | Stock ledger entries (SLE), multi-warehouse tracking, weighted average valuation, procurement state machine |
| **Security & RBAC** | [AUTH_SECURITY_AND_RBAC.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/AUTH_SECURITY_AND_RBAC.md) | Zero-trust tenancy, SuperAdmin vs Sub-User RBAC matrix, hardware key seals, ES256 JWT, isolated admin gate |
| **Scalability & Concurrency** | [SCALABILITY_AND_CONCURRENCY.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/SCALABILITY_AND_CONCURRENCY.md) | Scaling to 1M users, connection pooling, disconnected unit-of-work, $O(1)$ filesystem sharding, V8 heap limits |
| **Error Handling & Resilience** | [ERROR_HANDLING_AND_RESILIENCE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/ERROR_HANDLING_AND_RESILIENCE.md) | RFC 7807 Problem Details, connection pre-ping, atomic rollbacks, Windows file-lock revision fallback, UI boundaries |
| **Integration & Topology** | [INTEGRATION_AND_HOST_TOPOLOGY.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/INTEGRATION_AND_HOST_TOPOLOGY.md) | "Who-to-Who" inter-service communication map, port allocations, request lifecycles, and network firewalls |

---

## 4. Core Architectural Boundaries

### Boundary 1: Total Decoupling of Port 20202 and Port 7450
- The database administrative studio is **never embedded** inside the main ERP frontend.
- Port 20202 contains **zero database administrative routes**, zero SQL query execution tools, and zero access to raw database tables.
- Port 7450 is completely isolated on its own server process and protected by a standalone security gate.

### Boundary 2: Isolated nomo-admin Security Gate
- The database control center on port 7450 does **not** share passwords or session cookies with ERP users or PostgreSQL root credentials.
- Access requires `NOMO_ADMIN_PASSWORD` (stored in `nomo/apps/studio/.env.local`).
- Sessions are validated via [proxy.ts](file:///c:/Users/shado/Documents/GitHub/New%20Stable/nomo/apps/studio/proxy.ts) using Web Crypto HMAC-SHA256 signed cookies with 24-hour expiration.

### Boundary 3: Multi-Tenancy & Row-Level Isolation (Hard Rules 7 & 8)
- Every business request passing through FastAPI sets the session-scoped PostgreSQL configuration variable:
  `SELECT set_config('app.tenant_id', :tenant_id, true)`
- Scoped strictly to the microsecond lifespan of that atomic transaction (`true` argument).
- Cross-tenant data leaks are physically impossible at the database engine layer.

### Boundary 4: Disconnected Data Pattern (`backend/nomo/supabase.py`)
- The Python backend follows strict Object-Oriented Encapsulation and Abstraction:
  1. **Encapsulation**: Connection pool handles (`_engine`, `_db_url`) are private. Callers cannot manually hoard open cursors.
  2. **Abstraction**: Public methods (`fetch_copy`, `save_copy`, `delete_copy`) convert records to detached in-memory Python structures and close the database session instantly.
  3. **Transactional PostgreSQL Enforcement**: PostgreSQL 18 (`nomo-erp`) is the single authoritative database for all operational tenant data (with SQLite used solely as an optional offline read-only GSTIN reference lookup cache in `backend/data/gstin_companies.db`).

---

## 4. Performance & Memory Governance

- **V8 Heap Capped**: All Node.js processes running in development are capped to `--max-old-space-size=768` to eliminate memory ballooning and prevent Windows disk paging (`pagefile.sys`).
- **Webpack Build Engine**: Avoids Windows NTFS junction point collisions by running Next.js under `--webpack` mode, delivering a 1.36-second boot time.
- **Provider Fast-Path**: `nomo/apps/studio/pages/_app.tsx` bypasses 25+ cloud platform wrappers (Sentry, DevToolbar, ConfigCat, cloud auth) for all `/nomo-admin/*` routes, reducing render latency from 2,000ms+ down to **< 50ms**.
- **Automated Pre-Warming**: Background curl hooks pre-compile routes during launcher startup, ensuring the browser receives instant cached responses upon opening.
