# Vyavastha ERP & NOMO-ADMIN Master Documentation Hub

Welcome to the centralized engineering and operations documentation library for **Vyavastha ERP** and **NOMO-ADMIN**.

---

## 1. Documentation Index

| Guide | Path | Target Audience | Summary |
|---|---|---|---|
| **System Architecture** | [docs/architecture/ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/ARCHITECTURE.md) | Architects / Developers | Macro topology, service matrix, decoupling boundaries, and domain architecture links. |
| **Quotations Blueprint** | [docs/architecture/QUOTATIONS_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/QUOTATIONS_ARCHITECTURE.md) | Engineers / Sales | Nexa, Vedavakya, and Vyavastha template engines, ReportLab auto-fit, and file-lock resilience. |
| **Sales & Billing Blueprint** | [docs/architecture/SALES_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/SALES_ARCHITECTURE.md) | Accountants / Sales | Statutory GST e-Invoicing, HSN/SAC taxes, automated double-entry posting, and residual balances. |
| **Accounting & Ledgers** | [docs/architecture/ACCOUNTING_AND_LEDGER_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/ACCOUNTING_AND_LEDGER_ARCHITECTURE.md) | Finance / Auditors | Double-entry equilibrium, Chart of Accounts, Posting Coordinator, P&L, Balance Sheet, Trial Balance. |
| **Inventory & Procurement** | [docs/architecture/INVENTORY_AND_PROCUREMENT_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/INVENTORY_AND_PROCUREMENT_ARCHITECTURE.md) | Warehouse / Operations | Stock ledger entries (SLE), multi-warehouse tracking, weighted average valuation, procurement cycle. |
| **Security & RBAC** | [docs/architecture/AUTH_SECURITY_AND_RBAC.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/AUTH_SECURITY_AND_RBAC.md) | Security / Admins | Zero-trust tenancy, SuperAdmin vs Sub-User RBAC matrix, hardware keys, ES256 JWT, isolated gate. |
| **Scalability & Concurrency** | [docs/architecture/SCALABILITY_AND_CONCURRENCY.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/SCALABILITY_AND_CONCURRENCY.md) | Infra / DevOps | Scaling to 1M users, connection pooling, disconnected unit-of-work, $O(1)$ filesystem sharding. |
| **Error Handling & Resilience** | [docs/architecture/ERROR_HANDLING_AND_RESILIENCE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/ERROR_HANDLING_AND_RESILIENCE.md) | Full-Stack Devs | RFC 7807 Problem Details, connection pre-ping, atomic rollbacks, Windows file-lock revision fallback. |
| **Integration & Topology** | [docs/architecture/INTEGRATION_AND_HOST_TOPOLOGY.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/architecture/INTEGRATION_AND_HOST_TOPOLOGY.md) | Network / Infra | "Who-to-Who" inter-service communication map, port allocations, request lifecycles, and network firewalls. |
| **Security & Scalability** | [docs/security/SECURITY_AND_SCALABILITY.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/security/SECURITY_AND_SCALABILITY.md) | Security / Infra | Zero-SQLite pure PostgreSQL, 1M-user sharded storage, traversal defense, and backup vault. |
| **API Reference** | [docs/api/API_REFERENCE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/api/API_REFERENCE.md) | Backend Devs / Mobile | Complete REST endpoints specification, query parameters, schemas, and RFC 7807 errors. |
| **Frontend Architecture** | [docs/frontend/FRONTEND_ARCHITECTURE.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/frontend/FRONTEND_ARCHITECTURE.md) | Frontend Devs | Next.js 16 App Router on Port 20202, RSC vs Client components, design tokens, and PDF preview. |
| **NOMO-ADMIN Manual** | [docs/admin/NOMO_ADMIN_MANUAL.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/admin/NOMO_ADMIN_MANUAL.md) | Admins / DBAs | Dedicated database control center on Port 7450, Web Crypto sessions, VACUUM tools, and Key Maker. |
| **Tooling & Utilities** | [docs/tools/TOOLING_MANUAL.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/tools/TOOLING_MANUAL.md) | All Developers | Guide to tools/ (keygen, skills CLI, remote tunnels, and agent operations). |
| **Database Manual** | [docs/database/DATABASE_MANUAL.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/database/DATABASE_MANUAL.md) | DBAs / Backend Devs | PostgreSQL 18 engine, schema inventory, Zero-SQLite policy, and RLS isolation. |
| **Maintenance Runbook** | [docs/maintenance/MAINTENANCE_RUNBOOK.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/maintenance/MAINTENANCE_RUNBOOK.md) | DevOps / Operators | 1-click & CLI maintenance (VACUUM, REINDEX), backups, disaster recovery, and cache management. |
| **Full Changelog** | [docs/audits/CHANGELOG.md](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/audits/CHANGELOG.md) | All Contributors | Detailed chronological log of all changes, migrations, bug fixes, and structural refactorings. |
| **System Audits** | [docs/audits/](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/audits/) | Security / QA | Backend, frontend, launcher, and quality audit findings. |
| **Project Reports** | [docs/reports/](file:///c:/Users/shado/Documents/GitHub/New%20Stable/docs/reports/) | Stakeholders | Formal project deliverables and executive reports. |

---

## 2. Service Endpoints Quick Reference

| Service | Port | Local URL | Authentication / Access |
|---|---|---|---|
| **Vyavastha ERP Web App** | `20202` | [http://localhost:20202](http://localhost:20202) | Multi-tenant ERP users (registered via `/register` & `/setup`) |
| **Backend API Gateway** | `20203` | [http://127.0.0.1:20203](http://127.0.0.1:20203) (Docs: `/docs`) | JWT session token (HS256 / ES256) |
| **NOMO-ADMIN Control Portal** | `7450` | [http://localhost:7450/nomo-admin](http://localhost:7450/nomo-admin) | Isolated password (`NOMO_ADMIN_PASSWORD`) |
| **Postgres-Meta Engine** | `1337` | `http://127.0.0.1:1337` | System internal (Fastify API) |
| **PostgreSQL 18 Database** | `5432` | `127.0.0.1:5432 / nomo-erp` | User `nomo_api` (`nomo_api_local`) |

---

## 3. How to Launch

- **Launch Entire ERP Platform (Port 20202 & 20203)**:
  Double-click [start.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/start.bat) in the root directory.
- **Launch NOMO-ADMIN Database Studio (Port 7450)**:
  Double-click [nomo.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/nomo.bat) in the root directory.
- **Run Local Network Host (Wi-Fi / LAN)**:
  Double-click [host.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/host.bat) in the root directory.
- **Environment & Dependency Provisioning**:
  Run [setup.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/setup.bat) in the root directory.
