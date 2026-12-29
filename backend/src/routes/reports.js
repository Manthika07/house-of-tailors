import crypto from 'node:crypto';
import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export const REPORT_CATALOG = [
  { id: 'sales-summary', num: '01', title: 'Sales Summary', category: 'Sales & Revenue', desc: 'Total sales, invoices, discounts, tax, refunds & net sales', route: '/reports/sales/summary' },
  { id: 'sales-category', num: '02', title: 'Sales by Category', category: 'Sales & Revenue', desc: 'Suits, shirts, trousers, dresses, blouses & services', route: '/reports/sales/category' },
  { id: 'sales-customer', num: '03', title: 'Sales by Customer', category: 'Sales & Revenue', desc: 'Customer purchasing history, paid & outstanding', route: '/reports/sales/customer' },
  { id: 'sales-daily', num: '04', title: 'Daily Sales', category: 'Sales & Revenue', desc: 'Daily sales and transaction totals', route: '/reports/sales/daily' },
  { id: 'sales-monthly', num: '05', title: 'Monthly Sales', category: 'Sales & Revenue', desc: 'Monthly revenue and sales trends', route: '/reports/sales/monthly' },
  { id: 'profit-loss', num: '06', title: 'Profit & Loss', category: 'Financial', desc: 'Management P&L estimate separating revenue, COGS & OpEx', route: '/reports/profit-loss' },
  { id: 'expense-summary', num: '07', title: 'Expense Summary', category: 'Financial', desc: 'Expenses by category, payment method & budget', route: '/reports/expenses' },
  { id: 'payment-collection', num: '08', title: 'Payment Collection', category: 'Financial', desc: 'Cash, card, bank & online collections', route: '/reports/payments' },
  { id: 'outstanding-payments', num: '09', title: 'Outstanding Payments', category: 'Financial', desc: 'Unpaid and partially paid customer invoices', route: '/reports/outstanding-payments' },
  { id: 'advance-payments', num: '10', title: 'Advance Payments', category: 'Financial', desc: 'Customer advances, allocations & available balance', route: '/reports/advance-payments' },
  { id: 'order-summary', num: '11', title: 'Order Summary', category: 'Orders & Production', desc: 'Orders by status, priority & garment category', route: '/reports/orders' },
  { id: 'order-delivery', num: '12', title: 'Order Delivery', category: 'Orders & Production', desc: 'Completed, pending and overdue order deliveries', route: '/reports/order-delivery' },
  { id: 'production-summary', num: '13', title: 'Production Summary', category: 'Orders & Production', desc: 'Production jobs and 7-stage progress', route: '/reports/production/summary' },
  { id: 'tailor-performance', num: '14', title: 'Tailor Performance', category: 'Orders & Production', desc: 'Actual output, completion & QC pass rates', route: '/reports/production/tailor' },
  { id: 'material-stock', num: '15', title: 'Material Stock', category: 'Inventory & Purchasing', desc: 'Physical, reserved & available stock valuation', route: '/reports/inventory/current-stock' },
  { id: 'material-consumption', num: '16', title: 'Material Consumption', category: 'Inventory & Purchasing', desc: 'Materials issued from stock movements', route: '/reports/inventory/consumption' },
  { id: 'purchase-summary', num: '17', title: 'Purchase Summary', category: 'Inventory & Purchasing', desc: 'Purchase orders & supplier spending', route: '/reports/inventory/purchases' },
  { id: 'customer-analysis', num: '18', title: 'Customer Analysis', category: 'Customers', desc: 'New, active, returning & lifetime sales', route: '/reports/customers' },
  { id: 'employee-attendance', num: '19', title: 'Employee Attendance', category: 'Employees & Operations', desc: 'Attendance, late arrivals, absences & leave', route: '/reports/employees' },
  { id: 'delivery-performance', num: '20', title: 'Delivery Performance', category: 'Delivery', desc: 'Delivered, failed & pending deliveries', route: '/reports/delivery' },
];

