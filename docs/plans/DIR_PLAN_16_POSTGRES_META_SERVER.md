# Directory Scope & Strategic Plan: Postgres-Meta Schema Server

> **Directory**: `nomo/postgres-meta-server/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Dep)

---

## 1. Directory Purpose & Scope
`nomo/postgres-meta-server/` is a dedicated Fastify-based REST microservice running on **Port 1337**. It acts as the high-speed schema introspection and DDL execution bridge between NOMO-ADMIN Studio and PostgreSQL 18.

---

## 2. Component & File Inventory
* `server.js`: Fastify server handling `/tables`, `/columns`, `/schemas`, `/query`, and `/types` REST endpoints.
* `run.bat`: Standalone background launcher invoked by `nomo.bat`.
* `package.json`: Dependency manifest (`@supabase/postgres-meta`, `fastify`).

---

## 3. Identified Problems & Technical Gaps
1. **Orphaned Process Stalls**: If `nomo.bat` is closed forcefully (e.g. closing the terminal window directly), the background Node.js process on port 1337 may occasionally remain bound to the port.
2. **DDL Timeout Limits**: Heavy schema queries or large table introspections on tables with $> 1,000,000$ rows could encounter default client timeouts.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 16.1: PID-Tracked Clean Shutdown Hook
* In `run.bat`, save the process ID to `nomo/postgres-meta-server/.pid`.
* In `nomo.bat`, upon termination, read `.pid` and issue a forceful clean shutdown, guaranteeing zero zombie processes.

### Plan 16.2: Adaptive Query Execution Timeouts
* Configure Fastify connection parameters with a 30-second query timeout and keep-alive recycling.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement `.pid` tracking and clean teardown in `run.bat`.
- [ ] Add query timeout configuration in `server.js`.
