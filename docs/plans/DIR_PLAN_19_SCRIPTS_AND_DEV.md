# Directory Scope & Strategic Plan: Development Scripts & Utilities

> **Directory**: `scripts/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Dep, Quinn)

---

## 1. Directory Purpose & Scope
`scripts/` houses automated database snapshot routines, browser synchronization scripts, developer convenience utilities, and archived historical database migrations.

---

## 2. Component & File Inventory
* `backup_database.bat`: Startup backup and 10-backup rotation script.
* `backup_database.py`: Cross-platform Python backup engine.
* `open_browser_when_ready.js`: Node.js probe polling HTTP readiness before opening the default browser.
* `dev/`: Internal developer maintenance utilities.
* `legacy_migrations/`: Archived scripts from historical framework upgrades.

---

## 3. Identified Problems & Technical Gaps
1. **Hardcoded Backup Host Parameters**: `backup_database.bat` defaults to `127.0.0.1:5432`; if a user overrides `DATABASE_URL` with an external port, the backup script requires manual flag overrides.
2. **Browser Polling Timeout**: `open_browser_when_ready.js` retries indefinitely if the server crashes on startup.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 19.1: Dynamic Environment URL Parsing in Backup Script
* Update `scripts/backup_database.py` to parse host, port, user, and database directly from `DATABASE_URL` in `.env` if set.

### Plan 19.2: Bounded Polling in `open_browser_when_ready.js`
* Set a 60-second maximum timeout. If the server does not respond within 60 seconds, print an actionable failure diagnostic and exit cleanly.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Add `DATABASE_URL` connection string parser in backup script.
- [ ] Add 60-second timeout to browser readiness script.