function seedReports() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM saved_reports').get().cnt === 0) {
      db.prepare('INSERT INTO saved_reports (id, name, data_source, columns_json, group_by, aggregation, chart_type) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run('sr_1', 'Monthly Suit Sales Snapshot', 'invoices', JSON.stringify(['invoice_no', 'customer_name', 'grand_total', 'payment_status']), 'payment_status', 'sum', 'bar');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM report_schedules').get().cnt === 0) {
      db.prepare('INSERT INTO report_schedules (id, report_id, report_name, frequency, format, next_run_date) VALUES (?, ?, ?, ?, ?, ?)')
        .run('rsch_1', 'profit-loss', 'Monthly Management P&L Estimate', 'Monthly', 'CSV', '2027-01-31');
    }
  } catch (err) {
    console.warn('Reports seed warning:', err.message);
  }
}
seedReports();

// Helper to run any of the 20+ reports from live operational tables
function runReport(reportId, from = '', to = '') {
  const inRange = (d) => (!from || String(d || '').slice(0, 10) >= from) && (!to || String(d || '').slice(0, 10) <= to);
  const invoices = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.customer_code
    FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id
    WHERE COALESCE(i.invoice_status,'Issued') NOT IN ('Draft','Cancelled')
  `).all().filter((i) => inRange(i.issued_at));
  const payments = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, s.name AS supplier_name
    FROM payments p LEFT JOIN customers c ON c.id = p.customer_id LEFT JOIN suppliers s ON s.id = p.supplier_id
    WHERE COALESCE(p.status,'Confirmed') != 'Reversed'
  `).all().filter((p) => inRange(p.paid_at));
  const expenses = db.prepare('SELECT * FROM expenses WHERE COALESCE(is_archived,0) = 0').all().filter((e) => inRange(e.expense_date));
  const orders = db.prepare('SELECT o.*, c.full_name AS customer_name FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE COALESCE(o.is_archived,0) = 0').all().filter((o) => inRange(o.order_date));
  const materials = db.prepare('SELECT * FROM materials WHERE COALESCE(is_archived,0) = 0').all();
  const prod = db.prepare('SELECT pt.*, e.full_name AS tailor_name, o.order_no, o.garment_type FROM production_tasks pt LEFT JOIN employees e ON e.id = pt.tailor_id LEFT JOIN orders o ON o.id = pt.order_id').all();
  const deliveries = db.prepare('SELECT d.*, o.order_no, c.full_name AS customer_name FROM deliveries d LEFT JOIN orders o ON o.id = d.order_id LEFT JOIN customers c ON c.id = o.customer_id').all();

  const grossSales = r2(invoices.reduce((s, i) => s + Number(i.subtotal || i.grand_total || 0), 0));
  const discounts = r2(invoices.reduce((s, i) => s + Number(i.discount || 0), 0));
  const returns = r2(payments.filter((p) => p.payment_type === 'Refund').reduce((s, p) => s + Number(p.amount || 0), 0));
  const netSales = r2(Math.max(0, grossSales - discounts - returns));
  const opEx = r2(expenses.reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0));
  const invValue = r2(materials.reduce((s, m) => s + Number(m.quantity || 0) * Number(m.unit_cost || 0), 0));
  const outStockValue = r2(
    db.prepare("SELECT sm.quantity, m.unit_cost FROM stock_movements sm JOIN materials m ON m.id = sm.material_id WHERE sm.movement_type = 'OUT'")
      .all()
      .reduce((s, x) => s + Number(x.quantity || 0) * Number(x.unit_cost || 0), 0)
  );
  const grossProfit = r2(netSales - outStockValue);
  const netProfit = r2(grossProfit - opEx);

  switch (reportId) {
    case 'sales-summary':
      return {
        title: 'Sales Summary',
        note: 'Excludes Draft and Cancelled invoices. Invoice value is tracked separately from collected cash.',
        kpis: { grossSales, discounts, returns, netSales, invoiceCount: invoices.length, avgInvoice: invoices.length ? r2(netSales / invoices.length) : 0 },
        rows: invoices.map((i) => ({ invoice_no: i.invoice_no, customer: i.customer_name, date: String(i.issued_at).slice(0, 10), subtotal: i.subtotal, discount: i.discount, tax: i.tax, grand_total: i.grand_total, paid: i.paid_amount, status: i.payment_status || i.status })),
      };
    case 'sales-category': {
      const map = {};
      for (const inv of invoices) {
        let items = [];
        try { items = JSON.parse(inv.items_json || '[]'); } catch { items = []; }
        for (const it of items) {
          const cat = it.category || it.name || 'Tailoring';
          map[cat] = r2((map[cat] || 0) + Number(it.total ?? Number(it.qty || 1) * Number(it.price || 0)));
        }
      }
      const rows = Object.entries(map).map(([category, revenue]) => ({ category, revenue })).sort((a, b) => b.revenue - a.revenue);
      return { title: 'Sales by Category', note: 'Aggregated from issued invoice line items.', kpis: { categories: rows.length, netSales }, rows };
    }
    case 'sales-customer': {
      const map = {};
      for (const i of invoices) {
        const k = i.customer_name || 'Walk-in';
        if (!map[k]) map[k] = { customer: k, invoices: 0, total_sales: 0, paid: 0, outstanding: 0 };
        map[k].invoices += 1;
        map[k].total_sales = r2(map[k].total_sales + Number(i.grand_total || 0));
        map[k].paid = r2(map[k].paid + Number(i.paid_amount || 0));
        map[k].outstanding = r2(map[k].outstanding + Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)));
      }
      return { title: 'Sales by Customer', note: 'Grouped by customer account.', kpis: { customers: Object.keys(map).length, netSales }, rows: Object.values(map).sort((a, b) => b.total_sales - a.total_sales) };
    }
    case 'sales-daily': {
      const map = {};
      for (const i of invoices) {
        const d = String(i.issued_at).slice(0, 10);
        if (!map[d]) map[d] = { date: d, invoices: 0, sales: 0, collected: 0 };
        map[d].invoices += 1;
        map[d].sales = r2(map[d].sales + Number(i.grand_total || 0));
        map[d].collected = r2(map[d].collected + Number(i.paid_amount || 0));
      }
      return { title: 'Daily Sales', note: 'Daily issued invoice totals vs recorded payments.', kpis: { days: Object.keys(map).length, netSales }, rows: Object.values(map) };
    }
    case 'sales-monthly': {
      const map = {};
      for (const i of invoices) {
        const m = String(i.issued_at).slice(0, 7);
        if (!map[m]) map[m] = { month: m, invoices: 0, sales: 0, collected: 0 };
        map[m].invoices += 1;
        map[m].sales = r2(map[m].sales + Number(i.grand_total || 0));
        map[m].collected = r2(map[m].collected + Number(i.paid_amount || 0));
      }
      return { title: 'Monthly Sales', note: 'Monthly revenue trends.', kpis: { months: Object.keys(map).length, netSales }, rows: Object.values(map) };
    }
    case 'profit-loss':
      return {
        title: 'Profit & Loss (Management Estimate)',
        note: 'Management P&L Estimate — NOT an audited statutory financial statement. COGS is approximated from OUT stock movements at master unit cost; customer advances and inventory purchases are excluded from P&L revenue/expenses.',
        kpis: { grossSales, discounts, returns, netSales, cogs: outStockValue, grossProfit, operatingExpenses: opEx, netProfit, grossMarginPct: netSales > 0 ? r2((grossProfit / netSales) * 100) : null, netMarginPct: netSales > 0 ? r2((netProfit / netSales) * 100) : null },
        rows: [
          { line_item: 'Gross Sales (Issued Invoices)', amount: grossSales },
          { line_item: 'Less: Sales Discounts', amount: -discounts },
          { line_item: 'Less: Sales Returns / Refunds', amount: -returns },
          { line_item: 'Net Sales', amount: netSales },
          { line_item: 'Less: Cost of Goods Sold (Material OUT movements)', amount: -outStockValue },
          { line_item: 'Gross Profit', amount: grossProfit },
          { line_item: 'Less: Operating Expenses (Recorded)', amount: -opEx },
          { line_item: 'Estimated Net Profit / (Loss)', amount: netProfit },
        ],
      };
    case 'expense-summary':
      return { title: 'Expense Summary', note: 'Excludes archived drafts.', kpis: { totalExpenses: opEx, count: expenses.length }, rows: expenses.map((e) => ({ expense_no: e.expense_no || e.id, date: e.expense_date, category: e.category, payee: e.payee_name, amount: e.total_amount || e.amount, approval: e.approval_status, payment: e.payment_status })) };
    case 'payment-collection':
      return { title: 'Payment Collection', note: 'Confirmed central ledger inflows/outflows.', kpis: { totalIn: r2(payments.filter((p) => (p.direction || 'Incoming') === 'Incoming' && p.payment_type !== 'Refund').reduce((s, p) => s + Number(p.amount), 0)) }, rows: payments.map((p) => ({ tx_code: p.tx_code || p.receipt_no, party: p.customer_name || p.supplier_name, type: p.payment_type, method: p.method, amount: p.amount, date: String(p.paid_at).slice(0, 10) })) };
    case 'outstanding-payments': {
      const rows = invoices.map((i) => ({ invoice_no: i.invoice_no, customer: i.customer_name, total: i.grand_total, paid: i.paid_amount, balance: r2(Math.max(0, Number(i.grand_total) - Number(i.credit_total || 0) - Number(i.paid_amount))), due_date: i.due_date || '—' })).filter((x) => x.balance > 0);
      return { title: 'Outstanding Payments', note: 'Issued invoices with remaining balance.', kpis: { outstanding: r2(rows.reduce((s, x) => s + x.balance, 0)), count: rows.length }, rows };
    }
    case 'advance-payments': {
      const adv = db.prepare('SELECT a.*, c.full_name AS customer FROM customer_advances a JOIN customers c ON c.id = a.customer_id').all();
      return { title: 'Advance Payments', note: 'Tracked separately from recognized sales revenue.', kpis: { available: r2(adv.reduce((s, a) => s + Number(a.available_amount || 0), 0)) }, rows: adv.map((a) => ({ advance_no: a.advance_no, customer: a.customer, original: a.original_amount, allocated: a.allocated_amount, available: a.available_amount, status: a.status })) };
    }
    case 'order-summary':
      return { title: 'Order Summary', note: 'Active non-archived tailoring orders.', kpis: { totalOrders: orders.length, totalValue: r2(orders.reduce((s, o) => s + Number(o.total_amount || 0), 0)) }, rows: orders.map((o) => ({ order_no: o.order_no, customer: o.customer_name, garment: o.garment_type, status: o.status, priority: o.priority, due_date: o.due_date, total: o.total_amount })) };
    case 'order-delivery':
      return { title: 'Order Delivery', note: 'Expected vs completed orders.', kpis: { completed: orders.filter((o) => o.status === 'Completed' || o.status === 'Delivered').length, pending: orders.filter((o) => !['Completed', 'Delivered', 'Cancelled'].includes(o.status)).length }, rows: orders.map((o) => ({ order_no: o.order_no, customer: o.customer_name, due_date: o.due_date, status: o.status })) };
    case 'production-summary':
    case 'production-stages':
    case 'production-delays':
    case 'production-quality':
      return { title: 'Production & QC Report', note: 'Calculated from actual production_tasks records.', kpis: { totalJobs: prod.length, completed: prod.filter((p) => p.status === 'Completed').length, inProgress: prod.filter((p) => p.status === 'In Progress').length }, rows: prod.map((p) => ({ production_code: p.production_code, order_no: p.order_no, garment: p.garment_type, tailor: p.tailor_name || 'Unassigned', stage: p.stage, qc_status: p.qc_status, rework: p.rework_count, status: p.status, expected_date: p.expected_date })) };
    case 'tailor-performance': {
      const emps = db.prepare("SELECT * FROM employees WHERE COALESCE(is_archived,0)=0 AND (department IN ('Tailoring','Production') OR role LIKE '%Tailor%')").all();
      const rows = emps.map((e) => {
        const jobs = prod.filter((p) => p.tailor_id === e.id);
        const qcDone = jobs.filter((j) => j.qc_status && j.qc_status !== 'Pending');
        const qcPass = jobs.filter((j) => j.qc_status === 'Approved');
        return { emp_code: e.emp_code, tailor: e.full_name, assigned: jobs.length, completed: jobs.filter((j) => j.status === 'Completed').length, rework: jobs.reduce((s, j) => s + Number(j.rework_count || 0), 0), qc_pass_pct: qcDone.length > 0 ? r2((qcPass.length / qcDone.length) * 100) : 'No QC data' };
      });
      return { title: 'Tailor Performance', note: 'Evidence-based from real production jobs & QC inspections.', kpis: { tailors: rows.length }, rows };
    }
    case 'material-stock':
    case 'inventory-valuation':
    case 'inventory-low-stock': {
      const filtered = reportId === 'inventory-low-stock' ? materials.filter((m) => Number(m.quantity) <= Number(m.reorder_level)) : materials;
      return { title: reportId === 'inventory-low-stock' ? 'Low Stock Report' : 'Material Stock & Valuation', note: 'Valuation = Physical Quantity × Master Unit Cost.', kpis: { items: filtered.length, inventoryValue: invValue }, rows: filtered.map((m) => ({ code: m.material_code, name: m.name, category: m.category, physical: m.quantity, reserved: m.reserved_qty || 0, available: r2(Number(m.quantity) - Number(m.reserved_qty || 0)), reorder: m.reorder_level, unit_cost: m.unit_cost, value: r2(Number(m.quantity) * Number(m.unit_cost)) })) };
    }
    case 'material-consumption':
    case 'inventory-movements': {
      const moves = db.prepare('SELECT sm.*, m.material_code, m.name AS material_name FROM stock_movements sm JOIN materials m ON m.id = sm.material_id ORDER BY sm.created_at DESC LIMIT 100').all();
      const rows = reportId === 'material-consumption' ? moves.filter((m) => m.movement_type === 'OUT') : moves;
      return { title: reportId === 'material-consumption' ? 'Material Consumption' : 'Stock Movement History', note: 'Actual stock_movements ledger records.', kpis: { entries: rows.length }, rows: rows.map((m) => ({ code: m.material_code, material: m.material_name, type: m.movement_type, quantity: m.quantity, reason: m.reason, by: m.recorded_by, date: String(m.created_at).slice(0, 10) })) };
    }
    case 'purchase-summary': {
      const pos = db.prepare('SELECT * FROM purchase_orders ORDER BY order_date DESC').all();
      return { title: 'Purchase Summary', note: 'Purchase orders & supplier spending.', kpis: { orders: pos.length, totalPOValue: r2(pos.reduce((s, p) => s + Number(p.total_amount || 0), 0)) }, rows: pos.map((p) => ({ po_number: p.po_number, supplier: p.supplier_name, order_date: p.order_date, total: p.total_amount, status: p.status })) };
    }
    case 'customer-analysis': {
      const cus = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0) = 0').all();
      return { title: 'Customer Analysis', note: 'Lifetime invoiced value per customer.', kpis: { totalCustomers: cus.length }, rows: cus.map((c) => { const ci = invoices.filter((i) => i.customer_id === c.id); return { code: c.customer_code, name: c.full_name, phone: c.phone, gender: c.gender, invoices: ci.length, lifetime_sales: r2(ci.reduce((s, x) => s + Number(x.grand_total || 0), 0)), loyalty: c.loyalty_points }; }) };
    }
    case 'employee-attendance': {
      const att = db.prepare('SELECT a.*, e.emp_code, e.full_name, e.department FROM employee_attendance a JOIN employees e ON e.id = a.employee_id ORDER BY a.att_date DESC LIMIT 100').all();
      return { title: 'Employee Attendance Report', note: 'Real attendance logs.', kpis: { records: att.length }, rows: att.map((a) => ({ emp_code: a.emp_code, name: a.full_name, dept: a.department, date: a.att_date, hours: a.working_hours, ot: a.overtime_hours, status: a.status })) };
    }
    case 'delivery-performance':
      return { title: 'Delivery Performance', note: 'Pickup and doorstep deliveries.', kpis: { total: deliveries.length, delivered: deliveries.filter((d) => d.status === 'Delivered' || d.status === 'Collected').length, failed: deliveries.filter((d) => d.status === 'Failed').length }, rows: deliveries.map((d) => ({ delivery_no: d.delivery_no, order_no: d.order_no, customer: d.customer_name, method: d.delivery_type, date: d.scheduled_date, person: d.delivery_person, status: d.status })) };
    default:
      return { title: 'Report Summary', note: 'Dynamic report overview.', kpis: { netSales, opEx, netProfit, invValue }, rows: REPORT_CATALOG.map((r) => ({ number: r.num, report: r.title, category: r.category, description: r.desc })) };
  }
}

