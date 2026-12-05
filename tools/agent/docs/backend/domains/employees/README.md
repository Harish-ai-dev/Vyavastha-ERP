# Employees Domain
## What It Does
The Employees domain handles staff management, including personal details, bank account info, salaries, employee activation/deactivation, and credential management (password resets). It serves as an extension of the core User module specifically tailored for internal staff.

## Location: backend/domains/employees/

## Subdirectory Structure
- `models/`
  - `employee.py`
  - `employees_models.py`
- `routers/`
  - `employees_router.py`
  - `employees_v1.py`

## Database Models

### Employee (TenantBase)
Represents staff details extending beyond the basic user profile.
- `id`: String (PK, UUID)
- `user_id`: String (FK linking to core user)
- `employee_name`: String
- `designation`: String (Default: "STAFF")
- `department`: String (Default: "OPERATIONS")
- `base_salary`: Float
- `hra`: Float
- `bank_name`: String
- `bank_account_no`: String
- `ifsc_code`: String
- `status`: String (Default: "ACTIVE")
- `created_at`: DateTime

### SalarySlip (TenantBase)
Simplified salary slip.
- `id`: String (PK, UUID)
- `employee_id`: String
- `month`: Integer
- `year`: Integer
- `base_salary`: Float
- `hra`: Float
- `allowances`: Float
- `deductions`: Float
- `net_pay`: Float
- `status`: String (Default: "UNPAID")
- `created_at`: DateTime

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/` (router) | Lists all users with role "EMPLOYEE". Rate limited 120/min. |
| GET | `/` (v1) | Lists all employees (Admin/Supervisor). |
| GET | `/all` | Lists all users globally. |
| GET | `/{user_id}` | Gets specific employee profile. |
| PATCH | `/{user_id}/deactivate` | Deactivates an employee. |
| PATCH | `/{user_id}/activate` | Activates an employee. |
| PATCH | `/{user_id}/password` | Updates employee password. |
| PATCH | `/{user_id}/reset-password` | Admin-only: Resets password to match employee ID. |
| POST | `/{user_id}/reset-password` | Resets password to "default123". |
| PATCH | `/{user_id}/secondary-username` | Sets secondary username checking for collision. |
| PATCH | `/{user_id}/status` | Admin-only: Toggles employee status. |

## Pydantic Schemas
*(Not detailed in scan; relies on core user schemas and inline request bodies)*

## Service Functions
*(Primarily handled inside the router with standard CRUD and bcrypt logic)*

## Business Rules
- **Passwords:** The system can reset passwords to either `"default123"` or the `employee_id`. Password generation utilizes `bcrypt.gensalt()`.
- **Defaults:** New employees default to designation `STAFF` and department `OPERATIONS`.
- **Status:** Toggling status determines whether an employee can authenticate.

## How it Connects to Other Domains
- Serves as the master data for the **HR Payroll** domain, which generates its own more complex `StatutorySalarySlip` records.
- Interacts closely with **Auth/Core Users** domain by referencing `user_id` and managing core auth credentials (passwords, usernames).
