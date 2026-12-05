# Enterprise Database Schema & Architecture Approval Document (schema_approve.md)

> [!IMPORTANT]
> **Schema Review & Approval Request**: This document aggregates all **81 database tables** across the local 
omo architecture (quotepro.db, yavastha.db, and 	enant_default.db). Please verify each domain and schema definition.

---

## Executive Architecture Summary

- **Engine**: Self-Hosted nomo Engine + Local Document & Collection Storage
omo) + SQLite Local Storage
- **Total Tables**: **81 Tables**
  - **quotepro.db**: 8 Core Quotation & Auth Tables
  - **yavastha.db**: 3 License & Tenant Verification Tables
  - **	enant_default.db**: 70 Comprehensive Enterprise ERP Tables
- **Security & Privacy Policy**: **100% On-Device / Localhost**. Zero external cloud dependencies.
- **Key Generation**: Cryptographic VEDA-XXXX-YYYY activation key engine with dynamic expiry enforcement.

---


# Database: `quotepro.db`

**Total Tables:** 8

### Table: `client` (Rows: 58)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `company` | `VARCHAR` | No | No | - |
| `email` | `VARCHAR` | No | No | - |
| `phone` | `VARCHAR` | No | No | - |
| `address` | `VARCHAR` | No | No | - |
| `contact_person` | `VARCHAR` | No | No | - |
| `city` | `VARCHAR` | No | No | - |
| `state_name` | `VARCHAR` | No | No | - |
| `state_code` | `VARCHAR` | No | No | - |
| `gst_no` | `VARCHAR` | No | No | - |
| `super_user_id` | `INTEGER` | Yes | No | - |

### Table: `company` (Rows: 7)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `email` | `VARCHAR` | No | No | - |
| `mobile` | `VARCHAR` | No | No | - |
| `gst_no` | `VARCHAR` | No | No | - |
| `address` | `VARCHAR` | No | No | - |
| `city` | `VARCHAR` | No | No | - |
| `state_name` | `VARCHAR` | No | No | - |
| `state_code` | `VARCHAR` | No | No | - |
| `pan_no` | `VARCHAR` | No | No | - |
| `contact_person` | `VARCHAR` | No | No | - |
| `logo_path` | `VARCHAR` | Yes | No | - |
| `default_terms` | `VARCHAR` | No | No | - |
| `default_salutation` | `VARCHAR` | No | No | - |
| `quote_prefix` | `VARCHAR` | No | No | - |
| `quote_start_number` | `INTEGER` | No | No | - |
| `quote_digit_count` | `INTEGER` | No | No | - |
| `quote_include_year` | `BOOLEAN` | No | No | - |
| `subjects_list` | `VARCHAR` | Yes | No | - |
| `mobile2` | `TEXT` | Yes | No | "" |
| `quote_numbering_type` | `VARCHAR` | Yes | No | 'Automatic' |
| `quote_renumber_frequency` | `VARCHAR` | Yes | No | 'Never' |
| `quote_embed_year` | `VARCHAR` | Yes | No | 'no' |
| `quote_year_separator` | `VARCHAR` | Yes | No | '-' |
| `quote_year_position` | `VARCHAR` | Yes | No | 'prefix' |
| `quote_suffix` | `VARCHAR` | Yes | No | '' |
| `quote_fix_length` | `BOOLEAN` | Yes | No | '0' |
| `quote_padding_char` | `VARCHAR` | Yes | No | '0' |
| `super_user_id` | `INTEGER` | Yes | No | - |
| `quote_template_style` | `VARCHAR` | Yes | No | 'standard' |
| `salutations_list` | `VARCHAR` | Yes | No | 'Dear Sir/Madam,
To Whom It May Concern,
Respected Sir,' |
| `introductions_list` | `VARCHAR` | Yes | No | 'Thank you for giving us the opportunity to quote for your requirement. Please find below our best possible prices.
We are pleased to submit our proposal for the aforementioned subject. Looking forward to your positive response.' |

### Table: `invitation` (Rows: 11)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `activation_key` | `VARCHAR` | No | No | - |
| `role` | `VARCHAR(10)` | No | No | - |
| `created_by` | `INTEGER` | Yes | No | - |
| `is_used` | `BOOLEAN` | No | No | - |
| `created_at` | `DATETIME` | No | No | - |
| `expires_at` | `DATETIME` | Yes | No | - |
| `validity_minutes` | `INTEGER` | Yes | No | - |
| `used_at` | `DATETIME` | Yes | No | - |

### Table: `product` (Rows: 94)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `sku` | `VARCHAR` | No | No | - |
| `name` | `VARCHAR` | No | No | - |
| `scope_of_work` | `VARCHAR` | No | No | - |
| `default_description` | `VARCHAR` | No | No | - |
| `unit` | `VARCHAR` | No | No | - |
| `default_unit_price` | `FLOAT` | No | No | - |
| `tax_category` | `VARCHAR` | No | No | - |
| `super_user_id` | `INTEGER` | Yes | No | - |
| `category` | `VARCHAR` | Yes | No | 'Uncategorized' |