router.get('/dashboard', (_req, res) => {
  const pnl = runReport('profit-loss');
  const orders = db.prepare('SELECT status FROM orders WHERE COALESCE(is_archived,0) = 0').all();
  const customers = db.prepare('SELECT COUNT(*) AS cnt FROM customers WHERE COALESCE(is_archived,0) = 0').get().cnt;
  const outstanding = db.prepare("SELECT COALESCE(SUM(MAX(0, grand_total - COALESCE(credit_total,0) - paid_amount)),0) AS s FROM invoices WHERE COALESCE(invoice_status,'Issued') NOT IN ('Draft','Cancelled')").get().s;
  const materials = db.prepare('SELECT quantity, unit_cost, reorder_level FROM materials WHERE COALESCE(is_archived,0) = 0').all();
  const invValue = r2(materials.reduce((s, m) => s + Number(m.quantity || 0) * Number(m.unit_cost || 0), 0));

  const statusMap = {};
  for (const o of orders) statusMap[o.status] = (statusMap[o.status] || 0) + 1;

  res.json({
    kpis: {
      totalRevenue: pnl.kpis.netSales,
      totalExpenses: pnl.kpis.operatingExpenses,
      grossProfit: pnl.kpis.grossProfit,
      netProfit: pnl.kpis.netProfit,
      totalOrders: orders.length,
      completedOrders: orders.filter((o) => o.status === 'Completed' || o.status === 'Delivered').length,
      pendingOrders: orders.filter((o) => !['Completed', 'Delivered', 'Cancelled'].includes(o.status)).length,
      outstandingPayments: r2(outstanding),
      inventoryValue: invValue,
      customerCount: customers,
    },
    charts: {
      orderStatus: Object.entries(statusMap).map(([status, count]) => ({ status, count })),
      lowStockCount: materials.filter((m) => Number(m.quantity) <= Number(m.reorder_level)).length,
    },
    catalog: REPORT_CATALOG,
  });
});

