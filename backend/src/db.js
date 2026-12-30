import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, '../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'house_of_tailors.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derived, storedKey);
}

// Complete Enterprise Relational Schema for House of Tailors
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    first_name TEXT NOT NULL,
    initials TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Staff',
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    emp_code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    salary REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    joined_date TEXT NOT NULL DEFAULT (date('now')),
    attendance_rate REAL NOT NULL DEFAULT 98
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    supplier_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    contact_person TEXT,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT,
    category TEXT DEFAULT 'Fabrics',
    balance_due REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    customer_code TEXT UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    address TEXT,
    gender TEXT CHECK (gender IN ('Men', 'Women', 'Other')) DEFAULT 'Men',
    dob TEXT,
    preferences TEXT,
    loyalty_points INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS measurements (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    profile_name TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('Men', 'Women')) NOT NULL,
    garment_type TEXT NOT NULL,
    unit TEXT CHECK (unit IN ('inches', 'cm')) NOT NULL DEFAULT 'inches',
    chest REAL,
    waist REAL,
    hip REAL,
    shoulder REAL,
    sleeve_length REAL,
    neck REAL,
    inseam REAL,
    outseam REAL,
    garment_length REAL,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    notes TEXT,
    measured_date TEXT NOT NULL DEFAULT (date('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS designs (
    id TEXT PRIMARY KEY,
    design_code TEXT UNIQUE,
    name TEXT NOT NULL,
    audience TEXT CHECK (audience IN ('For Him', 'For Her')) NOT NULL DEFAULT 'For Him',
    category TEXT NOT NULL,
    base_price REAL NOT NULL DEFAULT 0,
    default_fabric TEXT,
    available_colors TEXT,
    image_url TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS materials (
    id TEXT PRIMARY KEY,
    material_code TEXT UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'meters',
    quantity REAL NOT NULL DEFAULT 0,
    reorder_level REAL NOT NULL DEFAULT 10,
    unit_cost REAL NOT NULL DEFAULT 0,
    supplier_id TEXT REFERENCES suppliers(id),
    supplier_name TEXT,
    location TEXT DEFAULT 'Main Store - Rack A',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY,
    material_id TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    movement_type TEXT CHECK (movement_type IN ('IN', 'OUT', 'ADJUST')) NOT NULL,
    quantity REAL NOT NULL,
    reason TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_no TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    assigned_tailor_id TEXT REFERENCES employees(id),
    design_id TEXT REFERENCES designs(id),
    measurement_id TEXT REFERENCES measurements(id),
    garment_category TEXT,
    garment_type TEXT NOT NULL,
    fabric TEXT,
    color TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    order_date TEXT NOT NULL DEFAULT (date('now')),
    due_date TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Normal',
    status TEXT NOT NULL DEFAULT 'Pending',
    total_amount REAL NOT NULL DEFAULT 0,
    advance_paid REAL NOT NULL DEFAULT 0,
    notes TEXT,
    order_type TEXT DEFAULT 'Custom Tailoring',
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    order_source TEXT DEFAULT 'Walk-in',
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    service_charges REAL NOT NULL DEFAULT 0,
    material_charges REAL NOT NULL DEFAULT 0,
    payment_method TEXT DEFAULT 'Cash',
    payment_reference TEXT,
    attachments_json TEXT,
    production_instructions TEXT,
    delay_reason TEXT,
    workflow_stage TEXT DEFAULT 'Order Created',
    is_archived INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    archived_by TEXT,
    archive_reason TEXT,
    original_status TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    design_id TEXT REFERENCES designs(id),
    measurement_id TEXT REFERENCES measurements(id),
    garment_category TEXT DEFAULT 'For Him',
    garment_name TEXT NOT NULL,
    style TEXT,
    fabric TEXT,
    color TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0,
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS order_status_history (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    from_status TEXT,
    to_status TEXT NOT NULL,
    note TEXT,
    changed_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS production_tasks (
    id TEXT PRIMARY KEY,
    production_code TEXT UNIQUE NOT NULL,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    tailor_id TEXT REFERENCES employees(id),
    stage TEXT CHECK (stage IN ('Order Confirmation', 'Material Preparation', 'Fabric Cutting', 'Stitching', 'Finishing', 'Quality Inspection', 'Ready for Delivery')) NOT NULL DEFAULT 'Order Confirmation',
    progress_pct INTEGER NOT NULL DEFAULT 15,
    start_date TEXT NOT NULL DEFAULT (date('now')),
    expected_date TEXT,
    notes TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alterations (
    id TEXT PRIMARY KEY,
    alteration_no TEXT UNIQUE NOT NULL,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    assigned_tailor_id TEXT REFERENCES employees(id),
    garment TEXT NOT NULL,
    requirements TEXT NOT NULL,
    charge REAL NOT NULL DEFAULT 0,
    deadline TEXT,
    status TEXT NOT NULL DEFAULT 'Requested',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    delivery_no TEXT UNIQUE NOT NULL,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delivery_type TEXT NOT NULL DEFAULT 'Customer Pickup',
    address TEXT,
    delivery_person TEXT,
    scheduled_date TEXT,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    confirmed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoice_no TEXT UNIQUE NOT NULL,
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Unpaid',
    issued_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    receipt_no TEXT UNIQUE,
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
    customer_id TEXT REFERENCES customers(id),
    amount REAL NOT NULL,
    payment_type TEXT NOT NULL DEFAULT 'Advance',
    method TEXT NOT NULL DEFAULT 'Cash',
    notes TEXT,
    paid_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_discounts (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    discount_type TEXT NOT NULL DEFAULT 'Percentage',
    value REAL NOT NULL DEFAULT 0,
    max_discount_amount REAL DEFAULT 0,
    min_order_amount REAL DEFAULT 0,
    applies_to TEXT DEFAULT 'All',
    requires_approval INTEGER NOT NULL DEFAULT 0,
    cashier_limit_pct REAL DEFAULT 10,
    valid_from TEXT,
    valid_to TEXT,
    usage_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_taxes (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rate REAL NOT NULL DEFAULT 0,
    is_inclusive INTEGER NOT NULL DEFAULT 0,
    applies_to TEXT DEFAULT 'All',
    is_default INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_refunds (
    id TEXT PRIMARY KEY,
    refund_no TEXT UNIQUE NOT NULL,
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    customer_id TEXT REFERENCES customers(id),
    original_payment_id TEXT REFERENCES payments(id),
    refund_type TEXT NOT NULL DEFAULT 'Partial Refund',
    amount REAL NOT NULL DEFAULT 0,
    method TEXT NOT NULL DEFAULT 'Cash',
    reason TEXT NOT NULL,
    items_json TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'Pending Approval',
    requested_by TEXT DEFAULT 'Sinethyaa K.',
    approved_by TEXT,
    decision_note TEXT,
    decided_at TEXT,
    credit_note_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_credit_notes (
    id TEXT PRIMARY KEY,
    credit_note_no TEXT UNIQUE NOT NULL,
    invoice_id TEXT NOT NULL REFERENCES invoices(id),
    refund_id TEXT,
    customer_id TEXT REFERENCES customers(id),
    amount REAL NOT NULL DEFAULT 0,
    reason TEXT NOT NULL,
    items_json TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'Issued',
    issued_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_registers (
    id TEXT PRIMARY KEY,
    register_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS pos_register_shifts (
    id TEXT PRIMARY KEY,
    shift_no TEXT UNIQUE NOT NULL,
    register_id TEXT REFERENCES pos_registers(id),
    register_name TEXT NOT NULL,
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    opened_by TEXT NOT NULL,
    opened_at TEXT NOT NULL DEFAULT (datetime('now')),
    opening_float REAL NOT NULL DEFAULT 0,
    closed_by TEXT,
    closed_at TEXT,
    expected_cash REAL NOT NULL DEFAULT 0,
    actual_cash REAL,
    variance REAL,
    cash_sales REAL NOT NULL DEFAULT 0,
    card_sales REAL NOT NULL DEFAULT 0,
    bank_sales REAL NOT NULL DEFAULT 0,
    digital_sales REAL NOT NULL DEFAULT 0,
    cash_in_total REAL NOT NULL DEFAULT 0,
    cash_out_total REAL NOT NULL DEFAULT 0,
    cash_refunds REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Open',
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS pos_cash_movements (
    id TEXT PRIMARY KEY,
    shift_id TEXT NOT NULL REFERENCES pos_register_shifts(id) ON DELETE CASCADE,
    movement_type TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    reason TEXT NOT NULL,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_held_sales (
    id TEXT PRIMARY KEY,
    hold_no TEXT UNIQUE NOT NULL,
    customer_id TEXT,
    customer_name TEXT,
    cart_json TEXT NOT NULL,
    billing_json TEXT DEFAULT '{}',
    notes TEXT,
    held_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_receipts (
    id TEXT PRIMARY KEY,
    receipt_no TEXT UNIQUE NOT NULL,
    invoice_id TEXT,
    payment_id TEXT,
    customer_id TEXT,
    receipt_type TEXT NOT NULL DEFAULT 'Invoice',
    amount REAL NOT NULL DEFAULT 0,
    format TEXT DEFAULT 'Compact',
    reprint_count INTEGER NOT NULL DEFAULT 0,
    last_printed_at TEXT,
    sent_to TEXT,
    last_sent_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pos_activity_log (
    id TEXT PRIMARY KEY,
    invoice_id TEXT,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    action TEXT NOT NULL,
    details TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS financial_accounts (
    id TEXT PRIMARY KEY,
    account_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    account_type TEXT NOT NULL,
    bank_name TEXT,
    account_number_masked TEXT,
    currency TEXT NOT NULL DEFAULT 'LKR',
    opening_balance REAL NOT NULL DEFAULT 0,
    branch TEXT DEFAULT 'No. 195, High-Level Road, Nugegoda',
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    method_type TEXT NOT NULL,
    provider TEXT,
    linked_account_id TEXT REFERENCES financial_accounts(id),
    transaction_fee_pct REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'LKR',
    requires_approval INTEGER NOT NULL DEFAULT 0,
    requires_reference INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payment_allocations (
    id TEXT PRIMARY KEY,
    payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    amount REAL NOT NULL DEFAULT 0,
    notes TEXT,
    allocated_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS customer_advances (
    id TEXT PRIMARY KEY,
    advance_no TEXT UNIQUE NOT NULL,
    payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    original_amount REAL NOT NULL DEFAULT 0,
    allocated_amount REAL NOT NULL DEFAULT 0,
    refunded_amount REAL NOT NULL DEFAULT 0,
    available_amount REAL NOT NULL DEFAULT 0,
    method TEXT NOT NULL DEFAULT 'Cash',
    status TEXT NOT NULL DEFAULT 'Unallocated',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS supplier_payment_allocations (
    id TEXT PRIMARY KEY,
    payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id),
    purchase_order_id TEXT REFERENCES purchase_orders(id) ON DELETE SET NULL,
    supplier_invoice_no TEXT,
    grn_no TEXT,
    invoice_amount REAL NOT NULL DEFAULT 0,
    amount REAL NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reconciliation_sessions (
    id TEXT PRIMARY KEY,
    session_no TEXT UNIQUE NOT NULL,
    account_id TEXT REFERENCES financial_accounts(id),
    account_name TEXT NOT NULL,
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    opening_statement_balance REAL NOT NULL DEFAULT 0,
    closing_statement_balance REAL NOT NULL DEFAULT 0,
    book_balance REAL NOT NULL DEFAULT 0,
    difference REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Open',
    notes TEXT,
    created_by TEXT DEFAULT 'Sinethyaa K.',
    approved_by TEXT,
    approved_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reconciliation_items (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES reconciliation_sessions(id) ON DELETE CASCADE,
    statement_tx_id TEXT,
    tx_date TEXT NOT NULL,
    description TEXT NOT NULL,
    statement_amount REAL NOT NULL DEFAULT 0,
    internal_payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
    internal_amount REAL DEFAULT 0,
    difference REAL DEFAULT 0,
    matching_status TEXT NOT NULL DEFAULT 'Unmatched',
    adjustment_note TEXT,
    adjustment_ref TEXT,
    updated_by TEXT,
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS payment_approvals (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    decision TEXT NOT NULL,
    amount REAL DEFAULT 0,
    reason TEXT,
    requested_by TEXT,
    approved_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payment_audit_logs (
    id TEXT PRIMARY KEY,
    payment_id TEXT,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    action TEXT NOT NULL,
    details TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_categories (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    parent_category TEXT,
    associated_material_types TEXT,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_materials (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    material_id TEXT REFERENCES materials(id) ON DELETE SET NULL,
    supplier_product_code TEXT NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    subcategory TEXT,
    specifications TEXT,
    colour TEXT,
    unit TEXT NOT NULL DEFAULT 'meters',
    unit_price REAL NOT NULL DEFAULT 0,
    min_order_qty REAL NOT NULL DEFAULT 1,
    lead_time_days INTEGER NOT NULL DEFAULT 7,
    price_validity TEXT,
    availability TEXT NOT NULL DEFAULT 'Available',
    notes TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_price_history (
    id TEXT PRIMARY KEY,
    supplier_material_id TEXT NOT NULL REFERENCES supplier_materials(id) ON DELETE CASCADE,
    supplier_id TEXT NOT NULL,
    old_price REAL NOT NULL,
    new_price REAL NOT NULL,
    reason TEXT,
    changed_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_goods_receipts (
    id TEXT PRIMARY KEY,
    grn_no TEXT UNIQUE NOT NULL,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id),
    purchase_order_id TEXT REFERENCES purchase_orders(id) ON DELETE SET NULL,
    delivery_note_no TEXT,
    supplier_invoice_ref TEXT,
    received_date TEXT NOT NULL DEFAULT (date('now')),
    received_by TEXT DEFAULT 'Sinethyaa K.',
    location TEXT DEFAULT 'Main Store - Rack A',
    inspection_status TEXT NOT NULL DEFAULT 'Pending',
    status TEXT NOT NULL DEFAULT 'Draft',
    notes TEXT,
    confirmed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_goods_receipt_items (
    id TEXT PRIMARY KEY,
    grn_id TEXT NOT NULL REFERENCES supplier_goods_receipts(id) ON DELETE CASCADE,
    material_id TEXT REFERENCES materials(id) ON DELETE SET NULL,
    material_name TEXT NOT NULL,
    unit TEXT DEFAULT 'meters',
    ordered_qty REAL NOT NULL DEFAULT 0,
    delivered_qty REAL NOT NULL DEFAULT 0,
    accepted_qty REAL NOT NULL DEFAULT 0,
    rejected_qty REAL NOT NULL DEFAULT 0,
    unit_cost REAL NOT NULL DEFAULT 0,
    batch_no TEXT,
    condition TEXT DEFAULT 'Good',
    quality_result TEXT DEFAULT 'Passed',
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS supplier_invoices (
    id TEXT PRIMARY KEY,
    internal_inv_no TEXT UNIQUE NOT NULL,
    supplier_invoice_no TEXT NOT NULL,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id),
    purchase_order_id TEXT REFERENCES purchase_orders(id) ON DELETE SET NULL,
    grn_id TEXT REFERENCES supplier_goods_receipts(id) ON DELETE SET NULL,
    invoice_date TEXT NOT NULL DEFAULT (date('now')),
    due_date TEXT,
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    additional_charges REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Draft',
    payment_status TEXT NOT NULL DEFAULT 'Unpaid',
    variance_note TEXT,
    notes TEXT,
    approved_by TEXT,
    approved_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_returns (
    id TEXT PRIMARY KEY,
    return_no TEXT UNIQUE NOT NULL,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id),
    grn_id TEXT REFERENCES supplier_goods_receipts(id) ON DELETE SET NULL,
    material_id TEXT REFERENCES materials(id) ON DELETE SET NULL,
    material_name TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    unit TEXT DEFAULT 'meters',
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Requested',
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_evaluations (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    quality_score REAL NOT NULL,
    delivery_score REAL NOT NULL,
    pricing_score REAL NOT NULL,
    communication_score REAL NOT NULL,
    support_score REAL NOT NULL,
    overall_score REAL NOT NULL,
    notes TEXT,
    evaluated_by TEXT DEFAULT 'Sinethyaa K.',
    evaluated_date TEXT NOT NULL DEFAULT (date('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_documents (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL,
    doc_name TEXT NOT NULL,
    reference_no TEXT,
    expiry_date TEXT,
    status TEXT NOT NULL DEFAULT 'Verified',
    uploaded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_activity_logs (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employee_attendance (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    att_date TEXT NOT NULL,
    shift TEXT DEFAULT 'Day Shift',
    clock_in TEXT,
    clock_out TEXT,
    break_mins INTEGER NOT NULL DEFAULT 60,
    working_hours REAL NOT NULL DEFAULT 0,
    overtime_hours REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Present',
    is_manual INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(employee_id, att_date)
  );

  CREATE TABLE IF NOT EXISTS employee_attendance_audit (
    id TEXT PRIMARY KEY,
    attendance_id TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    field_changed TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    reason TEXT NOT NULL,
    changed_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employee_leave_requests (
    id TEXT PRIMARY KEY,
    leave_no TEXT UNIQUE NOT NULL,
    employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    leave_type TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    days_count REAL NOT NULL DEFAULT 1,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    decision_note TEXT,
    decided_by TEXT,
    decided_at TEXT,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employee_leave_balances (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    leave_type TEXT NOT NULL,
    entitlement REAL NOT NULL DEFAULT 0,
    used REAL NOT NULL DEFAULT 0,
    remaining REAL NOT NULL DEFAULT 0,
    UNIQUE(employee_id, year, leave_type)
  );

  CREATE TABLE IF NOT EXISTS payroll_rules (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rule_type TEXT NOT NULL,
    rate_pct REAL NOT NULL DEFAULT 0,
    fixed_amount REAL NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employee_payroll (
    id TEXT PRIMARY KEY,
    payroll_no TEXT UNIQUE NOT NULL,
    employee_id TEXT NOT NULL REFERENCES employees(id),
    salary_month TEXT NOT NULL,
    basic_salary REAL NOT NULL DEFAULT 0,
    allowances REAL NOT NULL DEFAULT 0,
    overtime_pay REAL NOT NULL DEFAULT 0,
    bonuses REAL NOT NULL DEFAULT 0,
    deductions REAL NOT NULL DEFAULT 0,
    deduction_breakdown_json TEXT DEFAULT '[]',
    net_salary REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Draft',
    payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
    paid_at TEXT,
    approved_by TEXT,
    approved_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(employee_id, salary_month)
  );

  CREATE TABLE IF NOT EXISTS employee_activity_logs (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expense_categories (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    subcategories_json TEXT NOT NULL DEFAULT '[]',
    monthly_budget REAL NOT NULL DEFAULT 0,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expense_attachments (
    id TEXT PRIMARY KEY,
    attachment_no TEXT UNIQUE NOT NULL,
    expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL DEFAULT 'Receipt',
    file_name TEXT NOT NULL,
    mime_type TEXT,
    file_size INTEGER DEFAULT 0,
    reference_no TEXT,
    verification_status TEXT NOT NULL DEFAULT 'Pending',
    verified_by TEXT,
    uploaded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expense_approvals (
    id TEXT PRIMARY KEY,
    expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    decision TEXT NOT NULL,
    comment TEXT,
    decided_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expense_payments (
    id TEXT PRIMARY KEY,
    expense_id TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
    payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    amount REAL NOT NULL DEFAULT 0,
    method TEXT NOT NULL,
    payment_date TEXT NOT NULL DEFAULT (date('now')),
    notes TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expense_activity_logs (
    id TEXT PRIMARY KEY,
    expense_id TEXT NOT NULL,
    action TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    reason TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS saved_reports (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    data_source TEXT NOT NULL,
    columns_json TEXT DEFAULT '[]',
    filters_json TEXT DEFAULT '{}',
    group_by TEXT,
    sort_by TEXT,
    aggregation TEXT DEFAULT 'sum',
    chart_type TEXT DEFAULT 'bar',
    owner TEXT DEFAULT 'Sinethyaa K.',
    last_generated_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_schedules (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL,
    report_name TEXT NOT NULL,
    frequency TEXT NOT NULL DEFAULT 'Monthly',
    format TEXT NOT NULL DEFAULT 'CSV',
    recipients TEXT,
    delivery_method TEXT NOT NULL DEFAULT 'In-App (Email Not Configured)',
    next_run_date TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_export_history (
    id TEXT PRIMARY KEY,
    export_no TEXT UNIQUE NOT NULL,
    report_id TEXT,
    report_name TEXT NOT NULL,
    file_format TEXT NOT NULL,
    date_range TEXT,
    row_count INTEGER DEFAULT 0,
    requested_by TEXT DEFAULT 'Sinethyaa K.',
    status TEXT NOT NULL DEFAULT 'Completed',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS report_favourites (
    user_key TEXT NOT NULL,
    report_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_key, report_id)
  );

  CREATE TABLE IF NOT EXISTS appointment_types (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    default_duration_mins INTEGER NOT NULL DEFAULT 30,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS employee_availability (
    id TEXT PRIMARY KEY,
    employee_id TEXT UNIQUE NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    working_days TEXT NOT NULL DEFAULT 'Mon,Tue,Wed,Thu,Fri,Sat',
    start_time TEXT NOT NULL DEFAULT '09:00',
    end_time TEXT NOT NULL DEFAULT '18:00',
    break_start TEXT DEFAULT '13:00',
    break_end TEXT DEFAULT '14:00',
    is_accepting_appointments INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointment_reminders (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    method TEXT NOT NULL DEFAULT 'SMS',
    remind_offset TEXT NOT NULL DEFAULT '24 Hours Before',
    scheduled_for TEXT,
    contact TEXT,
    status TEXT NOT NULL DEFAULT 'Pending',
    provider_note TEXT DEFAULT 'Gateway not configured — stays Pending until delivered',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointment_status_history (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    from_status TEXT,
    to_status TEXT NOT NULL,
    old_datetime TEXT,
    new_datetime TEXT,
    note TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rbac_roles (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    permissions_json TEXT NOT NULL DEFAULT '{}',
    is_system INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS system_backups (
    id TEXT PRIMARY KEY,
    backup_no TEXT UNIQUE NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    checksum_sha256 TEXT NOT NULL,
    integrity_status TEXT NOT NULL DEFAULT 'Verified',
    backup_type TEXT NOT NULL DEFAULT 'Manual',
    status TEXT NOT NULL DEFAULT 'Completed',
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notification_configs (
    id TEXT PRIMARY KEY,
    event_key TEXT UNIQUE NOT NULL,
    event_label TEXT NOT NULL,
    in_app_enabled INTEGER NOT NULL DEFAULT 1,
    email_enabled INTEGER NOT NULL DEFAULT 0,
    sms_enabled INTEGER NOT NULL DEFAULT 0,
    whatsapp_enabled INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_campaigns (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    campaign_type TEXT NOT NULL DEFAULT 'Percentage Discount',
    discount_value REAL NOT NULL DEFAULT 0,
    min_purchase REAL NOT NULL DEFAULT 0,
    max_discount REAL DEFAULT 0,
    target_audience TEXT DEFAULT 'All Customers',
    applicable_products TEXT DEFAULT 'All Products',
    eligible_branches TEXT DEFAULT 'All Branches',
    max_redemptions INTEGER DEFAULT 0,
    redemption_count INTEGER NOT NULL DEFAULT 0,
    total_discount_given REAL NOT NULL DEFAULT 0,
    campaign_sales REAL NOT NULL DEFAULT 0,
    is_stackable INTEGER NOT NULL DEFAULT 0,
    coupon_required INTEGER NOT NULL DEFAULT 0,
    requires_approval INTEGER NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Draft',
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_redemptions (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    invoice_id TEXT,
    customer_id TEXT,
    discount_amount REAL NOT NULL DEFAULT 0,
    order_amount REAL NOT NULL DEFAULT 0,
    redeemed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_tiers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    min_lifetime_spend REAL NOT NULL DEFAULT 0,
    discount_pct REAL NOT NULL DEFAULT 0,
    points_multiplier REAL NOT NULL DEFAULT 1,
    benefits TEXT,
    validity_months INTEGER DEFAULT 12,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS loyalty_memberships (
    id TEXT PRIMARY KEY,
    member_no TEXT UNIQUE NOT NULL,
    customer_id TEXT UNIQUE NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    tier_id TEXT REFERENCES loyalty_tiers(id),
    points_balance INTEGER NOT NULL DEFAULT 0,
    lifetime_earned INTEGER NOT NULL DEFAULT 0,
    lifetime_redeemed INTEGER NOT NULL DEFAULT 0,
    expiry_date TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    joined_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_points_ledger (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    tx_type TEXT NOT NULL,
    points INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    invoice_id TEXT,
    reason TEXT NOT NULL,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_rewards (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    reward_type TEXT NOT NULL DEFAULT 'Fixed Discount Voucher',
    points_required INTEGER NOT NULL DEFAULT 100,
    value_lkr REAL NOT NULL DEFAULT 0,
    description TEXT,
    redemption_limit INTEGER DEFAULT 0,
    redeemed_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    ticket_no TEXT UNIQUE NOT NULL,
    customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
    customer_name TEXT,
    contact_number TEXT,
    email TEXT,
    category TEXT NOT NULL DEFAULT 'General Enquiry',
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium',
    order_id TEXT,
    invoice_id TEXT,
    assigned_staff TEXT DEFAULT 'Sinethyaa K.',
    department TEXT DEFAULT 'Customer Service',
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'New',
    resolution_note TEXT,
    satisfaction_score INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS support_messages (
    id TEXT PRIMARY KEY,
    ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_name TEXT NOT NULL,
    sender_type TEXT NOT NULL DEFAULT 'Staff',
    is_internal INTEGER NOT NULL DEFAULT 0,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS support_knowledge_articles (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Published',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== ADVANCED PROMOTIONS TABLES ====================
  CREATE TABLE IF NOT EXISTS promotion_coupons (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    campaign_id TEXT REFERENCES promotion_campaigns(id) ON DELETE SET NULL,
    discount_type TEXT NOT NULL DEFAULT 'Percentage',
    discount_value REAL NOT NULL DEFAULT 0,
    min_purchase REAL NOT NULL DEFAULT 0,
    max_discount REAL DEFAULT 0,
    usage_limit INTEGER DEFAULT 0,
    used_count INTEGER NOT NULL DEFAULT 0,
    per_customer_limit INTEGER DEFAULT 1,
    expires_at TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_rules (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rule_type TEXT NOT NULL DEFAULT 'Cart Threshold',
    condition_text TEXT NOT NULL,
    discount_type TEXT NOT NULL DEFAULT 'Percentage',
    discount_value REAL NOT NULL DEFAULT 0,
    min_purchase REAL NOT NULL DEFAULT 0,
    max_discount REAL DEFAULT 0,
    priority INTEGER NOT NULL DEFAULT 10,
    is_stackable INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_audiences (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    criteria_summary TEXT,
    min_orders INTEGER DEFAULT 0,
    min_spend REAL DEFAULT 0,
    target_tier TEXT DEFAULT 'Any',
    inactive_days INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_approvals (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    requested_by TEXT NOT NULL,
    approver TEXT,
    decision TEXT NOT NULL DEFAULT 'Pending',
    comments TEXT,
    decided_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS promotion_experiments (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    campaign_a_id TEXT REFERENCES promotion_campaigns(id) ON DELETE SET NULL,
    campaign_b_id TEXT REFERENCES promotion_campaigns(id) ON DELETE SET NULL,
    metric TEXT NOT NULL DEFAULT 'Conversion Rate',
    split_pct INTEGER NOT NULL DEFAULT 50,
    variant_a_views INTEGER NOT NULL DEFAULT 0,
    variant_a_conversions INTEGER NOT NULL DEFAULT 0,
    variant_b_views INTEGER NOT NULL DEFAULT 0,
    variant_b_conversions INTEGER NOT NULL DEFAULT 0,
    winner TEXT DEFAULT 'Running',
    status TEXT NOT NULL DEFAULT 'Running',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== ADVANCED LOYALTY TABLES ====================
  CREATE TABLE IF NOT EXISTS loyalty_earn_rules (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rule_type TEXT NOT NULL DEFAULT 'Spend Ratio',
    points_per_unit REAL NOT NULL DEFAULT 1,
    spend_unit_lkr REAL NOT NULL DEFAULT 100,
    tier_scope TEXT DEFAULT 'All Tiers',
    garment_category TEXT DEFAULT 'All Products',
    multiplier REAL NOT NULL DEFAULT 1.0,
    min_order_lkr REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_redeem_rules (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    redemption_type TEXT NOT NULL DEFAULT 'Invoice Discount',
    points_value_lkr REAL NOT NULL DEFAULT 5,
    min_points INTEGER NOT NULL DEFAULT 100,
    max_points_per_invoice INTEGER NOT NULL DEFAULT 1000,
    max_pct_of_invoice REAL NOT NULL DEFAULT 20,
    prevent_expired INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_campaigns (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    campaign_kind TEXT NOT NULL DEFAULT 'Bonus Points',
    multiplier REAL NOT NULL DEFAULT 2.0,
    bonus_points INTEGER NOT NULL DEFAULT 0,
    target_audience TEXT DEFAULT 'All Members',
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Active',
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_redemptions (
    id TEXT PRIMARY KEY,
    redemption_no TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    reward_id TEXT REFERENCES loyalty_rewards(id) ON DELETE SET NULL,
    invoice_id TEXT,
    points_spent INTEGER NOT NULL,
    value_lkr REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Completed',
    processed_by TEXT,
    redeemed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loyalty_expiry_records (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    points INTEGER NOT NULL,
    expiry_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Upcoming',
    notified_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== MEMBERSHIP MANAGEMENT TABLES ====================
  CREATE TABLE IF NOT EXISTS membership_tiers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rank_order INTEGER NOT NULL DEFAULT 1,
    min_qualifying_spend REAL NOT NULL DEFAULT 0,
    discount_pct REAL NOT NULL DEFAULT 0,
    points_multiplier REAL NOT NULL DEFAULT 1.0,
    free_alterations_per_year INTEGER NOT NULL DEFAULT 0,
    priority_appointments INTEGER NOT NULL DEFAULT 0,
    doorstep_delivery_perk TEXT DEFAULT 'Standard Fee',
    card_theme TEXT DEFAULT 'silver',
    benefits_summary TEXT,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS membership_plans (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tier_id TEXT REFERENCES membership_tiers(id),
    billing_cycle TEXT NOT NULL DEFAULT 'Annual',
    fee_lkr REAL NOT NULL DEFAULT 0,
    validity_months INTEGER NOT NULL DEFAULT 12,
    auto_renew INTEGER NOT NULL DEFAULT 0,
    min_qualifying_spend REAL NOT NULL DEFAULT 0,
    eligible_groups TEXT DEFAULT 'All Customers',
    discount_pct REAL NOT NULL DEFAULT 0,
    priority_appointments INTEGER NOT NULL DEFAULT 0,
    free_alterations INTEGER NOT NULL DEFAULT 0,
    exclusive_collections INTEGER NOT NULL DEFAULT 0,
    doorstep_delivery_benefit TEXT DEFAULT 'Standard',
    reward_multiplier REAL NOT NULL DEFAULT 1.0,
    eligible_branches TEXT DEFAULT 'All Branches',
    upgrade_rules TEXT DEFAULT 'Upgrade anytime with pro-rata credit',
    cancellation_policy TEXT DEFAULT '30-day notice; non-refundable after 14 days',
    requires_approval INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_accounts (
    id TEXT PRIMARY KEY,
    member_no TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    plan_id TEXT REFERENCES membership_plans(id),
    tier_id TEXT REFERENCES membership_tiers(id),
    branch_name TEXT DEFAULT 'Colombo 07 - Flagship',
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    auto_renew INTEGER NOT NULL DEFAULT 0,
    alterations_used INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    notes TEXT,
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_benefits (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Discount',
    tier_scope TEXT DEFAULT 'All Tiers',
    value_label TEXT,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS membership_cards (
    id TEXT PRIMARY KEY,
    card_no TEXT UNIQUE NOT NULL,
    member_id TEXT NOT NULL REFERENCES membership_accounts(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL,
    tier_name TEXT NOT NULL,
    holder_name TEXT NOT NULL,
    issued_date TEXT NOT NULL,
    valid_until TEXT NOT NULL,
    card_theme TEXT DEFAULT 'gold',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS membership_applications (
    id TEXT PRIMARY KEY,
    app_no TEXT UNIQUE NOT NULL,
    customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
    applicant_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    plan_id TEXT REFERENCES membership_plans(id),
    status TEXT NOT NULL DEFAULT 'Pending',
    reviewed_by TEXT,
    review_note TEXT,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
    decided_at TEXT
  );

  CREATE TABLE IF NOT EXISTS membership_renewals (
    id TEXT PRIMARY KEY,
    renewal_no TEXT UNIQUE NOT NULL,
    member_id TEXT NOT NULL REFERENCES membership_accounts(id) ON DELETE CASCADE,
    old_end_date TEXT NOT NULL,
    new_end_date TEXT NOT NULL,
    fee_lkr REAL NOT NULL DEFAULT 0,
    payment_method TEXT DEFAULT 'Cash',
    processed_by TEXT,
    renewed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_payments (
    id TEXT PRIMARY KEY,
    receipt_no TEXT UNIQUE NOT NULL,
    member_id TEXT NOT NULL REFERENCES membership_accounts(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL,
    payment_type TEXT NOT NULL DEFAULT 'Registration Fee',
    amount REAL NOT NULL DEFAULT 0,
    method TEXT NOT NULL DEFAULT 'Cash',
    reference_no TEXT,
    recorded_by TEXT,
    paid_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_history (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL REFERENCES membership_accounts(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    reason TEXT,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== MEMBERSHIP CARDS SUITE TABLES ====================
  CREATE TABLE IF NOT EXISTS membership_card_types (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'Physical',
    material TEXT DEFAULT 'PVC Matte',
    replacement_fee_lkr REAL NOT NULL DEFAULT 1000,
    default_theme TEXT DEFAULT 'gold',
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_card_templates (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    card_type_id TEXT REFERENCES membership_card_types(id) ON DELETE SET NULL,
    tier_id TEXT REFERENCES membership_tiers(id) ON DELETE SET NULL,
    theme TEXT DEFAULT 'gold',
    bg_primary TEXT DEFAULT '#171717',
    bg_secondary TEXT DEFAULT '#3A2E17',
    accent_color TEXT DEFAULT '#C49A3A',
    text_color TEXT DEFAULT '#FFFFFF',
    font_family TEXT DEFAULT 'Montserrat, sans-serif',
    font_size_scale REAL DEFAULT 1.0,
    orientation TEXT DEFAULT 'landscape',
    width_mm REAL DEFAULT 85.6,
    height_mm REAL DEFAULT 53.98,
    show_photo INTEGER NOT NULL DEFAULT 0,
    show_qr INTEGER NOT NULL DEFAULT 1,
    show_barcode INTEGER NOT NULL DEFAULT 1,
    show_expiry INTEGER NOT NULL DEFAULT 1,
    show_benefits INTEGER NOT NULL DEFAULT 1,
    logo_data_url TEXT,
    bg_image_url TEXT,
    front_tagline TEXT DEFAULT 'ESTABLISHED SINCE 1977',
    back_terms TEXT DEFAULT 'This card remains the property of House of Tailors (Pvt) Ltd, Sri Lanka. Non-transferable. Present at showroom or verify online via secure token.',
    number_format TEXT DEFAULT 'HOT-MB-XXXXXX',
    status TEXT NOT NULL DEFAULT 'Published',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_card_versions (
    id TEXT PRIMARY KEY,
    card_id TEXT NOT NULL REFERENCES membership_cards(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    old_status TEXT,
    new_status TEXT,
    old_token_prefix TEXT,
    new_token_prefix TEXT,
    reason TEXT,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_card_settings (
    id TEXT PRIMARY KEY,
    number_prefix TEXT DEFAULT 'CRD-',
    member_format TEXT DEFAULT 'HOT-MB-XXXXXX',
    qr_expiry_days INTEGER DEFAULT 365,
    barcode_format TEXT DEFAULT 'CODE128',
    default_width_mm REAL DEFAULT 85.6,
    default_height_mm REAL DEFAULT 53.98,
    default_orientation TEXT DEFAULT 'landscape',
    default_terms TEXT DEFAULT 'Valid at all House of Tailors Sri Lanka showrooms. Non-transferable. Report lost or stolen cards immediately.',
    allow_photo INTEGER DEFAULT 1,
    require_approval_for_issue INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_card_template_versions (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL REFERENCES membership_card_templates(id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL,
    snapshot_json TEXT,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_card_print_jobs (
    id TEXT PRIMARY KEY,
    card_id TEXT NOT NULL REFERENCES membership_cards(id) ON DELETE CASCADE,
    job_no TEXT UNIQUE NOT NULL,
    format TEXT DEFAULT 'CR80 Front & Back',
    status TEXT DEFAULT 'Completed',
    printed_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== COMPLETE POS PAYMENT MANAGEMENT (LINKED TO CENTRAL payments) ====================
  CREATE TABLE IF NOT EXISTS credit_accounts (
    id TEXT PRIMARY KEY,
    account_no TEXT UNIQUE NOT NULL,
    customer_id TEXT UNIQUE NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    credit_limit REAL NOT NULL DEFAULT 0,
    outstanding_balance REAL NOT NULL DEFAULT 0,
    credit_period_days INTEGER NOT NULL DEFAULT 30,
    status TEXT NOT NULL DEFAULT 'Active',
    approved_by TEXT DEFAULT 'Sinethyaa K.',
    approved_at TEXT DEFAULT (datetime('now')),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_applications (
    id TEXT PRIMARY KEY,
    app_no TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    requested_limit REAL NOT NULL DEFAULT 0,
    credit_period_days INTEGER NOT NULL DEFAULT 30,
    justification TEXT,
    risk_score TEXT DEFAULT 'Standard',
    status TEXT NOT NULL DEFAULT 'Pending',
    reviewed_by TEXT,
    review_note TEXT,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
    decided_at TEXT
  );

  CREATE TABLE IF NOT EXISTS credit_limits_history (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
    old_limit REAL NOT NULL,
    new_limit REAL NOT NULL,
    reason TEXT,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_sales (
    id TEXT PRIMARY KEY,
    credit_sale_no TEXT UNIQUE NOT NULL,
    account_id TEXT NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
    order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
    principal_amount REAL NOT NULL,
    down_payment REAL NOT NULL DEFAULT 0,
    settled_amount REAL NOT NULL DEFAULT 0,
    balance_due REAL NOT NULL,
    due_date TEXT NOT NULL,
    arrangement_type TEXT NOT NULL DEFAULT 'Credit',
    status TEXT NOT NULL DEFAULT 'Open',
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_settlements (
    id TEXT PRIMARY KEY,
    settlement_no TEXT UNIQUE NOT NULL,
    account_id TEXT NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
    credit_sale_id TEXT REFERENCES credit_sales(id) ON DELETE SET NULL,
    payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
    amount REAL NOT NULL,
    method TEXT NOT NULL DEFAULT 'Cash',
    reference_no TEXT,
    recorded_by TEXT,
    settled_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_installments (
    id TEXT PRIMARY KEY,
    credit_sale_id TEXT NOT NULL REFERENCES credit_sales(id) ON DELETE CASCADE,
    installment_no INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    scheduled_amount REAL NOT NULL,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Pending',
    paid_at TEXT
  );

  CREATE TABLE IF NOT EXISTS credit_collections (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
    contact_method TEXT NOT NULL DEFAULT 'Phone Call',
    promised_date TEXT,
    promised_amount REAL DEFAULT 0,
    notes TEXT NOT NULL,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_adjustments (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
    adjustment_type TEXT NOT NULL DEFAULT 'Adjustment',
    amount REAL NOT NULL,
    reason TEXT NOT NULL,
    approved_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS credit_settings (
    id TEXT PRIMARY KEY,
    default_credit_limit REAL DEFAULT 50000,
    default_period_days INTEGER DEFAULT 30,
    max_installments INTEGER DEFAULT 6,
    late_fee_pct REAL DEFAULT 0,
    require_approval_above REAL DEFAULT 50000,
    auto_suspend_overdue_days INTEGER DEFAULT 60,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS gift_vouchers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    issued_to_customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
    original_value REAL NOT NULL,
    remaining_balance REAL NOT NULL,
    expires_at TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS payment_gateway_configs (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    provider_name TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'Online Payment',
    mode TEXT NOT NULL DEFAULT 'Sandbox',
    fee_pct REAL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Configured',
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS payment_bank_configs (
    id TEXT PRIMARY KEY,
    bank_name TEXT NOT NULL,
    branch TEXT,
    account_name TEXT NOT NULL,
    account_no TEXT NOT NULL,
    currency TEXT DEFAULT 'LKR',
    is_default INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS payment_fee_rules (
    id TEXT PRIMARY KEY,
    method_name TEXT NOT NULL,
    fee_type TEXT NOT NULL DEFAULT 'Percentage',
    fee_value REAL NOT NULL DEFAULT 0,
    paid_by TEXT NOT NULL DEFAULT 'Business',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS payment_approval_rules (
    id TEXT PRIMARY KEY,
    rule_name TEXT NOT NULL,
    applies_to TEXT NOT NULL,
    threshold_lkr REAL NOT NULL DEFAULT 0,
    approver_role TEXT NOT NULL DEFAULT 'Manager',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS payment_numbering_configs (
    id TEXT PRIMARY KEY,
    receipt_prefix TEXT DEFAULT 'RCP-2026-',
    advance_prefix TEXT DEFAULT 'ADV-2026-',
    credit_prefix TEXT DEFAULT 'CRD-SL-',
    settlement_prefix TEXT DEFAULT 'STL-',
    refund_prefix TEXT DEFAULT 'REF-2026-',
    voucher_prefix TEXT DEFAULT 'GV-HOT-',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== ADVANCED WMS, PO, GRN & INTER-WAREHOUSE TRANSFERS ====================
  CREATE TABLE IF NOT EXISTS warehouses (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    branch_name TEXT DEFAULT 'Nugegoda Main',
    address TEXT,
    manager_name TEXT DEFAULT 'Sinethyaa K.',
    capacity_units REAL DEFAULT 10000,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS warehouse_zones (
    id TEXT PRIMARY KEY,
    warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    zone_type TEXT DEFAULT 'Fabrics',
    capacity_units REAL DEFAULT 2500,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS warehouse_locations (
    id TEXT PRIMARY KEY,
    warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    zone_id TEXT REFERENCES warehouse_zones(id) ON DELETE SET NULL,
    location_code TEXT UNIQUE NOT NULL,
    rack TEXT,
    shelf TEXT,
    bin TEXT,
    capacity_units REAL DEFAULT 200,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS warehouse_stock (
    id TEXT PRIMARY KEY,
    warehouse_id TEXT NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    material_id TEXT NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    location_code TEXT,
    physical_qty REAL NOT NULL DEFAULT 0,
    reserved_qty REAL NOT NULL DEFAULT 0,
    quarantined_qty REAL NOT NULL DEFAULT 0,
    damaged_qty REAL NOT NULL DEFAULT 0,
    in_transit_qty REAL NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(warehouse_id, material_id)
  );

  CREATE TABLE IF NOT EXISTS purchase_requisitions (
    id TEXT PRIMARY KEY,
    req_no TEXT UNIQUE NOT NULL,
    warehouse_id TEXT REFERENCES warehouses(id),
    requested_by TEXT DEFAULT 'Kamal Perera',
    material_id TEXT REFERENCES materials(id),
    material_name TEXT NOT NULL,
    quantity REAL NOT NULL,
    unit TEXT DEFAULT 'meters',
    estimated_cost REAL DEFAULT 0,
    needed_by TEXT,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplier_quotations (
    id TEXT PRIMARY KEY,
    quote_no TEXT UNIQUE NOT NULL,
    supplier_id TEXT REFERENCES suppliers(id),
    supplier_name TEXT NOT NULL,
    material_id TEXT REFERENCES materials(id),
    material_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    lead_time_days INTEGER DEFAULT 7,
    valid_until TEXT,
    status TEXT NOT NULL DEFAULT 'Submitted',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wms_purchase_orders (
    id TEXT PRIMARY KEY,
    po_no TEXT UNIQUE NOT NULL,
    supplier_id TEXT REFERENCES suppliers(id),
    supplier_name TEXT NOT NULL,
    warehouse_id TEXT REFERENCES warehouses(id),
    warehouse_name TEXT,
    order_date TEXT NOT NULL,
    expected_delivery TEXT,
    payment_terms TEXT DEFAULT 'Net 30',
    currency TEXT DEFAULT 'LKR',
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    transport_charge REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Draft',
    approved_by TEXT,
    notes TEXT,
    created_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wms_purchase_order_items (
    id TEXT PRIMARY KEY,
    po_id TEXT NOT NULL REFERENCES wms_purchase_orders(id) ON DELETE CASCADE,
    material_id TEXT REFERENCES materials(id),
    material_code TEXT,
    material_name TEXT NOT NULL,
    unit TEXT DEFAULT 'meters',
    ordered_qty REAL NOT NULL,
    received_qty REAL NOT NULL DEFAULT 0,
    unit_price REAL NOT NULL,
    line_total REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goods_received_notes (
    id TEXT PRIMARY KEY,
    grn_no TEXT UNIQUE NOT NULL,
    po_id TEXT REFERENCES wms_purchase_orders(id),
    po_no TEXT,
    supplier_name TEXT,
    warehouse_id TEXT REFERENCES warehouses(id),
    received_date TEXT NOT NULL,
    delivery_note_ref TEXT,
    qc_status TEXT NOT NULL DEFAULT 'Passed',
    status TEXT NOT NULL DEFAULT 'Posted',
    notes TEXT,
    received_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS goods_received_items (
    id TEXT PRIMARY KEY,
    grn_id TEXT NOT NULL REFERENCES goods_received_notes(id) ON DELETE CASCADE,
    po_item_id TEXT,
    material_id TEXT REFERENCES materials(id),
    material_name TEXT NOT NULL,
    ordered_qty REAL DEFAULT 0,
    received_qty REAL NOT NULL,
    accepted_qty REAL NOT NULL,
    rejected_qty REAL NOT NULL DEFAULT 0,
    quarantined_qty REAL NOT NULL DEFAULT 0,
    batch_no TEXT,
    unit_cost REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS stock_transfers (
    id TEXT PRIMARY KEY,
    transfer_no TEXT UNIQUE NOT NULL,
    source_warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
    dest_warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
    source_name TEXT,
    dest_name TEXT,
    requested_by TEXT DEFAULT 'Sinethyaa K.',
    approved_by TEXT,
    transport_ref TEXT,
    status TEXT NOT NULL DEFAULT 'Requested',
    notes TEXT,
    dispatched_at TEXT,
    received_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stock_transfer_items (
    id TEXT PRIMARY KEY,
    transfer_id TEXT NOT NULL REFERENCES stock_transfers(id) ON DELETE CASCADE,
    material_id TEXT NOT NULL REFERENCES materials(id),
    material_name TEXT NOT NULL,
    unit TEXT DEFAULT 'meters',
    requested_qty REAL NOT NULL,
    dispatched_qty REAL NOT NULL DEFAULT 0,
    received_qty REAL NOT NULL DEFAULT 0,
    damaged_qty REAL NOT NULL DEFAULT 0,
    discrepancy_note TEXT
  );

  CREATE TABLE IF NOT EXISTS stock_reservations (
    id TEXT PRIMARY KEY,
    reservation_no TEXT UNIQUE NOT NULL,
    material_id TEXT NOT NULL REFERENCES materials(id),
    warehouse_id TEXT REFERENCES warehouses(id),
    order_no TEXT,
    reserved_qty REAL NOT NULL,
    consumed_qty REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active',
    reserved_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS material_consumption (
    id TEXT PRIMARY KEY,
    order_no TEXT,
    material_id TEXT NOT NULL REFERENCES materials(id),
    estimated_qty REAL DEFAULT 0,
    actual_qty REAL NOT NULL,
    returned_qty REAL DEFAULT 0,
    variance_qty REAL DEFAULT 0,
    recorded_by TEXT DEFAULT 'Kamal Perera',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stock_batches (
    id TEXT PRIMARY KEY,
    batch_no TEXT UNIQUE NOT NULL,
    material_id TEXT NOT NULL REFERENCES materials(id),
    warehouse_id TEXT REFERENCES warehouses(id),
    shade_lot TEXT,
    initial_qty REAL NOT NULL,
    remaining_qty REAL NOT NULL,
    unit TEXT DEFAULT 'meters',
    received_date TEXT,
    expiry_date TEXT,
    quality_grade TEXT DEFAULT 'Grade A',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS stock_counts (
    id TEXT PRIMARY KEY,
    count_no TEXT UNIQUE NOT NULL,
    warehouse_id TEXT REFERENCES warehouses(id),
    count_type TEXT DEFAULT 'Physical Count',
    status TEXT NOT NULL DEFAULT 'Draft',
    counted_by TEXT DEFAULT 'Sinethyaa K.',
    approved_by TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stock_count_items (
    id TEXT PRIMARY KEY,
    count_id TEXT NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,
    material_id TEXT NOT NULL REFERENCES materials(id),
    material_name TEXT NOT NULL,
    system_qty REAL NOT NULL,
    counted_qty REAL NOT NULL,
    variance_qty REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS supplier_returns (
    id TEXT PRIMARY KEY,
    return_no TEXT UNIQUE NOT NULL,
    grn_no TEXT,
    supplier_name TEXT NOT NULL,
    material_id TEXT REFERENCES materials(id),
    material_name TEXT NOT NULL,
    qty REAL NOT NULL,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wms_settings (
    id TEXT PRIMARY KEY,
    po_prefix TEXT DEFAULT 'PO-2026-',
    grn_prefix TEXT DEFAULT 'GRN-2026-',
    transfer_prefix TEXT DEFAULT 'TRF-2026-',
    count_prefix TEXT DEFAULT 'STK-',
    costing_method TEXT DEFAULT 'Weighted Average',
    po_approval_threshold REAL DEFAULT 50000,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== ENTERPRISE MEMBERSHIP ADD-ONS ====================
  CREATE TABLE IF NOT EXISTS membership_group_accounts (
    id TEXT PRIMARY KEY,
    group_code TEXT UNIQUE NOT NULL,
    group_type TEXT NOT NULL DEFAULT 'Family',
    group_name TEXT NOT NULL,
    primary_member_id TEXT REFERENCES membership_accounts(id) ON DELETE SET NULL,
    max_members INTEGER DEFAULT 5,
    linked_count INTEGER DEFAULT 1,
    company_reg_no TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_referrals (
    id TEXT PRIMARY KEY,
    ref_code TEXT UNIQUE NOT NULL,
    referrer_customer_id TEXT REFERENCES customers(id),
    referrer_name TEXT NOT NULL,
    referred_name TEXT NOT NULL,
    referred_phone TEXT,
    reward_points INTEGER DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS membership_settings (
    id TEXT PRIMARY KEY,
    grace_period_days INTEGER DEFAULT 14,
    reminder_days_before INTEGER DEFAULT 30,
    auto_expire_enabled INTEGER DEFAULT 1,
    cross_branch_enabled INTEGER DEFAULT 1,
    allow_family_accounts INTEGER DEFAULT 1,
    allow_corporate_accounts INTEGER DEFAULT 1,
    referral_bonus_points INTEGER DEFAULT 100,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== CENTRAL TAILORING CATEGORY & SERVICE CATALOGUE ====================
  CREATE TABLE IF NOT EXISTS tailoring_categories (
    id TEXT PRIMARY KEY,
    category_no TEXT UNIQUE NOT NULL,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    customer_group TEXT DEFAULT 'Adults',
    garment_group TEXT DEFAULT 'Bespoke',
    gender TEXT DEFAULT 'Men',
    default_pricing_method TEXT DEFAULT 'Tiered Fixed',
    default_delivery_days INTEGER DEFAULT 10,
    measurement_template TEXT,
    branch_scope TEXT DEFAULT 'All Branches',
    manager_name TEXT DEFAULT 'Kamal Perera',
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tailoring_types (
    id TEXT PRIMARY KEY,
    type_no TEXT UNIQUE NOT NULL,
    category_id TEXT NOT NULL REFERENCES tailoring_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    starting_price REAL NOT NULL DEFAULT 0,
    standard_price REAL NOT NULL DEFAULT 0,
    premium_price REAL NOT NULL DEFAULT 0,
    express_surcharge REAL NOT NULL DEFAULT 3000,
    fabric_requirement TEXT DEFAULT '2.5 m',
    measurement_template TEXT,
    production_days INTEGER DEFAULT 10,
    status TEXT NOT NULL DEFAULT 'Active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tailoring_price_lists (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    list_type TEXT NOT NULL DEFAULT 'Standard',
    adjustment_pct REAL NOT NULL DEFAULT 0,
    effective_from TEXT,
    effective_to TEXT,
    branch_name TEXT DEFAULT 'All Branches',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS tailoring_pricing_rules (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    component_type TEXT NOT NULL DEFAULT 'Customisation',
    charge_lkr REAL NOT NULL DEFAULT 0,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS tailoring_price_history (
    id TEXT PRIMARY KEY,
    type_id TEXT NOT NULL REFERENCES tailoring_types(id) ON DELETE CASCADE,
    type_no TEXT NOT NULL,
    old_standard REAL NOT NULL,
    new_standard REAL NOT NULL,
    reason TEXT,
    actor TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- ==================== ADVANCED ORDER TRACKING ====================
  CREATE TABLE IF NOT EXISTS order_delays (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delay_category TEXT NOT NULL,
    days_delayed INTEGER NOT NULL DEFAULT 1,
    revised_due_date TEXT,
    notes TEXT,
    reported_by TEXT DEFAULT 'Sinethyaa K.',
    escalated INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Open',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_tracking_events (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    stage TEXT,
    description TEXT NOT NULL,
    is_customer_visible INTEGER NOT NULL DEFAULT 1,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    expense_date TEXT NOT NULL DEFAULT (date('now')),
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Cash',
    receipt_ref TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    appointment_type TEXT NOT NULL,
    appointment_date TEXT NOT NULL,
    appointment_time TEXT NOT NULL,
    assigned_staff TEXT DEFAULT 'Kamal Perera',
    status TEXT NOT NULL DEFAULT 'Confirmed',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS branches (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    is_main INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_activity_log (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL,
    description TEXT NOT NULL,
    ref_no TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS measurement_templates (
    id TEXT PRIMARY KEY,
    template_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    gender TEXT NOT NULL,
    garment_type TEXT NOT NULL,
    default_unit TEXT NOT NULL DEFAULT 'inches',
    instructions TEXT,
    fields_json TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS measurement_versions (
    id TEXT PRIMARY KEY,
    measurement_id TEXT NOT NULL REFERENCES measurements(id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL,
    unit TEXT NOT NULL DEFAULT 'inches',
    values_json TEXT NOT NULL,
    change_reason TEXT,
    updated_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS design_collections (
    id TEXT PRIMARY KEY,
    collection_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Seasonal Collection',
    description TEXT,
    start_date TEXT,
    end_date TEXT,
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Published',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS design_categories (
    id TEXT PRIMARY KEY,
    audience TEXT NOT NULL,
    name TEXT NOT NULL,
    subcategories_json TEXT NOT NULL DEFAULT '[]',
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS design_fabrics (
    id TEXT PRIMARY KEY,
    fabric_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    fabric_type TEXT,
    composition TEXT,
    weight TEXT,
    texture TEXT,
    supplier_name TEXT,
    available_colors TEXT,
    material_id TEXT REFERENCES materials(id),
    cost_per_unit REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS design_colours (
    id TEXT PRIMARY KEY,
    colour_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    family TEXT NOT NULL,
    swatch_hex TEXT NOT NULL,
    availability TEXT NOT NULL DEFAULT 'Available'
  );

  CREATE TABLE IF NOT EXISTS design_history (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    change_summary TEXT,
    prev_price REAL,
    new_price REAL,
    modified_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS stock_locations (
    id TEXT PRIMARY KEY,
    location_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Main Store',
    branch TEXT DEFAULT 'Colombo 07 - Flagship',
    bins_info TEXT,
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS purchase_orders (
    id TEXT PRIMARY KEY,
    po_number TEXT UNIQUE NOT NULL,
    supplier_id TEXT REFERENCES suppliers(id),
    supplier_name TEXT NOT NULL,
    order_date TEXT NOT NULL DEFAULT (date('now')),
    expected_date TEXT,
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    received_amount REAL NOT NULL DEFAULT 0,
    payment_terms TEXT DEFAULT 'Net 30',
    status TEXT NOT NULL DEFAULT 'Draft',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS production_stages (
    id TEXT PRIMARY KEY,
    production_id TEXT NOT NULL REFERENCES production_tasks(id) ON DELETE CASCADE,
    stage_order INTEGER NOT NULL,
    stage_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    assigned_employee TEXT,
    started_at TEXT,
    completed_at TEXT,
    estimated_hours REAL DEFAULT 4,
    actual_hours REAL DEFAULT 0,
    notes TEXT,
    delay_reason TEXT,
    approval_by TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS production_assignments (
    id TEXT PRIMARY KEY,
    production_id TEXT NOT NULL REFERENCES production_tasks(id) ON DELETE CASCADE,
    tailor_id TEXT REFERENCES employees(id),
    tailor_name TEXT NOT NULL,
    department TEXT DEFAULT 'Stitching',
    estimated_hours REAL DEFAULT 8,
    instructions TEXT,
    assigned_by TEXT DEFAULT 'Sinethyaa K.',
    is_current INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS production_rework (
    id TEXT PRIMARY KEY,
    production_id TEXT NOT NULL REFERENCES production_tasks(id) ON DELETE CASCADE,
    failed_stage TEXT NOT NULL,
    return_to_stage TEXT NOT NULL,
    reason TEXT NOT NULL,
    reported_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alteration_assignments (
    id TEXT PRIMARY KEY,
    alteration_id TEXT NOT NULL REFERENCES alterations(id) ON DELETE CASCADE,
    tailor_id TEXT REFERENCES employees(id),
    tailor_name TEXT NOT NULL,
    department TEXT DEFAULT 'Alterations',
    estimated_hours REAL DEFAULT 3,
    instructions TEXT,
    assigned_by TEXT DEFAULT 'Sinethyaa K.',
    is_current INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alteration_history (
    id TEXT PRIMARY KEY,
    alteration_id TEXT NOT NULL REFERENCES alterations(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    note TEXT,
    actor TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS delivery_assignments (
    id TEXT PRIMARY KEY,
    delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    staff_id TEXT REFERENCES employees(id),
    staff_name TEXT NOT NULL,
    vehicle TEXT,
    instructions TEXT,
    assigned_by TEXT DEFAULT 'Sinethyaa K.',
    is_current INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS delivery_tracking_events (
    id TEXT PRIMARY KEY,
    delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    location_note TEXT,
    notes TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS delivery_attempts (
    id TEXT PRIMARY KEY,
    delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    outcome TEXT NOT NULL,
    failure_reason TEXT,
    notes TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS delivery_proofs (
    id TEXT PRIMARY KEY,
    delivery_id TEXT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    received_by TEXT NOT NULL,
    verification_method TEXT DEFAULT 'Signature / ID',
    signature_note TEXT,
    notes TEXT,
    recorded_by TEXT DEFAULT 'Sinethyaa K.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    details TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Safe migrations for existing columns if an earlier DB file existed
const safeAlters = [
  "ALTER TABLE customers ADD COLUMN customer_code TEXT",
  "ALTER TABLE customers ADD COLUMN dob TEXT",
  "ALTER TABLE customers ADD COLUMN status TEXT DEFAULT 'Active'",
  "ALTER TABLE measurements ADD COLUMN unit TEXT DEFAULT 'inches'",
  "ALTER TABLE measurements ADD COLUMN recorded_by TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE measurements ADD COLUMN measured_date TEXT DEFAULT '2026-12-28'",
  "ALTER TABLE designs ADD COLUMN design_code TEXT",
  "ALTER TABLE designs ADD COLUMN audience TEXT DEFAULT 'For Him'",
  "ALTER TABLE designs ADD COLUMN available_colors TEXT",
  "ALTER TABLE designs ADD COLUMN status TEXT DEFAULT 'Active'",
  "ALTER TABLE materials ADD COLUMN material_code TEXT",
  "ALTER TABLE materials ADD COLUMN supplier_id TEXT",
  "ALTER TABLE materials ADD COLUMN location TEXT DEFAULT 'Main Store'",
  "ALTER TABLE orders ADD COLUMN order_type TEXT DEFAULT 'Custom Tailoring'",
  "ALTER TABLE orders ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
  "ALTER TABLE orders ADD COLUMN order_source TEXT DEFAULT 'Walk-in'",
  "ALTER TABLE orders ADD COLUMN discount REAL DEFAULT 0",
  "ALTER TABLE orders ADD COLUMN tax REAL DEFAULT 0",
  "ALTER TABLE orders ADD COLUMN service_charges REAL DEFAULT 0",
  "ALTER TABLE orders ADD COLUMN material_charges REAL DEFAULT 0",
  "ALTER TABLE orders ADD COLUMN payment_method TEXT DEFAULT 'Cash'",
  "ALTER TABLE orders ADD COLUMN payment_reference TEXT",
  "ALTER TABLE orders ADD COLUMN attachments_json TEXT",
  "ALTER TABLE orders ADD COLUMN production_instructions TEXT",
  "ALTER TABLE orders ADD COLUMN delay_reason TEXT",
  "ALTER TABLE orders ADD COLUMN workflow_stage TEXT DEFAULT 'Order Created'",
  "ALTER TABLE orders ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE orders ADD COLUMN archived_at TEXT",
  "ALTER TABLE orders ADD COLUMN archived_by TEXT",
  "ALTER TABLE orders ADD COLUMN archive_reason TEXT",
  "ALTER TABLE orders ADD COLUMN original_status TEXT",
  "ALTER TABLE order_items ADD COLUMN garment_category TEXT DEFAULT 'For Him'",
  "ALTER TABLE order_items ADD COLUMN style TEXT",
  "ALTER TABLE order_items ADD COLUMN fabric TEXT",
  "ALTER TABLE order_items ADD COLUMN color TEXT",
  "ALTER TABLE order_items ADD COLUMN notes TEXT",
  "ALTER TABLE customers ADD COLUMN first_name TEXT",
  "ALTER TABLE customers ADD COLUMN last_name TEXT",
  "ALTER TABLE customers ADD COLUMN secondary_phone TEXT",
  "ALTER TABLE customers ADD COLUMN whatsapp TEXT",
  "ALTER TABLE customers ADD COLUMN preferred_contact TEXT DEFAULT 'Phone'",
  "ALTER TABLE customers ADD COLUMN address_line2 TEXT",
  "ALTER TABLE customers ADD COLUMN city TEXT DEFAULT 'Colombo'",
  "ALTER TABLE customers ADD COLUMN district TEXT DEFAULT 'Colombo'",
  "ALTER TABLE customers ADD COLUMN province TEXT DEFAULT 'Western'",
  "ALTER TABLE customers ADD COLUMN postal_code TEXT",
  "ALTER TABLE customers ADD COLUMN country TEXT DEFAULT 'Sri Lanka'",
  "ALTER TABLE customers ADD COLUMN customer_type TEXT DEFAULT 'Returning'",
  "ALTER TABLE customers ADD COLUMN preferred_categories TEXT",
  "ALTER TABLE customers ADD COLUMN preferred_styles TEXT",
  "ALTER TABLE customers ADD COLUMN preferred_fabric TEXT",
  "ALTER TABLE customers ADD COLUMN preferred_colors TEXT",
  "ALTER TABLE customers ADD COLUMN preferred_unit TEXT DEFAULT 'inches'",
  "ALTER TABLE customers ADD COLUMN special_requirements TEXT",
  "ALTER TABLE customers ADD COLUMN notes TEXT",
  "ALTER TABLE customers ADD COLUMN source TEXT DEFAULT 'Walk-in'",
  "ALTER TABLE customers ADD COLUMN assigned_staff TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE customers ADD COLUMN avatar_url TEXT",
  "ALTER TABLE customers ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE customers ADD COLUMN archived_at TEXT",
  "ALTER TABLE customers ADD COLUMN archived_by TEXT",
  "ALTER TABLE customers ADD COLUMN archive_reason TEXT",
  "ALTER TABLE measurements ADD COLUMN bicep REAL",
  "ALTER TABLE measurements ADD COLUMN wrist REAL",
  "ALTER TABLE measurements ADD COLUMN is_default INTEGER DEFAULT 0",
  "ALTER TABLE measurements ADD COLUMN measurement_code TEXT",
  "ALTER TABLE measurements ADD COLUMN template_id TEXT",
  "ALTER TABLE measurements ADD COLUMN values_json TEXT",
  "ALTER TABLE measurements ADD COLUMN fit_preference TEXT DEFAULT 'Tailored Fit'",
  "ALTER TABLE measurements ADD COLUMN posture_notes TEXT",
  "ALTER TABLE measurements ADD COLUMN special_requirements TEXT",
  "ALTER TABLE measurements ADD COLUMN status TEXT DEFAULT 'Active'",
  "ALTER TABLE measurements ADD COLUMN current_version INTEGER DEFAULT 1",
  "ALTER TABLE measurements ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE measurements ADD COLUMN archived_at TEXT",
  "ALTER TABLE measurements ADD COLUMN archived_by TEXT",
  "ALTER TABLE measurements ADD COLUMN archive_reason TEXT",
  "ALTER TABLE designs ADD COLUMN subcategory TEXT",
  "ALTER TABLE designs ADD COLUMN collection_id TEXT",
  "ALTER TABLE designs ADD COLUMN design_type TEXT DEFAULT 'Standard'",
  "ALTER TABLE designs ADD COLUMN fit_type TEXT DEFAULT 'Tailored Fit'",
  "ALTER TABLE designs ADD COLUMN specs_json TEXT",
  "ALTER TABLE designs ADD COLUMN materials_json TEXT",
  "ALTER TABLE designs ADD COLUMN estimated_material_cost REAL DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN estimated_labour_cost REAL DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN customization_charges REAL DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN measurement_template_id TEXT",
  "ALTER TABLE designs ADD COLUMN is_featured INTEGER DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN is_new INTEGER DEFAULT 1",
  "ALTER TABLE designs ADD COLUMN tags TEXT",
  "ALTER TABLE designs ADD COLUMN internal_notes TEXT",
  "ALTER TABLE designs ADD COLUMN display_order INTEGER DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE designs ADD COLUMN archived_at TEXT",
  "ALTER TABLE designs ADD COLUMN archived_by TEXT",
  "ALTER TABLE designs ADD COLUMN archive_reason TEXT",
  "ALTER TABLE materials ADD COLUMN subcategory TEXT",
  "ALTER TABLE materials ADD COLUMN colour TEXT",
  "ALTER TABLE materials ADD COLUMN specs_json TEXT",
  "ALTER TABLE materials ADD COLUMN reserved_qty REAL DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN max_level REAL DEFAULT 200",
  "ALTER TABLE materials ADD COLUMN reorder_qty REAL DEFAULT 30",
  "ALTER TABLE materials ADD COLUMN bin_ref TEXT",
  "ALTER TABLE materials ADD COLUMN status TEXT DEFAULT 'Active'",
  "ALTER TABLE materials ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN archived_at TEXT",
  "ALTER TABLE materials ADD COLUMN archived_by TEXT",
  "ALTER TABLE materials ADD COLUMN archive_reason TEXT",
  "ALTER TABLE stock_movements ADD COLUMN reference_no TEXT",
  "ALTER TABLE stock_movements ADD COLUMN issue_type TEXT",
  "ALTER TABLE stock_movements ADD COLUMN previous_qty REAL",
  "ALTER TABLE stock_movements ADD COLUMN new_qty REAL",
  "ALTER TABLE stock_movements ADD COLUMN order_id TEXT",
  "ALTER TABLE stock_movements ADD COLUMN tailor_name TEXT",
  "ALTER TABLE stock_movements ADD COLUMN supplier_name TEXT",
  "ALTER TABLE stock_movements ADD COLUMN po_number TEXT",
  "ALTER TABLE production_tasks ADD COLUMN current_stage TEXT DEFAULT 'Order Preparation'",
  "ALTER TABLE production_tasks ADD COLUMN status TEXT DEFAULT 'In Progress'",
  "ALTER TABLE production_tasks ADD COLUMN priority TEXT DEFAULT 'Normal'",
  "ALTER TABLE production_tasks ADD COLUMN department TEXT DEFAULT 'Tailoring Floor'",
  "ALTER TABLE production_tasks ADD COLUMN garment_name TEXT",
  "ALTER TABLE production_tasks ADD COLUMN quantity INTEGER DEFAULT 1",
  "ALTER TABLE production_tasks ADD COLUMN estimated_hours REAL DEFAULT 12",
  "ALTER TABLE production_tasks ADD COLUMN qc_status TEXT DEFAULT 'Pending'",
  "ALTER TABLE production_tasks ADD COLUMN qc_checklist_json TEXT",
  "ALTER TABLE production_tasks ADD COLUMN material_reqs_json TEXT",
  "ALTER TABLE production_tasks ADD COLUMN rework_count INTEGER DEFAULT 0",
  "ALTER TABLE production_tasks ADD COLUMN completed_at TEXT",
  "ALTER TABLE employees ADD COLUMN specialization TEXT DEFAULT 'Bespoke Suits'",
  "ALTER TABLE employees ADD COLUMN skill_level TEXT DEFAULT 'Senior'",
  "ALTER TABLE employees ADD COLUMN weekly_capacity_hours REAL DEFAULT 40",
  "ALTER TABLE alterations ADD COLUMN alteration_type TEXT DEFAULT 'Fitting Correction'",
  "ALTER TABLE alterations ADD COLUMN reason TEXT",
  "ALTER TABLE alterations ADD COLUMN urgency TEXT DEFAULT 'Normal'",
  "ALTER TABLE alterations ADD COLUMN garment_condition TEXT DEFAULT 'Good'",
  "ALTER TABLE alterations ADD COLUMN assessment_result TEXT",
  "ALTER TABLE alterations ADD COLUMN assessment_notes TEXT",
  "ALTER TABLE alterations ADD COLUMN measurement_compare_json TEXT",
  "ALTER TABLE alterations ADD COLUMN charge_type TEXT DEFAULT 'Chargeable'",
  "ALTER TABLE alterations ADD COLUMN labour_charge REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN material_charge REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN accessories_charge REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN other_charge REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN discount REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN tax REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN paid_amount REAL DEFAULT 0",
  "ALTER TABLE alterations ADD COLUMN payment_status TEXT DEFAULT 'Unpaid'",
  "ALTER TABLE alterations ADD COLUMN approval_status TEXT DEFAULT 'Pending'",
  "ALTER TABLE alterations ADD COLUMN qc_status TEXT DEFAULT 'Pending'",
  "ALTER TABLE alterations ADD COLUMN qc_notes TEXT",
  "ALTER TABLE alterations ADD COLUMN appointment_date TEXT",
  "ALTER TABLE alterations ADD COLUMN appointment_time TEXT",
  "ALTER TABLE alterations ADD COLUMN updated_at TEXT",
  "ALTER TABLE invoices ADD COLUMN invoice_type TEXT DEFAULT 'POS Sale'",
  "ALTER TABLE invoices ADD COLUMN invoice_status TEXT DEFAULT 'Issued'",
  "ALTER TABLE invoices ADD COLUMN payment_status TEXT DEFAULT 'Unpaid'",
  "ALTER TABLE invoices ADD COLUMN item_discount REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN invoice_discount REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN discount_rule_id TEXT",
  "ALTER TABLE invoices ADD COLUMN discount_reason TEXT",
  "ALTER TABLE invoices ADD COLUMN tax_rule_id TEXT",
  "ALTER TABLE invoices ADD COLUMN tax_name_snapshot TEXT",
  "ALTER TABLE invoices ADD COLUMN tax_rate_snapshot REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN tax_inclusive INTEGER DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN taxable_amount REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN delivery_charge REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN additional_charges REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN credit_total REAL DEFAULT 0",
  "ALTER TABLE invoices ADD COLUMN cashier TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE invoices ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
  "ALTER TABLE invoices ADD COLUMN notes TEXT",
  "ALTER TABLE invoices ADD COLUMN due_date TEXT",
  "ALTER TABLE invoices ADD COLUMN customization_json TEXT",
  "ALTER TABLE invoices ADD COLUMN cancelled_reason TEXT",
  "ALTER TABLE invoices ADD COLUMN cancelled_at TEXT",
  "ALTER TABLE invoices ADD COLUMN cancelled_by TEXT",
  "ALTER TABLE invoices ADD COLUMN updated_at TEXT",
  "ALTER TABLE payments ADD COLUMN transaction_ref TEXT",
  "ALTER TABLE payments ADD COLUMN status TEXT DEFAULT 'Completed'",
  "ALTER TABLE payments ADD COLUMN shift_id TEXT",
  "ALTER TABLE payments ADD COLUMN recorded_by TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE payments ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
  "ALTER TABLE payments ADD COLUMN card_last4 TEXT",
  "ALTER TABLE payments ADD COLUMN bank_name TEXT",
  "ALTER TABLE payments ADD COLUMN tx_code TEXT",
  "ALTER TABLE payments ADD COLUMN direction TEXT DEFAULT 'Incoming'",
  "ALTER TABLE payments ADD COLUMN reference_type TEXT",
  "ALTER TABLE payments ADD COLUMN reference_id TEXT",
  "ALTER TABLE payments ADD COLUMN supplier_id TEXT",
  "ALTER TABLE payments ADD COLUMN account_id TEXT",
  "ALTER TABLE payments ADD COLUMN reconciliation_status TEXT DEFAULT 'Unreconciled'",
  "ALTER TABLE payments ADD COLUMN allocated_amount REAL DEFAULT 0",
  "ALTER TABLE payments ADD COLUMN unallocated_amount REAL DEFAULT 0",
  "ALTER TABLE payments ADD COLUMN currency TEXT DEFAULT 'LKR'",
  "ALTER TABLE payments ADD COLUMN approved_by TEXT",
  "ALTER TABLE payments ADD COLUMN reversed_payment_id TEXT",
  "ALTER TABLE payments ADD COLUMN description TEXT",
  "ALTER TABLE suppliers ADD COLUMN supplier_type TEXT DEFAULT 'Company'",
  "ALTER TABLE suppliers ADD COLUMN trading_name TEXT",
  "ALTER TABLE suppliers ADD COLUMN br_number TEXT",
  "ALTER TABLE suppliers ADD COLUMN tax_id TEXT",
  "ALTER TABLE suppliers ADD COLUMN website TEXT",
  "ALTER TABLE suppliers ADD COLUMN designation TEXT",
  "ALTER TABLE suppliers ADD COLUMN landline TEXT",
  "ALTER TABLE suppliers ADD COLUMN whatsapp TEXT",
  "ALTER TABLE suppliers ADD COLUMN city TEXT DEFAULT 'Colombo'",
  "ALTER TABLE suppliers ADD COLUMN district TEXT DEFAULT 'Colombo'",
  "ALTER TABLE suppliers ADD COLUMN province TEXT DEFAULT 'Western'",
  "ALTER TABLE suppliers ADD COLUMN country TEXT DEFAULT 'Sri Lanka'",
  "ALTER TABLE suppliers ADD COLUMN supply_categories TEXT",
  "ALTER TABLE suppliers ADD COLUMN material_types TEXT",
  "ALTER TABLE suppliers ADD COLUMN min_order_qty REAL DEFAULT 0",
  "ALTER TABLE suppliers ADD COLUMN lead_time_days INTEGER DEFAULT 7",
  "ALTER TABLE suppliers ADD COLUMN payment_terms TEXT DEFAULT 'Net 30'",
  "ALTER TABLE suppliers ADD COLUMN credit_period_days INTEGER DEFAULT 30",
  "ALTER TABLE suppliers ADD COLUMN credit_limit REAL DEFAULT 250000",
  "ALTER TABLE suppliers ADD COLUMN currency TEXT DEFAULT 'LKR'",
  "ALTER TABLE suppliers ADD COLUMN bank_name TEXT",
  "ALTER TABLE suppliers ADD COLUMN bank_branch TEXT",
  "ALTER TABLE suppliers ADD COLUMN bank_account_holder TEXT",
  "ALTER TABLE suppliers ADD COLUMN bank_account_masked TEXT",
  "ALTER TABLE suppliers ADD COLUMN bank_verified INTEGER DEFAULT 0",
  "ALTER TABLE suppliers ADD COLUMN approval_status TEXT DEFAULT 'Approved'",
  "ALTER TABLE suppliers ADD COLUMN is_preferred INTEGER DEFAULT 0",
  "ALTER TABLE suppliers ADD COLUMN notes TEXT",
  "ALTER TABLE suppliers ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE suppliers ADD COLUMN archived_at TEXT",
  "ALTER TABLE suppliers ADD COLUMN archived_by TEXT",
  "ALTER TABLE suppliers ADD COLUMN archive_reason TEXT",
  "ALTER TABLE employees ADD COLUMN department TEXT DEFAULT 'Tailoring'",
  "ALTER TABLE employees ADD COLUMN employment_type TEXT DEFAULT 'Full-Time'",
  "ALTER TABLE employees ADD COLUMN dob TEXT",
  "ALTER TABLE employees ADD COLUMN gender TEXT",
  "ALTER TABLE employees ADD COLUMN nic_masked TEXT",
  "ALTER TABLE employees ADD COLUMN marital_status TEXT",
  "ALTER TABLE employees ADD COLUMN emergency_contact TEXT",
  "ALTER TABLE employees ADD COLUMN emergency_phone TEXT",
  "ALTER TABLE employees ADD COLUMN address TEXT",
  "ALTER TABLE employees ADD COLUMN city TEXT DEFAULT 'Colombo'",
  "ALTER TABLE employees ADD COLUMN district TEXT DEFAULT 'Colombo'",
  "ALTER TABLE employees ADD COLUMN reporting_manager TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE employees ADD COLUMN contract_start TEXT",
  "ALTER TABLE employees ADD COLUMN contract_end TEXT",
  "ALTER TABLE employees ADD COLUMN probation_months INTEGER DEFAULT 3",
  "ALTER TABLE employees ADD COLUMN salary_type TEXT DEFAULT 'Monthly'",
  "ALTER TABLE employees ADD COLUMN allowances REAL DEFAULT 0",
  "ALTER TABLE employees ADD COLUMN overtime_eligible INTEGER DEFAULT 1",
  "ALTER TABLE employees ADD COLUMN payment_frequency TEXT DEFAULT 'Monthly'",
  "ALTER TABLE employees ADD COLUMN payment_method TEXT DEFAULT 'Bank Transfer'",
  "ALTER TABLE employees ADD COLUMN bank_name TEXT",
  "ALTER TABLE employees ADD COLUMN bank_account_holder TEXT",
  "ALTER TABLE employees ADD COLUMN bank_account_masked TEXT",
  "ALTER TABLE employees ADD COLUMN experience_years REAL DEFAULT 0",
  "ALTER TABLE employees ADD COLUMN education TEXT",
  "ALTER TABLE employees ADD COLUMN certificates TEXT",
  "ALTER TABLE employees ADD COLUMN garment_skills TEXT",
  "ALTER TABLE employees ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE employees ADD COLUMN archived_at TEXT",
  "ALTER TABLE employees ADD COLUMN archive_reason TEXT",
  "ALTER TABLE expenses ADD COLUMN expense_no TEXT",
  "ALTER TABLE expenses ADD COLUMN title TEXT",
  "ALTER TABLE expenses ADD COLUMN subcategory TEXT",
  "ALTER TABLE expenses ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
  "ALTER TABLE expenses ADD COLUMN payee_type TEXT DEFAULT 'Service Provider'",
  "ALTER TABLE expenses ADD COLUMN payee_name TEXT",
  "ALTER TABLE expenses ADD COLUMN supplier_id TEXT",
  "ALTER TABLE expenses ADD COLUMN contact_number TEXT",
  "ALTER TABLE expenses ADD COLUMN invoice_no TEXT",
  "ALTER TABLE expenses ADD COLUMN discount REAL DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN tax REAL DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN additional_charges REAL DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN total_amount REAL DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN paid_amount REAL DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN approval_status TEXT DEFAULT 'Approved'",
  "ALTER TABLE expenses ADD COLUMN payment_status TEXT DEFAULT 'Paid'",
  "ALTER TABLE expenses ADD COLUMN is_recurring INTEGER DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN recurrence_frequency TEXT",
  "ALTER TABLE expenses ADD COLUMN recorded_by TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE expenses ADD COLUMN approved_by TEXT",
  "ALTER TABLE expenses ADD COLUMN approved_at TEXT",
  "ALTER TABLE expenses ADD COLUMN approval_notes TEXT",
  "ALTER TABLE expenses ADD COLUMN is_archived INTEGER DEFAULT 0",
  "ALTER TABLE expenses ADD COLUMN archived_at TEXT",
  "ALTER TABLE expenses ADD COLUMN archived_by TEXT",
  "ALTER TABLE expenses ADD COLUMN archive_reason TEXT",
  "ALTER TABLE expenses ADD COLUMN updated_at TEXT",
  "ALTER TABLE users ADD COLUMN phone TEXT",
  "ALTER TABLE users ADD COLUMN employee_id TEXT",
  "ALTER TABLE users ADD COLUMN is_locked INTEGER DEFAULT 0",
  "ALTER TABLE users ADD COLUMN force_password_change INTEGER DEFAULT 0",
  "ALTER TABLE users ADD COLUMN last_login_at TEXT",
  "ALTER TABLE branches ADD COLUMN branch_code TEXT",
  "ALTER TABLE branches ADD COLUMN branch_type TEXT DEFAULT 'Retail & Workshop'",
  "ALTER TABLE branches ADD COLUMN email TEXT",
  "ALTER TABLE branches ADD COLUMN manager_name TEXT DEFAULT 'Sinethyaa K.'",
  "ALTER TABLE branches ADD COLUMN opening_hours TEXT DEFAULT '09:00 - 18:30'",
  "ALTER TABLE branches ADD COLUMN status TEXT DEFAULT 'Active'",
  "ALTER TABLE audit_logs ADD COLUMN result TEXT DEFAULT 'Success'",
  "ALTER TABLE audit_logs ADD COLUMN record_ref TEXT",
  "ALTER TABLE promotion_campaigns ADD COLUMN objective TEXT",
  "ALTER TABLE promotion_campaigns ADD COLUMN budget REAL DEFAULT 0",
  "ALTER TABLE promotion_campaigns ADD COLUMN daily_limit INTEGER DEFAULT 0",
  "ALTER TABLE promotion_campaigns ADD COLUMN per_customer_limit INTEGER DEFAULT 1",
  "ALTER TABLE promotion_campaigns ADD COLUMN priority INTEGER DEFAULT 10",
  "ALTER TABLE promotion_campaigns ADD COLUMN approval_status TEXT DEFAULT 'Approved'",
  "ALTER TABLE promotion_campaigns ADD COLUMN season_name TEXT",
  "ALTER TABLE promotion_campaigns ADD COLUMN bundle_items TEXT",
  "ALTER TABLE promotion_campaigns ADD COLUMN payment_methods TEXT DEFAULT 'All Methods'",
  "ALTER TABLE promotion_campaigns ADD COLUMN auto_activate INTEGER DEFAULT 1",
  "ALTER TABLE membership_cards ADD COLUMN card_type_id TEXT",
  "ALTER TABLE membership_cards ADD COLUMN template_id TEXT",
  "ALTER TABLE membership_cards ADD COLUMN verification_token TEXT",
  "ALTER TABLE membership_cards ADD COLUMN barcode_value TEXT",
  "ALTER TABLE membership_cards ADD COLUMN version_no INTEGER DEFAULT 1",
  "ALTER TABLE membership_cards ADD COLUMN replaced_by_card_id TEXT",
  "ALTER TABLE membership_cards ADD COLUMN printed_count INTEGER DEFAULT 0",
  "ALTER TABLE membership_cards ADD COLUMN last_printed_at TEXT",
  "ALTER TABLE membership_cards ADD COLUMN notes TEXT",
  "ALTER TABLE payments ADD COLUMN arrangement_type TEXT DEFAULT 'Full'",
  "ALTER TABLE payments ADD COLUMN transaction_ref TEXT",
  "ALTER TABLE customer_advances ADD COLUMN advance_category TEXT DEFAULT 'Order Booking Advance'",
  "ALTER TABLE materials ADD COLUMN reserved_qty REAL DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN quarantined_qty REAL DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN damaged_qty REAL DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN in_transit_qty REAL DEFAULT 0",
  "ALTER TABLE materials ADD COLUMN warehouse_id TEXT",
  "ALTER TABLE materials ADD COLUMN location_code TEXT",
  "ALTER TABLE tailoring_categories ADD COLUMN digital_code TEXT",
  "ALTER TABLE tailoring_types ADD COLUMN digital_code TEXT",
  "ALTER TABLE orders ADD COLUMN tracking_token TEXT",
];
for (const sql of safeAlters) {
  try {
    db.exec(sql);
  } catch {
    // Column already exists
  }
}

export function logAudit(actor, action, module, details = '') {
  try {
    db.prepare(
      'INSERT INTO audit_logs (id, actor, action, module, details) VALUES (?, ?, ?, ?, ?)'
    ).run(`aud_${crypto.randomUUID().slice(0, 8)}`, actor || 'System', action, module, details);
  } catch {
    // Non-blocking audit log
  }
}

function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount === 0) {
    const insUser = db.prepare(`
      INSERT INTO users (id, username, email, full_name, first_name, initials, role, branch, password_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insUser.run('usr_1', 'admin', 'admin@houseoftailors.com', 'Sinethyaa K.', 'Sinethyaa', 'SK', 'Admin', 'Colombo 07 - Flagship', hashPassword('tailor1977'));
    insUser.run('usr_2', 'tailor', 'staff@houseoftailors.com', 'Kamal Perera', 'Kamal', 'KP', 'Tailor', 'Colombo 07 - Flagship', hashPassword('bespoke1977'));
    insUser.run('usr_3', 'cashier', 'cashier@houseoftailors.com', 'Dilani Fernando', 'Dilani', 'DF', 'Cashier', 'Colombo 03 - Liberty', hashPassword('cashier1977'));
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM employees').get().cnt === 0) {
    const insEmp = db.prepare(`
      INSERT INTO employees (id, emp_code, full_name, role, phone, email, branch, salary, status, joined_date, attendance_rate)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insEmp.run('emp_1', 'EMP-001', 'Sinethyaa K.', 'Administrator', '+94 77 100 1000', 'admin@houseoftailors.com', 'Colombo 07 - Flagship', 185000, 'Active', '2019-03-10', 99);
    insEmp.run('emp_2', 'EMP-002', 'Kamal Perera', 'Tailor', '+94 77 200 2000', 'kamal@houseoftailors.com', 'Colombo 07 - Flagship', 125000, 'Active', '2016-07-01', 98);
    insEmp.run('emp_3', 'EMP-003', 'Nadeesha Kumari', 'Tailor', '+94 71 300 3000', 'nadeesha@houseoftailors.com', 'Colombo 07 - Flagship', 118000, 'Active', '2021-01-15', 97);
    insEmp.run('emp_4', 'EMP-004', 'Saman Jayawardena', 'Production Staff', '+94 76 400 4000', 'saman@houseoftailors.com', 'Colombo 03 - Liberty', 85000, 'Active', '2022-05-20', 95);
    insEmp.run('emp_5', 'EMP-005', 'Dilani Fernando', 'Cashier', '+94 77 500 5000', 'dilani@houseoftailors.com', 'Colombo 03 - Liberty', 78000, 'Active', '2023-02-11', 99);
    insEmp.run('emp_6', 'EMP-006', 'Kasun Silva', 'Delivery Staff', '+94 75 600 6000', 'kasun@houseoftailors.com', 'Colombo 07 - Flagship', 68000, 'Active', '2024-01-08', 96);
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM suppliers').get().cnt === 0) {
    const insSup = db.prepare(`
      INSERT INTO suppliers (id, supplier_code, name, contact_person, phone, email, address, category, balance_due)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insSup.run('sup_1', 'SUP-001', 'Lanka Looms Ltd', 'Rohan Wijesinghe', '+94 11 234 5678', 'sales@lankalooms.lk', 'Pettah, Colombo 11', 'Fabrics', 145000);
    insSup.run('sup_2', 'SUP-002', 'Heritage Silks', 'Anoma De Silva', '+94 11 345 6789', 'orders@heritagesilks.lk', 'Kandy Road, Kadawatha', 'Fabrics', 62000);
    insSup.run('sup_3', 'SUP-003', 'Colombo Trims & Buttons', 'Fawaz Careem', '+94 11 456 7890', 'info@colombotrims.lk', 'Main Street, Colombo 11', 'Accessories', 0);
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM customers').get().cnt === 0) {
    const insCus = db.prepare(`
      INSERT INTO customers (id, customer_code, full_name, phone, email, address, gender, preferences, loyalty_points, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insCus.run('cus_1', 'CUS-1001', 'Nimal Perera', '+94 77 123 4567', 'nimal@example.com', '42 Ward Place, Colombo 07', 'Men', 'Slim fit, Italian notch lapel', 120, 'Active');
    insCus.run('cus_2', 'CUS-1002', 'Tharushi Silva', '+94 77 234 5678', 'tharushi@example.com', '18 Galle Road, Colombo 03', 'Women', 'Pure silk lining preferred', 210, 'Active');
    insCus.run('cus_3', 'CUS-1003', 'Ruwan Karunaratne', '+94 71 345 6789', 'ruwan@example.com', '115 Peradeniya Rd, Kandy', 'Men', 'Classic single pleat trousers', 85, 'Active');
    insCus.run('cus_4', 'CUS-1004', 'Malsha Jayasinghe', '+94 76 456 7890', 'malsha@example.com', '9 Lighthouse St, Galle Fort', 'Women', 'Boat neck custom blouses', 150, 'Active');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM measurements').get().cnt === 0) {
    const insMea = db.prepare(`
      INSERT INTO measurements (id, customer_id, profile_name, gender, garment_type, unit, chest, waist, hip, shoulder, sleeve_length, neck, inseam, outseam, garment_length, recorded_by, notes, measured_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insMea.run('mea_1', 'cus_1', 'Nimal - Formal Suit', 'Men', 'Formal Suit', 'inches', 40, 34, 39, 18.5, 25, 15.5, 31, 41.5, 29.5, 'Kamal Perera', 'Slight right shoulder slope', '2026-12-26');
    insMea.run('mea_2', 'cus_2', 'Tharushi - Evening Dress', 'Women', 'Designer Wear', 'inches', 35, 28, 38, 15, 22, 13.5, null, null, 42, 'Nadeesha Kumari', 'High waist dart, concealed zip', '2026-12-24');
    insMea.run('mea_3', 'cus_3', 'Ruwan - Formal Trouser', 'Men', 'Trouser', 'inches', null, 36, 41, null, null, null, 30.5, 41, null, 'Kamal Perera', '1.5 inch cuff hem', '2026-12-27');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM designs').get().cnt === 0) {
    const insDes = db.prepare(`
      INSERT INTO designs (id, design_code, name, audience, category, base_price, default_fabric, available_colors, status, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insDes.run('des_1', 'DES-H01', 'Savile Two-Piece Formal Suit', 'For Him', 'Formal Suits', 45000, 'Super 120s Wool', 'Midnight Navy, Charcoal, Jet Black', 'Active', 'Bespoke two-piece notch lapel suit with hand-finished pick stitching');
    insDes.run('des_2', 'DES-H02', 'Colombo Linen Resort Shirt', 'For Him', 'Linen Shirts', 11500, 'Belgian Linen', 'Ivory, Sandstone, Olive', 'Active', 'Breathable tailored linen shirt with mother-of-pearl buttons');
    insDes.run('des_3', 'DES-H03', 'Classic Tailored Trousers', 'For Him', 'Formal Trousers', 14500, 'Wool Blend', 'Charcoal, Navy, Espresso', 'Active', 'Clean tailored straight-cut formal trousers');
    insDes.run('des_4', 'DES-H04', 'Bespoke Selvedge Denim', 'For Him', 'Denims', 16500, 'Japanese Selvedge Denim', 'Indigo, Raw Black', 'Active', 'Custom fitted selvedge denim with brass hardware');
    insDes.run('des_5', 'DES-W01', 'Emerald Silk Evening Dress', 'For Her', 'Women\'s Designer Wear', 32000, 'Silk Crepe', 'Emerald, Champagne Gold, Ruby', 'Active', 'Tailored evening silhouette with draped bodice');
    insDes.run('des_6', 'DES-W02', 'Ivory Raw Silk Blouse', 'For Her', 'Blouses', 9500, 'Raw Silk', 'Ivory, Gold, Crimson', 'Active', 'Custom fitted saree/formal blouse with delicate piping');
    insDes.run('des_7', 'DES-W03', 'Pleated Midi Skirt', 'For Her', 'Skirts', 13500, 'Crepe Georgette', 'Black, Taupe, Navy', 'Active', 'Structured high-waist pleated midi skirt');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM materials').get().cnt === 0) {
    const insMat = db.prepare(`
      INSERT INTO materials (id, material_code, name, category, unit, quantity, reorder_level, unit_cost, supplier_id, supplier_name, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insMat.run('mat_1', 'MAT-001', 'Midnight Navy Super 120s Wool', 'Fabrics', 'meters', 48, 15, 6500, 'sup_1', 'Lanka Looms Ltd', 'Rack A1');
    insMat.run('mat_2', 'MAT-002', 'Ivory Raw Silk', 'Fabrics', 'meters', 22, 10, 4200, 'sup_2', 'Heritage Silks', 'Rack B2');
    insMat.run('mat_3', 'MAT-003', 'Gold Horn Suit Buttons', 'Buttons', 'pcs', 340, 100, 120, 'sup_3', 'Colombo Trims & Buttons', 'Drawer C4');
    insMat.run('mat_4', 'MAT-004', 'Gutermann Navy Thread', 'Threads', 'spools', 12, 20, 450, 'sup_3', 'Colombo Trims & Buttons', 'Shelf D1');
    insMat.run('mat_5', 'MAT-005', 'Bemberg Cupro Suit Lining', 'Linings', 'meters', 8, 15, 1850, 'sup_1', 'Lanka Looms Ltd', 'Rack A3');
    insMat.run('mat_6', 'MAT-006', 'YKK Concealed Dress Zippers', 'Zippers', 'pcs', 65, 25, 190, 'sup_3', 'Colombo Trims & Buttons', 'Drawer C2');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt === 0) {
    const insOrd = db.prepare(`
      INSERT INTO orders (id, order_no, customer_id, assigned_tailor_id, design_id, measurement_id, garment_category, garment_type, fabric, color, quantity, order_date, due_date, priority, status, total_amount, advance_paid, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insOrd.run('ord_1', 'HOT-2026-1048', 'cus_1', 'emp_2', 'des_1', 'mea_1', 'For Him', 'Formal Suit (2-Piece)', 'Super 120s Wool', 'Midnight Navy', 1, '2026-12-26', '2027-01-05', 'High', 'In Production', 45000, 20000, '2-piece formal navy suit with gold monogram lining');
    insOrd.run('ord_2', 'HOT-2026-1047', 'cus_2', 'emp_3', 'des_5', 'mea_2', 'For Her', 'Designer Dress', 'Silk Crepe', 'Emerald', 1, '2026-12-24', '2027-01-02', 'Normal', 'Ready for Delivery', 32000, 32000, 'Evening dress ready for customer pickup');
    insOrd.run('ord_3', 'HOT-2026-1046', 'cus_3', 'emp_2', 'des_3', 'mea_3', 'For Him', 'Formal Trousers', 'Wool Blend', 'Charcoal', 1, '2026-12-27', '2027-01-06', 'Normal', 'In Production', 14500, 7000, 'Charcoal formal trousers with cuff');
    insOrd.run('ord_4', 'HOT-2026-1045', 'cus_4', 'emp_3', 'des_6', null, 'For Her', 'Blouse (Custom)', 'Raw Silk', 'Ivory', 1, '2026-12-20', '2026-12-29', 'Normal', 'Completed', 9500, 9500, 'Custom ivory blouse delivered');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM production_tasks').get().cnt === 0) {
    const insProd = db.prepare(`
      INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, progress_pct, start_date, expected_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insProd.run('prd_1', 'PRD-2026-01', 'ord_1', 'emp_2', 'Stitching', 58, '2026-12-26', '2027-01-04', 'Jacket canvas & lapel basting in progress');
    insProd.run('prd_2', 'PRD-2026-02', 'ord_2', 'emp_3', 'Ready for Delivery', 100, '2026-12-24', '2027-01-01', 'Passed final steam & quality inspection');
    insProd.run('prd_3', 'PRD-2026-03', 'ord_3', 'emp_2', 'Fabric Cutting', 35, '2026-12-27', '2027-01-05', 'Pattern laid and cut');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM alterations').get().cnt === 0) {
    db.prepare(`
      INSERT INTO alterations (id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run('alt_1', 'ALT-2026-012', 'ord_4', 'emp_3', 'Blouse (Custom)', 'Take in side seams by 0.5 inches', 1200, '2026-12-31', 'In Progress');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM deliveries').get().cnt === 0) {
    const insDel = db.prepare(`
      INSERT INTO deliveries (id, delivery_no, order_id, delivery_type, address, delivery_person, scheduled_date, status, confirmed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insDel.run('del_1', 'DEL-2026-081', 'ord_2', 'Customer Pickup', 'Colombo 07 - Flagship', 'Front Desk', '2027-01-02', 'Scheduled', null);
    insDel.run('del_2', 'DEL-2026-080', 'ord_4', 'Doorstep Delivery', '9 Lighthouse St, Galle Fort', 'Kasun Silva', '2026-12-29', 'Delivered', '2026-12-29 16:30:00');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM invoices').get().cnt === 0) {
    const insInv = db.prepare(`
      INSERT INTO invoices (id, invoice_no, order_id, customer_id, items_json, subtotal, discount, tax, grand_total, paid_amount, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insInv.run('inv_1', 'INV-2026-0501', 'ord_1', 'cus_1', JSON.stringify([{ name: 'Formal Suit (2-Piece)', qty: 1, price: 45000 }]), 45000, 0, 0, 45000, 20000, 'Partial');
    insInv.run('inv_2', 'INV-2026-0502', 'ord_2', 'cus_2', JSON.stringify([{ name: 'Designer Dress', qty: 1, price: 32000 }]), 32000, 0, 0, 32000, 32000, 'Paid');
    insInv.run('inv_3', 'INV-2026-0503', 'ord_3', 'cus_3', JSON.stringify([{ name: 'Formal Trousers', qty: 1, price: 14500 }]), 14500, 0, 0, 14500, 7000, 'Partial');
    insInv.run('inv_4', 'INV-2026-0504', 'ord_4', 'cus_4', JSON.stringify([{ name: 'Blouse (Custom)', qty: 1, price: 9500 }]), 9500, 0, 0, 9500, 9500, 'Paid');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM payments').get().cnt === 0) {
    const insPay = db.prepare(`
      INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insPay.run('pay_1', 'RCP-2026-0901', 'ord_1', 'inv_1', 'cus_1', 20000, 'Advance', 'Card', 'Initial booking advance');
    insPay.run('pay_2', 'RCP-2026-0902', 'ord_2', 'inv_2', 'cus_2', 32000, 'Final', 'Cash', 'Paid in full');
    insPay.run('pay_3', 'RCP-2026-0903', 'ord_3', 'inv_3', 'cus_3', 7000, 'Advance', 'Bank Transfer', '50% advance');
    insPay.run('pay_4', 'RCP-2026-0904', 'ord_4', 'inv_4', 'cus_4', 9500, 'Final', 'Cash', 'Settled at pickup');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM expenses').get().cnt === 0) {
    const insExp = db.prepare(`
      INSERT INTO expenses (id, expense_date, category, description, amount, payment_method, receipt_ref)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insExp.run('exp_1', '2026-12-28', 'Utilities', 'Colombo 07 Showroom Electricity', 24500, 'Bank Transfer', 'CEB-1228');
    insExp.run('exp_2', '2026-12-27', 'Equipment Maintenance', 'Juki Overlock Machine Servicing', 8500, 'Cash', 'SRV-881');
    insExp.run('exp_3', '2026-12-25', 'Fabric Purchase', 'Emergency Lining Restock', 18000, 'Card', 'LL-442');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM appointments').get().cnt === 0) {
    const insApp = db.prepare(`
      INSERT INTO appointments (id, customer_id, appointment_type, appointment_date, appointment_time, assigned_staff, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insApp.run('app_1', 'cus_1', 'Customer Fitting', '2027-01-02', '10:30', 'Kamal Perera', 'Scheduled', 'First basted suit fitting');
    insApp.run('app_2', 'cus_2', 'Collection Appointment', '2027-01-02', '15:00', 'Sinethyaa K.', 'Scheduled', 'Final gown collection');
    insApp.run('app_3', 'cus_3', 'Measurement Appointment', '2027-01-03', '11:00', 'Kamal Perera', 'Scheduled', 'New linen shirt measurements');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM branches').get().cnt === 0) {
    const insBr = db.prepare(`INSERT INTO branches (id, name, city, phone, address, is_main) VALUES (?, ?, ?, ?, ?, ?)`);
    insBr.run('br_1', 'Colombo 07 - Flagship', 'Colombo', '+94 11 269 1977', '77 Rosmead Place, Colombo 07', 1);
    insBr.run('br_2', 'Colombo 03 - Liberty', 'Colombo', '+94 11 257 1977', '24 Galle Road, Colombo 03', 0);
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM system_settings').get().cnt === 0) {
    const insSet = db.prepare(`INSERT INTO system_settings (key, value) VALUES (?, ?)`);
    insSet.run('company_name', 'HOUSE OF TAILORS');
    insSet.run('established', '1977');
    insSet.run('currency', 'LKR');
    insSet.run('tax_rate', '0');
    insSet.run('invoice_prefix', 'INV-2026-');
    insSet.run('order_prefix', 'HOT-2026-');
    insSet.run('sms_notifications', 'true');
  }

  if (db.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get().cnt === 0) {
    logAudit('Sinethyaa K.', 'System Initialized', 'Settings', 'House of Tailors ERP database seeded');
    logAudit('Kamal Perera', 'Updated Stage', 'Production', 'HOT-2026-1048 moved to Stitching (58%)');
  }
}

seedIfEmpty();

export default db;
