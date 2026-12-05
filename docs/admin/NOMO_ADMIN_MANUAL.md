# NOMO-ADMIN System Control Center Manual

## 1. Executive Summary
**NOMO-ADMIN** is an isolated database administration and telemetry control center running on **Port 7450** powered by **Next.js 16 (Pages Router)**. It provides direct, secure administrative control over the Supabase PostgreSQL 18 database without embedding administrative tools inside the business ERP application.

---

## 2. Core Architectural Separation

```
[PORT 20202: VYAVASTHA ERP]              [PORT 7450: NOMO-ADMIN]
Next.js 16 App Router                     Next.js 16 Pages Router
Multi-Tenant Business Users               Isolated System Super Admin
JWT Authentication                        Web Crypto HMAC Password Gate
Zero Database Admin Access                Full PostgreSQL DDL & Maintenance
```

### Strict Security Boundaries
1. **Zero Route Bleed**: Port `20202` contains zero administrative endpoints or database introspection tools.
2. **Dedicated Credential Gate**: Protected by `NOMO_ADMIN_PASSWORD` (stored strictly in `nomo/apps/studio/.env.local`). ERP user passwords cannot unlock port 7450.
3. **Authenticated API Handlers**: All `/api/nomo-admin/{health,users,maintenance}` API routes strictly enforce `verifySessionToken` on `nomo_admin_session` HMAC-SHA256 cookies (returning `401 Unauthorized` when missing/invalid).

---

## 3. Launching & Fast Pre-Warming Technology

### Launch Command
Double-click [nomo.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/nomo.bat) in the repository root.

### Optimization Mechanics in `nomo.bat`
1. **PostgreSQL Liveness Probe**: Checks port `5432` and boots `postgres.exe` if inactive.
2. **Automated Startup Backup**: Invokes `scripts/backup_database.bat` to secure a fresh snapshot in `storage/backups/`.
3. **Postgres-Meta Engine**: Boots the schema bridge on port `1337` via `nomo/postgres-meta-server/run.bat`.
4. **Webpack Engine Optimization**: Uses `--webpack` mode with `--max-old-space-size=768` to boot in **1.36 seconds** and eliminate Windows NTFS junction point crashes.
5. **Background Pre-Warming**: Sends a silent background curl request during boot to pre-compile `/nomo-admin/login`, delivering instant sub-millisecond cached responses when the browser opens.

---

## 4. Control Center Feature Matrix

### A. Real-Time Telemetry Dashboard
* **Connection Latency**: Sub-millisecond ping response times to PostgreSQL 18.
* **Active Connections**: Real-time gauge of active, idle, and waiting worker slots.
* **Database Size**: Physical disk footprint of the `nomo-erp` database.

### B. User & API Key Maker
* Provisions high-entropy cryptographic API keys (`nomo_key_...`) directly into PostgreSQL.
* Allows assignment of granular read/write privileges and token expiration windows.

### C. One-Click Maintenance Engine
* **`VACUUM ANALYZE`**: Reclaims dead tuple space and refreshes query planner statistics.
* **`REINDEX DATABASE`**: Reconstructs fragmented B-Tree indexes to eliminate index scan latency.
* **`TERMINATE IDLE`**: Forcibly drops stale connections idle for $> 2$ minutes.

### D. Automated Diagnostic Scanner
Continuously scans system catalogs for operational risks:
* Connection pool saturation warnings ($> 80\%$ capacity).
* Long-running queries ($> 5\text{ seconds}$).
* Unindexed foreign keys or tables lacking primary key constraints.

### E. Schema Inspector & SQL Console
Jumpers to view and edit tables directly through the Postgres-Meta Fastify bridge.
