# Backend Models

## Purpose
This directory defines the SQLAlchemy ORM models representing the database schema. The architecture separates data into two groups:
- **Master DB Models**: Shared models like global users, licenses, and tenant definitions, stored in the public schema.
- **Tenant DB Models**: Business-specific models isolated by PostgreSQL schemas dynamically generated per tenant (e.g., `tenant_<id>`).

---

## 1. `core.py`

### Master DB Models
1. **`Tenant(MasterBase)`**
   - `id`: String (PK)
   - `company_name`: String (Unique, Index)
   - `created_at`: DateTime
   - `status`: String (Default: "ACTIVE")
2. **`User(MasterBase)`**
   - `id`: String (PK)
   - `tenant_id`: String (FK: tenants.id)
   - `emp_id`: String
   - `full_name`: String
   - `email`: String
   - `username`: String (Unique)
   - `license_key`: String
   - `hashed_password`: String
   - `role`: String (Default: "EMPLOYEE")
   - `phone`: String
   - `is_active`: Boolean (Default: True)
   - `created_at`: DateTime
   - `deactivated_at`: DateTime
   - `live_status`: String (Default: "OFFLINE")
   - `current_ticket_id`: String
   - `last_lat`: Float
   - `last_lng`: Float
   - `last_ping_time`: DateTime
   - `totp_secret`: String
   - `is_2fa_enabled`: Boolean
   - `backup_codes`: JSON
3. **`LicenseKey(MasterBase)`**
   - `id`: String (PK)
   - `key`: String (Unique)
   - `duration_code`: String (Default: "1M")
   - `tier`: String (Default: "ENTERPRISE")
   - `status`: String (Default: "UNACTIVATED")
   - `max_activations`: Integer (Default: 1)
   - `activations_count`: Integer
   - `activated_by`: String
   - `activated_at`: DateTime
   - `expires_at`: DateTime
   - `created_at`: DateTime

### Tenant DB Models
4. **`AccountMaster(TenantBase)`**
   - `id`: String (PK)
   - `search_code`: String
   - `party_name`: String
   - `print_name`: String
   - `contact_name`: String
   - `group_name`: String (Default: "Sundry Debtors")
   - `gstin`: String
   - `pan_number`: String
   - `state_code`: String
   - `state_name`: String
   - `contact_phone`: String
   - `contact_email`: String
   - `billing_address`: Text
   - `shipping_address`: Text
   - `opening_balance`: Float
   - `credit_limit`: Float
   - `created_by`: String
5. **`SystemSettings(TenantBase)`**
   - *Fields*: `id`, `company_name`, `gstin`, `company_gstin`, `gst_registration_type`, `pan`, `company_pan`, `financial_year`, `company_address`, `company_phone_1/2`, `company_email_1`, `company_website`, `company_logo_path`, `company_signature_path`, `company_bank_name`, `company_account_number`, `company_ifsc`, `company_upi_id`, `company_banks` (JSON), `is_setup_complete`, prefix/sequence configs (quote, invoice, proforma, emp, cust, tkt), `license_key`, `license_expires_at`, `backup_drive_path`, `created_at`.
6. **`Site(TenantBase)`**
   - `id`: String (PK)
   - `customer_id`: String (FK: account_masters.id)
   - `site_name`: String
   - `address`: Text
   - `lat`, `lng`: Float
   - `geofence_radius_m`: Float
7. **`Warehouse(TenantBase)`**
   - `id`: String (PK)
   - `warehouse_name`, `name`, `location`: String
   - `warehouse_type`: String (Default: "STORES")
8. **`AuditLog(TenantBase)`**
   - `id`: String (PK)
   - `user_id`, `entity_name`, `entity_id`, `action`: String
   - `timestamp`: DateTime
   - `old_values`, `new_values`: JSON
   - `ip_address`, `details`: String
9. **`ChatMessage(TenantBase)`**
   - `id`: String (PK)
   - `sender_id`, `receiver_id`: String
   - `message`: Text
   - `timestamp`: DateTime

---

## 2. `m03_inventory.py` (Tenant Database)
- **`TaxCategory`**: `id`, `name`, `tax_rate`
- **`Item`**: `id`, `search_code`, `item_name`, `description`, `uom` (default "Nos"), `hsn_sac_code`, `gst_rate`, `tax_category_id` (FK), `scope_of_work`, `sales_price`, `purchase_price`, `mrp`, `category`, `stock_warehouse`, `min_stock_level`, `is_deleted`, `deleted_at`.
- **`VanStock`**: `id`, `employee_id`, `item_id` (FK: items.id), `quantity`.
- **`Salesman`**: `id`, `name`, `code`.
- **`StandardNarration`**: `id`, `narration`.
- **`ItemGroup`**: `id`, `name`.
- **`UnitMaster`**: `id`, `name`, `code`.
- **`UnitConversion`**: `id`, `from_unit_id` (FK), `to_unit_id` (FK), `factor`.
- **`BillSundry`**: `id`, `name`, `sundry_type`, `default_val`.
- **`SaleType` / `PurchaseType`**: `id`, `name`, `tax_type`.

---

## 3. `m05_employee.py` (Tenant Database)
- **`Attendance`**: `id`, `employee_id`, `date_logged`, `punch_in_time`, `punch_in_gps`, `punch_out_time`, `punch_out_gps`.
- **`Job`**: `id`, `ticket_no`, `job_type`, `status` (Default: "PENDING"), `priority` (Default: "NORMAL"), `description`, `l1_triage_notes`, `assigned_employee_id`, `customer_id` (FK), `site_id` (FK), `scheduled_date`, `created_at`, `updated_at`.
- **`JobExecutionLog`**: `id`, `job_id` (FK), `employee_id`, `action`, `timestamp_logged`, `gps_location`, `notes`, `synced_offline`.
- **`LocationPing`**: `id`, `employee_id`, `lat`, `lng`, `battery_pct`, `network_status`, `timestamp_logged`.
- **`ExpenseClaim`**: `id`, `employee_id`, `expense_type`, `amount`, `claim_date`, `status` (Default: "SUBMITTED"), `approved_by`, `approved_at`, `proof_img_url`, `description`.
- **`JobClosingDetail`**: `id`, `job_id` (FK), `satisfaction_rate`, `customer_notes`, `signature_url`, `closed_at`.
- **`RMARepairItem`**: `id`, `job_id` (FK), `item_name`, `serial_number`, `fault_description`, `status` (Default: "RECEIVED"), `collected_at`, `returned_at`.