### Table: `quotation` (Rows: 65)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `ref_no` | `VARCHAR` | No | No | - |
| `quote_date` | `VARCHAR` | No | No | - |
| `valid_until` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | No | No | - |
| `client_id` | `INTEGER` | Yes | No | - |
| `client_name` | `VARCHAR` | No | No | - |
| `client_address` | `VARCHAR` | No | No | - |
| `client_contact_person` | `VARCHAR` | Yes | No | - |
| `client_city` | `VARCHAR` | Yes | No | - |
| `client_state_name` | `VARCHAR` | Yes | No | - |
| `client_state_code` | `VARCHAR` | Yes | No | - |
| `client_gst_no` | `VARCHAR` | Yes | No | - |
| `subject` | `VARCHAR` | No | No | - |
| `salutation` | `VARCHAR` | No | No | - |
| `introduction` | `VARCHAR` | No | No | - |
| `scope_of_work` | `VARCHAR` | No | No | - |
| `custom_scope_of_work` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | No | No | - |
| `gst_rate` | `FLOAT` | No | No | - |
| `gst_amount` | `FLOAT` | No | No | - |
| `gross_total` | `FLOAT` | No | No | - |
| `tax_type` | `VARCHAR` | No | No | - |
| `cgst_amount` | `FLOAT` | No | No | - |
| `sgst_amount` | `FLOAT` | No | No | - |
| `igst_amount` | `FLOAT` | No | No | - |
| `amount_in_words` | `VARCHAR` | No | No | - |
| `terms_conditions` | `VARCHAR` | No | No | - |
| `created_at` | `VARCHAR` | No | No | - |
| `updated_at` | `VARCHAR` | Yes | No | - |
| `super_user_id` | `INTEGER` | Yes | No | - |

### Table: `quoteitem` (Rows: 274)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `quotation_id` | `INTEGER` | No | No | - |
| `s_no` | `INTEGER` | No | No | - |
| `particulars` | `VARCHAR` | No | No | - |
| `description` | `VARCHAR` | No | No | - |
| `qty` | `FLOAT` | No | No | - |
| `unit_price` | `FLOAT` | No | No | - |
| `total_price` | `FLOAT` | No | No | - |
| `scope_of_work` | `VARCHAR` | No | No | - |
| `unit` | `VARCHAR` | No | No | - |

### Table: `quotetemplate` (Rows: 3)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `primary_color` | `VARCHAR` | No | No | - |
| `accent_color` | `VARCHAR` | No | No | - |
| `theme_name` | `VARCHAR` | No | No | - |
| `show_logo` | `BOOLEAN` | No | No | - |
| `show_salutation` | `BOOLEAN` | No | No | - |
| `show_introduction` | `BOOLEAN` | No | No | - |
| `show_scope_of_work` | `BOOLEAN` | No | No | - |
| `show_bank_details` | `BOOLEAN` | No | No | - |
| `show_signature_block` | `BOOLEAN` | No | No | - |
| `show_stamp_placeholder` | `BOOLEAN` | No | No | - |
| `boq_show_sku` | `BOOLEAN` | No | No | - |
| `boq_show_scope` | `BOOLEAN` | No | No | - |
| `boq_show_tax` | `BOOLEAN` | No | No | - |
| `footer_text` | `VARCHAR` | No | No | - |
| `bank_name` | `VARCHAR` | No | No | - |
| `bank_account_no` | `VARCHAR` | No | No | - |
| `bank_ifsc` | `VARCHAR` | No | No | - |
| `bank_branch` | `VARCHAR` | No | No | - |
| `validity_days` | `INTEGER` | No | No | - |
| `date_format` | `VARCHAR` | No | No | - |
| `scope_max_items` | `INTEGER` | No | No | - |
| `show_top_border` | `BOOLEAN` | No | No | - |
| `show_page_border` | `BOOLEAN` | No | No | - |
| `company_name_bold` | `BOOLEAN` | No | No | - |
| `header_style` | `VARCHAR` | No | No | - |
| `comp_name_color` | `VARCHAR` | No | No | - |
| `comp_name_font` | `VARCHAR` | No | No | - |
| `comp_name_size` | `FLOAT` | No | No | - |
| `subject_color` | `VARCHAR` | No | No | - |
| `subject_font` | `VARCHAR` | No | No | - |
| `subject_size` | `FLOAT` | No | No | - |
| `scope_heading_color` | `VARCHAR` | No | No | - |
| `scope_heading_font` | `VARCHAR` | No | No | - |
| `scope_heading_size` | `FLOAT` | No | No | - |
| `heading_color` | `VARCHAR` | No | No | - |
| `heading_font` | `VARCHAR` | No | No | - |
| `heading_size` | `FLOAT` | No | No | - |
| `body_text_size` | `FLOAT` | No | No | - |
| `table_cell_size` | `FLOAT` | No | No | - |
| `table_header_size` | `FLOAT` | No | No | - |
| `powered_by_text` | `TEXT` | Yes | No | 'Powered by Vedavakya' |
| `powered_by_font` | `TEXT` | Yes | No | 'Helvetica-Bold' |
| `powered_by_size` | `REAL` | Yes | No | '18.0' |
| `powered_by_color` | `TEXT` | Yes | No | '#94a3b8' |
| `powered_by_align` | `TEXT` | Yes | No | 'right' |
| `super_user_id` | `INTEGER` | Yes | No | - |

