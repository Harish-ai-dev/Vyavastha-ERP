# Vyavastha ERP: Future Plan and Roadmap

## 1. Executive Summary
**Current State (Updated Oct 2026):** Vyavastha ERP is a production-grade ERP running on Next.js 16 + FastAPI + SQLite (SQLModel ORM). Core modules — quotations, invoices, clients, products, settings, employees, tenders, inventory — are fully functional. The quotation editor features a drag-and-drop BOQ table and a multi-template PDF print engine (Nexa, Vyavastha, Vedavakya styles).

> ⚠️ **Note:** The original Phase 1–6 plan below references PostgreSQL, Redis, and pg_trgm. These are **aspirational items that were never implemented**. The actual stack is SQLite with WAL mode. Use `bugs.md` and `changes/log.md` for accurate current state.

## 2. Project Timeline

```mermaid
gantt
    title Vyavastha ERP 30-Week Roadmap
    dateFormat  YYYY-MM-DD
    axisFormat  %W
    
    section Phase 1: Stabilization
    Security & UI Fixes      :a1, 2026-08-15, 14d
    
    section Phase 2: Code Quality
    Alembic & API Stds       :a2, after a1, 21d
    
    section Phase 3: Performance
    Redis & pg_trgm          :a3, after a2, 21d
    
    section Phase 4: Enterprise
    Advanced Features        :a4, after a3, 42d
    
    section Phase 5: Mobile
    Offline App              :a5, after a4, 42d
    
    section Phase 6: AI & Scale
    AI & Marketplace         :a6, after a5, 70d
```

## 3. Phase 1: Stabilization (Weeks 1-2)

**Objective:** Address immediate technical debt, secure endpoints, and stabilize the core UI.

| Task | Files to Modify | Acceptance Criteria |
|------|-----------------|---------------------|
| Fix CORS & Auth vulnerabilities | `backend/main.py`, `backend/core/security.py` | All API endpoints require JWT; CORS restricted to frontend domains. |
| Implement Rate Limiting | `backend/core/middleware.py` | 100 req/min per IP on public routes; 429 status code returned. |
| Fix Mobile Navigation Bug | `frontend/components/Sidebar.tsx` | Sidebar closes automatically on mobile after navigation. |
| Standardize Error Responses | `backend/core/exceptions.py` | All API errors return `{ "detail": "message", "code": "ERR_CODE" }`. |
| Set up Logging Infrastructure | `backend/core/logging.py`, `backend/main.py` | Structured JSON logs output to standard out. |

## 4. Phase 2: Code Quality (Weeks 3-5)

**Objective:** Establish rigorous development standards and automated testing.

- **Alembic Migration Setup:** Ensure all database schema changes are tracked. Establish a standard `alembic revision --autogenerate` workflow.
- **API Standardization:** Refactor Pydantic models to ensure strict typing. Adopt RESTful naming conventions for all routes.
- **Component Refactoring:** Break down large React components (e.g., `Dashboard.tsx`, `InvoiceView.tsx`) into smaller, reusable UI components following atomic design principles.
- **Testing Foundation:** Set up Pytest for the backend and Jest/React Testing Library for the frontend. Aim for 30% baseline coverage on critical paths (Auth, Invoicing).

## 5. Phase 3: Performance & Testing (Weeks 6-8)

**Objective:** Ensure the system can handle large datasets and concurrent users.

- **Redis Integration:** Implement Redis for caching frequent read operations (e.g., product catalogs, dashboard summaries) and for managing background tasks (Celery).
- **pg_trgm Search:** Utilize PostgreSQL `pg_trgm` extension for fast fuzzy text searching on products, customers, and invoice numbers.
- **Virtual Scrolling:** Implement virtual scrolling (`react-window`) in frontend tables for customers and inventory to render 10,000+ rows smoothly.
- **CI/CD Pipeline:** GitHub Actions setup for automated linting, unit testing, and Docker image builds on every PR.
- **E2E Testing:** Implement Playwright tests for core user journeys (Login -> Create Customer -> Create Invoice -> Logout).

## 6. Phase 4: Enterprise Features (Weeks 9-14)

**Objective:** Add advanced functionality required by larger organizations.

