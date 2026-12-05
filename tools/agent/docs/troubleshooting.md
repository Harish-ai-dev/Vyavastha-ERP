# 🔍 Vyavastha ERP — Troubleshooting & Problem Resolution Guide

This guide provides diagnostic procedures and solutions for common operational issues encountered during installation, development, or daily use.

---

## 1. Port Conflicts (`EADDRINUSE` / Port Already in Use)

### Symptoms:
- Next.js logs: `Error: listen EADDRINUSE: address already in use :::3000`.
- Uvicorn logs: `[Errno 10048] error while attempting to bind on address ('127.0.0.1', 8001): address already in use`.

### Cause:
A previous node or uvicorn worker process remained active in the background.

### Resolution:
1. **Automated Solution**: Run `start.bat`. It scans and kills any zombie processes on ports `3000`, `8001`, and `8085`.
2. **Manual Solution (PowerShell)**:
   ```powershell
   # Kill port 3000 (Frontend)
   Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }

   # Kill port 8001 (Backend API Gateway)
   Get-NetTCPConnection -LocalPort 8001 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
   ```

---

## 2. Authentication Failures ("Incorrect username or password")

### Symptoms:
- Login screen displays `Incorrect username or password` or returns HTTP 401.

### Cause:
User credentials were altered, corrupted, or not yet initialized in the local database.

### Resolution:
Re-seed the initial super-user account:
```cmd
backend\venv\Scripts\python.exe backend\reset_users.py
```
**Expected Output:**
```text
[OK] Database cleared! User created: username='test', password='test' (ID: 1)
```
Now sign in using **Username**: `test` and **Password**: `test`.

---

## 3. Database Concurrency & Locks ("Database is locked")

### Symptoms:
- Backend logs: `sqlite3.OperationalError: database is locked`.

### Cause:
Multiple write transactions attempted simultaneous access without WAL (Write-Ahead Logging) enabled.

### Resolution:
1. Vyavastha ERP configures SQLite with WAL mode by default. To verify or re-apply WAL mode:
   ```python
   # Run via Python in backend directory:
   from sqlmodel import create_engine, text
   engine = create_engine("sqlite:///quotepro.db")
   with engine.connect() as conn:
       conn.execute(text("PRAGMA journal_mode=WAL;"))
       conn.execute(text("PRAGMA busy_timeout=5000;"))
       print("WAL mode confirmed.")
   ```
2. Ensure `check_same_thread: False` is maintained in `backend/database.py`.

---

## 4. Next.js Build Failures

### Symptoms:
- `npm run build` fails during static generation with JSX parsing or syntax errors.

### Resolution:
1. Clear the Next.js compilation cache:
   ```cmd
   cd frontend
   rmdir /S /Q .next
   npm run build
   ```
2. If an `Unexpected token` error appears in a specific form component (e.g. `SOForm.tsx`), inspect the tag opening/closing hierarchy between `<div className="...">` elements and ensure all modals close cleanly.

---

## 5. ReportLab PDF Generation Errors

### Symptoms:
- Clicking "Download PDF" returns HTTP 500 or `KeyError` in `backend/print_engine/`.

### Cause:
Line item values contain missing numbers or unsupported non-ASCII currency glyphs.

### Resolution:
1. Verify `reportlab` is installed:
   ```cmd
   backend\venv\Scripts\pip.exe show reportlab
   ```
   Must be version `4.2.0` or higher.
2. In quotation line items, ensure `unit_price` and `quantity` are valid numbers (defaults to `0` and `1` respectively) to prevent division by zero in autofit calculations.

---

## 6. Database Connection Security & Verification
 
### Symptoms:
- Attempting to connect directly to port 8085 returns `Connection refused`.

### Cause:
This is expected behavior. Vyavastha ERP enforces the **Zero Direct Database Access** security invariant. No raw database ports or web administration consoles are exposed to users.

### Resolution:
To verify that the database engine is healthy and accepting operations:
1. Verify via the authenticated REST endpoint:
   ```cmd
   curl -s http://127.0.0.1:8001/api/dashboard/ | Select-String "kpis"
   ```
2. Or run the local test validation script:
   ```cmd
   backend\venv\Scripts\python.exe test_nomo_local.py
   ```

---

## 7. Frontend `fetch failed: ECONNREFUSED 127.0.0.1:8001`

### Symptoms:
- Frontend renders default values or logs `TypeError: fetch failed`.

### Cause:
The Next.js SSR server attempted to fetch data from port 8001 before the FastAPI backend was initialized.

### Resolution:
1. This is normal during pre-compilation (`npm run build`) when the backend is offline—Next.js gracefully falls back to default schema values.
2. In live operation, ensure `uvicorn` is started before browsing frontend pages (as orchestrated automatically by `start.bat`).
