# Directory Scope & Strategic Plan: Monorepo Root & System Launchers

> **Directory**: `/` (Project Root)  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Senior Architect, Aria, Dep)

---

## 1. Directory Purpose & Scope
The monorepo root contains the top-level orchestration scripts, container manifests, and operational entry points for running Vyavastha ERP locally, over local area networks (LAN), or in production container environments.

---

## 2. Component & File Inventory
* `start.bat`: Primary ERP launcher. Clears ports 20202 and 20203, runs startup database backup, boots FastAPI on 20203, and launches Next.js 16 on 20202 in instant pre-compiled mode.
* `nomo.bat`: Dedicated launcher for NOMO-ADMIN on port 7450. Verifies PostgreSQL on 5432, executes startup database backup, boots Postgres-Meta on 1337, and launches Next.js Studio on 7450 with pre-warming.
* `host.bat`: LAN deployment launcher. Clears ports and binds servers to `0.0.0.0` for local Wi-Fi / multi-device access.
* `setup.bat`: Environment bootstrapper. Installs Node.js packages and provisions Python virtual environments.
* `start.py`: Cross-platform Python launcher alternative.
* `docker-compose.yml`: Multi-container Docker specification.
* `AGENTS.md` & `CLAUDE.md`: AI agent operating parameters and graphify knowledge graph rules.
* `README.md`: Central repository overview and quickstart guide.

---

## 3. Identified Problems & Technical Gaps
1. **Frontend-Backend Boot Race Condition in `start.bat`**: Next.js and FastAPI start asynchronously. If Next.js renders the dashboard before FastAPI finishes initializing its database connection pool, the browser displays a transient connection error.
2. **Dynamic LAN IP Resolution in `host.bat`**: While `host.bat` binds to `0.0.0.0`, client browsers on secondary LAN devices (e.g. tablet/phone at `192.168.1.50`) attempt to query `localhost:20203` instead of the host machine's actual LAN IP, resulting in CORS or connection refused errors.
3. **Docker Storage Mount Parity**: `docker-compose.yml` does not map host volumes to the unified `storage/output` and `storage/backups` directories, risking document loss on container restarts.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 1.1: Liveness Polling in `start.bat`
* Implement a lightweight 1-second curl check loop polling `http://127.0.0.1:20203/health` before triggering `open_browser_when_ready.js`.
* Guarantees zero transient connection errors on first browser paint.

### Plan 1.2: Dynamic LAN IP Detection in `host.bat`
* Use PowerShell in `host.bat` to detect the primary active IPv4 adapter:
  ```powershell
  $lan_ip = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi*','Ethernet*' | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1).IPAddress
  ```
* Export `NEXT_PUBLIC_API_URL=http://$lan_ip:20203/api/v1` so remote mobile devices on the LAN automatically connect to the correct host gateway.

### Plan 1.3: Docker Compose Persistent Storage Hardening
* Update `docker-compose.yml` volumes:
  ```yaml
  volumes:
    - ./storage/output:/app/storage/output
    - ./storage/backups:/app/storage/backups
    - ./storage/cache:/app/storage/cache
  ```

---

## 5. Action Items (Awaiting Finalization)
- [ ] Add backend liveness loop in `start.bat`.
- [ ] Add dynamic IPv4 detection in `host.bat`.
- [ ] Mount persistent storage volumes in `docker-compose.yml`.
