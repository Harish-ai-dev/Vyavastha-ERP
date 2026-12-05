# Authentication, Security & Role-Based Access Control (RBAC)

## 1. Executive Summary
Vyavastha ERP is architected around a **Zero-Trust Security Model** enforcing strict multi-tenancy, cryptographic session validation, and fine-grained Role-Based Access Control (RBAC). No cloud identity providers or third-party credential brokers are required.

---

## 2. Tenancy & User Hierarchy

```
[Super Admin Account] (Workspace License Owner)
          │
          ├── Company Profile & Compliance Identity
          ├── Activation License Key (Hardware Sealed)
          │
          └── Sub-Users (Provisioned by Super Admin)
                 ├── User 1: Accountant      (Accounting & Invoicing)
                 ├── User 2: Sales Manager   (Quotations & Sales Orders)
                 ├── User 3: Inventory Clerk (Warehouses & Stock Entries)
                 └── User 4: Auditor / Read-Only
```

### Tenant Boundary Enforcement (Hard Rules 7 & 8)
Every request hitting the FastAPI gateway binds its tenant context strictly within the active PostgreSQL transaction:
```sql
SELECT set_config('app.user_id', :user_id, true);
SELECT set_config('app.tenant_id', :super_user_id, true);
```
* The `true` parameter restricts the scope to the single transaction.
* Sub-users cannot access records belonging to another `super_user_id`, even if they forge or alter record IDs in HTTP payloads.

---

## 3. Role-Based Access Control (RBAC) Matrix

| Domain / Resource | SuperAdmin | Accountant | Sales Manager | Inventory Clerk | Auditor / Viewer |
|---|:---:|:---:|:---:|:---:|:---:|
| **Dashboard Analytics** | Full | Full | Sales KPIs | Stock KPIs | Read-Only |
| **Chart of Accounts & GL** | Full | Full | No Access | No Access | Read-Only |
| **Journal Entries** | Full | Full | No Access | No Access | Read-Only |
| **Financial Reports (P&L, BS)** | Full | Full | No Access | No Access | Read-Only |
| **Quotations & Estimates** | Full | Read-Only | Full | Read-Only | Read-Only |
| **Sales Invoices & Billing** | Full | Full | Full | Read-Only | Read-Only |
| **Payment Vouchers** | Full | Full | Read-Only | No Access | Read-Only |
| **Stock Ledger & Warehouses** | Full | Read-Only | Read-Only | Full | Read-Only |
| **Purchase Orders & Receipts** | Full | Full | Read-Only | Full | Read-Only |
| **User & Tenant Management** | Full | No Access | No Access | No Access | No Access |
| **License Key Management** | Full | No Access | No Access | No Access | No Access |

---

## 4. Cryptographic Key Licensing Engine (`tools/keygen/`)

* **License Structure**: Generated via `tools/keygen/keygen.py` and validated directly inside PostgreSQL 18.
* **Hardware Machine Binding**: Key validation hashes the local CPU, motherboard UUID, and MAC address. A license key issued for Machine A cannot be activated on Machine B.
* **Validity Countdowns**:
  1. `1 Minute`: Development & Sandbox Testing
  2. `1 Hour`: Short-lived Evaluation
  3. `24 Hours`: 1-Day Trial
  4. `7 Days`: Standard Evaluation
  5. `1 Year`: Annual Enterprise License
  6. `Permanent`: Unlimited Lifetime Access

---

## 5. Session Architecture & Cookie Security

| Property | Value | Rationale |
|---|---|---|
| **Token Format** | JWT (JSON Web Token) | Self-contained, stateless identity claims |
| **Signing Algorithm** | Asymmetric ES256 / HMAC-SHA256 | High-entropy cryptographic signature |
| **Storage Mechanism** | `HttpOnly` Cookie | Inaccessible to malicious browser JavaScript (XSS defense) |
| **SameSite Policy** | `SameSite=Lax` | Protects against Cross-Site Request Forgery (CSRF) |
| **Lifetime** | 24 Hours with sliding refresh | Limits exposure window upon token compromise |

---

## 6. Isolated NOMO-ADMIN Control Gate

The database administration portal on port `7450` runs an isolated Next.js 16 instance decoupled from ERP users:
* **Password Guard**: Authenticated against `NOMO_ADMIN_PASSWORD` (stored strictly in `nomo/apps/studio/.env.local`).
* **Web Crypto Session**: Uses Node.js Web Crypto API to sign session tokens independently. ERP tokens are invalid on port 7450, and admin tokens are invalid on port 20202.
