# Backend Core

## Purpose
The `core/` directory contains critical, system-wide utility functions and configurations. It defines the application settings, logging, encryption handlers, generic repositories, file validation utilities, audit logging mechanisms, and custom business logic generators (like document numbering).

## File Listing

| Filename | Lines | Description |
|---|---|---|
| `audit.py` | 32 | Audit logging utility to record database CUD actions. |
| `backup_service.py` | 31 | Service to trigger pg_dump timestamped backups. |
| `base_repository.py` | 41 | Generic base repository with CRUD operations for SQLAlchemy. |
| `compression.py` | 15 | Payload hashing and JSON minification functions. |
| `config.py` | 53 | Application settings, environment variables, and directory init. |
| `constants.py` | 43 | Hardcoded application constants (GST state codes). |
| `gstin_autofetch.py` | 66 | GSTIN parser extracting business details locally. |
| `item_reconciler.py` | 52 | Recalculates item values, computes GST splits, generates signatures. |
| `logger.py` | 43 | Logging setup for tenant-specific log files. |
| `numbering.py` | 64 | Dynamic document numbering generator. |
| `path_encryptor.py` | 37 | File path encryption/decryption using Fernet AES-256. |
| `rate_limiter.py` | 13 | Request rate limiter initialization using `slowapi`. |
| `router_registry.py` | 377 | Central registry to load and include all module routers. |
| `sanitizer.py` | 31 | Text and dictionary sanitization to strip script/HTML tags. |
| `tenant_storage.py` | 37 | Tenant-isolated directory resolution for assets. |
| `upload_validator.py` | 69 | File upload validation (size, extension, MIME, magic bytes). |

## File Details & Signatures

### `audit.py`
**Model Fields Built**: Saves an `AuditLog` entry in the Tenant database tracking `user_id`, `action`, `entity_name`, `entity_id`, `timestamp`, `ip_address`, and `details`. Entries are created when triggering mutations on sensitive entities.
**Functions**:
- `record_audit(db: Session, user_id: str, action: str, entity_name: str, entity_id: str, ip_address: str = "127.0.0.1", details: str = "")`

### `backup_service.py`
**Backup Schedule/Path**: Triggered on startup or manual API request, backing up the entire PostgreSQL db to `BACKUPS_DIR` (`D:\DATA\backups\postgres\`). Uses `pg_dump`.
**Functions**:
- `create_postgres_backup() -> str`

### `base_repository.py`
**Classes**: 
- `BaseRepository(Generic[ModelType, CreateSchemaType, UpdateSchemaType])`

### `compression.py`
**Functions**:
- `generate_payload_hash(data: bytes) -> str`
- `compact_json_dumps(data: dict) -> str`

### `config.py`
**Classes & Fields**: 
- `Settings`: 
  - `DATABASE_URL` (str, defaults to none/env var)
  - `FSM_SECRET_KEY` (str, default/env var)
  - `DATA_ROOT` (resolved based on dev vs prod frozen mode)
  - Directories initialized: `DB_DIR`, `UPLOADS_DIR`, `BACKUPS_DIR`, `LOGS_DIR`, `OUTPUT_DIR`.

### `constants.py`
**Constants**:
- `STATE_CODES`: Dict mapping string digit codes (`"27"`) to State Names (`"Maharashtra"`).

### `gstin_autofetch.py`
**Constants**: `STATE_MAP`, `ENTITY_TYPE_MAP`, `GSTIN_REGEX`
**Functions**:
- `autofetch_gstin_details(gstin: str) -> dict`

### `item_reconciler.py`
**Functions**:
- `reconcile_item_line(item_dict: Dict[str, Any], is_inter_state: bool = False) -> Dict[str, Any]`

### `logger.py`
**Functions**:
- `get_tenant_logger(company_name: str) -> logging.Logger`
**Constants**: `system_logger`

### `numbering.py`
**Format Logic**: Document numbers (invoices/quotes) use custom prefixes, digit counts for zero padding, and optional year formatting from the `SystemSettings.print_settings`. For instance, Prefix="INV", Count=3, Padding=4 creates `INV-0003-26`.
**Functions**:
- `generate_document_number(settings, doc_type_id: str, count: int) -> str`

### `path_encryptor.py`
**Functions**:
- `encrypt_file_path(raw_path: str) -> str`
- `decrypt_file_path(encrypted_token: str) -> str`

### `rate_limiter.py`
**Algorithm/Limits**: Uses `slowapi` algorithm if available, falling back to a dummy decorator. Configured to track remote address limits.

### `router_registry.py`
**Auto-Discovery**: Aggressively imports dozens of domain-specific routers inside `try...except Exception` blocks, falling silently if modules are missing, then mounts them to the central `api_router`.
**Functions**:
- `register_all_routers(app: FastAPI)`

### `sanitizer.py`
**Functions**:
- `sanitize_text(text: str) -> str`
- `sanitize_dict(data: dict) -> dict`

### `tenant_storage.py`
**Logic**: Resolves storage path based on the `license_key` representing the tenant directory root inside `UPLOADS_DIR`.
**Functions**:
- `get_tenant_dir(license_key: Optional[str] = None) -> Path`
- `get_tenant_asset_path(license_key: Optional[str], asset_name: str) -> Path`
- `get_tenant_documents_path(license_key: Optional[str], subfolder: str = "") -> Path`

### `upload_validator.py`
**Functions**:
- `validate_and_sanitize_upload(file: UploadFile, content: bytes) -> Tuple[bool, str, str]`
