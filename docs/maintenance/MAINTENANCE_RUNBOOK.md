# System Maintenance, Operations & Incident Runbook

## 1. Executive Overview & Maintenance Objectives
This runbook establishes standard operational procedures for maintaining the PostgreSQL 18 database, the Next.js ERP frontend, the Python FastAPI gateway, and the `nomo-admin` control portal in peak health. It provides deterministic step-by-step resolution trees for operational incidents.

---

## 2. Emergency Incident Troubleshooting Trees

```mermaid
flowchart TD
    Issue[Operational Incident Detected] --> Type{Classify Issue}
    
    Type -- Port Conflict (20202, 20203, 7450) --> P1[Run Port Release Command]
    P1 --> P2[Verify with netstat -ano]
    P2 --> Rerun[Restart Launcher start.bat / nomo.bat]

    Type -- Database Won't Start (Port 5432) --> D1{Is postgres.exe running?}
    D1 -- No, but postmaster.pid exists --> D2[Remove stale data/postmaster.pid]
    D1 -- Yes, port busy by another service --> D3[Identify PID & Stop conflicting service]
    D2 --> StartPG[Start PostgreSQL via Services / postgres.exe]
    D3 --> StartPG
    StartPG --> Rerun

    Type -- PDF Export Permission Denied --> F1[Detect Windows File Handle Lock]
    F1 --> F2[System auto-saves to _HHMMSS.pdf revision]
    F2 --> Done[User accesses revision without crash]

    Type -- Database Corruption / Bad State --> B1[Locate latest storage/backups/nomo_startup_*.dump]
    B1 --> B2[Run pg_restore -c command]
    B2 --> B3[Run VACUUM ANALYZE & REINDEX]
    B3 --> Done
```

---

## 3. Port Conflict Clearance Procedures

If a service fails to bind its port because a zombie process is holding the socket:

| Service | Target Port | Clear Command (PowerShell) |
|---|---|---|
| **ERP Frontend** | `20202` | `Get-NetTCPConnection -LocalPort 20202 \| ForEach { Stop-Process -Id $_.OwningProcess -Force }` |
| **API Gateway** | `20203` | `Get-NetTCPConnection -LocalPort 20203 \| ForEach { Stop-Process -Id $_.OwningProcess -Force }` |
| **NOMO-ADMIN** | `7450` | `Get-NetTCPConnection -LocalPort 7450 \| ForEach { Stop-Process -Id $_.OwningProcess -Force }` |
| **Postgres-Meta**| `1337` | `Get-NetTCPConnection -LocalPort 1337 \| ForEach { Stop-Process -Id $_.OwningProcess -Force }` |
| **PostgreSQL 18**| `5432` | `Stop-Service postgresql-x64-18 -Force; Start-Service postgresql-x64-18` |

---

## 4. One-Click Maintenance via NOMO-ADMIN (Port 7450)

The visual control panel at **[http://localhost:7450/nomo-admin](http://localhost:7450/nomo-admin)** provides 1-click database operations:

1. Log in with isolated credentials: `nomo_admin_secure_2026`.
2. Navigate to **Maintenance Engine**:
   - **`VACUUM ANALYZE`**: Reclaims dead tuple storage, compacts bloated tables, and refreshes query planner statistics.
   - **`REINDEX DATABASE`**: Reconstructs fragmented B-Tree indexes to restore sub-millisecond seek speeds.
   - **`TERMINATE IDLE`**: Drops inactive connections that have been idle for $> 2$ minutes, freeing connection pool slots.

---

## 5. Command-Line Database Maintenance

### Vacuum & Analyze
```powershell
"C:\Program Files\PostgreSQL\18\bin\vacuumdb.exe" -U nomo_api -h 127.0.0.1 -p 5432 -d nomo -z -v
```

### Reindex All Tables
```powershell
"C:\Program Files\PostgreSQL\18\bin\reindexdb.exe" -U nomo_api -h 127.0.0.1 -p 5432 -d nomo -S public
```

### Terminate Abandoned Transactions via SQL
```sql
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE datname = 'nomo' 
  AND state = 'idle in transaction' 
  AND state_change < now() - interval '2 minutes'
  AND pid <> pg_backend_pid();
```

---

## 6. Backup & Disaster Recovery Procedures

### Automated Startup Snapshot Vault
* Automatically taken every time [start.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/start.bat) or [nomo.bat](file:///c:/Users/shado/Documents/GitHub/New%20Stable/nomo.bat) launches.
* Saved to: `storage/backups/nomo_startup_%TIMESTAMP%.dump`.
* **Rotation**: Only the 10 most recent snapshots are kept; older dumps are purged automatically.

### On-Demand Full Backup Command
```powershell
cmd /c "scripts\backup_database.bat"
```
Or via Python:
```powershell
python scripts\backup_database.py
```

### Disaster Recovery Restoration
To restore the database to a clean state from an archive:
```powershell
"C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -U postgres -h 127.0.0.1 -p 5432 -d nomo -c -v "storage\backups\nomo_startup_YYYYMMDD_HHMMSS.dump"
```
> **Warning**: The `-c` flag drops existing tables before re-creating them. Ensure you target the desired backup file.

---

## 7. Cache Management & Disk Housekeeping

| Cache Component | Path | Purge Command | Operational Impact |
|---|---|---|---|
| **Turbopack Dev Cache** | `nomo/apps/studio/.next/dev/cache` | Auto-purged by `nomo.bat` | Zero impact; avoids NTFS junction crashes |
| **Frontend Next.js Build** | `frontend/.next` | `rmdir /s /q frontend\.next` | Re-built automatically on `start.bat` |
| **Temporary Scratchpads** | `storage/temp` | Handled by `core.storage.cleanup_stale_temp_files()` | Clears orphaned render PDFs older than 12h |
| **Analysis Scratch** | `storage/scratch` | `del /q storage\scratch\*` | Removes temporary developer outputs |
| **Python Bytecode** | `backend/**/__pycache__` | `Get-ChildItem -Recurse -Filter '__pycache__' \| Remove-Item -Recurse -Force` | Re-compiled automatically on startup |

---

## 8. Pre-Flight Operational Checklist

Before declaring the system ready for production users:
- [ ] PostgreSQL 18 is active on port `5432` (`nomo` database accessible).
- [ ] Backend API Gateway is active on port `20203` (responds `{"status": "ok"}` on `/health` or `/docs`).
- [ ] Frontend ERP is active on port `20202` (login page renders cleanly).
- [ ] NOMO-ADMIN is active on port `7450` (password gate operational).
- [ ] `storage/backups/` contains a valid startup `.dump` file.
- [ ] No loose `.db` or SQLite files exist in the repository root or backend.