router.get('/catalog', (req, res) => {
  const favs = db.prepare('SELECT report_id FROM report_favourites WHERE user_key = ?').all(req.user.username).map((f) => f.report_id);
  res.json({ catalog: REPORT_CATALOG.map((r) => ({ ...r, isFavourite: favs.includes(r.id) })) });
});

router.post('/favourites/:reportId', (req, res) => {
  const exists = db.prepare('SELECT 1 FROM report_favourites WHERE user_key = ? AND report_id = ?').get(req.user.username, req.params.reportId);
  if (exists) db.prepare('DELETE FROM report_favourites WHERE user_key = ? AND report_id = ?').run(req.user.username, req.params.reportId);
  else db.prepare('INSERT INTO report_favourites (user_key, report_id) VALUES (?, ?)').run(req.user.username, req.params.reportId);
  res.json({ isFavourite: !exists });
});

router.get('/run/:reportId', (req, res) => {
  const { from = '', to = '' } = req.query;
  res.json({ reportId: req.params.reportId, from, to, generatedAt: new Date().toISOString(), ...runReport(req.params.reportId, from, to) });
});

// Custom Reports Builder & Saved Reports
router.get('/saved', (_req, res) => {
  res.json({ saved: db.prepare('SELECT * FROM saved_reports ORDER BY created_at DESC').all() });
});