### Table: `user` (Rows: 10)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `username` | `VARCHAR` | No | No | - |
| `password_hash` | `VARCHAR` | No | No | - |
| `role` | `VARCHAR(10)` | No | No | - |
| `created_at` | `DATETIME` | No | No | - |
| `is_active` | `BOOLEAN` | No | No | - |
| `key_expires_at` | `DATETIME` | Yes | No | - |
| `super_user_id` | `INTEGER` | Yes | No | - |
| `session_token` | `VARCHAR` | Yes | No | - |


# Database: `vyavastha.db`

**Total Tables:** 3

### Table: `license_keys` (Rows: 1)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `key` | `VARCHAR` | No | No | - |
| `duration_code` | `VARCHAR` | No | No | - |
| `tier` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `max_activations` | `INTEGER` | Yes | No | - |
| `activations_count` | `INTEGER` | Yes | No | - |
| `activated_by` | `VARCHAR` | Yes | No | - |
| `activated_at` | `DATETIME` | Yes | No | - |
| `expires_at` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `tenants` (Rows: 1)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `company_name` | `VARCHAR` | No | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |

### Table: `users` (Rows: 1)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `tenant_id` | `VARCHAR` | No | No | - |
| `emp_id` | `VARCHAR` | Yes | No | - |
| `full_name` | `VARCHAR` | No | No | - |
| `email` | `VARCHAR` | Yes | No | - |
| `username` | `VARCHAR` | No | No | - |
| `license_key` | `VARCHAR` | Yes | No | - |
| `hashed_password` | `VARCHAR` | No | No | - |
| `role` | `VARCHAR` | Yes | No | - |
| `phone` | `VARCHAR` | Yes | No | - |
| `is_active` | `BOOLEAN` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `deactivated_at` | `DATETIME` | Yes | No | - |
| `live_status` | `VARCHAR` | Yes | No | - |
| `current_ticket_id` | `VARCHAR` | Yes | No | - |
| `last_lat` | `FLOAT` | Yes | No | - |
| `last_lng` | `FLOAT` | Yes | No | - |
| `last_ping_time` | `DATETIME` | Yes | No | - |
| `totp_secret` | `VARCHAR` | Yes | No | - |
| `is_2fa_enabled` | `BOOLEAN` | Yes | No | - |
| `backup_codes` | `TEXT` | Yes | No | - |
| `permissions` | `TEXT` | Yes | No | - |


# Database: `tenant_default.db`

**Total Tables:** 70

### Table: `account_groups` (Rows: 5)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `parent_group_id` | `VARCHAR` | Yes | No | - |
| `is_primary` | `BOOLEAN` | Yes | No | - |

### Table: `account_masters` (Rows: 13)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `search_code` | `VARCHAR` | Yes | No | - |
| `party_name` | `VARCHAR` | No | No | - |
| `print_name` | `VARCHAR` | Yes | No | - |
| `contact_name` | `VARCHAR` | Yes | No | - |
| `group_name` | `VARCHAR` | Yes | No | - |
| `gstin` | `VARCHAR` | Yes | No | - |
| `pan_number` | `VARCHAR` | Yes | No | - |
| `state_code` | `VARCHAR` | Yes | No | - |
| `state_name` | `VARCHAR` | Yes | No | - |
| `contact_phone` | `VARCHAR` | Yes | No | - |
| `contact_email` | `VARCHAR` | Yes | No | - |
| `billing_address` | `TEXT` | Yes | No | - |
| `shipping_address` | `TEXT` | Yes | No | - |
| `opening_balance` | `FLOAT` | Yes | No | - |
| `credit_limit` | `FLOAT` | Yes | No | - |
| `created_by` | `VARCHAR` | Yes | No | - |

### Table: `asset_depreciation_schedules` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `asset_id` | `VARCHAR` | No | No | - |
| `schedule_date` | `DATETIME` | No | No | - |
| `depreciation_amount` | `FLOAT` | Yes | No | - |
| `accumulated_depreciation_amount` | `FLOAT` | Yes | No | - |
| `journal_entry_id` | `VARCHAR` | Yes | No | - |
| `is_posted` | `BOOLEAN` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `assets` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `asset_name` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `asset_category` | `VARCHAR` | Yes | No | - |
| `gross_purchase_amount` | `FLOAT` | Yes | No | - |
| `salvage_value` | `FLOAT` | Yes | No | - |
| `current_value` | `FLOAT` | Yes | No | - |
| `depreciation_method` | `VARCHAR` | Yes | No | - |
| `total_number_of_depreciations` | `INTEGER` | Yes | No | - |
| `frequency_of_depreciation` | `INTEGER` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `custodian_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | Yes | No | - |
| `location` | `VARCHAR` | Yes | No | - |
| `purchase_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `attendance` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `employee_id` | `VARCHAR` | No | No | - |
| `date_logged` | `VARCHAR` | No | No | - |
| `punch_in_time` | `DATETIME` | Yes | No | - |
| `punch_in_gps` | `VARCHAR` | Yes | No | - |
| `punch_out_time` | `DATETIME` | Yes | No | - |
| `punch_out_gps` | `VARCHAR` | Yes | No | - |