| Feature | Description | Files to Create/Modify | API Endpoints |
|---------|-------------|-------------------------|---------------|
| Multi-company UI | Switch context between different branches/companies | `frontend/context/CompanyContext.tsx` | `GET /api/companies`, `POST /api/companies/switch` |
| Advanced Reporting | P&L, Balance Sheet, Trial Balance generation | `backend/api/reports.py`, `frontend/pages/reports.tsx` | `GET /api/reports/pl`, `GET /api/reports/balance-sheet` |
| Email Integration | Automated email sending for invoices and alerts | `backend/services/email.py` | `POST /api/invoices/{id}/send` |
| Custom Templates | HTML/CSS invoice and quote template builder | `frontend/components/TemplateBuilder.tsx` | `PUT /api/templates/{type}` |
| Recurring Invoices | Cron jobs to auto-generate invoices monthly | `backend/worker/tasks.py` | `POST /api/invoices/recurring` |
| Payment Tracking | Partial payments, credit notes, aging reports | `backend/models/payment.py` | `POST /api/payments`, `GET /api/payments/aging` |
| Barcode Scanning | Connect physical scanners or mobile cameras | `frontend/components/BarcodeScanner.tsx` | `GET /api/products/barcode/{code}` |
| Bulk Operations | CSV import/export for customers and items | `backend/api/bulk.py` | `POST /api/import/customers` |
| Audit Trail UI | View chronological changes to any record | `frontend/pages/audit.tsx`, `backend/api/audit.py` | `GET /api/audit/{entity}/{id}` |
| Dashboard Customization | Drag-and-drop widgets on the home screen | `frontend/pages/dashboard.tsx` | `PUT /api/users/preferences/dashboard` |

## 7. Phase 5: Mobile App & Offline (Weeks 15-20)

**Objective:** Deliver a resilient mobile experience for field agents.

### Offline-First Architecture

```mermaid
flowchart TD
    A[Mobile App - React Native] -->|Reads/Writes| B(Local SQLite/IndexedDB)
    B -->|Triggers| C{Sync Manager}
    C -->|Network Available| D[Background Sync Queue]
    D -->|REST/GraphQL| E[Backend API]
    E -->|Updates| F[(PostgreSQL)]
    E -->|WebSocket| A
    C -.->|Offline| B
```

- **Local Storage:** Use SQLite (mobile) or IndexedDB (PWA) to store a localized cache of essential data.
- **Background Sync Queue:** Queue mutations locally while offline; reconcile with the server using optimistic UI updates when connection is restored.
- **GPS Tracking:** Periodic background location sync for field agents, optimized for battery life.
- **Push Notifications:** Firebase Cloud Messaging (FCM) integration for real-time alerts.
- **Mobile Screens:** Dashboard, Client List, Quick Invoice, Route Map, Expense Logger.
- **Deployment:** Configure Fastlane for automated Play Store (Android) and App Store (iOS) builds.

## 8. Phase 6: AI & Marketplace (Weeks 21-30)

**Objective:** Future-proof the application with intelligence and extensibility.

- **AI Smart Pricing:** Machine learning models to suggest optimal pricing based on historical sales and inventory levels.
- **Natural Language Queries:** "Show me sales for last month compared to this month" implemented via LLM-to-SQL translation.
- **Predictive Inventory:** Reorder alerts based on predictive consumption rates rather than static thresholds.
- **Template Marketplace:** A portal for users to share and purchase customized document and report templates.
- **Plugin Architecture:** Safe execution sandbox (WebAssembly/Serverless) for third-party extensions.
- **Integrations:**
  - WhatsApp Business API for direct client communication.
  - UPI Payment Link generation for Indian markets.
  - Automated GST filing API integration (ClearTax/Gov APIs).
- **Multi-language:** i18n support for Hindi, Tamil, Telugu, and other regional languages.
- **Desktop App:** Electron wrapper for offline-capable desktop usage.

## 9. Priority Matrix

```mermaid
quadrantChart
    title Feature Prioritization
    x-axis Low Effort --> High Effort
    y-axis Low Impact --> High Impact
    quadrant-1 Quick Wins
    quadrant-2 Strategic Initiatives
    quadrant-3 Time Sinks
    quadrant-4 Major Projects
    
    "Security Fixes": [0.2, 0.9]
    "Rate Limiting": [0.3, 0.7]
    "Mobile App": [0.9, 0.95]
    "AI Smart Pricing": [0.9, 0.6]
    "Virtual Scrolling": [0.4, 0.8]
    "Custom Templates": [0.7, 0.8]
    "Dashboard Customization": [0.6, 0.4]
    "Desktop App": [0.85, 0.3]
```

## 10. Risk Register

| Risk | Probability | Impact | Mitigation Strategy |
|------|-------------|--------|---------------------|
| Scope creep in Phase 4 | High | High | Strict adherence to MVP definitions; push nice-to-haves to Phase 7. |
| Offline sync conflicts | Medium | High | Implement robust conflict resolution strategies (Server-wins or timestamp-based) and thorough unit testing. |
| Poor AI query performance | Medium | Medium | Cache common NLQ results; rate-limit AI endpoints; provide standard fallback reports. |
| API adoption delays | Low | High | Ensure API standardization in Phase 2 is rock-solid and highly documented. |

## 11. Definition of Done (DoD) for Each Phase

- **Code:** All code merged to `main` branch.
- **Tests:** Unit and integration tests written and passing in CI.
- **Review:** Approved by at least one other lead developer.
- **Documentation:** READMEs, OpenAPI specs, and user guides updated.
- **Deployment:** Successfully deployed to the staging environment and QA verified.
