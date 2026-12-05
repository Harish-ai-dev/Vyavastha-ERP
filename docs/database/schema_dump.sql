-- vyavastha.db (Global)
CREATE TABLE tenants (
	id VARCHAR NOT NULL, 
	company_name VARCHAR NOT NULL, 
	created_at DATETIME, 
	status VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE license_keys (
	id VARCHAR NOT NULL, 
	"key" VARCHAR NOT NULL, 
	duration_code VARCHAR NOT NULL, 
	tier VARCHAR, 
	status VARCHAR, 
	max_activations INTEGER, 
	activations_count INTEGER, 
	activated_by VARCHAR, 
	activated_at DATETIME, 
	expires_at DATETIME, 
	created_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE users (
	id VARCHAR NOT NULL, 
	tenant_id VARCHAR NOT NULL, 
	emp_id VARCHAR, 
	full_name VARCHAR NOT NULL, 
	email VARCHAR, 
	username VARCHAR NOT NULL, 
	license_key VARCHAR, 
	hashed_password VARCHAR NOT NULL, 
	role VARCHAR, 
	phone VARCHAR, 
	is_active BOOLEAN, 
	created_at DATETIME, 
	deactivated_at DATETIME, 
	live_status VARCHAR, 
	current_ticket_id VARCHAR, 
	last_lat FLOAT, 
	last_lng FLOAT, 
	last_ping_time DATETIME, 
	totp_secret VARCHAR, 
	is_2fa_enabled BOOLEAN, 
	backup_codes TEXT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tenant_id) REFERENCES tenants (id)
)

-- tenant_default.db (Tenant)
CREATE TABLE account_masters (
	id VARCHAR NOT NULL, 
	search_code VARCHAR, 
	party_name VARCHAR NOT NULL, 
	print_name VARCHAR, 
	contact_name VARCHAR, 
	group_name VARCHAR, 
	gstin VARCHAR, 
	pan_number VARCHAR, 
	state_code VARCHAR, 
	state_name VARCHAR, 
	contact_phone VARCHAR, 
	contact_email VARCHAR, 
	billing_address TEXT, 
	shipping_address TEXT, 
	opening_balance FLOAT, 
	credit_limit FLOAT, 
	created_by VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE system_settings (
	id VARCHAR NOT NULL, 
	company_name VARCHAR, 
	gstin VARCHAR, 
	company_gstin VARCHAR, 
	gst_registration_type VARCHAR, 
	pan VARCHAR, 
	company_pan VARCHAR, 
	financial_year VARCHAR, 
	company_address TEXT, 
	company_phone_1 VARCHAR, 
	company_phone_2 VARCHAR, 
	company_email_1 VARCHAR, 
	company_website VARCHAR, 
	company_logo_path VARCHAR, 
	company_signature_path VARCHAR, 
	company_bank_name VARCHAR, 
	company_account_number VARCHAR, 
	company_ifsc VARCHAR, 
	company_upi_id VARCHAR, 
	company_banks JSON, 
	is_setup_complete BOOLEAN, 
	terms_quotation TEXT, 
	terms_sales TEXT, 
	terms_invoice TEXT, 
	terms_po TEXT, 
	quote_prefix VARCHAR, 
	quote_sequence INTEGER, 
	quote_primary_color VARCHAR, 
	quote_footer_text VARCHAR, 
	print_settings JSON, 
	invoice_prefix VARCHAR, 
	invoice_sequence INTEGER, 
	invoice_method VARCHAR, 
	proforma_prefix VARCHAR, 
	proforma_sequence INTEGER, 
	proforma_method VARCHAR, 
	emp_prefix VARCHAR, 
	emp_sequence INTEGER, 
	cust_prefix VARCHAR, 
	cust_sequence INTEGER, 
	tkt_prefix VARCHAR, 
	tkt_sequence INTEGER, 
	license_key VARCHAR, 
	license_expires_at DATETIME, 
	backup_drive_path VARCHAR, 
	created_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE warehouses (
	id VARCHAR NOT NULL, 
	warehouse_name VARCHAR, 
	name VARCHAR, 
	location VARCHAR, 
	warehouse_type VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE audit_logs (
	id VARCHAR NOT NULL, 
	user_id VARCHAR, 
	entity_name VARCHAR NOT NULL, 
	entity_id VARCHAR NOT NULL, 
	action VARCHAR NOT NULL, 
	timestamp DATETIME, 
	old_values TEXT, 
	new_values TEXT, 
	ip_address VARCHAR, 
	details TEXT, 
	PRIMARY KEY (id)
)

CREATE TABLE chat_messages (
	id VARCHAR NOT NULL, 
	sender_id VARCHAR NOT NULL, 
	receiver_id VARCHAR NOT NULL, 
	message TEXT NOT NULL, 
	timestamp DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE credential_store (
	id VARCHAR NOT NULL, 
	service_name VARCHAR NOT NULL, 
	encrypted_data TEXT NOT NULL, 
	created_at DATETIME, 
	updated_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE attendance (
	id VARCHAR NOT NULL, 
	employee_id VARCHAR NOT NULL, 
	date_logged VARCHAR NOT NULL, 
	punch_in_time DATETIME, 
	punch_in_gps VARCHAR, 
	punch_out_time DATETIME, 
	punch_out_gps VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE location_pings (
	id VARCHAR NOT NULL, 
	employee_id VARCHAR NOT NULL, 
	lat FLOAT NOT NULL, 
	lng FLOAT NOT NULL, 
	battery_pct INTEGER, 
	network_status VARCHAR, 
	timestamp_logged DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE expense_claims (
	id VARCHAR NOT NULL, 
	employee_id VARCHAR NOT NULL, 
	expense_type VARCHAR NOT NULL, 
	amount FLOAT NOT NULL, 
	claim_date DATETIME, 
	status VARCHAR, 
	approved_by VARCHAR, 
	approved_at DATETIME, 
	proof_img_url VARCHAR, 
	description TEXT, 
	PRIMARY KEY (id)
)

CREATE TABLE quotation_templates (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	salutation VARCHAR, 
	subject VARCHAR, 
	introduction TEXT, 
	product_scope_of_work TEXT, 
	custom_scope_of_work TEXT, 
	notes TEXT, 
	terms_conditions TEXT, 
	boq_items JSON, 
	extra_sections JSON, 
	created_at DATETIME, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

CREATE TABLE gem_tenders (
	id VARCHAR NOT NULL, 
	bid_number VARCHAR, 
	title VARCHAR, 
	department VARCHAR, 
	emd_amount FLOAT, 
	due_date DATETIME, 
	status VARCHAR, 
	checklist JSON, 
	created_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE gem_templates (
	id VARCHAR NOT NULL, 
	name VARCHAR, 
	template_type VARCHAR, 
	content TEXT, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

CREATE TABLE tax_categories (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	tax_rate FLOAT NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

CREATE TABLE salesmen (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	code VARCHAR, 
	PRIMARY KEY (id), 
	UNIQUE (code)
)

CREATE TABLE standard_narrations (
	id VARCHAR NOT NULL, 
	narration VARCHAR NOT NULL, 
	PRIMARY KEY (id)
)

CREATE TABLE item_groups (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

CREATE TABLE unit_masters (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	code VARCHAR NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
)

CREATE TABLE bill_sundries (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	sundry_type VARCHAR, 
	default_val FLOAT, 
	PRIMARY KEY (id)
)

CREATE TABLE sale_types (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	tax_type VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE purchase_types (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	tax_type VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE account_groups (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	parent_group_id VARCHAR, 
	is_primary BOOLEAN, 
	PRIMARY KEY (id), 
	FOREIGN KEY(parent_group_id) REFERENCES account_groups (id)
)

CREATE TABLE journal_entries (
	id VARCHAR NOT NULL, 
	entry_date DATETIME, 
	description VARCHAR NOT NULL, 
	reference_type VARCHAR, 
	reference_id VARCHAR, 
	status VARCHAR, 
	PRIMARY KEY (id)
)

CREATE TABLE leads (
	id VARCHAR NOT NULL, 
	lead_name VARCHAR NOT NULL, 
	company_name VARCHAR, 
	email VARCHAR, 
	mobile VARCHAR, 
	status VARCHAR, 
	source VARCHAR, 
	city VARCHAR, 
	state VARCHAR, 
	notes TEXT, 
	created_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE employees (
	id VARCHAR NOT NULL, 
	user_id VARCHAR, 
	employee_name VARCHAR NOT NULL, 
	designation VARCHAR, 
	department VARCHAR, 
	base_salary FLOAT, 
	hra FLOAT, 
	bank_name VARCHAR, 
	bank_account_no VARCHAR, 
	ifsc_code VARCHAR, 
	status VARCHAR, 
	created_at DATETIME, 
	PRIMARY KEY (id)
)

CREATE TABLE sites (
	id VARCHAR NOT NULL, 
	customer_id VARCHAR NOT NULL, 
	site_name VARCHAR NOT NULL, 
	address TEXT, 
	lat FLOAT, 
	lng FLOAT, 
	geofence_radius_m FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id)
)

CREATE TABLE salary_slips (
	id VARCHAR NOT NULL, 
	employee_id VARCHAR NOT NULL, 
	month INTEGER NOT NULL, 
	year INTEGER NOT NULL, 
	base_salary FLOAT, 
	hra FLOAT, 
	allowances FLOAT, 
	gross_pay FLOAT, 
	deductions FLOAT, 
	net_pay FLOAT, 
	status VARCHAR, 
	journal_entry_id VARCHAR, 
	is_posted BOOLEAN, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(employee_id) REFERENCES employees (id), 
	FOREIGN KEY(journal_entry_id) REFERENCES journal_entries (id)
)

CREATE TABLE quotations (
	id VARCHAR NOT NULL, 
	quote_number VARCHAR NOT NULL, 
	customer_id VARCHAR NOT NULL, 
	place_of_supply VARCHAR, 
	salutation VARCHAR, 
	subject VARCHAR, 
	introduction TEXT, 
	product_scope_of_work TEXT, 
	custom_scope_of_work TEXT, 
	source VARCHAR, 
	subtotal FLOAT, 
	discount FLOAT, 
	tax_type VARCHAR, 
	tax_rate FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	cess_amount FLOAT, 
	round_off FLOAT, 
	gross_total FLOAT, 
	amount_in_words VARCHAR, 
	status VARCHAR, 
	notes TEXT, 
	terms_conditions TEXT, 
	extra_sections JSON, 
	print_template_type VARCHAR, 
	created_at DATETIME, 
	updated_at DATETIME, 
	valid_until DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id)
)

CREATE TABLE gem_tender_items (
	id VARCHAR NOT NULL, 
	tender_id VARCHAR, 
	item_code VARCHAR, 
	qty FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tender_id) REFERENCES gem_tenders (id)
)

CREATE TABLE items (
	id VARCHAR NOT NULL, 
	search_code VARCHAR, 
	item_name VARCHAR NOT NULL, 
	description TEXT, 
	uom VARCHAR, 
	hsn_sac_code VARCHAR, 
	gst_rate FLOAT, 
	tax_category_id VARCHAR, 
	scope_of_work TEXT, 
	sales_price FLOAT, 
	purchase_price FLOAT, 
	mrp FLOAT, 
	category VARCHAR, 
	stock_warehouse FLOAT, 
	min_stock_level FLOAT, 
	is_deleted BOOLEAN, 
	deleted_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(tax_category_id) REFERENCES tax_categories (id)
)

CREATE TABLE purchase_orders (
	id VARCHAR NOT NULL, 
	po_number VARCHAR NOT NULL, 
	series VARCHAR, 
	vch_no VARCHAR, 
	narration TEXT, 
	supplier_id VARCHAR NOT NULL, 
	place_of_supply VARCHAR, 
	subtotal FLOAT, 
	discount FLOAT, 
	tax_type VARCHAR, 
	tax_rate FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	round_off FLOAT, 
	gross_total FLOAT, 
	amount_in_words VARCHAR, 
	status VARCHAR, 
	notes TEXT, 
	terms_conditions TEXT, 
	po_date DATETIME, 
	created_at DATETIME, 
	expected_delivery DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(supplier_id) REFERENCES account_masters (id)
)

CREATE TABLE purchase_invoices (
	id VARCHAR NOT NULL, 
	invoice_number VARCHAR NOT NULL, 
	series VARCHAR, 
	vch_no VARCHAR, 
	narration TEXT, 
	itc_eligibility VARCHAR, 
	supplier_id VARCHAR NOT NULL, 
	place_of_supply VARCHAR, 
	subtotal FLOAT, 
	discount FLOAT, 
	tax_type VARCHAR, 
	tax_rate FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	round_off FLOAT, 
	gross_total FLOAT, 
	amount_in_words VARCHAR, 
	status VARCHAR, 
	notes TEXT, 
	terms_conditions TEXT, 
	invoice_date DATETIME, 
	created_at DATETIME, 
	expected_delivery DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(supplier_id) REFERENCES account_masters (id)
)

CREATE TABLE unit_conversions (
	id VARCHAR NOT NULL, 
	from_unit_id VARCHAR, 
	to_unit_id VARCHAR, 
	factor FLOAT NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(from_unit_id) REFERENCES unit_masters (id), 
	FOREIGN KEY(to_unit_id) REFERENCES unit_masters (id)
)

CREATE TABLE ledger_accounts (
	id VARCHAR NOT NULL, 
	account_code VARCHAR, 
	name VARCHAR NOT NULL, 
	account_type VARCHAR NOT NULL, 
	group_id VARCHAR, 
	master_id VARCHAR, 
	balance FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(group_id) REFERENCES account_groups (id), 
	FOREIGN KEY(master_id) REFERENCES account_masters (id)
)

CREATE TABLE stock_entries (
	id VARCHAR NOT NULL, 
	entry_number VARCHAR NOT NULL, 
	purpose VARCHAR NOT NULL, 
	from_warehouse_id VARCHAR, 
	to_warehouse_id VARCHAR, 
	total_amount FLOAT, 
	status VARCHAR, 
	remarks TEXT, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(from_warehouse_id) REFERENCES warehouses (id), 
	FOREIGN KEY(to_warehouse_id) REFERENCES warehouses (id)
)

CREATE TABLE projects (
	id VARCHAR NOT NULL, 
	project_name VARCHAR NOT NULL, 
	project_type VARCHAR, 
	customer_id VARCHAR, 
	status VARCHAR, 
	percent_complete FLOAT, 
	estimated_cost FLOAT, 
	estimated_revenue FLOAT, 
	actual_cost FLOAT, 
	actual_revenue FLOAT, 
	gross_profit FLOAT, 
	profit_margin_pct FLOAT, 
	notes TEXT, 
	created_at DATETIME, 
	expected_end_date DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id)
)

CREATE TABLE opportunities (
	id VARCHAR NOT NULL, 
	opportunity_name VARCHAR NOT NULL, 
	customer_id VARCHAR, 
	lead_id VARCHAR, 
	stage VARCHAR, 
	opportunity_amount FLOAT, 
	probability_pct FLOAT, 
	notes TEXT, 
	items JSON, 
	created_at DATETIME, 
	expected_closing DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id), 
	FOREIGN KEY(lead_id) REFERENCES leads (id)
)

CREATE TABLE jobs (
	id VARCHAR NOT NULL, 
	ticket_no VARCHAR, 
	job_type VARCHAR NOT NULL, 
	status VARCHAR, 
	priority VARCHAR, 
	description TEXT, 
	l1_triage_notes TEXT, 
	assigned_employee_id VARCHAR, 
	customer_id VARCHAR, 
	site_id VARCHAR, 
	scheduled_date DATETIME, 
	created_at DATETIME, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id), 
	FOREIGN KEY(site_id) REFERENCES sites (id)
)

CREATE TABLE assets (
	id VARCHAR NOT NULL, 
	asset_name VARCHAR NOT NULL, 
	item_id VARCHAR, 
	asset_category VARCHAR, 
	gross_purchase_amount FLOAT, 
	salvage_value FLOAT, 
	current_value FLOAT, 
	depreciation_method VARCHAR, 
	total_number_of_depreciations INTEGER, 
	frequency_of_depreciation INTEGER, 
	status VARCHAR, 
	custodian_id VARCHAR, 
	customer_id VARCHAR, 
	location VARCHAR, 
	purchase_date DATETIME, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(item_id) REFERENCES items (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id)
)

CREATE TABLE quotation_items (
	id VARCHAR NOT NULL, 
	quotation_id VARCHAR NOT NULL, 
	item_id VARCHAR, 
	sort_order INTEGER, 
	description TEXT NOT NULL, 
	scope_of_work TEXT, 
	unit VARCHAR, 
	quantity FLOAT, 
	unit_price FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	cess_amount FLOAT, 
	total FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(quotation_id) REFERENCES quotations (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE van_stock (
	id VARCHAR NOT NULL, 
	employee_id VARCHAR NOT NULL, 
	item_id VARCHAR NOT NULL, 
	quantity FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE purchase_order_items (
	id VARCHAR NOT NULL, 
	purchase_order_id VARCHAR NOT NULL, 
	item_id VARCHAR, 
	sort_order INTEGER, 
	description TEXT NOT NULL, 
	unit VARCHAR, 
	quantity FLOAT, 
	received_quantity FLOAT, 
	invoiced_quantity FLOAT, 
	unit_price FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	total FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE purchase_invoice_items (
	id VARCHAR NOT NULL, 
	purchase_invoice_id VARCHAR NOT NULL, 
	item_id VARCHAR, 
	sort_order INTEGER, 
	description TEXT NOT NULL, 
	unit VARCHAR, 
	quantity FLOAT, 
	received_quantity FLOAT, 
	invoiced_quantity FLOAT, 
	unit_price FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	total FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(purchase_invoice_id) REFERENCES purchase_invoices (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE journal_entry_lines (
	id VARCHAR NOT NULL, 
	journal_entry_id VARCHAR NOT NULL, 
	account_id VARCHAR NOT NULL, 
	debit FLOAT, 
	credit FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(journal_entry_id) REFERENCES journal_entries (id), 
	FOREIGN KEY(account_id) REFERENCES ledger_accounts (id)
)

CREATE TABLE payment_vouchers (
	id VARCHAR NOT NULL, 
	voucher_number VARCHAR NOT NULL, 
	voucher_type VARCHAR NOT NULL, 
	party_id VARCHAR NOT NULL, 
	bank_account_id VARCHAR NOT NULL, 
	amount FLOAT NOT NULL, 
	payment_mode VARCHAR, 
	cheque_no VARCHAR, 
	cheque_date DATETIME, 
	reference_no VARCHAR, 
	narration TEXT, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(party_id) REFERENCES account_masters (id), 
	FOREIGN KEY(bank_account_id) REFERENCES ledger_accounts (id)
)

CREATE TABLE stock_entry_details (
	id VARCHAR NOT NULL, 
	stock_entry_id VARCHAR NOT NULL, 
	item_id VARCHAR NOT NULL, 
	qty FLOAT, 
	basic_rate FLOAT, 
	amount FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(stock_entry_id) REFERENCES stock_entries (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE stock_ledger_entries (
	id VARCHAR NOT NULL, 
	item_id VARCHAR NOT NULL, 
	warehouse_id VARCHAR, 
	actual_qty FLOAT, 
	qty_after_transaction FLOAT, 
	incoming_rate FLOAT, 
	valuation_rate FLOAT, 
	stock_value FLOAT, 
	voucher_type VARCHAR, 
	voucher_no VARCHAR, 
	posting_date DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(item_id) REFERENCES items (id), 
	FOREIGN KEY(warehouse_id) REFERENCES warehouses (id)
)

CREATE TABLE tasks (
	id VARCHAR NOT NULL, 
	project_id VARCHAR NOT NULL, 
	subject VARCHAR NOT NULL, 
	status VARCHAR, 
	priority VARCHAR, 
	assigned_to_id VARCHAR, 
	expected_hours FLOAT, 
	actual_hours FLOAT, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(project_id) REFERENCES projects (id)
)

CREATE TABLE job_execution_logs (
	id VARCHAR NOT NULL, 
	job_id VARCHAR NOT NULL, 
	employee_id VARCHAR, 
	action VARCHAR NOT NULL, 
	timestamp_logged DATETIME, 
	gps_location VARCHAR, 
	notes TEXT, 
	synced_offline BOOLEAN, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id)
)

CREATE TABLE job_closing_details (
	id VARCHAR NOT NULL, 
	job_id VARCHAR NOT NULL, 
	satisfaction_rate INTEGER, 
	customer_notes TEXT, 
	signature_url VARCHAR, 
	closed_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id)
)

CREATE TABLE rma_repair_items (
	id VARCHAR NOT NULL, 
	job_id VARCHAR NOT NULL, 
	item_name VARCHAR NOT NULL, 
	serial_number VARCHAR, 
	fault_description TEXT, 
	status VARCHAR, 
	collected_at DATETIME, 
	returned_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id)
)

CREATE TABLE invoices (
	id VARCHAR NOT NULL, 
	invoice_number VARCHAR NOT NULL, 
	series VARCHAR, 
	vch_no VARCHAR, 
	narration TEXT, 
	invoice_type VARCHAR, 
	job_id VARCHAR, 
	customer_id VARCHAR NOT NULL, 
	place_of_supply VARCHAR, 
	subtotal FLOAT, 
	discount FLOAT, 
	tax_type VARCHAR, 
	tax_rate FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	cess_amount FLOAT, 
	gross_total FLOAT, 
	amount_in_words VARCHAR, 
	status VARCHAR, 
	notes TEXT, 
	terms_conditions TEXT, 
	invoice_date DATETIME, 
	created_at DATETIME, 
	due_date DATETIME, 
	paid_at DATETIME, 
	amount_paid FLOAT, 
	irn VARCHAR, 
	ack_no VARCHAR, 
	ack_date DATETIME, 
	signed_qr_code TEXT, 
	eway_bill_no VARCHAR, 
	eway_bill_date DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(job_id) REFERENCES jobs (id), 
	FOREIGN KEY(customer_id) REFERENCES account_masters (id)
)

CREATE TABLE asset_depreciation_schedules (
	id VARCHAR NOT NULL, 
	asset_id VARCHAR NOT NULL, 
	schedule_date DATETIME NOT NULL, 
	depreciation_amount FLOAT, 
	accumulated_depreciation_amount FLOAT, 
	journal_entry_id VARCHAR, 
	is_posted BOOLEAN, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(asset_id) REFERENCES assets (id), 
	FOREIGN KEY(journal_entry_id) REFERENCES journal_entries (id)
)

CREATE TABLE invoice_items (
	id VARCHAR NOT NULL, 
	invoice_id VARCHAR NOT NULL, 
	item_id VARCHAR, 
	sort_order INTEGER, 
	description TEXT NOT NULL, 
	scope_of_work TEXT, 
	unit VARCHAR, 
	quantity FLOAT, 
	unit_price FLOAT, 
	cgst_amount FLOAT, 
	sgst_amount FLOAT, 
	igst_amount FLOAT, 
	total FLOAT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(invoice_id) REFERENCES invoices (id), 
	FOREIGN KEY(item_id) REFERENCES items (id)
)

CREATE TABLE cheque_registry (
	id VARCHAR NOT NULL, 
	cheque_number VARCHAR, 
	bank_name VARCHAR, 
	amount FLOAT, 
	received_date DATETIME, 
	clearance_date DATETIME, 
	status VARCHAR, 
	customer_id VARCHAR, 
	invoice_id VARCHAR, 
	notes TEXT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(invoice_id) REFERENCES invoices (id)
)