### Table: `audit_logs` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `user_id` | `VARCHAR` | Yes | No | - |
| `entity_name` | `VARCHAR` | No | No | - |
| `entity_id` | `VARCHAR` | No | No | - |
| `action` | `VARCHAR` | No | No | - |
| `timestamp` | `DATETIME` | Yes | No | - |
| `old_values` | `TEXT` | Yes | No | - |
| `new_values` | `TEXT` | Yes | No | - |
| `ip_address` | `VARCHAR` | Yes | No | - |
| `details` | `TEXT` | Yes | No | - |

### Table: `bill_sundries` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `sundry_type` | `VARCHAR` | Yes | No | - |
| `default_val` | `FLOAT` | Yes | No | - |

### Table: `chat_messages` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `sender_id` | `VARCHAR` | No | No | - |
| `receiver_id` | `VARCHAR` | No | No | - |
| `message` | `TEXT` | No | No | - |
| `timestamp` | `DATETIME` | Yes | No | - |

### Table: `cheque_registry` (Rows: 4)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `cheque_number` | `VARCHAR` | Yes | No | - |
| `bank_name` | `VARCHAR` | Yes | No | - |
| `amount` | `FLOAT` | Yes | No | - |
| `received_date` | `DATETIME` | Yes | No | - |
| `clearance_date` | `DATETIME` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | Yes | No | - |
| `invoice_id` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |

### Table: `credential_store` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `service_name` | `VARCHAR` | No | No | - |
| `encrypted_data` | `TEXT` | No | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |

### Table: `delivery_note_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `delivery_note_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `so_item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `delivery_notes` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `dn_number` | `VARCHAR` | No | No | - |
| `sales_order_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `dispatch_date` | `DATETIME` | Yes | No | - |
| `vehicle_no` | `VARCHAR` | Yes | No | - |
| `lr_no` | `VARCHAR` | Yes | No | - |
| `lr_date` | `DATETIME` | Yes | No | - |
| `transporter` | `VARCHAR` | Yes | No | - |
| `subject` | `VARCHAR` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `extra_sections` | `JSON` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `round_off` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |

### Table: `document_snippets` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `snippet_name` | `VARCHAR` | No | No | - |
| `snippet_type` | `VARCHAR` | No | No | - |
| `content` | `TEXT` | No | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `employees` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `user_id` | `VARCHAR` | Yes | No | - |
| `employee_name` | `VARCHAR` | No | No | - |
| `designation` | `VARCHAR` | Yes | No | - |
| `department` | `VARCHAR` | Yes | No | - |
| `base_salary` | `FLOAT` | Yes | No | - |
| `hra` | `FLOAT` | Yes | No | - |
| `bank_name` | `VARCHAR` | Yes | No | - |
| `bank_account_no` | `VARCHAR` | Yes | No | - |
| `ifsc_code` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `expense_claims` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `employee_id` | `VARCHAR` | No | No | - |
| `expense_type` | `VARCHAR` | No | No | - |
| `amount` | `FLOAT` | No | No | - |
| `claim_date` | `DATETIME` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `approved_by` | `VARCHAR` | Yes | No | - |
| `approved_at` | `DATETIME` | Yes | No | - |
| `proof_img_url` | `VARCHAR` | Yes | No | - |
| `description` | `TEXT` | Yes | No | - |

### Table: `gem_templates` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | Yes | No | - |
| `template_type` | `VARCHAR` | Yes | No | - |
| `content` | `TEXT` | Yes | No | - |

### Table: `gem_tender_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `tender_id` | `VARCHAR` | Yes | No | - |
| `item_code` | `VARCHAR` | Yes | No | - |
| `qty` | `FLOAT` | Yes | No | - |

### Table: `gem_tenders` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `bid_number` | `VARCHAR` | Yes | No | - |
| `title` | `VARCHAR` | Yes | No | - |
| `department` | `VARCHAR` | Yes | No | - |
| `emd_amount` | `FLOAT` | Yes | No | - |
| `due_date` | `DATETIME` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `checklist` | `JSON` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `invoice_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `invoice_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `scope_of_work` | `TEXT` | Yes | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `invoices` (Rows: 8)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `invoice_number` | `VARCHAR` | No | No | - |
| `series` | `VARCHAR` | Yes | No | - |
| `vch_no` | `VARCHAR` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `invoice_type` | `VARCHAR` | Yes | No | - |
| `job_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `place_of_supply` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `invoice_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `due_date` | `DATETIME` | Yes | No | - |
| `paid_at` | `DATETIME` | Yes | No | - |
| `amount_paid` | `FLOAT` | Yes | No | - |
| `irn` | `VARCHAR` | Yes | No | - |
| `ack_no` | `VARCHAR` | Yes | No | - |
| `ack_date` | `DATETIME` | Yes | No | - |
| `signed_qr_code` | `TEXT` | Yes | No | - |
| `eway_bill_no` | `VARCHAR` | Yes | No | - |
| `eway_bill_date` | `DATETIME` | Yes | No | - |
| `subject` | `TEXT` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `extra_sections` | `TEXT` | Yes | No | - |

