# Projects Domain
## What It Does
The Projects domain tracks internal and client-facing projects. It monitors project status, percentage completion, and tracks financial metrics such as estimated vs. actual costs and revenue to determine gross profit margins. It also manages individual tasks nested under projects.

## Location: backend/domains/projects/

## Subdirectory Structure
- `models/`
  - `project.py`
  - `task.py`

## Database Models

### Project (TenantBase)
- `id`: String (PK, UUID)
- `project_name`: String (Indexed)
- `project_type`: String (Default: "INTERNAL")
- `customer_id`: String (FK to account_masters)
- `status`: String (Default: "OPEN" - OPEN, IN_PROGRESS, COMPLETED, CANCELLED)
- `percent_complete`: Float
- `estimated_cost`: Float
- `estimated_revenue`: Float
- `actual_cost`: Float
- `actual_revenue`: Float
- `gross_profit`: Float
- `profit_margin_pct`: Float
- `notes`: Text
- `created_at`: DateTime
- `expected_end_date`: DateTime

### Task (TenantBase)
- `id`: String (PK, UUID)
- `project_id`: String (FK to projects)
- `subject`: String
- `status`: String (Default: "OPEN")
- `priority`: String (Default: "MEDIUM" - LOW, MEDIUM, HIGH, URGENT)
- `assigned_to_id`: String
- `expected_hours`: Float
- `actual_hours`: Float
- `created_at`: DateTime

## API Endpoints
*(No specific routers scanned; assuming standard CRUD endpoints implemented globally or in core routing layers)*

## Pydantic Schemas
*(Not detailed in the scan)*

## Service Functions
*(No specific service files present in the scan)*

## Business Rules
- **Financial Tracking:** Projects maintain their own mini-P&L tracking `estimated_cost/revenue` vs `actual_cost/revenue` to yield `gross_profit` and `profit_margin_pct`.
- **Nesting:** Projects have a one-to-many relationship with Tasks, which can be individually assigned, tracked by hours (expected vs. actual), and prioritized.

## How it Connects to Other Domains
- Connects to **Customers** via `customer_id` (`AccountMaster`), representing the client the project is being delivered to.
- Tasks are implicitly assigned to `User` / **Employees**, although the explicit ForeignKey is commented out in the scanned model, relying on `assigned_to_id`.
