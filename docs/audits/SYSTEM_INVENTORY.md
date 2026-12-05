# Vyavastha ERP System Inventory

**Date:** 23 October 2026  
**Repository:** Vyavastha Enterprise ERP (Local Cloudless Edition)

---

## 1. Stack Overview

| Layer | Technologies | Ports & Endpoints |
| :--- | :--- | :--- |
| **Frontend Application** | Next.js 16.2 (App Router), React 19, TypeScript, Tailwind CSS, Base UI, TanStack Table & Query, Lucide Icons | `http://localhost:20202` |
| **Backend API Gateway** | Python 3.10+, FastAPI, Nomo Framework, SQLModel / SQLAlchemy, ReportLab 4.x, PyMuPDF | `http://127.0.0.1:20203` (Docs: `/docs`) |
| **Database Storage** | Nomo Database (Supabase PostgreSQL 15+ Native, Zero SQLite) | `127.0.0.1:5432/nomo` |
| **Supabase Studio UI** | Supabase Studio Dashboard & Postgres-Meta API Explorer | `http://localhost:8082` & `http://localhost:8080` |
| **Launcher System** | Windows Batch (`.bat`), Python 3 Launcher (`start.py`), Node.js Readiness Watcher | Foreground & Background daemons |

---

## 2. Directory Structure

```
.
├── backend/                  # FastAPI REST API & Domain Services
│   ├── api/                  # API routers, middleware, error handlers
│   ├── core/                 # Exceptions, logging, config
│   ├── domains/              # Business domains (sales, quotations, accounting, inventory)
│   ├── models/               # SQLModel database schemas (trust, commercial, auth)
│   ├── print_engine/         # Centralized PDF generation, seal overlay, e-stamp, QR
│   ├── main.py               # Application entry point & route registration
│   └── database.py           # Engine creation & session lifecycle
│
├── frontend/                 # Next.js 16 Web Application
│   ├── src/
│   │   ├── app/              # App router (78 routes across (admin), (auth), etc.)
│   │   ├── components/       # Reusable UI components & Base UI primitives
│   │   ├── hooks/            # Custom React hooks (forms, items, lineItems)
│   │   ├── lib/              # Utilities, auth configuration, API clients
│   │   └── types/            # TypeScript interfaces and domain models
│   ├── package.json          # Node dependencies & build scripts
│   └── tailwind.config.js    # Design tokens & responsive breakpoints
│
├── scripts/                  # Cross-platform operations & health watchers
│   ├── open_browser_when_ready.js   # HTTP probe to eliminate ERR_CONNECTION_REFUSED
│   └── open_browser_when_ready.py   # Python alternative probe
│
├── sol/                      # Audit documentation, repair logs, and architecture guides
│   ├── README.md             # Master guide to all audit records
│   ├── CHANGELOG.md          # Chronological record of all repairs and tests
│   ├── QUALITY_AUDIT.md      # Comprehensive compiler, type-check, and security report
│   ├── LAUNCHER_AUDIT.md     # Detailed launcher specifications & user banners
│   ├── FRONTEND_AUDIT.md     # Frontend component, accessibility, and HIG review
│   ├── BACKEND_AUDIT.md      # Backend domain logic, print engine, and database review
│   ├── SYSTEM_INVENTORY.md   # Complete system catalog and endpoint inventory
│   └── UI_REDESIGN_PLAN.md   # 78-route inventory and redesign roadmap
│
├── start.bat                 # One-click Windows desktop launcher with User Banner
├── host.bat                  # LAN / Mobile hotspot hosting launcher
├── setup.bat                 # Environment validation and venv repair tool
├── start-nomo-studio.bat     # Database studio runner
└── start.py                  # Cross-platform Python stack launcher
```

---

## 3. Core Accounting & ERP Capabilities (BusyWin / ERPNext Standards)

1. **Double-Entry General Ledger:**
   - Real-time debit and credit validation.
   - Comprehensive chart of accounts (Assets, Liabilities, Equity, Revenue, Expenses).
   - Trial Balance and Balance Sheet generation.
2. **Statutory GST Billing:**
   - Multi-rate item taxation (0%, 5%, 12%, 18%, 28%).
   - Automatic CGST + SGST vs. IGST bifurcation based on Place of Supply.
   - HSN/SAC code tracking and invoice summary tables.
3. **Quotation & BOQ Engine:**
   - Commercial quotations with dynamic pricing, discount structures, and visual galleries.
   - High-precision PDF generation via the `Nexa` and `Tax Invoice` templates.
4. **Digital Trust & Statutory Seals:**
   - Cryptographic SHA-256 document hashing.
   - Visual verification QR codes pointing to `{base_url}/verify/{token}`.
   - PyMuPDF alpha-blended official company seal overlay.
   - Government of India format e-Stamp certificate sheets.