### Table: `item_groups` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |

### Table: `items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `search_code` | `VARCHAR` | Yes | No | - |
| `item_name` | `VARCHAR` | No | No | - |
| `description` | `TEXT` | Yes | No | - |
| `uom` | `VARCHAR` | Yes | No | - |
| `hsn_sac_code` | `VARCHAR` | Yes | No | - |
| `gst_rate` | `FLOAT` | Yes | No | - |
| `tax_category_id` | `VARCHAR` | Yes | No | - |
| `scope_of_work` | `TEXT` | Yes | No | - |
| `sales_price` | `FLOAT` | Yes | No | - |
| `purchase_price` | `FLOAT` | Yes | No | - |
| `mrp` | `FLOAT` | Yes | No | - |
| `category` | `VARCHAR` | Yes | No | - |
| `stock_warehouse` | `FLOAT` | Yes | No | - |
| `min_stock_level` | `FLOAT` | Yes | No | - |
| `is_deleted` | `BOOLEAN` | Yes | No | - |
| `deleted_at` | `DATETIME` | Yes | No | - |

### Table: `job_closing_details` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `job_id` | `VARCHAR` | No | No | - |
| `satisfaction_rate` | `INTEGER` | Yes | No | - |
| `customer_notes` | `TEXT` | Yes | No | - |
| `signature_url` | `VARCHAR` | Yes | No | - |
| `closed_at` | `DATETIME` | Yes | No | - |

### Table: `job_execution_logs` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `job_id` | `VARCHAR` | No | No | - |
| `employee_id` | `VARCHAR` | Yes | No | - |
| `action` | `VARCHAR` | No | No | - |
| `timestamp_logged` | `DATETIME` | Yes | No | - |
| `gps_location` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `synced_offline` | `BOOLEAN` | Yes | No | - |

### Table: `jobs` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `ticket_no` | `VARCHAR` | Yes | No | - |
| `job_type` | `VARCHAR` | No | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `priority` | `VARCHAR` | Yes | No | - |
| `description` | `TEXT` | Yes | No | - |
| `l1_triage_notes` | `TEXT` | Yes | No | - |
| `assigned_employee_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | Yes | No | - |
| `site_id` | `VARCHAR` | Yes | No | - |
| `scheduled_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |
| `subject` | `TEXT` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `extra_sections` | `TEXT` | Yes | No | - |

### Table: `journal_entries` (Rows: 3)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `entry_date` | `DATETIME` | Yes | No | - |
| `description` | `VARCHAR` | No | No | - |
| `reference_type` | `VARCHAR` | Yes | No | - |
| `reference_id` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |

### Table: `journal_entry_lines` (Rows: 6)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `journal_entry_id` | `VARCHAR` | No | No | - |
| `account_id` | `VARCHAR` | No | No | - |
| `debit` | `FLOAT` | Yes | No | - |
| `credit` | `FLOAT` | Yes | No | - |

### Table: `leads` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `lead_name` | `VARCHAR` | No | No | - |
| `company_name` | `VARCHAR` | Yes | No | - |
| `email` | `VARCHAR` | Yes | No | - |
| `mobile` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `source` | `VARCHAR` | Yes | No | - |
| `city` | `VARCHAR` | Yes | No | - |
| `state` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `ledger_accounts` (Rows: 12)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `account_code` | `VARCHAR` | Yes | No | - |
| `name` | `VARCHAR` | No | No | - |
| `account_type` | `VARCHAR` | No | No | - |
| `group_id` | `VARCHAR` | Yes | No | - |
| `master_id` | `VARCHAR` | Yes | No | - |
| `balance` | `FLOAT` | Yes | No | - |

### Table: `location_pings` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `employee_id` | `VARCHAR` | No | No | - |
| `lat` | `FLOAT` | No | No | - |
| `lng` | `FLOAT` | No | No | - |
| `battery_pct` | `INTEGER` | Yes | No | - |
| `network_status` | `VARCHAR` | Yes | No | - |
| `timestamp_logged` | `DATETIME` | Yes | No | - |

### Table: `opportunities` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `opportunity_name` | `VARCHAR` | No | No | - |
| `customer_id` | `VARCHAR` | Yes | No | - |
| `lead_id` | `VARCHAR` | Yes | No | - |
| `stage` | `VARCHAR` | Yes | No | - |
| `opportunity_amount` | `FLOAT` | Yes | No | - |
| `probability_pct` | `FLOAT` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `items` | `JSON` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `expected_closing` | `DATETIME` | Yes | No | - |

