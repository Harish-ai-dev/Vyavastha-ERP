# Integration, Host Topology & "Who-to-Who" Network Matrix

## 1. Executive Summary
This document provides the definitive communication map ("Who-to-Who") for Vyavastha ERP and NOMO-ADMIN. It details every network hop, port allocation, transport protocol, credential boundary, and data flow path across the system.

---

## 2. Complete "Who-to-Who" Service Communication Map

```
                  +-------------------------------------------------+
                  |              CLIENT BROWSER / PC                |
                  +-------------------------------------------------+
                         │                                    │
           HTTP / Port 20202 (ERP UI)              HTTP / Port 7450 (Admin UI)
                         │                                    │
                         ▼                                    ▼
       +───────────────────────────────────+   +───────────────────────────────────+
       |       VYAVASTHA ERP FRONTEND      |   |       NOMO-ADMIN STUDIO PORTAL    |
       |       Next.js 16 (App Router)     |   |       Next.js 16 (Pages Router)   |
       |       Port: 20202                 |   |       Port: 7450                  |
       +───────────────────────────────────+   +───────────────────────────────────+
                         │                                    │
            REST / HTTP (Port 20203)               REST / HTTP (Port 1337)
            JWT Cookie Authorization               Web Crypto HMAC Session
                         │                                    │
                         ▼                                    ▼
       +───────────────────────────────────+   +───────────────────────────────────+
       |       BACKEND API GATEWAY         |   |       POSTGRES-META ENGINE        |
       |       FastAPI / Python 3.10+      |   |       Fastify / Node.js 22        |
       |       Port: 20203                 |   |       Port: 1337                  |
       +───────────────────────────────────+   +───────────────────────────────────+
                         │                                    │
          TCP / Libpq (Port 5432)                TCP / Libpq (Port 5432)
          SQLAlchemy Connection Pool             pg connection pool
          Tenant Context Scoped                  Schema Introspection & DDL
                         │                                    │
                         └─────────────────┬──────────────────┘
                                           │
                                           ▼
                       +───────────────────────────────────────+
                       |       SUPABASE POSTGRESQL 18          |
                       |       Port: 5432                      |
                       |       Database: "nomo"                |
                       +───────────────────────────────────────+
```

---

## 3. Communication Matrix: Who Calls Whom

| Caller (Source) | Callee (Target) | Port | Transport Protocol | Authentication Method | Purpose |
|---|---|---|---|---|---|
| **User Browser** | ERP Frontend | `20202` | HTTP/1.1 & HTTP/2 | Session Cookie | UI rendering, static assets, page navigation |
| **User Browser** | Admin Portal | `7450` | HTTP/1.1 & HTTP/2 | Isolated Admin Password | Database studio UI, maintenance control center |
| **ERP Frontend** | Backend Gateway | `20203` | HTTP REST (JSON) | Bearer JWT Token in Cookie | Business logic, CRUD operations, PDF generation |
| **Admin Portal** | Postgres-Meta | `1337` | HTTP REST (JSON) | System Internal | Table introspection, DDL schema queries, SQL console |
| **Backend Gateway** | PostgreSQL 18 | `5432` | TCP (PostgreSQL Wire) | `nomo_api` credentials | Domain queries, transactions, RLS tenant isolation |
| **Postgres-Meta** | PostgreSQL 18 | `5432` | TCP (PostgreSQL Wire) | `postgres` credentials | Metadata inspection, indexes, system health telemetry |
| **Launchers (bat)** | PostgreSQL 18 | `5432` | TCP (`pg_dump`) | `postgres` credentials | Automated startup snapshots to `storage/backups/` |

---

## 4. End-to-End Request Lifecycle: A Step-by-Step Example

### Scenario: User Generates & Downloads a Tax Invoice PDF
1. **User Action**: User clicks "Print Tax Invoice" in the browser on `http://localhost:20202/invoices/42/print`.
2. **Frontend Routing**: Next.js App Router triggers client-side fetch or direct `window.open('/api/v1/sales/invoices/42/pdf')`.
3. **Gateway Ingress**: FastAPI on port `20203` receives `GET /api/v1/sales/invoices/42/pdf`.
4. **Authentication Check**: `security.get_current_user()` decodes the JWT cookie using asymmetric ES256 verification and extracts `user_id` and `super_user_id` (tenant).
5. **Database Session Binding**: `get_db()` dependency opens a pooled connection and executes:
   ```sql
   SELECT set_config('app.user_id', '101', true);
   SELECT set_config('app.tenant_id', '1', true);
   ```
6. **Domain Logic Execution**: `sales_services.py` fetches the invoice, line items, and company profile.
7. **Document Assembly**: `backend/domains/sales/services/Sales_templates/tax_invoice.py` parses context and invokes ReportLab Platypus.
8. **Storage Sharding & Verification**:
   - `core.storage.resolve_company_output_file()` verifies boundary safety via `is_safe_subpath()`.
   - File is written to `storage/output/Acme_Corporation/Invoices/INV_2026_042.pdf`.
9. **Gateway Egress**: FastAPI returns a streaming `FileResponse` with `media_type="application/pdf"`.
10. **Client Display**: Browser renders the PDF in the native PDF viewer.

---

## 5. Security & Isolation Firewalls

### Firewall 1: ERP vs. Database Administrative Studio
* Port `20202` (ERP) has **zero network connection** to Port `1337` (Postgres-Meta).
* Business ERP users cannot execute arbitrary SQL queries, drop tables, or inspect system catalogs.

### Firewall 2: Credential & Cookie Separation
* The password for NOMO-ADMIN (`NOMO_ADMIN_PASSWORD`) is stored strictly in `nomo/apps/studio/.env.local`.
* ERP user tokens are strictly rejected on port `7450`, and admin session cookies are ignored on port `20202`.

### Firewall 3: Storage Boundary (Security Claw)
* All file writes initiated by backend services are verified against `STORAGE_ROOT`. Attempts to write outside `storage/` or access arbitrary host paths are blocked with an immediate security exception.
