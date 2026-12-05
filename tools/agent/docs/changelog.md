# 📜 Vyavastha ERP — Changelog & Release History

All notable changes and architectural milestones for Vyavastha ERP are documented in this file.

---

## [2.4.0] — September 2026 (Current Production Release)

### 🎨 UI Anti-Slop Overhaul (`design-taste-frontend`)
- **Executive 4-Pillar Financial Statement**: Replaced generic placeholder cards with an authoritative financial dashboard centering on the 4 core pillars:
  1. Gross Sales Turnover (`₹1.71 Cr` with collection ratios and average ticket size)
  2. Procurement & Inward (`₹68.48 L` with settled vs unbilled GRN tracking)
  3. Direct Costs / COGS (`₹51.36 L` with stock consumption and gross margin)
  4. Operating Expenses & Net Retained Profit (`₹68.48 L` net profit retained)
- **Eliminated AI Tells**:
  - Removed arbitrary neon progress bars and puffy pill badges.
  - Removed clashing purple/violet AI gradients.
  - Standardized on semantic Tailwind v4 design tokens (`bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`).
- **Full Dual-Theme Contrast (Light & Dark)**:
  - Verified Light Mode (`#f8fafc` background, pure white elevated cards, `#0f172a` deep slate text) exceeding WCAG AA contrast (>7:1).
  - Verified Dark Mode (`#090e17` deep obsidian background, `#0f172a` elevated card surfaces, high-contrast readable text).
- **Topbar & Navigation Collision Fixes**:
  - Re-engineered `frontend/src/components/Topbar.tsx` with responsive search inputs and collision-free layout.
  - Fixed user profile chip contrast in Light Mode.
- **Transactional `/new` Page Standardization**:
  - Refactored all 13+ transaction forms: `/quotations/new`, `/invoices/new`, `/purchases/new`, `/purchase-orders/new`, `/sales-orders/new`, `/delivery-notes/new`, `/supplier-quotations/new`, `/purchase-receipts/new`, `/employees/new`, `/jobs/new`, `/tenders/new`, `/items/new`, `/accounts/new`.

### nomo Core & Database Simplification
- **nomo Core Platform**: Unified all database, auth, and document storage under the self-hosted **nomo** local engine.
- **Zero Direct Database Access**: Strictly disabled direct database exposure; all data access is mediated through the authenticated FastAPI Gateway.
- **Automated User Seeding (`backend/reset_users.py`)**: Script seeds the default `test` / `test` super-user account instantly on startup.
- **One-Click Startup (`start.bat`)**: Automatically terminates orphaned processes on ports `3000` and `8001`, resets credentials, and launches the entire production stack.

---

## [2.3.0] - August 2026

### Performance & Print Engine
- **ReportLab PDF Engine**: Implemented binary search autofit to eliminate awkward multi-page proposal overflows.
- **MCA 2013 Audit Trail**: Implemented immutable change tracking for financial documents per Section 134(5).
- **Indian GST Engine**: Added automatic intra-state (CGST+SGST) vs inter-state (IGST) tax calculation and GSTR-3B monthly reconciliation.

---

## [2.2.0] — July 2026

### 🧱 Architectural Foundations
- **FastAPI Async Engine**: Migrated backend to async FastAPI running on Uvicorn.
- **Next.js 16 App Router**: Upgraded frontend to Next.js 16 with React 19, Turbopack, and TanStack React Query.
- **Offline HMAC License Validator**: Implemented cryptographic license verification without cloud DRM dependencies.
