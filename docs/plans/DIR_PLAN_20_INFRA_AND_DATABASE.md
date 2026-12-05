# Directory Scope & Strategic Plan: Infrastructure & Database Definitions

> **Directory**: `infra/` & `supabase/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Dep, Luna)

---

## 1. Directory Purpose & Scope
`infra/` and `supabase/` contain declarative infrastructure manifests, Docker container configurations, Cloudflare tunnel configurations, and PostgreSQL migration definitions.

---

## 2. Component & File Inventory
* `infra/tunnel/`: Cloudflare tunnel configurations and token credentials.
* `supabase/config.toml`: Supabase local studio and port configurations.
* `supabase/migrations/`: Canonical SQL schema migrations for PostgreSQL 18.

---

## 3. Identified Problems & Technical Gaps
1. **Migration Sequence Verification**: SQL migration files need automated checksum validation to prevent drift between local development and production deployments.
2. **Tunnel Secret Exposure**: Tunnel tokens should be stored strictly in `.env.local` or external credential stores rather than inside plaintext `.json` files.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 20.1: Automated Migration Checksum CI Step
* Implement an automated migration validation script asserting sequential numbering (`001_...`, `002_...`) and validating that historical migration files have not been modified post-application.

### Plan 20.2: Tunnel Token Environment Variable Migration
* Migrate tunnel credentials to `TUNNEL_TOKEN` environment variable in `infra/tunnel/` scripts.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement migration checksum verification script.
- [ ] Migrate tunnel credentials to environment variables.
