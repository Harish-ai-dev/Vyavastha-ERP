# Directory Scope & Strategic Plan: NOMO-ADMIN Studio Portal

> **Directory**: `nomo/apps/studio/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Luna, Dep)

---

## 1. Directory Purpose & Scope
`nomo/apps/studio/` houses the isolated, standalone Next.js 16 control center running on **Port 7450**. It provides direct administrative management, real-time database telemetry, index maintenance, and API key generation for the Supabase PostgreSQL 18 database.

---

## 2. Component & File Inventory
* `pages/nomo-admin/index.tsx`: System Control Center dashboard with telemetry, user maker, VACUUM maintenance tools, and SQL console jumpers.
* `pages/nomo-admin/login.tsx`: Standalone administrative login page.
* `proxy.ts`: Next.js 16 session proxy verifying Web Crypto HMAC-SHA256 signatures with 24-hour expiration.
* `instrumentation.ts`: Optimized instrumentation hook dynamically loading Sentry only on cloud deployments (0.01s compile).
* `next.config.ts`: Webpack configuration with memory caps.
* `.env.local`: Standalone credentials holding `NOMO_ADMIN_PASSWORD=nomo_admin_secure_2026`.

---

## 3. Identified Problems & Technical Gaps
1. **Continuous Telemetry Polling**: Telemetry stats poll PostgreSQL 18 every 3 seconds even when the browser tab is minimized, causing unnecessary background CPU cycles.
2. **Missing 1-Click Database Dump Export**: While VACUUM and REINDEX are supported, administrators currently lack a direct button in the UI to trigger and download a `pg_dump` snapshot to their local PC.
3. **Session Auto-Refresh**: If an admin remains active for $> 24$ hours, the session expires abruptly without an interactive re-auth prompt.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 15.1: Page Visibility Gating for Polling
* In `pages/nomo-admin/index.tsx`, subscribe to the `visibilitychange` event:
  - If `document.visibilityState === 'hidden'`, pause the polling interval.
  - Resume immediately with an instant refresh when the tab becomes visible.

### Plan 15.2: 1-Click Database Dump Download Action
* Add a "Backup & Download Snapshot" button in the Maintenance tab:
  - Executes a backend action calling `scripts/backup_database.py`.
  - Streams the resulting `.dump` file directly to the admin's browser as a file download.

### Plan 15.3: Sliding Session Re-Authentication
* Add an automatic silent token refresh before the 24-hour expiration threshold while the admin is actively interacting with the console.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement Page Visibility API gating in telemetry polling.
- [ ] Add 1-click snapshot export button in the Maintenance UI.
- [ ] Add sliding session token refresh.
