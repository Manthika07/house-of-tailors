import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function logExpAct(expenseId, action, oldVal = '', newVal = '', reason = '', actor = 'Sinethyaa K.') {
  try {
    db.prepare('INSERT INTO expense_activity_logs (id, expense_id, action, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('xact'), expenseId, action, String(oldVal ?? ''), String(newVal ?? ''), reason || '', actor);
  } catch { /* non-blocking */ }
}

function getNextNo(prefix, table, col, start = 100) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 30`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function seedExpensesModule() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM expense_categories').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO expense_categories (id, code, name, subcategories_json, monthly_budget, description) VALUES (?, ?, ?, ?, ?, ?)');
      const cats = [
        ['xcat_rent', 'EXP-RENT', 'Rent & Property', ['Shop Rent', 'Warehouse Rent', 'Property Maintenance'], 250000, 'Branch showroom & workshop rent'],
        ['xcat_util', 'EXP-UTIL', 'Utilities', ['Electricity', 'Water', 'Internet', 'Telephone'], 65000, 'Electricity, water & telecom'],
        ['xcat_emp', 'EXP-EMP', 'Employee Expenses', ['Salaries', 'Allowances', 'Staff Welfare', 'Training'], 600000, 'Staff welfare & payroll related'],
        ['xcat_mat', 'EXP-MAT', 'Materials & Supplies', ['Office Supplies', 'Cleaning Supplies', 'Packaging', 'Fabric Purchase'], 120000, 'Consumables & emergency supplies'],
        ['xcat_eqp', 'EXP-EQP', 'Equipment', ['Sewing Machines', 'Tools', 'Equipment Repairs'], 45000, 'Workshop machines & tools'],
        ['xcat_mnt', 'EXP-MNT', 'Maintenance', ['Building Repairs', 'Machine Maintenance', 'IT Maintenance'], 35000, 'Preventive & corrective maintenance'],
        ['xcat_trn', 'EXP-TRN', 'Transportation', ['Fuel', 'Delivery', 'Vehicle Maintenance'], 40000, 'Delivery & fuel expenses'],
        ['xcat_mkt', 'EXP-MKT', 'Marketing', ['Advertising', 'Social Media', 'Promotions'], 50000, 'Brand campaigns & promotions'],
        ['xcat_adm', 'EXP-ADM', 'Administration', ['Stationery', 'Printing', 'Licences'], 25000, 'General office admin'],
        ['xcat_pro', 'EXP-PRO', 'Professional Services', ['Accounting', 'Legal', 'Consultancy'], 40000, 'External advisory & audit'],
        ['xcat_bnk', 'EXP-BNK', 'Banking', ['Bank Charges', 'Transaction Fees'], 12000, 'POS merchant & bank fees'],
        ['xcat_oth', 'EXP-OTH', 'Other Expenses', ['Miscellaneous Business Expenses'], 20000, 'General operating costs'],
      ];
      for (const [id, code, name, subs, budget, desc] of cats) {
        ins.run(id, code, name, JSON.stringify(subs), budget, desc);
      }
    }

    // Backfill seeded expenses exp_1..exp_3
    const rows = db.prepare('SELECT * FROM expenses').all();
    rows.forEach((r, idx) => {
      if (!r.expense_no) {
        db.prepare(`
          UPDATE expenses SET
            expense_no = ?,
            title = COALESCE(title, description),
            total_amount = CASE WHEN COALESCE(total_amount,0) = 0 THEN amount ELSE total_amount END,
            paid_amount = CASE WHEN COALESCE(paid_amount,0) = 0 THEN amount ELSE paid_amount END,
            payee_name = COALESCE(payee_name, ?),
            approval_status = COALESCE(approval_status, 'Approved'),
            payment_status = COALESCE(payment_status, 'Paid'),
            approved_by = COALESCE(approved_by, 'Sinethyaa K.'),
            invoice_no = COALESCE(invoice_no, receipt_ref)
          WHERE id = ?
        `).run(`EXP-2026-${String(101 + idx).padStart(3, '0')}`, r.category === 'Utilities' ? 'Ceylon Electricity Board' : r.category === 'Fabric Purchase' ? 'Lanka Looms Ltd' : 'Juki Lanka Services', r.id);
      }
    });

    if (db.prepare('SELECT COUNT(*) AS cnt FROM expense_activity_logs').get().cnt === 0) {
      logExpAct('exp_1', 'Expense Approved', 'Pending Approval', 'Approved', 'Seeded utility bill', 'Sinethyaa K.');
    }
  } catch (err) {
    console.warn('Expenses seed warning:', err.message);
  }
}

seedExpensesModule();

// =========================================================================
// 1. EXPENSE DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);
  const all = db.prepare('SELECT * FROM expenses WHERE COALESCE(is_archived,0) = 0 ORDER BY expense_date DESC').all();

  const totalExpenses = r2(all.reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0));
  const monthExpenses = r2(all.filter((e) => String(e.expense_date).slice(0, 7) === thisMonth).reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0));
  const todayExpenses = r2(all.filter((e) => e.expense_date === today).reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0));

  const byCatMap = {};
  const byMethodMap = {};
  for (const e of all) {
    const amt = Number(e.total_amount || e.amount || 0);
    byCatMap[e.category] = r2((byCatMap[e.category] || 0) + amt);
    byMethodMap[e.payment_method || 'Cash'] = r2((byMethodMap[e.payment_method || 'Cash'] || 0) + amt);
  }

  res.json({
    kpis: {
      totalExpenses,
      monthExpenses,
      todayExpenses,
      pendingApprovals: all.filter((e) => e.approval_status === 'Pending Approval').length,
      approvedCount: all.filter((e) => e.approval_status === 'Approved').length,
      rejectedCount: all.filter((e) => e.approval_status === 'Rejected').length,
      unpaidAmount: r2(all.reduce((s, e) => s + Math.max(0, Number(e.total_amount || e.amount || 0) - Number(e.paid_amount || 0)), 0)),
      paidAmount: r2(all.reduce((s, e) => s + Number(e.paid_amount || 0), 0)),
    },
    charts: {
      byCategory: Object.entries(byCatMap).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
      byMethod: Object.entries(byMethodMap).map(([method, amount]) => ({ method, amount })),
    },
    recentExpenses: all.slice(0, 8),
    pendingList: all.filter((e) => e.approval_status === 'Pending Approval').slice(0, 6),
    upcomingPayments: all.filter((e) => e.approval_status === 'Approved' && e.payment_status !== 'Paid').slice(0, 6),
  });
});

// =========================================================================
// 2. EXPENSES CRUD, APPROVALS, PAYMENTS & ARCHIVE
// =========================================================================
router.get('/expenses', (req, res) => {
  const archived = req.query.archived === '1';
  const rows = db.prepare(`
    SELECT e.*,
           (SELECT COUNT(*) FROM expense_attachments ea WHERE ea.expense_id = e.id) AS receipt_count
    FROM expenses e
    WHERE COALESCE(e.is_archived, 0) = ?
    ORDER BY e.expense_date DESC, e.created_at DESC
  `).all(archived ? 1 : 0);
  res.json({ expenses: rows });
});

router.get('/expenses/:id', (req, res) => {
  const expense = db.prepare('SELECT * FROM expenses WHERE id = ? OR expense_no = ?').get(req.params.id, req.params.id);
  if (!expense) return res.status(404).json({ message: 'Expense not found.' });
  const attachments = db.prepare('SELECT * FROM expense_attachments WHERE expense_id = ? ORDER BY created_at DESC').all(expense.id);
  const approvals = db.prepare('SELECT * FROM expense_approvals WHERE expense_id = ? ORDER BY created_at DESC').all(expense.id);
  const payments = db.prepare(`
    SELECT ep.*, p.tx_code, p.receipt_no
    FROM expense_payments ep
    JOIN payments p ON p.id = ep.payment_id
    WHERE ep.expense_id = ? ORDER BY ep.created_at DESC
  `).all(expense.id);
  const activities = db.prepare('SELECT * FROM expense_activity_logs WHERE expense_id = ? ORDER BY created_at DESC').all(expense.id);
  res.json({ expense, attachments, approvals, payments, activities });
});

router.post('/expenses', (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category || !b.amount) {
    return res.status(400).json({ message: 'Title, category, and amount are required.' });
  }
  const baseAmt = r2(b.amount);
  const discount = r2(b.discount || 0);
  const tax = r2(b.tax || 0);
  const addChg = r2(b.additionalCharges || 0);
  const total = r2(Math.max(0, baseAmt - discount + tax + addChg));

  // Duplicate invoice/receipt reference warning check
  let duplicateWarning = '';
  const invRef = String(b.invoiceNo || b.receiptRef || '').trim();
  if (invRef) {
    const dup = db.prepare('SELECT expense_no FROM expenses WHERE LOWER(invoice_no) = LOWER(?) OR LOWER(receipt_ref) = LOWER(?)').get(invRef, invRef);
    if (dup) duplicateWarning = `Possible duplicate reference "${invRef}" matches ${dup.expense_no}`;
  }

  const id = uid('exp');
  const expNo = getNextNo(`EXP-${new Date().getFullYear()}-`, 'expenses', 'expense_no', 103);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const approvalStatus = b.saveAsDraft ? 'Draft' : 'Pending Approval';

  db.prepare(`
    INSERT INTO expenses (
      id, expense_no, expense_date, title, category, subcategory, description, branch,
      payee_type, payee_name, supplier_id, contact_number, invoice_no, receipt_ref,
      amount, discount, tax, additional_charges, total_amount, paid_amount,
      payment_method, approval_status, payment_status, is_recurring, recurrence_frequency, recorded_by
    ) VALUES (?, ?, COALESCE(?, date('now')), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'Unpaid', ?, ?, ?)
  `).run(
    id, expNo, b.expenseDate || null, b.title, b.category, b.subcategory || '', b.description || b.title,
    b.branch || 'Colombo 07 - Flagship', b.payeeType || 'Service Provider', b.payeeName || '', b.supplierId || null,
    b.contactNumber || '', invRef || null, invRef || null,
    baseAmt, discount, tax, addChg, total, b.paymentMethod || 'Cash', approvalStatus,
    b.isRecurring ? 1 : 0, b.recurrenceFrequency || null, actor
  );

  logExpAct(id, 'Expense Created', '', `${expNo} — LKR ${total.toLocaleString()} (${approvalStatus})`, duplicateWarning, actor);
  logAudit(req.user.username, 'Created Expense', 'Expenses', `${expNo} - ${b.title}`);
  res.status(201).json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(id), duplicateWarning });
});

// Guard: Approved expenses cannot be silently modified!
router.put('/expenses/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Expense not found.' });
  if (ex.approval_status === 'Approved') {
    return res.status(400).json({ message: 'Approved expenses cannot be silently modified. Use authorised correction or archive workflow.' });
  }
  const b = req.body || {};
  const total = r2(Math.max(0, r2(b.amount ?? ex.amount) - r2(b.discount ?? ex.discount) + r2(b.tax ?? ex.tax) + r2(b.additionalCharges ?? ex.additional_charges)));
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    UPDATE expenses SET title=?, category=?, subcategory=?, description=?, payee_name=?, invoice_no=?, amount=?, discount=?, tax=?, additional_charges=?, total_amount=?, approval_status=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.title ?? ex.title, b.category ?? ex.category, b.subcategory ?? ex.subcategory, b.description ?? ex.description,
    b.payeeName ?? ex.payee_name, b.invoiceNo ?? ex.invoice_no, r2(b.amount ?? ex.amount),
    r2(b.discount ?? ex.discount), r2(b.tax ?? ex.tax), r2(b.additionalCharges ?? ex.additional_charges),
    total, b.submitForApproval ? 'Pending Approval' : ex.approval_status, ex.id
  );
  logExpAct(ex.id, 'Expense Updated', String(ex.total_amount), String(total), b.reason || '', actor);
  res.json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(ex.id) });
});

router.post('/expenses/:id/decision', (req, res) => {
  const ex = db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Expense not found.' });
  const { decision, comment = '' } = req.body || {};
  const map = { approve: 'Approved', reject: 'Rejected', correction: 'Correction Requested' };
  const nextStatus = map[decision];
  if (!nextStatus) return res.status(400).json({ message: 'Invalid decision.' });
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare("UPDATE expenses SET approval_status=?, approved_by=?, approved_at=datetime('now'), approval_notes=? WHERE id=?")
    .run(nextStatus, actor, comment, ex.id);
  db.prepare('INSERT INTO expense_approvals (id, expense_id, decision, comment, decided_by) VALUES (?, ?, ?, ?, ?)')
    .run(uid('xap'), ex.id, nextStatus, comment, actor);
  logExpAct(ex.id, `Status: ${nextStatus}`, ex.approval_status, nextStatus, comment, actor);
  res.json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(ex.id) });
});

// Pay expense -> writes ONE outgoing entry into central `payments` ledger!
router.post('/expenses/:id/pay', (req, res) => {
  const ex = db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Expense not found.' });
  if (ex.approval_status !== 'Approved') {
    return res.status(400).json({ message: 'Only APPROVED expenses can be paid.' });
  }
  const amount = r2(req.body?.amount || 0);
  const outstanding = r2(Math.max(0, Number(ex.total_amount || ex.amount) - Number(ex.paid_amount || 0)));
  if (amount <= 0) return res.status(400).json({ message: 'Payment amount must be greater than zero.' });
  if (amount > outstanding) return res.status(400).json({ message: `Amount exceeds remaining balance (LKR ${outstanding}).` });

  const method = req.body?.method || ex.payment_method || 'Cash';
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const payId = uid('pay');
  const txCode = getNextNo(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code', 1000);
  const vchNo = getNextNo(`EXP-VCH-`, 'payments', 'receipt_no', 100);
  const accId = String(method).toLowerCase() === 'cash' ? 'acc_cash' : String(method).toLowerCase().includes('bank') ? 'acc_bank' : 'acc_card';

  db.prepare(`
    INSERT INTO payments (id, tx_code, receipt_no, supplier_id, amount, payment_type, direction, method, account_id, status, recorded_by, approved_by, description, reference_type, reference_id, transaction_ref)
    VALUES (?, ?, ?, ?, ?, 'Expense Payment', 'Outgoing', ?, ?, 'Confirmed', ?, ?, ?, 'Expense', ?, ?)
  `).run(payId, txCode, vchNo, ex.supplier_id || null, amount, method, accId, actor, actor, `Expense ${ex.expense_no}: ${ex.title}`, ex.id, req.body?.transactionRef || null);

  db.prepare('INSERT INTO expense_payments (id, expense_id, payment_id, amount, method, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('xpy'), ex.id, payId, amount, method, req.body?.notes || '', actor);

  const nextPaid = r2(Number(ex.paid_amount || 0) + amount);
  const nextPayStatus = nextPaid >= Number(ex.total_amount || ex.amount) ? 'Paid' : 'Partial';
  db.prepare("UPDATE expenses SET paid_amount=?, payment_status=?, updated_at=datetime('now') WHERE id=?").run(nextPaid, nextPayStatus, ex.id);

  logExpAct(ex.id, 'Payment Recorded', ex.payment_status, nextPayStatus, `${vchNo} — LKR ${amount.toLocaleString()} (${method})`, actor);
  res.status(201).json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(ex.id) });
});

router.post('/expenses/:id/archive', (req, res) => {
  const ex = db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Expense not found.' });
  const reason = String(req.body?.reason || 'Archived').trim();
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare("UPDATE expenses SET is_archived=1, archived_at=datetime('now'), archived_by=?, archive_reason=? WHERE id=?").run(actor, reason, ex.id);
  logExpAct(ex.id, 'Expense Archived', 'Active', 'Archived', reason, actor);
  res.json({ ok: true });
});

router.post('/expenses/:id/restore', (req, res) => {
  db.prepare('UPDATE expenses SET is_archived=0, archived_at=NULL, archived_by=NULL, archive_reason=NULL WHERE id=?').run(req.params.id);
  logExpAct(req.params.id, 'Expense Restored', 'Archived', 'Active', '', req.user.fullName || req.user.username);
  res.json({ ok: true });
});

// =========================================================================
// 3. CATEGORIES, RECEIPTS, PAYMENTS, REPORTS, HISTORY
// =========================================================================
router.get('/categories', (_req, res) => {
  const categories = db.prepare('SELECT * FROM expense_categories ORDER BY name ASC').all();
  res.json({ categories });
});

router.post('/categories', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Category name is required.' });
  const id = uid('xcat');
  db.prepare('INSERT INTO expense_categories (id, code, name, subcategories_json, monthly_budget, description) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, (b.code || `EXP-${Math.floor(100 + Math.random() * 900)}`).toUpperCase(), b.name, JSON.stringify(b.subcategories || []), Number(b.monthlyBudget || 0), b.description || '');
  res.status(201).json({ category: db.prepare('SELECT * FROM expense_categories WHERE id = ?').get(id) });
});

router.get('/receipts', (_req, res) => {
  const attachments = db.prepare(`
    SELECT ea.*, e.expense_no, e.title AS expense_title, e.payee_name
    FROM expense_attachments ea JOIN expenses e ON e.id = ea.expense_id
    ORDER BY ea.created_at DESC
  `).all();
  res.json({ attachments });
});

router.post('/receipts', (req, res) => {
  const b = req.body || {};
  if (!b.expenseId || !b.fileName) return res.status(400).json({ message: 'Expense and file name are required.' });
  const id = uid('xatt');
  const attNo = getNextNo('ERCP-', 'expense_attachments', 'attachment_no', 100);
  db.prepare('INSERT INTO expense_attachments (id, attachment_no, expense_id, doc_type, file_name, reference_no, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, attNo, b.expenseId, b.docType || 'Receipt', b.fileName, b.referenceNo || '', req.user.fullName || req.user.username);
  logExpAct(b.expenseId, 'Receipt Uploaded', '', b.fileName, b.docType || 'Receipt', req.user.fullName || req.user.username);
  res.status(201).json({ attachment: db.prepare('SELECT * FROM expense_attachments WHERE id = ?').get(id) });
});

router.get('/payments', (_req, res) => {
  const payments = db.prepare(`
    SELECT ep.*, e.expense_no, e.title AS expense_title, e.payee_name, e.total_amount, e.paid_amount, e.payment_status, p.tx_code, p.receipt_no
    FROM expense_payments ep
    JOIN expenses e ON e.id = ep.expense_id
    JOIN payments p ON p.id = ep.payment_id
    ORDER BY ep.created_at DESC
  `).all();
  res.json({ payments });
});

router.get('/history', (_req, res) => {
  const activities = db.prepare(`
    SELECT a.*, e.expense_no, e.title AS expense_title
    FROM expense_activity_logs a LEFT JOIN expenses e ON e.id = a.expense_id
    ORDER BY a.created_at DESC LIMIT 150
  `).all();
  res.json({ activities });
});

router.get('/reports', (req, res) => {
  const { type = 'category' } = req.query;
  const exps = db.prepare('SELECT * FROM expenses').all();
  const cats = db.prepare('SELECT * FROM expense_categories').all();

  let rows = [];
  if (type === 'budget') {
    rows = cats.map((c) => {
      const actual = r2(exps.filter((e) => e.category === c.name && !e.is_archived).reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0));
      return { category: c.name, monthly_budget: c.monthly_budget, actual_spent: actual, variance: r2(c.monthly_budget - actual) };
    });
  } else if (type === 'method') {
    const map = {};
    for (const e of exps) map[e.payment_method || 'Cash'] = r2((map[e.payment_method || 'Cash'] || 0) + Number(e.total_amount || e.amount || 0));
    rows = Object.entries(map).map(([method, amount]) => ({ method, amount }));
  } else if (type === 'payee') {
    const map = {};
    for (const e of exps) map[e.payee_name || 'General'] = r2((map[e.payee_name || 'General'] || 0) + Number(e.total_amount || e.amount || 0));
    rows = Object.entries(map).map(([payee, amount]) => ({ payee, amount }));
  } else {
    const map = {};
    for (const e of exps) map[e.category] = r2((map[e.category] || 0) + Number(e.total_amount || e.amount || 0));
    rows = Object.entries(map).map(([category, total]) => ({ category, total }));
  }
  res.json({ type, rows });
});

export default router;
