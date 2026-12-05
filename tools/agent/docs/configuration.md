# 🔧 Vyavastha ERP — Configuration & Technical Environment Reference

This document serves as the complete technical configuration reference for the Vyavastha ERP platform (Backend, Frontend, and PostgreSQL Tier).

---

## 1. Technical Invariant: No Hardcoded Business Data (Rule 1)

**Mandatory Rule**: Code and environment files contain **only technical settings**:
- Database connection strings
- Supabase authentication gateway endpoints
- Server host interfaces and port numbers
- Public base URLs for verification links

**Forbidden in Code or Environment Files**:
- Company names, legal addresses, or phone numbers
- Usernames, passwords, or test identities
- GSTINs, PANs, or state codes
- Series prefixes (e.g., `INV-`, `QT-`)
- Banner text or promotional copy
- Default or pre-seeded accounts and ledgers

All business parameters are initialized dynamically via the setup wizard and stored in the database. Missing business fields return HTTP 422 with a structured RFC 7807 problem details object.

---

## 2. Backend Environment Settings (`backend/.env`)

The FastAPI application reads technical settings on startup:

| Variable Name | Required? | Default Value | Technical Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | `postgresql://nomo_api:nomo_secret_password@127.0.0.1:5432/postgres` | PostgreSQL connection string connecting strictly as non-superuser `nomo_api`. |
| `SUPABASE_URL` | **Yes** | `http://127.0.0.1:8000` | Supabase Kong API gateway URL. |
| `SUPABASE_JWKS_URL` | **Yes** | `http://127.0.0.1:8000/auth/v1/.well-known/jwks.json` | JWKS endpoint used by the ES256 token verifier. |
| `PUBLIC_BASE_URL` | **Yes** | `http://localhost:20202` | Public base URL used to construct document verification QR codes (`{PUBLIC_BASE_URL}/verify/{token}`). |
| `PORT` | No | `20203` | Local port for FastAPI Uvicorn listener. |
| `HOST` | No | `127.0.0.1` | Local loopback interface binding. |

### Example `backend/.env`:
```ini
DATABASE_URL=postgresql://nomo_api:nomo_secret_password@127.0.0.1:5432/postgres
SUPABASE_URL=http://127.0.0.1:8000
SUPABASE_JWKS_URL=http://127.0.0.1:8000/auth/v1/.well-known/jwks.json
PUBLIC_BASE_URL=http://localhost:20202
PORT=20203
HOST=127.0.0.1
```

---

## 3. Trimmed Supabase Docker Compose (`supabase/.env`)

The self-hosted Supabase environment is trimmed to Postgres, GoTrue Auth, and Kong gateway (Studio enabled only on demand):

| Variable Name | Value | Purpose |
|---|---|---|
| `POSTGRES_PORT` | `5432` | Local PostgreSQL port. |
| `KONG_HTTP_PORT` | `8000` | Gateway routing port. |
| `AUTH_PORT` | `9999` | GoTrue Auth service port. |
| `JWT_KEYS` | (ES256 JWKS Keypair) | Enables ES256 asymmetric token signing in GoTrue Auth. |

---

## 4. Frontend Environment Settings (`frontend/.env.local`)

The Next.js 16 App Router reads technical configuration at runtime:

| Variable Name | Required? | Default Value | Technical Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | **Yes** | `http://127.0.0.1:20203/api/v1` | Base REST API URL accessed by client and server components. |
| `NEXT_PUBLIC_BASE_URL` | **Yes** | `http://localhost:20202` | Canonical frontend origin for client navigation and verification callbacks. |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `http://127.0.0.1:8000` | Supabase gateway URL for browser authentication. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | `<supabase_anon_key>` | Client-side anonymous public key for Supabase Auth client. |

### Example `frontend/.env.local`:
```ini
NEXT_PUBLIC_API_URL=http://127.0.0.1:20203/api/v1
NEXT_PUBLIC_BASE_URL=http://localhost:20202
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJh...
```

---

## 5. Security Invariant Checklist

1. **Database Role**: `DATABASE_URL` must connect using `nomo_api`. Connecting as `postgres` or `supabase_admin` causes immediate audit failure in automated test suites.
2. **ES256 Signing**: Ensure `JWT_KEYS` is enabled in `supabase/.env` and that GoTrue issues ECDSA ES256 tokens.
3. **No Hardcoded Domains**: Never hardcode production URLs or IP addresses; use `PUBLIC_BASE_URL`.