router.post('/saved', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.dataSource) return res.status(400).json({ message: 'Report name and data source are required.' });
  const id = uid('sr');
  db.prepare('INSERT INTO saved_reports (id, name, data_source, columns_json, filters_json, group_by, sort_by, aggregation, chart_type, owner) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, b.name, b.dataSource, JSON.stringify(b.columns || []), JSON.stringify(b.filters || {}), b.groupBy || null, b.sortBy || null, b.aggregation || 'sum', b.chartType || 'bar', req.user.fullName || req.user.username);
  res.status(201).json({ savedReport: db.prepare('SELECT * FROM saved_reports WHERE id = ?').get(id) });
});

router.get('/scheduled', (_req, res) => {
  res.json({ schedules: db.prepare('SELECT * FROM report_schedules ORDER BY created_at DESC').all() });
});

router.post('/scheduled', (req, res) => {
  const b = req.body || {};
  if (!b.reportName) return res.status(400).json({ message: 'Report name is required.' });
  const id = uid('rsch');
  db.prepare('INSERT INTO report_schedules (id, report_id, report_name, frequency, format, recipients, next_run_date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, b.reportId || 'custom', b.reportName, b.frequency || 'Monthly', b.format || 'CSV', b.recipients || '', b.nextRunDate || '2027-01-31', req.user.fullName || req.user.username);
  res.status(201).json({ schedule: db.prepare('SELECT * FROM report_schedules WHERE id = ?').get(id) });
});

router.get('/exports', (_req, res) => {
  res.json({ exports: db.prepare('SELECT * FROM report_export_history ORDER BY created_at DESC LIMIT 100').all() });
});

router.post('/exports', (req, res) => {
  const b = req.body || {};
  const id = uid('rexp');
  const exportNo = `EXP-${Date.now().toString().slice(-6)}`;
  db.prepare('INSERT INTO report_export_history (id, export_no, report_id, report_name, file_format, date_range, row_count, requested_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, exportNo, b.reportId || 'custom', b.reportName || 'Report', b.fileFormat || 'CSV', b.dateRange || 'All Time', Number(b.rowCount || 0), req.user.fullName || req.user.username);
  res.status(201).json({ exportRecord: db.prepare('SELECT * FROM report_export_history WHERE id = ?').get(id) });
});

router.get('/comparison', (req, res) => {
  const { p1From = '2026-12-01', p1To = '2026-12-31', p2From = '2026-11-01', p2To = '2026-11-30' } = req.query;
  const r1 = runReport('profit-loss', p1From, p1To).kpis;
  const r2k = runReport('profit-loss', p2From, p2To).kpis;
  const metrics = ['netSales', 'operatingExpenses', 'grossProfit', 'netProfit'].map((k) => {
    const cur = Number(r1[k] || 0);
    const prev = Number(r2k[k] || 0);
    const diff = r2(cur - prev);
    const pct = prev !== 0 ? r2((diff / Math.abs(prev)) * 100) : null;
    return { metric: k, current: cur, previous: prev, difference: diff, pctChange: pct };
  });
  res.json({ period1: `${p1From} to ${p1To}`, period2: `${p2From} to ${p2To}`, metrics });
});

router.get('/financial-summary', (_req, res) => {
  const pnl = runReport('profit-loss').kpis;
  const receivables = r2(db.prepare("SELECT COALESCE(SUM(MAX(0, grand_total - COALESCE(credit_total,0) - paid_amount)),0) AS s FROM invoices WHERE COALESCE(invoice_status,'Issued') NOT IN ('Draft','Cancelled')").get().s);
  const payables = r2(db.prepare('SELECT COALESCE(SUM(MAX(0, balance_due)),0) AS s FROM suppliers').get().s);
  const advances = r2(db.prepare('SELECT COALESCE(SUM(available_amount),0) AS s FROM customer_advances').get().s);
  const invValue = r2(db.prepare('SELECT COALESCE(SUM(quantity * unit_cost),0) AS s FROM materials WHERE COALESCE(is_archived,0)=0').get().s);
  const cashIn = r2(db.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE LOWER(method)='cash' AND COALESCE(direction,'Incoming')='Incoming' AND status!='Reversed'").get().s);
  const bankIn = r2(db.prepare("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE LOWER(method)!='cash' AND COALESCE(direction,'Incoming')='Incoming' AND status!='Reversed'").get().s);
  res.json({ pnl, balanceSheet: { receivables, payables, customerAdvances: advances, inventoryValue: invValue }, cashFlow: { cashCollections: cashIn, bankCardCollections: bankIn } });
});

export default router;
