=== MIGRATION STATUS (written to my-agent/docs/migration-status.md) ===
nomo project name: RESOLVED — Rebranded and renamed to 'nomo' across all files (.env, docker-compose.yml, start.bat, host.bat, setup.bat, license_service, deps, test suites).
Architecture transition: Shifted from legacy custom auth, security, and database to self-hosted nomo engine handling Auth, Security, and Database.
Nomo Framework Integration: COMPLETE — Application boots via `nomo.create_app()`, shielded by `NomoWall` with built-in hardware keys (`uuid.getnode()` + HMAC-SHA256), cryptographic payload sealing, and path-traversal firewall defense.
Tenant Boundary Enforcement: COMPLETE — All business routes operate strictly under `/api/v1/{username}/*` protected by `verify_tenant_access()`. Auth routes live at `/api/v1/auth/*`.
Frontend framework: Pure Next.js App Router powered by `nomo/client.ts` SDK and Apple HIG design tokens (`nomo/design.ts`).
Database Storage: Zero SQLite disk clutter; persistent `nomo_data.db` synchronized with self-hosted Appwrite NoSQL document collections (`nomo`).
Start Orchestration: `start.bat` is the single clean launcher (nomo NoSQL 20204 -> Backend 20203 -> Frontend 20202) with zero data wipes.
Verification: COMPLETE — All frontend TypeScript (0 errors), Next.js production build (0 errors), all 165 backend OpenAPI routes, auth login, and tenant endpoints verified passing with HTTP 200. Zero ephemeral test files on disk.
Port Isolation: COMPLETE — Migrated all services away from common ports (3000/8001/8000/80/443) to dedicated high ports: Frontend (20202), Backend API (20203), and nomo NoSQL Engine (20204).
Unified Smart Search Engine: COMPLETE — Unified context-driven Smart Search modal (Customers, Products, Vendors, Templates) powered by a single core design with full keyboard navigation (Alt+N, Enter-on-empty, instant auto-scroll, Esc dismiss). Verified 0 type errors.
Linear Studio Dark Dual-Screen Deck: COMPLETE — Rebuilt into a 2-column split-view ('couple screen') with live inspector deck (SmartPickerPreview), active cyan accent borders, and instant arrow-key synchronization. Build passed (73 routes). Frontend running on 20202, backend on 20203.
