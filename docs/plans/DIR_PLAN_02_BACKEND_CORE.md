# Directory Scope & Strategic Plan: Backend Core Infrastructure (Pure Class-Based Architecture)

> **Directory**: `backend/core/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Luna, Aria, Quinn)  
> **Pattern**: Pure Object-Oriented Single-Responsibility Classes (OOP)

---

## 1. Directory Purpose & Scope
`backend/core/` establishes the fundamental cross-cutting technical foundations for the entire Python backend. It handles technical configuration, atomic transaction scoping, cryptographic hardware security, centralized storage management, and global exception models. Every component is modeled as a strongly typed class.

---

## 2. Universal Class & Object Inventory
* `config.py`:
  - `class ApplicationSettings(BaseSettings)`: Pure technical configuration (DB URL, JWKS endpoint, storage paths). Zero business hardcoding.
* `database.py`:
  - `class DatabaseSessionManager`: Session lifecycle coordinator enforcing tenant and user context injection (`set_config('app.tenant_id')` and `set_config('app.user_id')`).
  - `class ReadReplicaRouter`: Directs read-only queries (reports, dashboards) to read-replicas, preserving master connection pool bandwidth.
* `storage.py`:
  - `class StorageVaultManager`: Enterprise storage governance, quotas, and partition directories.
  - `class SecurityClawGuard`: Enforces strict path-traversal prevention (`is_safe_subpath`) and filename token sanitization.
* `security.py`:
  - `class JwtSecurityManager`: Asymmetric ES256 JWT validation, in-memory JWKS public key cache with 6-hour TTL, and hardware seal verification.
  - `class PasswordSecurityManager`: Argon2id / HMAC-SHA256 password hashing and timing-safe verification.
* `exceptions.py`:
  - `class DomainException(Exception)`: Root typed domain exception with `code`, `status_code`, and `details`.
  - `class SecurityClawViolationError(DomainException)`: Raised on path traversal or illicit filesystem boundary crossing.
* `error_filter.py`:
  - `class Rfc7807ErrorFilter`: Central exception handler formatting all domain and unhandled errors into standard RFC 7807 Problem Details.

---

## 3. Identified Problems & Technical Gaps
1. **JWKS Network Jitter**: Asymmetric JWT verification queries the Supabase JWKS endpoint. Under transient local network packet loss, token verification could experience latency.
2. **Global Exception Mapping to RFC 7807**: Custom exceptions need unified interception by a central class-based exception filter returning RFC 7807 JSON.
3. **Synchronous Pool Bottleneck at 1M Scale**: Transactional connection pool requires separation from high-volume analytical reads.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 2.1: `JwtSecurityManager` with In-Memory JWKS Key Caching
* Cache JWKS public keys locally by `kid` (Key ID) with a 6-hour TTL and fallback refresh on rotation, reducing token check overhead to **$< 0.05\text{ms}$**.

### Plan 2.2: `Rfc7807ErrorFilter` Implementation
```python
class Rfc7807ErrorFilter:
    """Formats all exceptions into standardized RFC 7807 Problem Details."""
    
    @classmethod
    def handle_domain_exception(cls, request: Request, exc: DomainException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "type": f"https://vyavastha.internal/errors/{exc.code.lower()}",
                "title": exc.code.replace("_", " ").title(),
                "status": exc.status_code,
                "detail": str(exc),
                "instance": request.url.path,
                "timestamp": datetime.utcnow().isoformat()
            }
        )
```

### Plan 2.3: `ReadReplicaRouter` Class Implementation
* Routes analytical queries (P&L, Balance Sheet, BOQ PDF rendering) to `DATABASE_READ_URL` read-replicas, keeping the primary write pool free for transactional writes.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement `JwtSecurityManager` in-memory key caching.
- [ ] Implement `Rfc7807ErrorFilter` as a central FastAPI exception handler.
- [ ] Implement `ReadReplicaRouter` in `database.py`.
- [ ] Refactor all core helpers into cohesive classes.