### Table: `payment_vouchers` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `voucher_number` | `VARCHAR` | No | No | - |
| `voucher_type` | `VARCHAR` | No | No | - |
| `party_id` | `VARCHAR` | No | No | - |
| `bank_account_id` | `VARCHAR` | No | No | - |
| `amount` | `FLOAT` | No | No | - |
| `payment_mode` | `VARCHAR` | Yes | No | - |
| `cheque_no` | `VARCHAR` | Yes | No | - |
| `cheque_date` | `DATETIME` | Yes | No | - |
| `reference_no` | `VARCHAR` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `projects` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `project_name` | `VARCHAR` | No | No | - |
| `project_type` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `percent_complete` | `FLOAT` | Yes | No | - |
| `estimated_cost` | `FLOAT` | Yes | No | - |
| `estimated_revenue` | `FLOAT` | Yes | No | - |
| `actual_cost` | `FLOAT` | Yes | No | - |
| `actual_revenue` | `FLOAT` | Yes | No | - |
| `gross_profit` | `FLOAT` | Yes | No | - |
| `profit_margin_pct` | `FLOAT` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `expected_end_date` | `DATETIME` | Yes | No | - |

### Table: `purchase_debit_note_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `debit_note_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `description` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `purchase_debit_notes` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `note_number` | `VARCHAR` | No | No | - |
| `purchase_invoice_id` | `VARCHAR` | Yes | No | - |
| `supplier_id` | `VARCHAR` | No | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `reason` | `TEXT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `note_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `purchase_invoice_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `purchase_invoice_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `received_quantity` | `FLOAT` | Yes | No | - |
| `invoiced_quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `purchase_invoices` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `invoice_number` | `VARCHAR` | No | No | - |
| `series` | `VARCHAR` | Yes | No | - |
| `vch_no` | `VARCHAR` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `itc_eligibility` | `VARCHAR` | Yes | No | - |
| `supplier_id` | `VARCHAR` | No | No | - |
| `place_of_supply` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `round_off` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `invoice_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `expected_delivery` | `DATETIME` | Yes | No | - |

### Table: `purchase_order_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `purchase_order_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `received_quantity` | `FLOAT` | Yes | No | - |
| `invoiced_quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `purchase_orders` (Rows: 4)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `po_number` | `VARCHAR` | No | No | - |
| `series` | `VARCHAR` | Yes | No | - |
| `vch_no` | `VARCHAR` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `supplier_id` | `VARCHAR` | No | No | - |
| `place_of_supply` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `round_off` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `po_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `expected_delivery` | `DATETIME` | Yes | No | - |

### Table: `purchase_receipt_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `purchase_receipt_id` | `VARCHAR` | No | No | - |
| `po_item_id` | `VARCHAR` | Yes | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `purchase_receipts` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `receipt_number` | `VARCHAR` | No | No | - |
| `purchase_order_id` | `VARCHAR` | Yes | No | - |
| `supplier_id` | `VARCHAR` | No | No | - |
| `receipt_date` | `DATETIME` | Yes | No | - |
| `vehicle_no` | `VARCHAR` | Yes | No | - |
| `lr_no` | `VARCHAR` | Yes | No | - |
| `transporter` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `purchase_types` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |

### Table: `quotation_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `quotation_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `scope_of_work` | `TEXT` | Yes | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `quotation_templates` (Rows: 3)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `salutation` | `VARCHAR` | Yes | No | - |
| `subject` | `VARCHAR` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `boq_items` | `JSON` | Yes | No | - |
| `extra_sections` | `JSON` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |

### Table: `quotations` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `quote_number` | `VARCHAR` | No | No | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `place_of_supply` | `VARCHAR` | Yes | No | - |
| `salutation` | `VARCHAR` | Yes | No | - |
| `subject` | `VARCHAR` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `source` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `round_off` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `extra_sections` | `JSON` | Yes | No | - |
| `print_template_type` | `VARCHAR` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |
| `valid_until` | `DATETIME` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |

### Table: `rma_repair_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `job_id` | `VARCHAR` | No | No | - |
| `item_name` | `VARCHAR` | No | No | - |
| `serial_number` | `VARCHAR` | Yes | No | - |
| `fault_description` | `TEXT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `collected_at` | `DATETIME` | Yes | No | - |
| `returned_at` | `DATETIME` | Yes | No | - |

### Table: `salary_slips` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `employee_id` | `VARCHAR` | No | No | - |
| `month` | `INTEGER` | No | No | - |
| `year` | `INTEGER` | No | No | - |
| `base_salary` | `FLOAT` | Yes | No | - |
| `hra` | `FLOAT` | Yes | No | - |
| `allowances` | `FLOAT` | Yes | No | - |
| `gross_pay` | `FLOAT` | Yes | No | - |
| `deductions` | `FLOAT` | Yes | No | - |
| `net_pay` | `FLOAT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `journal_entry_id` | `VARCHAR` | Yes | No | - |
| `is_posted` | `BOOLEAN` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `sale_types` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |

### Table: `sales_credit_note_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `credit_note_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `description` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `sales_credit_notes` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `note_number` | `VARCHAR` | No | No | - |
| `sales_invoice_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `reason` | `TEXT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `note_date` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `sales_order_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `sales_order_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `sort_order` | `INTEGER` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `scope_of_work` | `TEXT` | Yes | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |
| `delivered_qty` | `FLOAT` | Yes | No | - |
| `billed_qty` | `FLOAT` | Yes | No | - |

