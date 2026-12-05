# Internet / Online Access

This folder contains everything needed to make Vedavakya / Vyavastha ERP accessible over Cloudflare Tunnel.

---

## Files

| File | Purpose |
|---|---|
| `online.bat` | Build frontend, start backend (`20203`) + frontend (`20202`), and open Cloudflare Tunnel |
| `cloudflare_setup.bat` | Run ONCE to configure a named permanent Cloudflare tunnel domain |
| `get_tunnel_id.ps1` | Extracts created tunnel ID into `infra\tunnel\cloudflare\tunnel_id.txt` |
| `cloudflared.exe` | Cloudflare tunnel daemon binary |

---

## Quick Start

### First Time (No Domain)
Run **`infra\tunnel\online.bat`** — a temporary Cloudflare link pointing to `http://127.0.0.1:20202` will appear in seconds.

### Permanent Custom Domain
Run **`infra\tunnel\cloudflare_setup.bat`** once to bind your Cloudflare domain to `http://127.0.0.1:20202`.

---

## How It Works

```
infra\tunnel\online.bat
    ├─ Builds Next.js frontend (frontend/)
    ├─ Starts FastAPI backend (http://127.0.0.1:20203)
    ├─ Starts Next.js frontend (http://127.0.0.1:20202)
    └─ Starts Cloudflare tunnel → https://your-domain (proxies to port 20202)
```
