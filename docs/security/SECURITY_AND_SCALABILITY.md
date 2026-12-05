# Security Claw & Enterprise Scalability Architecture

## Executive Overview
Vyavastha Enterprise ERP is engineered for multi-tenant isolation, cryptographic auditability, and massive scalability to 1,000,000+ business users. 

This document outlines the strict architectural guarantees, storage sharding protocols, security controls, and operational resilience patterns governing the platform.

---

## 1. Zero SQLite & Pure PostgreSQL 18 Enforcement

### Principles
1. **Single Source of Truth**: All operational business data resides exclusively inside Supabase PostgreSQL 18 on port 5432 (`127.0.0.1:5432/nomo-erp`).
2. **No Operational Fallback Databases**: Operational tenants, ledgers, inventory, sales, and HR data never fall back to local transactional SQLite files (SQLite is used strictly as an optional read-only offline GSTIN directory cache at `backend/data/gstin_companies.db`).
3. **Tenant Session Isolation (Hard Rule 7 & 8)**:
   Every request binds its tenant and user context strictly within the active database session and transaction:
   ```sql
   SELECT set_config('app.user_id', :u, true);
   SELECT set_config('app.tenant_id', :t, true);
   ```
   The `true` argument scopes configurations strictly to the lifetime of that transaction, preventing cross-tenant leakages across connection pools.

---

## 2. Million-User Filesystem Scalability

### The Problem
Flat directory structures (e.g. storing all output documents in a single `output/` folder) suffer catastrophic failure under enterprise scale:
- NTFS & ext4 directory listings degrade from $O(1)$ to $O(N)$ once directory counts exceed 50,000 items.
- File explorer locking and I/O wait spikes cause worker threads to freeze during invoice generation.

### The Solution: Tenant-Partitioned Sharding
Implemented in `backend/core/storage.py`:
```
storage/
├── backups/               # Automated startup snapshots (nomo_startup_YYYYMMDD_HHMMSS.dump)
├── cache/                 # Transient application & compilation caches
├── output/                # Tenant-partitioned document output vault
│   └── {company_slug}/    # Deterministically sanitized company identifier
│       ├── Invoices/      # Official sales & tax invoice PDFs
│       ├── Proposals/     # Multi-page executive proposal dossiers
│       └── Quotations/    # Template-rendered quotation booklets
├── scratch/               # Analysis artifacts and intermediate developer outputs
└── temp/                  # Isolated ReportLab render scratchpads
```

### Path Sanitization & Traversal Defense (Security Claw)
All document paths are resolved via:
```python
def resolve_company_output_file(company_name: str, doc_type: str, filename: str) -> Path:
    # 1. Strip path separators, control characters, and dangerous symbols
    safe_company = sanitize_slug(company_name)
    clean_filename = sanitize_filename(filename)
    dest_path = (settings.OUTPUT_DIR / safe_company / doc_type / clean_filename).resolve()
    
    # 2. Strict Boundary Verification
    if not is_safe_subpath(dest_path, settings.STORAGE_ROOT):
        raise ValueError("Security claw violation: Path traversal detected")
        
    return dest_path
```

---

## 3. Automated Startup Backup & Snapshot Vault

To ensure zero data loss during restarts, deployments, or operating system upgrades, an automated backup engine is invoked on every launcher startup (`start.bat` and `nomo.bat`):

1. **Snapshot Engine**: `scripts/backup_database.bat` & `scripts/backup_database.py`
2. **Snapshot Format**: Compressed PostgreSQL Custom Dump (`pg_dump -F c -b -f storage/backups/nomo_startup_%TIMESTAMP%.dump`).
3. **Retention Policy**: Retains the 10 most recent snapshots and automatically purges older dumps, preventing disk bloat while guaranteeing rolling disaster recovery.

---

## 4. Cryptographic Security & Hardware Sealing

| Layer | Mechanism | Security Standard |
|---|---|---|
| **License Validation** | Hardware-Sealed Activation Keys | HMAC-SHA256 signature against machine identity |
| **Authentication** | Asymmetric ES256 (JWKS) & HS256 (`FSM_SECRET_KEY`) | Strict cryptographic signature verification (zero `verify_signature=False` or dev fallback) |
| **Session Control** | Nomo Session Cookies | `HttpOnly` backend `access_token` cookie, `SameSite=Lax`, conditional `Secure` over HTTPS |
| **Admin Gate** | Isolated Secret Verification | Hardened `.env.local` barrier on port 7450 (`nomo-admin`) enforced across all `/api/nomo-admin/*` endpoints |
| **File I/O** | `Path.resolve()` boundary check | In-memory verification against directory escape |

---

## 5. 100% Workable UI Guarantee

The user interface strictly adheres to the **Zero Fake UI** rule:
- **No Dummy Buttons**: Every button triggers an active handler, API action, or modal disclosure.
- **Interactive Disclosures**: The auth footer links (`Security`, `Compliance`, `Terms of Service`, `Privacy Policy`) open real interactive `LegalDisclosureModal` dialogs detailing actual SOC 2, ISO 27001, and privacy commitments.
- **Error Handling**: API errors adhere to RFC 7807 Problem Details and user-friendly toast notifications.
