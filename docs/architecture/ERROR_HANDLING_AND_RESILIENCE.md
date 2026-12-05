# Error Handling, Fault Tolerance & Resilience Architecture

## 1. Executive Summary
Vyavastha ERP incorporates defensive engineering principles to ensure that system faults—such as database restarts, network timeouts, file locks, concurrent edits, or invalid user payloads—fail safely without corrupting data or crashing host processes.

---

## 2. Standardized Error Protocol (RFC 7807 Problem Details)

All backend API errors conform to the RFC 7807 Problem Details specification:

```json
{
  "type": "https://vyavastha.local/errors/ledger-imbalance",
  "title": "Accounting Ledger Imbalance Detected",
  "status": 422,
  "detail": "Sum of debits (11,800.00) does not equal sum of credits (10,000.00). Ledger posting rejected.",
  "instance": "/api/v1/sales/invoices/INV-2026-0042/post",
  "code": "ACC_ERR_UNBALANCED_ENTRY",
  "timestamp": "2026-11-15T23:50:00Z"
}
```

### Standard HTTP Status Code Mappings
| Status Code | Meaning | Example Trigger |
|---|---|---|
| **400 Bad Request** | Path traversal attempt, malformed JSON, or schema validation failure | Security claw rejects `../../etc/passwd` |
| **401 Unauthorized** | Missing, expired, or cryptographically invalid session cookie | Session cookie older than 24 hours |
| **403 Forbidden** | RBAC permission violation | Sales Manager attempts to view Super Admin settings |
| **404 Not Found** | Resource does not exist or belongs to another tenant | Invoice ID belongs to a different `super_user_id` |
| **409 Conflict** | Concurrency conflict or duplicate sequence numbering | Duplicate invoice reference number in same company |
| **422 Unprocessable** | Business invariant violation | Unbalanced journal entry or negative stock decrement |
| **500 Server Error** | Unexpected exception with automatic internal logging | ReportLab typography font missing |

---

## 3. Database Fault Resilience & Self-Healing

```mermaid
flowchart TD
    Req[Incoming Request] --> Pool[SQLAlchemy Connection Pool]
    Pool --> Ping{Connection Pre-Ping<br/>SELECT 1}
    
    Ping -- Success --> Tx[Begin Atomic Transaction]
    Ping -- Stale / Dropped --> Reconnect[Recycle Connection & Reconnect]
    Reconnect --> Tx

    Tx --> Work[Execute Business Domain Queries]
    Work --> Validate{Invariants Valid?}
    
    Validate -- Yes --> Commit[Commit Transaction]
    Validate -- No / Exception --> Rollback[Atomic Rollback]
    
    Rollback --> Err[Return RFC 7807 Error Response]
    Commit --> Done[Return HTTP 200 OK]
```

### 1. Connection Pre-Ping
* Handled via `pool_pre_ping=True`. If the PostgreSQL server was restarted or a connection was closed by an idle timeout, the pool catches the broken pipe transparently, reconnects, and continues without raising a 500 error to the user.
* Connect timeout is strictly capped to 5 seconds to prevent hanging requests under network isolation.

### 2. Transaction Rollback Guarantees
* All database sessions follow the context manager protocol (`with Session(engine) as session:`).
* If any error is raised inside the transaction block, `session.rollback()` is automatically invoked before the exception propagates, ensuring dirty writes never commit.

---

## 4. File I/O Resilience & Revision Snapshots

* **The Problem**: On Windows, when an end user opens an invoice or quotation PDF in Adobe Acrobat Reader or Google Chrome, the OS kernel places an exclusive mandatory read-lock on the file handle. Any subsequent attempt to overwrite that file throws `PermissionError: [WinError 32] The process cannot access the file because it is being used by another process`.
* **The Solution (Revision Resilience)**:
  ```python
  try:
      shutil.copy2(str(temp_final), str(final_target))
  except (PermissionError, OSError):
      rev_stamp = datetime.now().strftime("%H%M%S")
      final_target = out_dir / f"{clean_filename}_{rev_stamp}.pdf"
      shutil.copy2(str(temp_final), str(final_target))
  ```
  The system detects the collision, preserves the user's active viewer window, and saves the new version with a revision timestamp. **PDF exports never crash**.

---

## 5. Frontend Resilience & Error Boundaries

1. **React Error Boundaries (`error.tsx`)**:
   Catches client-side rendering crashes and displays a user-friendly recovery card with a 1-click "Retry Action" button instead of a blank white screen.
2. **Optimistic UI Rollbacks**:
   When toggling item status or updating form fields, the UI updates optimistically. If the backend returns an error response, the UI automatically rolls back to the previous verified state and triggers a descriptive toast notification.
