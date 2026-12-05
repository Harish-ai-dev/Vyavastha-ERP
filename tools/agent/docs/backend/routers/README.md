# Backend Routers

## Purpose
The `routers/` directory contains general and shared FastAPI routers that are not tightly bound to a specific domain (like sales or accounting), handling core functionalities such as settings, analytics, background tasks, licensing, and generic sync operations.

## Endpoint Tables By Module

### `analytics.py`
Provides aggregate metrics leveraging PostgreSQL views with fallback to ORM queries.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/top-customers` | `get_top_customers` | `get_current_user` | JSON |
| GET | `/aged-receivables` | `get_aged_receivables`| `get_current_user` | JSON |

### `audit.py`
Restricted endpoint for system audit trails (CUD actions).
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/` | `get_audit_logs` | `require_admin` | JSON Array |

### `dashboard.py`
Provides comprehensive KPI dashboard statistics and export functionality.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/` | `get_stats` | `require_admin_or_supervisor` | JSON |
| GET | `/export-excel` | `export_kpis_csv` | `require_admin_or_supervisor` | StreamingResponse (CSV) |
| GET | `/notifications/recent` | `get_recent_notifications` | `require_admin_or_supervisor` | JSON Array |

### `gst.py`
GST utility router for checksums and summaries.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/verify/{gstin}` | `verify_gstin` | `get_current_user` | JSON |
| GET | `/gstr1` | `get_gstr1` | `get_current_user` | JSON |
| GET | `/gstr3b` | `get_gstr3b` | `get_current_user` | JSON |

### `jobs.py`
CRUD and state transition management for field jobs.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/` | `get_jobs` | `get_current_user` | JSON Array |
| GET | `/{job_id}` | `get_job` | `get_current_user` | JSON |
| POST | `/` | `create_job` | `get_current_user` | JSON |
| PATCH | `/{job_id}/assign` | `assign_job` | `get_current_user` | JSON |
| PATCH | `/{job_id}/cancel` | `cancel_job` | `get_current_user` | JSON |
| POST | `/close` | `close_job` | `get_current_user` | JSON |

### `license_router.py`
Licensing capabilities including key generation and activation.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| POST | `/generate` | `generate_key` | `get_current_user` | JSON |
| POST | `/activate` | `activate_key` | `get_current_user` | JSON |
| GET | `/status` | `get_license_status` | `get_current_user` | JSON |

### `settings.py`
System-wide settings, user uploads, and DB restore tasks.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/` (or `""`) | `get_settings` | `get_current_user` | JSON |
| PATCH | `/` (or `""`) | `update_settings` | `get_current_user` | JSON |
| POST | `/upload-logo` | `upload_company_logo` | `get_current_user` | JSON |
| DELETE| `/upload-logo` | `delete_company_logo` | `get_current_user` | JSON |
| POST | `/signature` | `upload_signature` | `get_current_user` | JSON |
| DELETE| `/signature` | `delete_signature` | `get_current_user` | JSON |
| POST | `/backup` | `trigger_backup` | `get_current_user` | JSON |
| GET | `/backups` | `list_backups` | `get_current_user` | JSON Array |
| POST | `/restore` | `restore_backup` | `get_current_user` | JSON |

### `sites.py`
Handling customer sites/locations.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| GET | `/customer/{id}` | `get_customer_sites`| `get_current_user` | JSON Array |
| POST | `/` | `create_site` | `get_current_user` | JSON |
| DELETE| `/{site_id}` | `delete_site` | `require_admin` | JSON |

### `sync.py`
Offline synchronization capabilities for mobile application clients.
| Method | Path | Function Name | Auth | Output Type |
|---|---|---|---|---|
| POST | `/waypoint` | `sync_waypoint` | `get_current_user` | JSON |
| POST | `/bulk` | `sync_bulk` | `get_current_user` | JSON |
| GET | `/pull-quotation-data`| `pull_quotation_data` | `get_current_user` | JSON |
| POST | `/push-quotation-data`| `push_quotation_data` | `get_current_user` | JSON |