### Table: `sales_orders` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `so_number` | `VARCHAR` | No | No | - |
| `quotation_id` | `VARCHAR` | Yes | No | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `place_of_supply` | `VARCHAR` | Yes | No | - |
| `salutation` | `VARCHAR` | Yes | No | - |
| `subject` | `VARCHAR` | Yes | No | - |
| `introduction` | `TEXT` | Yes | No | - |
| `product_scope_of_work` | `TEXT` | Yes | No | - |
| `custom_scope_of_work` | `TEXT` | Yes | No | - |
| `narration` | `TEXT` | Yes | No | - |
| `extra_sections` | `JSON` | Yes | No | - |
| `source` | `VARCHAR` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `discount` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `cess_amount` | `FLOAT` | Yes | No | - |
| `round_off` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `amount_in_words` | `VARCHAR` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `terms_conditions` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |
| `updated_at` | `DATETIME` | Yes | No | - |
| `delivery_date` | `DATETIME` | Yes | No | - |

### Table: `sales_quotation` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `quotation_no` | `VARCHAR` | No | No | - |
| `client_id` | `INTEGER` | Yes | No | - |
| `date_created` | `DATETIME` | Yes | No | - |
| `valid_until` | `DATETIME` | Yes | No | - |
| `status` | `VARCHAR(9)` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `tax_total` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |

### Table: `sales_quotation_item` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `INTEGER` | No | Yes (PK) | - |
| `quotation_id` | `INTEGER` | No | No | - |
| `particulars` | `VARCHAR` | No | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `total_price` | `FLOAT` | Yes | No | - |

### Table: `salesmen` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `code` | `VARCHAR` | Yes | No | - |

### Table: `sites` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `customer_id` | `VARCHAR` | No | No | - |
| `site_name` | `VARCHAR` | No | No | - |
| `address` | `TEXT` | Yes | No | - |
| `lat` | `FLOAT` | Yes | No | - |
| `lng` | `FLOAT` | Yes | No | - |
| `geofence_radius_m` | `FLOAT` | Yes | No | - |

### Table: `standard_narrations` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `narration` | `VARCHAR` | No | No | - |

### Table: `stock_entries` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `entry_number` | `VARCHAR` | No | No | - |
| `purpose` | `VARCHAR` | No | No | - |
| `from_warehouse_id` | `VARCHAR` | Yes | No | - |
| `to_warehouse_id` | `VARCHAR` | Yes | No | - |
| `total_amount` | `FLOAT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `remarks` | `TEXT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `stock_entry_details` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `stock_entry_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | No | No | - |
| `qty` | `FLOAT` | Yes | No | - |
| `basic_rate` | `FLOAT` | Yes | No | - |
| `amount` | `FLOAT` | Yes | No | - |

### Table: `stock_ledger_entries` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `item_id` | `VARCHAR` | No | No | - |
| `warehouse_id` | `VARCHAR` | Yes | No | - |
| `actual_qty` | `FLOAT` | Yes | No | - |
| `qty_after_transaction` | `FLOAT` | Yes | No | - |
| `incoming_rate` | `FLOAT` | Yes | No | - |
| `valuation_rate` | `FLOAT` | Yes | No | - |
| `stock_value` | `FLOAT` | Yes | No | - |
| `voucher_type` | `VARCHAR` | Yes | No | - |
| `voucher_no` | `VARCHAR` | Yes | No | - |
| `posting_date` | `DATETIME` | Yes | No | - |

### Table: `supplier_quotation_items` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `supplier_quotation_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | Yes | No | - |
| `description` | `TEXT` | No | No | - |
| `unit` | `VARCHAR` | Yes | No | - |
| `quantity` | `FLOAT` | Yes | No | - |
| `unit_price` | `FLOAT` | Yes | No | - |
| `total` | `FLOAT` | Yes | No | - |

