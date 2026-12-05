# 🏢 Vyavastha / Nomo ERP (v1)

> **Multi-Tenant Enterprise Resource Planning Platform with Indian Statutory GST Compliance**  
> Engineered for maximum data isolation, zero cloud dependencies, atomic accounting integrity, and cryptographic document verification.

---

## ⚡ Overview

**Vyavastha / Nomo ERP** is a high-speed, local-first enterprise platform designed specifically for Indian commercial enterprises. Running natively with minimum system load, the architecture pairs a **FastAPI** backend on `127.0.0.1:20203` with a **Next.js 16** frontend on `localhost:20202`, backed by a self-hosted **PostgreSQL** database managed through a trimmed **Supabase** Docker Compose stack.

---

## 🏛️ System Architecture

```
User Browser (localhost:20202)
    │
    │ Next.js 16 App Router (Turbopack, React 19, Tailwind CSS v4)
    │ [Linear Studio Dark Dual-Deck • Apple HIG Tokens • SetupGuard]
    ▼
FastAPI REST Gateway (127.0.0.1:20203)
    │
    ├── Supabase Auth JWKS Verifier (ES256 ONLY — HS256 rejected)
    ├── In-Transaction Session Config: set_config('app.tenant_id', :t, true)
    ├── RFC 7807 Problem Details Error Boundary
    ├── Commercial & Accounting Engine (Decimal Money, Balanced GL Journals)
    └── ReportLab Print & Trust Pipeline (Autofit, Themes, QR, PyMuPDF Seal, SHA-256)
    ▼
PostgreSQL Database (127.0.0.1:5432/nomo)
    ├── Role: nomo_api (NOSUPERUSER, NOBYPARSRLS)
    ├── 100% Forced Row-Level Security (ENABLE & FORCE RLS on all tenant tables)
    └── Immutable INSERT-only Audit Trail
```

---

## 🌟 Key Capabilities & Architectural Invariants

### 1. Multi-Tenant Database Isolation
- **Forced Row-Level Security**: Every single table carrying a `tenant_id` has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` activated.
- **Dedicated Application Role**: Connected using `nomo_api:nomo_api_local`—a non-superuser, non-bypassrls PostgreSQL role with explicit per-table grants.
- **In-Transaction Session Binding**: `set_config('app.tenant_id', :t, true)` and `set_config('app.user_id', :u, true)` are set inside the *exact same* transaction session executed by FastAPI's `get_db` dependency.

### 2. Zero Hardcoded Business Data (Hard Rule 1)
- Zero company names, usernames, GSTINs, banner texts, invoice prefixes, seeded users, or default accounts in code or schemas.
- Business fields are strictly `NOT NULL` with no default values. Missing information immediately returns `422 Unprocessable Entity` listing the missing fields.

### 3. Mandatory Setup Wizard & 428 Precondition Required (Hard Rules 2–4)
- Upon initial registration, `GET /api/v1/me` returns `setup_required=true`.
- Protected routes immediately return `428 Precondition Required` (`SETUP_REQUIRED`), and the frontend `SetupGuard` redirects users to `/setup`.
- `POST /api/v1/setup` executes in **ONE atomic transaction** and is completely idempotent:
  - Creates the Tenant entity and Owner Membership.
  - Initializes Number Series (`quotation_number_format`, `invoice_number_format`).
  - Seeds the standard Indian Chart of Accounts from data templates.
  - Maps dynamic Account Roles (`receivable`, `sales`, `output_cgst`, `output_sgst`, `output_igst`, `input_cgst`, `input_sgst`, `input_igst`, `inventory`).
  - Sets `setup_completed_at`.

### 4. Commercial Engine & Strict Double-Entry Accounting (Hard Rules 9 & 10)
- **Decimal Money Precision**: Money calculations strictly use Python `Decimal` and PostgreSQL `NUMERIC(14,2)` or `(14,4)`—**never float**.
- **Quote-to-Invoice in 1-Click**: Convert approved quotations directly to official GST Tax Invoices.
- **Atomic Invoice Posting**: Posting an invoice (`POST /api/v1/sales/invoices/{id}/post`) simultaneously:
  1. Deducts physical item stock in `item` and records an immutable `stock_movement`.
  2. Generates and balances a General Ledger `journal_entry` and `journal_item` records mapped by account role.
  3. Enforces the strict invariant: `total_debit == total_credit`.

### 5. Print & Trust Engine (Hard Rules 12 & 13)
- **ReportLab Vector Generation**: Dynamic two-pass `UniversalNumberedCanvas` calculating exact "Page X of Y" and running headers.
- **Autofit Geometry**: Precision printable A4 table geometry (523 pt maximum width) preventing line overflow.
- **3 Statutory Themes**:
  - *Standard*: Precision vector layout with corporate navy/slate palette.
  - *Classic*: Distinguished serif typography with deep bordeaux framing.
  - *Minimal*: High-contrast editorial monochrome layout.
- **Official e-Stamp Cover Sheet**: Generates official State / GoI digital stamp duty certificate sheets.
- **Cryptographic Trust Sequence**:
  1. Render vector PDF
  2. Generate & insert vector QR encoding `PUBLIC_BASE_URL/verify/{token}`
  3. Apply PyMuPDF company seal overlay
  4. (Optional) Digital signature LAST
  5. Compute unalterable SHA-256 digest of final output bytes
- **Public Verification**: Token-based public verification certificate card accessible at `/verify/{token}` and `/api/v1/verify/{token}` without authentication leaks.

### 6. Anti-Slop Frontend (Apple HIG & Linear Studio)
- **Linear Studio Dark Dual-Deck**: Slate/zinc palette (`#09090b`, `#18181b`), subtle borders, high information density.
- **Apple HIG Design Tokens**: Minimum 44px hit-targets, Geist typography, keyboard-first navigation (`Cmd+K`, Escape dismiss).
- **Universal Print Modal**: Live streamed iframe preview, theme selector, e-Stamp toggle, copyable SHA-256 digest, and public verification link.

---

## 🚀 Port & Service Reference

| Service | Address | Internal URL | Purpose |
|---|---|---|---|
| **Frontend UI** | `localhost:20202` | `http://localhost:20202` | Next.js 16 App Router interface |
| **Backend API** | `127.0.0.1:20203` | `http://127.0.0.1:20203` | Native FastAPI Gateway |
| **PostgreSQL Database** | `127.0.0.1:5432` | `postgresql://nomo_api:nomo_api_local@127.0.0.1:5432/nomo` | Self-hosted Supabase PostgreSQL |
| **Public Verification** | `localhost:20202` | `http://localhost:20202/verify/{token}` | Public statutory document verification card |

---

## 🧪 Testing & Verification Suite

The repository contains an automated test suite verifying every mandatory rule:

```powershell
# Run all 36 test cases
venv\Scripts\python.exe -m unittest tests/core/test_phase1_core.py tests/security/test_phase2_rls.py tests/tenants/test_phase3_setup.py tests/commercial/test_phase4_end_to_end.py tests/print_trust/test_phase5_print_and_trust.py tests/test_phase7_system_verification.py
```

### Verified Criteria
- **36/36 tests passing** in ~3.5 seconds.
- **100% Forced RLS**: All tables with `tenant_id` verified for `relrowsecurity` and `relforcerowsecurity`.
- **CI Static Code Grep**: 0 hardcoded business data or seeded company names.
- **Production Frontend Build**: `npm run build` cleanly compiles all 73 routes with Turbopack.
- **Knowledge Graph**: Complete knowledge graph synchronized in `graphify-out/`.
