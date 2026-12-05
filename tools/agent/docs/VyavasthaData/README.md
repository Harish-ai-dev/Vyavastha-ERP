# VyavasthaData / Planning Documentation

## Overview
This directory serves as the strategic, architectural, and business roadmap for the platform. It holds the core planning and design documentation that guides development priorities and system architecture.

## Planning Documents

1. **`00_Master_Plan.md`**
   - **Summary:** The table of contents and master directory for all future planning docs.
   - **Key Decision:** Provides a structured map linking to PRD, architecture, security, and market position docs.

2. **`01_Product_Requirements.md` (PRD)**
   - **Summary:** Outlines the grand vision of Vyavastha as a complete ERP platform aiming for "Extreme Automation without AI."
   - **Key Decision:** Focuses heavily on reducing clicks (Quote-to-Cash), Employee & Ticket Management via a Field App, and an offline-first mobile architecture.

3. **`02_Market_and_Competitors.md`**
   - **Summary:** Analyzes the market positioning against competitors like Tally, ERPNext, and Zoho.
   - **Key Decision:** Identifies the "10,000 clicks" problem in legacy software and positions Vyavastha as a unified, frictionless solution.

4. **`03_Target_Users.md`**
   - **Summary:** Defines the user personas: The Sales Rep, The Admin/Manager, and The End Client.
   - **Key Decision:** Drives UI design—speed/mobile for reps, control/analytics for managers, and clean PDF presentation for clients.

5. **`04_Development_Phases.md`**
   - **Summary:** Roadmap divided into phases: Foundation (MVP), Scale/Sync, Quote-to-Cash, and Enterprise SaaS.
   - **Key Decision:** Establish a migration to PostgreSQL, implement JWT Auth, and eventually roll out Multi-Tenant SaaS.

6. **`05_Authentication_and_Security.md`**
   - **Summary:** Outlines JWT Auth, RBAC roles (SUPERADMIN, ADMIN, SALES), and data security.
   - **Key Decision:** Stateless access tokens with secure HttpOnly refresh tokens; strict Rate Limiting and Row-Level Security (RLS) planned for Postgres.

7. **`06_Architecture_and_Environment.md`**
   - **Summary:** Explains the Multi-Client Strategy (Web, Mobile Apps) and Anti-Monolith backend pattern.
   - **Key Decision:** Decouple logic heavily (API Router -> Service Layer) and leverage a Next.js (SSR) + FastAPI + Postgres stack.

8. **`07_Performance_and_Search.md`**
   - **Summary:** Covers system optimizations: debouncing, fuzzy matching (`pg_trgm`), pagination, and Redis caching.
   - **Key Decision:** Implements "Smart Search" and heavily optimizes the PDF generation engine with fast-path algorithms.

9. **`08_Error_Handling.md`**
   - **Summary:** Standardizes error handling on both frontend (React Boundaries, Axios Interceptors) and backend (JSON schemas, DB Transactions).
   - **Key Decision:** Never return raw stack traces; utilize strict schema codes and rollback DB transactions on failure.

10. **`09_Feature_Management.md`**
    - **Summary:** Details the use of Feature Flags to decouple deployment from release.
    - **Key Decision:** Implements "Kill Switches" for experimental features and drives tiered SaaS subscriptions via flags.

11. **`10_Seamless_Updates.md`**
    - **Summary:** Plans for Over-The-Air (OTA) updates using PWA service workers and containerized deployments.
    - **Key Decision:** Zero downtime deployment strategies so users are always on the latest version without manual downloads.

## Implementation Status Link
The architecture, modularity guidelines, and UI principles detailed in these documents map directly to the current implementation of the Next.js frontend and FastAPI backend, guiding the ongoing transitions (e.g., migrating from SQLite to Postgres and finalizing the Quote-to-Cash workflow).
