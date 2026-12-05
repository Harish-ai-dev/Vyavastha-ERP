<p align="center">
  <img src="brand-kit/dark/banner-dark.png" alt="Vyavastha ERP" width="800" />
</p>

# nomo / Vyavastha ERP — Production Stack

A high-performance, full-stack ERP and quotation/invoice management platform built with a Next.js 16 frontend and a FastAPI + PostgreSQL 18 backend (`nomo-erp`).

100% Local Services. Zero External Cloud Dependencies. Zero Direct Client Database Access.

---

## Key Capabilities

- **Zero Direct Database Exposure:** All database interactions are strictly mediated through authenticated, rate-limited FastAPI endpoints. Raw database ports (such as legacy SQLite Web GUI on 8085) are permanently blocked.
- **Enterprise Next.js 16 Frontend:** Server-Side Rendering (SSR), TypeScript, Tailwind CSS, Lucide icons, accessible WCAG AA design system.
- **Unified ERP Pillars:** Integrated Customer Management (CRM), Product Catalog & Price Lists, Quotation Engine with Multi-Tier Approval Workflows, and 1-Click System Backups.
- **Automated A4 PDF Engine:** Mathematically accurate ReportLab PDF rendering with Indian GST itemization and automated currency-to-words conversion.
- **Cross-Platform Launchers:** Fast, reliable startup with automatic port hygiene, database health verification, and preflight self-checks via Python stdlib or Windows batch.

---

## Getting Started

### Prerequisites

Ensure you have the following installed on your system:
- **Python 3.10+** (Added to your system PATH)
- **Node.js 18+ & npm** (Latest LTS recommended)

### Quick Setup

Run the automated setup script to initialize dependencies and virtual environments:

```bash
# Windows
setup.bat

# Or manual setup:
cd backend && python -m venv venv && venv\Scripts\pip install -r requirements.txt
cd ../frontend && npm install
```

---

## Running the Application

### 1. High-Performance Python Runner (Cross-Platform — Recommended)

```bash
# Production mode (clean, pre-compiled, instant loading):
python start.py

# Preflight environment check only:
python start.py --check

# Development mode (hot reload):
python start.py --dev

# Without auto-opening the browser:
python start.py --no-browser
```

### 2. Windows Batch Runner (One-Click)

- Double-click **`start.bat`** (or run `start.bat` in Command Prompt).
- Automatically checks PostgreSQL (`nomo-erp` on port `5432`), runs rolling startup backups via `scripts/backup_database.bat`, clears stale locks on `20203` and `20202`, verifies schema initialization, starts FastAPI (`20203`) and Next.js (`20202`), and opens `http://localhost:20202`.
- Per Hard Rule 1, no default business user is hardcoded — create your workspace owner via `/register` and complete initial statutory onboarding at `/setup`.

### 3. Local Network / Mobile Mode

- Double-click **`host.bat`**.
- Broadcasts the application over your local Wi-Fi / LAN, providing a mobile-friendly IP (e.g. `http://192.168.1.X:20202`) for phones and tablets.

---

## Service Endpoints & Credentials

| Service | Port | URL | Description / Notes |
| :--- | :--- | :--- | :--- |
| **Frontend Web App** | `20202` | `http://localhost:20202` | Primary ERP user interface (Next.js 16 App Router) |
| **Backend API Gateway** | `20203` | `http://127.0.0.1:20203` | FastAPI backend & domain engines (`nomo` security middleware) |
| **Interactive API Docs** | `20203` | `http://127.0.0.1:20203/docs` | Swagger / OpenAPI specifications |
| **NOMO-ADMIN Portal** | `7450` | `http://localhost:7450/nomo-admin` | Dedicated Database System Control Center |
| **Postgres-Meta Bridge** | `1337` | `http://127.0.0.1:1337` | Schema introspection engine for NOMO-ADMIN |
| **Database Engine** | `5432` | `127.0.0.1:5432 / nomo-erp` | PostgreSQL 18 (`nomo_api` runtime role with Forced RLS) |
| **Admin Password** | — | `nomo_admin_secure_2026` | Isolated `nomo-admin` access key (`NOMO_ADMIN_PASSWORD`) |

---

## Directory Architecture

```
├── [CANONICAL LAUNCHERS]
│   ├── start.bat          # Main ERP Launcher (Backend 20203 + Frontend 20202)
│   ├── nomo.bat           # Dedicated NOMO-ADMIN Launcher (Port 7450)
│   ├── host.bat           # Local Network Wi-Fi Gateway Launcher
│   ├── setup.bat          # Environment setup & dependency provisioning
│   └── start.py           # Cross-platform Python stack runner
│
├── [APPLICATIONS & SERVICES]
│   ├── frontend/          # Next.js 16 ERP Web Application (Port 20202)
│   ├── backend/           # FastAPI Python Backend & Domain Engines (Port 20203)
│   └── nomo/              # NOMO-ADMIN Studio on Next.js 16 + Postgres-Meta (Port 7450)
│
├── [INFRASTRUCTURE]
│   ├── infra/tunnel/      # Cloudflare Tunnel configuration & binaries
│   └── supabase/          # Database migrations, Kong gateway, Docker specs
│
├── [TOOLS & SCRIPTS]
│   ├── tools/keygen/      # License key generator utility
│   ├── tools/tunnel/      # Standalone ephemeral tunnel launcher
│   └── scripts/           # Automation & maintenance scripts (nomo_studio, backup, health)
│
├── [DOCUMENTATION & KNOWLEDGE]
│   ├── docs/              # Architecture ADRs, audits, manuals & reports
│   └── graphify-out/      # Codebase knowledge graph & wiki
│
└── [DATA & RUNTIME STORAGE]
    ├── backend/data/      # Read-only offline GSTIN statutory directory SQLite cache
    └── storage/           # PostgreSQL backups, sharded document vaults, scratch, temp
```

---

*nomo / Vyavastha ERP — High-efficiency local enterprise architecture.*
