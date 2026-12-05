# HR Payroll Domain
## What It Does
The HR Payroll domain handles employee salary information and salary slip generation. It includes Indian statutory requirements (PF, ESIC, PT, TDS) calculating payroll automatically based on fixed rules, and integrates slip payments into the financial ledger.

## Location: backend/domains/hr_payroll/

## Subdirectory Structure
- `models/`
  - `hr_models.py`
  - `salary_slip.py`
- `routers/`
  - `hr_v1.py`
- `services/`
  - `hr_service.py`

## Database Models

### StatutorySalarySlip (TenantBase)
Detailed slip handling Indian statutory deductions.
- `id`: String (PK, UUID)
- `employee_id`: String
- `month`: Integer
- `year`: Integer
- `base_salary`: Float
- `hra`: Float
- `conveyance`: Float
- `special_allowance`: Float
- `gross_salary`: Float
- `pf_employee`: Float (12%)
- `pf_employer`: Float
- `esic_employee`: Float (0.75%)
- `esic_employer`: Float (3.25%)
- `professional_tax`: Float
- `tds_sec_192`: Float
- `total_deductions`: Float
- `net_pay`: Float
- `status`: String (UNPAID | PAID)
- `created_at`: DateTime

### SalarySlip (TenantBase)
Standard HRMS salary slip.
- `id`: String (PK, UUID)
- `employee_id`: String (FK to employees.id)
- `month`: Integer
- `year`: Integer
- `base_salary`: Float
- `hra`: Float
- `allowances`: Float
- `gross_pay`: Float
- `deductions`: Float
- `net_pay`: Float
- `status`: String (DRAFT, SUBMITTED, PAID)
- `journal_entry_id`: String (FK to journal_entries.id)
- `is_posted`: Boolean
- `created_at`: DateTime

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/employees` | Returns list of employees (users with role "EMPLOYEE"). |
| PUT | `/employees/{emp_id}/payroll` | Updates an employee's base salary, HRA, and allowances. |
| GET | `/salary-slips` | Retrieves salary slips, optionally filtered by month and year. |
| POST | `/salary-slips/generate` | Generates DRAFT salary slips for active employees. Calculates PF (12% of basic). |
| POST | `/salary-slips/{slip_id}/pay` | Pays a salary slip. Dynamically imports and triggers `FinanceEngine` to create accounting ledgers. |

## Pydantic Schemas
*(Schemas generally handled inline or imported from models in `schemas.py`)*

## Service Functions

### `generate_statutory_salary_slip`
- **Input:** `db`, `employee_id`, `month`, `year`, `base_salary`, `hra`, `conveyance`, `special_allowance`, `pt_amount`, `tds_amount`, `user_id`, `client_ip`
- **Output:** `StatutorySalarySlip`
- **Business Logic:** Implements Indian statutory calculation rules: PF is calculated at 12% of `base_salary`. ESIC is calculated at 0.75% for the employee and 3.25% for the employer only if `gross_salary` <= 21000. Creates the object and saves an audit log.

## Business Rules
- Uses role `EMPLOYEE` from `models.core.User` for managing staff.
- Hardcoded statutory logic:
  - PF = 12%
  - ESIC Threshold = ₹21,000 (0.75% Employee, 3.25% Employer)
  - Default Professional Tax (PT) is often hardcoded to 200.0.
- When generating normal `SalarySlip` via the router, PF is hardcoded at `emp.base_salary * 0.12`.
- Two distinct model concepts exist (`StatutorySalarySlip` vs `SalarySlip`) suggesting differing levels of compliance requirements based on tenant configuration.

## How it Connects to Other Domains
- Leverages the `core` models `User` (and potentially `Employee`).
- Strongly tied to the **Finance** domain. `hr_v1.py` dynamically imports `FinanceEngine` to create and post `JournalEntry` records to ledger lines upon triggering a payout (`/salary-slips/{slip_id}/pay`).