### Table: `supplier_quotations` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `sq_number` | `VARCHAR` | No | No | - |
| `supplier_id` | `VARCHAR` | No | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `tax_type` | `VARCHAR` | Yes | No | - |
| `tax_rate` | `FLOAT` | Yes | No | - |
| `cgst_amount` | `FLOAT` | Yes | No | - |
| `sgst_amount` | `FLOAT` | Yes | No | - |
| `igst_amount` | `FLOAT` | Yes | No | - |
| `gross_total` | `FLOAT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `notes` | `TEXT` | Yes | No | - |
| `valid_till` | `DATETIME` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `system_settings` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `company_name` | `VARCHAR` | Yes | No | - |
| `gstin` | `VARCHAR` | Yes | No | - |
| `company_gstin` | `VARCHAR` | Yes | No | - |
| `gst_registration_type` | `VARCHAR` | Yes | No | - |
| `pan` | `VARCHAR` | Yes | No | - |
| `company_pan` | `VARCHAR` | Yes | No | - |
| `financial_year` | `VARCHAR` | Yes | No | - |
| `company_address` | `TEXT` | Yes | No | - |
| `company_phone_1` | `VARCHAR` | Yes | No | - |
| `company_phone_2` | `VARCHAR` | Yes | No | - |
| `company_email_1` | `VARCHAR` | Yes | No | - |
| `company_website` | `VARCHAR` | Yes | No | - |
| `company_logo_path` | `VARCHAR` | Yes | No | - |
| `company_signature_path` | `VARCHAR` | Yes | No | - |
| `company_bank_name` | `VARCHAR` | Yes | No | - |
| `company_account_number` | `VARCHAR` | Yes | No | - |
| `company_ifsc` | `VARCHAR` | Yes | No | - |
| `company_upi_id` | `VARCHAR` | Yes | No | - |
| `company_banks` | `JSON` | Yes | No | - |
| `is_setup_complete` | `BOOLEAN` | Yes | No | - |
| `terms_quotation` | `TEXT` | Yes | No | - |
| `terms_sales` | `TEXT` | Yes | No | - |
| `terms_invoice` | `TEXT` | Yes | No | - |
| `terms_po` | `TEXT` | Yes | No | - |
| `quote_prefix` | `VARCHAR` | Yes | No | - |
| `quote_sequence` | `INTEGER` | Yes | No | - |
| `quote_primary_color` | `VARCHAR` | Yes | No | - |
| `quote_footer_text` | `VARCHAR` | Yes | No | - |
| `print_settings` | `JSON` | Yes | No | - |
| `invoice_prefix` | `VARCHAR` | Yes | No | - |
| `invoice_sequence` | `INTEGER` | Yes | No | - |
| `invoice_method` | `VARCHAR` | Yes | No | - |
| `proforma_prefix` | `VARCHAR` | Yes | No | - |
| `proforma_sequence` | `INTEGER` | Yes | No | - |
| `proforma_method` | `VARCHAR` | Yes | No | - |
| `emp_prefix` | `VARCHAR` | Yes | No | - |
| `emp_sequence` | `INTEGER` | Yes | No | - |
| `cust_prefix` | `VARCHAR` | Yes | No | - |
| `cust_sequence` | `INTEGER` | Yes | No | - |
| `tkt_prefix` | `VARCHAR` | Yes | No | - |
| `tkt_sequence` | `INTEGER` | Yes | No | - |
| `license_key` | `VARCHAR` | Yes | No | - |
| `license_expires_at` | `DATETIME` | Yes | No | - |
| `backup_drive_path` | `VARCHAR` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `tasks` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `project_id` | `VARCHAR` | No | No | - |
| `subject` | `VARCHAR` | No | No | - |
| `status` | `VARCHAR` | Yes | No | - |
| `priority` | `VARCHAR` | Yes | No | - |
| `assigned_to_id` | `VARCHAR` | Yes | No | - |
| `expected_hours` | `FLOAT` | Yes | No | - |
| `actual_hours` | `FLOAT` | Yes | No | - |
| `created_at` | `DATETIME` | Yes | No | - |

### Table: `tax_categories` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `tax_rate` | `FLOAT` | No | No | - |

### Table: `unit_conversions` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `from_unit_id` | `VARCHAR` | Yes | No | - |
| `to_unit_id` | `VARCHAR` | Yes | No | - |
| `factor` | `FLOAT` | No | No | - |

### Table: `unit_masters` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `name` | `VARCHAR` | No | No | - |
| `code` | `VARCHAR` | No | No | - |

### Table: `van_stock` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `employee_id` | `VARCHAR` | No | No | - |
| `item_id` | `VARCHAR` | No | No | - |
| `quantity` | `FLOAT` | Yes | No | - |

### Table: `vendor_bills` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `bill_number` | `VARCHAR` | No | No | - |
| `vendor_id` | `VARCHAR` | No | No | - |
| `purchase_order_id` | `VARCHAR` | Yes | No | - |
| `bill_date` | `DATETIME` | Yes | No | - |
| `due_date` | `DATETIME` | Yes | No | - |
| `subtotal` | `FLOAT` | Yes | No | - |
| `gst_amount` | `FLOAT` | Yes | No | - |
| `tds_section` | `VARCHAR` | Yes | No | - |
| `tds_rate` | `FLOAT` | Yes | No | - |
| `tds_amount` | `FLOAT` | Yes | No | - |
| `is_msme_vendor` | `BOOLEAN` | Yes | No | - |
| `msme_due_date` | `DATETIME` | Yes | No | - |
| `net_payable` | `FLOAT` | Yes | No | - |
| `status` | `VARCHAR` | Yes | No | - |

### Table: `warehouses` (Rows: 0)

| Column | Type | Nullable | Primary Key | Default |
| --- | --- | --- | --- | --- |
| `id` | `VARCHAR` | No | Yes (PK) | - |
| `warehouse_name` | `VARCHAR` | Yes | No | - |
| `name` | `VARCHAR` | Yes | No | - |
| `location` | `VARCHAR` | Yes | No | - |
| `warehouse_type` | `VARCHAR` | Yes | No | - |
