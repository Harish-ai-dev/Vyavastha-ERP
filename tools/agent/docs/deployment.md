# 🚀 Vyavastha ERP — Production Deployment & Operations Guide (v1 Multi-Tenant)

This guide outlines deployment options for hosting Vyavastha ERP v1 on production environments (Windows Server, Linux VM, or local bare-metal appliances).

---

## 1. Production Architecture Overview

The production deployment consists of three lightweight native services:

```mermaid
graph TD
    CLIENT["Client Devices (LAN / Desktop)"]
    PROXY["Reverse Proxy (Nginx / Caddy / Cloudflare)\nPort 80 / 443 (SSL/TLS)"]
    
    subgraph Host ["Production Host (Minimal Load Invariant)"]
        NEXT["Next.js Production Server\nPort 20202 (next start)"]
        FASTAPI["FastAPI Uvicorn\nPort 20203 (1 Worker, No Reload)"]
        SUPABASE["Trimmed Supabase Docker\n• Postgres 15+ (Port 5432, Forced RLS)\n• GoTrue Auth (ES256 JWKS)"]
    end

    CLIENT --> PROXY
    PROXY -->|"/"| NEXT
    PROXY -->|"/api/v1/"| FASTAPI
    PROXY -->|"/verify/"| NEXT
    FASTAPI --> SUPABASE
```

---

## 2. Low-Load Production Invariants (Rule 12)

1. **Uvicorn Worker Count**: Exactly **ONE worker** and **no `--reload`** (`--workers 1`). This bounds backend RAM usage to < 60 MB and CPU idle usage to ~0%.
2. **Next.js Pre-Compiled Bundles**: Always execute `next build` followed by `next start -p 20202`. Never run `next dev` in production.
3. **Synchronous CPU Def Endpoints**: CPU-bound tasks (ReportLab PDF generation) run in standard `def` endpoints so they execute in FastAPI's underlying threadpool without starving the async event loop.
4. **PDF Render Concurrency & Caching**: At most 2 concurrent PDF renders at any moment. Completed PDFs are cached by their SHA-256 content digest.
5. **No Background Worker Queues**: Zero Redis, RabbitMQ, or Celery. All operations complete within the HTTP transaction boundaries.

---

## 3. Windows Production Deployment

### Option A: Standard Direct Production Launcher
For local business servers:
1. Ensure Docker Desktop is running the trimmed Supabase stack (`docker compose up -d` in `supabase/`).
2. Run backend in Terminal 1:
   ```cmd
   cd backend
   venv\Scripts\activate
   uvicorn main:app --host 127.0.0.1 --port 20203 --workers 1
   ```
3. Run frontend in Terminal 2:
   ```cmd
   cd frontend
   npm run start -- -p 20202
   ```

### Option B: Windows Background Services (via NSSM)
To run services silently as background Windows Services without requiring an active desktop login:

1. Download **NSSM** (Non-Sucking Service Manager).
2. Install the backend service:
   ```cmd
   nssm install VyavasthaBackend "C:\...\backend\venv\Scripts\uvicorn.exe" "main:app --host 127.0.0.1 --port 20203 --workers 1"
   nssm set VyavasthaBackend AppDirectory "C:\...\backend"
   nssm start VyavasthaBackend
   ```
3. Install the frontend service:
   ```cmd
   nssm install VyavasthaFrontend "C:\Program Files\nodejs\npm.cmd" "run start -- -p 20202"
   nssm set VyavasthaFrontend AppDirectory "C:\...\frontend"
   nssm start VyavasthaFrontend
   ```

---

## 4. Linux Production Deployment (Ubuntu / Debian)

### 4.1 Backend Systemd Unit (`/etc/systemd/system/vyavastha-backend.service`)
```ini
[Unit]
Description=Vyavastha ERP Backend API
After=network.target docker.service

[Service]
Type=simple
User=vyavastha
WorkingDirectory=/opt/vyavastha/backend
ExecStart=/opt/vyavastha/backend/venv/bin/uvicorn main:app --host 127.0.0.1 --port 20203 --workers 1
Restart=always
RestartSec=5
Environment=DATABASE_URL=postgresql://nomo_api:nomo_secret_password@127.0.0.1:5432/postgres
Environment=SUPABASE_JWKS_URL=http://127.0.0.1:8000/auth/v1/.well-known/jwks.json
Environment=PUBLIC_BASE_URL=https://erp.yourdomain.com

[Install]
WantedBy=multi-user.target
```

### 4.2 Frontend Systemd Unit (`/etc/systemd/system/vyavastha-frontend.service`)
```ini
[Unit]
Description=Vyavastha ERP Next.js Frontend
After=network.target vyavastha-backend.service

[Service]
Type=simple
User=vyavastha
WorkingDirectory=/opt/vyavastha/frontend
ExecStart=/usr/bin/npm run start -- -p 20202
Restart=always
RestartSec=5
Environment=NODE_ENV=production
Environment=NEXT_PUBLIC_API_URL=https://erp.yourdomain.com/api/v1
Environment=NEXT_PUBLIC_BASE_URL=https://erp.yourdomain.com

[Install]
WantedBy=multi-user.target
```

---

## 5. Reverse Proxy Configuration (Nginx)

Create `/etc/nginx/sites-available/vyavastha.conf`:
```nginx
server {
    listen 80;
    server_name erp.yourdomain.com;

    # Frontend Application
    location / {
        proxy_pass http://127.0.0.1:20202;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API Routing
    location /api/v1/ {
        proxy_pass http://127.0.0.1:20203/api/v1/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 6. PostgreSQL Backup & Disaster Recovery

Since multi-tenancy is stored directly in PostgreSQL with forced RLS:

### Daily Automated Backup (`pg_dump`)
```bash
docker exec -t supabase-db pg_dump -U postgres postgres | gzip > /opt/backups/vyavastha_$(date +\%Y\%m\%d_\%H\%M\%S).sql.gz
```

### Restoring from Backup
```bash
gunzip -c /opt/backups/vyavastha_20261013_120000.sql.gz | docker exec -i supabase-db psql -U postgres postgres
```
