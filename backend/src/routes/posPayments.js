import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function nextNo(prefix, table, col, start = 100, pad = 4) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 40`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(pad, '0')}`;
}

function addMonths(dateStr, m) {
  const d = new Date(dateStr || Date.now());
  d.setMonth(d.getMonth() + Number(m));
  return d.toISOString().slice(0, 10);
}

function seedPosPayments() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM credit_settings').get().cnt === 0) {
      db.prepare('INSERT INTO credit_settings (id) VALUES (?)').run('default');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_numbering_configs').get().cnt === 0) {
      db.prepare('INSERT INTO payment_numbering_configs (id) VALUES (?)').run('default');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_bank_configs').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO payment_bank_configs (id, bank_name, branch, account_name, account_no, is_default) VALUES (?, ?, ?, ?, ?, ?)');
      ins.run('bnk_1', 'Commercial Bank of Ceylon', 'Nugegoda', 'House of Tailors (Pvt) Ltd', '8001977001', 1);
      ins.run('bnk_2', 'Sampath Bank PLC', 'Colombo 07', 'House of Tailors (Pvt) Ltd', '1002977002', 0);
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_gateway_configs').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO payment_gateway_configs (id, code, provider_name, channel, mode, fee_pct, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('gw_1', 'PAYHERE', 'PayHere Sri Lanka', 'Online Payment', 'Not Connected', 2.5, 'Pending Setup', 'Configure merchant credentials before live gateway charges.');
      ins.run('gw_2', 'FRIMI', 'FriMi Digital Wallet', 'Digital Wallet', 'Not Connected', 1.5, 'Pending Setup', 'Manual reference recording active until API credentials are configured.');
      ins.run('gw_3', 'POS-EDC', 'Bank Card EDC Terminal', 'Credit / Debit Card', 'Manual Ref', 1.8, 'Active', 'Cashier records terminal approval/last-4 digits manually.');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_fee_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO payment_fee_rules (id, method_name, fee_type, fee_value, paid_by) VALUES (?, ?, ?, ?, ?)');
      ins.run('fee_1', 'Credit Card', 'Percentage', 1.8, 'Business');
      ins.run('fee_2', 'Debit Card', 'Percentage', 1.2, 'Business');
      ins.run('fee_3', 'Online Payment', 'Percentage', 2.5, 'Business');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_approval_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO payment_approval_rules (id, rule_name, applies_to, threshold_lkr, approver_role) VALUES (?, ?, ?, ?, ?)');
      ins.run('apr_1', 'Large Refund Authorisation', 'Refund', 15000, 'Admin');
      ins.run('apr_2', 'High Credit Limit Approval', 'Credit Limit', 50000, 'Admin');
      ins.run('apr_3', 'Advance Transfer Approval', 'Advance Transfer', 10000, 'Manager');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM gift_vouchers').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO gift_vouchers (id, code, original_value, remaining_balance, expires_at, notes) VALUES (?, ?, ?, ?, ?, ?)');
      ins.run('gv_1', 'GV-HOT-1001', 10000, 10000, '2027-12-31', 'Corporate gifting voucher');
      ins.run('gv_2', 'GV-HOT-1002', 5000, 5000, '2027-06-30', 'Holiday gift voucher');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM credit_accounts').get().cnt === 0) {
      const cus = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0)=0 LIMIT 2').all();
      if (cus[0]) {
        db.prepare('INSERT INTO credit_accounts (id, account_no, customer_id, credit_limit, outstanding_balance, credit_period_days) VALUES (?, ?, ?, ?, ?, ?)')
          .run('cacc_1', 'HOT-CR-0001', cus[0].id, 100000, 25000, 30);
        db.prepare('INSERT INTO credit_limits_history (id, account_id, old_limit, new_limit, reason, actor) VALUES (?, ?, 0, 100000, ?, ?)')
          .run(uid('clh'), 'cacc_1', 'Initial approved credit account', 'Sinethyaa K.');
        db.prepare("INSERT INTO credit_sales (id, credit_sale_no, account_id, customer_id, principal_amount, down_payment, settled_amount, balance_due, due_date, arrangement_type, status) VALUES ('csal_1', 'CRD-SL-0101', 'cacc_1', ?, 30000, 5000, 0, 25000, '2027-01-29', 'Installment', 'Open')")
          .run(cus[0].id);
        const insI = db.prepare('INSERT INTO credit_installments (id, credit_sale_id, installment_no, due_date, scheduled_amount) VALUES (?, ?, ?, ?, ?)');
        insI.run(uid('cins'), 'csal_1', 1, '2027-01-29', 10000);
        insI.run(uid('cins'), 'csal_1', 2, '2027-02-28', 10000);
        insI.run(uid('cins'), 'csal_1', 3, '2027-03-30', 5000);
      }
      if (cus[1]) {
        db.prepare('INSERT INTO credit_accounts (id, account_no, customer_id, credit_limit, outstanding_balance, credit_period_days) VALUES (?, ?, ?, ?, ?, ?)')
          .run('cacc_2', 'HOT-CR-0002', cus[1].id, 75000, 0, 30);
      }
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM credit_applications').get().cnt === 0) {
      const c = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0)=0 LIMIT 1 OFFSET 2').get();
      if (c) {
        db.prepare("INSERT INTO credit_applications (id, app_no, customer_id, requested_limit, credit_period_days, justification) VALUES ('capp_1', 'CR-APP-101', ?, 50000, 30, 'Regular corporate suiting orders')")
          .run(c.id);
      }
    }
  } catch (err) {
    console.warn('POS payments seed warning:', err.message);
  }
}

seedPosPayments();

// =========================================================================
// 1. CONSOLIDATED POS PAYMENT DASHBOARD (Real Central Ledger KPIs!)
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const pays = db.prepare('SELECT * FROM payments').all();
  const advs = db.prepare('SELECT * FROM customer_advances').all();
  const caccs = db.prepare('SELECT * FROM credit_accounts').all();
  const csales = db.prepare('SELECT * FROM credit_sales').all();
  const refunds = db.prepare('SELECT * FROM pos_refunds').all();
  const today = new Date().toISOString().slice(0, 10);

  const byMethodMap = {};
  for (const p of pays) {
    const k = p.method || 'Cash';
    byMethodMap[k] = r2((byMethodMap[k] || 0) + Number(p.amount || 0));
  }

  const overdueSales = csales.filter((s) => s.status === 'Open' && s.balance_due > 0 && s.due_date < today);

  res.json({
    kpis: {
      totalCollected: r2(pays.reduce((s, p) => s + Number(p.amount || 0), 0)),
      cashCollected: r2(pays.filter((p) => String(p.method).toLowerCase().includes('cash')).reduce((s, p) => s + Number(p.amount || 0), 0)),
      cardCollected: r2(pays.filter((p) => String(p.method).toLowerCase().includes('card')).reduce((s, p) => s + Number(p.amount || 0), 0)),
      bankTransfers: r2(pays.filter((p) => String(p.method).toLowerCase().includes('bank')).reduce((s, p) => s + Number(p.amount || 0), 0)),
      onlineCollected: r2(pays.filter((p) => String(p.method).toLowerCase().includes('online') || String(p.method).toLowerCase().includes('digital')).reduce((s, p) => s + Number(p.amount || 0), 0)),
      advancesReceived: r2(advs.reduce((s, a) => s + Number(a.original_amount || 0), 0)),
      unallocatedAdvances: r2(advs.reduce((s, a) => s + Number(a.available_amount || 0), 0)),
      outstandingCredit: r2(caccs.reduce((s, c) => s + Number(c.outstanding_balance || 0), 0)),
      totalCreditSales: r2(csales.reduce((s, c) => s + Number(c.principal_amount || 0), 0)),
      overdueCredit: r2(overdueSales.reduce((s, c) => s + Number(c.balance_due || 0), 0)),
      totalRefunds: r2(refunds.reduce((s, r) => s + Number(r.amount || 0), 0)),
    },
    byMethod: Object.entries(byMethodMap).map(([method, total]) => ({ method, total })),
    paymentCount: pays.length,
  });
});

// =========================================================================
// 2. ADVANCE PAYMENT MANAGEMENT (Backed by central `payments` + `customer_advances`!)
// =========================================================================
router.get('/advances/dashboard', (_req, res) => {
  const advs = db.prepare(`
    SELECT a.*, c.full_name, c.phone, o.order_no
    FROM customer_advances a
    JOIN customers c ON c.id = a.customer_id
    LEFT JOIN orders o ON o.id = a.order_id
    ORDER BY a.created_at DESC
  `).all();
  res.json({
    kpis: {
      totalCount: advs.length,
      totalReceived: r2(advs.reduce((s, a) => s + Number(a.original_amount || 0), 0)),
      totalAllocated: r2(advs.reduce((s, a) => s + Number(a.allocated_amount || 0), 0)),
      totalRefunded: r2(advs.reduce((s, a) => s + Number(a.refunded_amount || 0), 0)),
      totalAvailable: r2(advs.reduce((s, a) => s + Number(a.available_amount || 0), 0)),
      unallocatedCount: advs.filter((a) => a.available_amount > 0).length,
    },
    advances: advs,
  });
});

router.get('/advances', (req, res) => {
  const { scope = '' } = req.query;
  let rows = db.prepare(`
    SELECT a.*, c.full_name, c.phone, o.order_no, p.receipt_no
    FROM customer_advances a
    JOIN customers c ON c.id = a.customer_id
    LEFT JOIN orders o ON o.id = a.order_id
    LEFT JOIN payments p ON p.id = a.payment_id
    ORDER BY a.created_at DESC
  `).all();
  if (scope === 'unallocated') rows = rows.filter((a) => Number(a.available_amount) > 0);
  if (scope === 'orders') rows = rows.filter((a) => Boolean(a.order_id));
  if (scope === 'refunded') rows = rows.filter((a) => Number(a.refunded_amount) > 0);
  res.json({ advances: rows });
});

router.post('/advances', (req, res) => {
  const b = req.body || {};
  const amount = r2(b.amount);
  if (!b.customerId || amount <= 0) return res.status(400).json({ message: 'Customer and positive advance amount are required.' });
  const payId = uid('pay');
  const advId = uid('adv');
  const rcpNo = nextNo('RCP-2026-', 'payments', 'receipt_no', 950, 4);
  const advNo = nextNo('ADV-2026-', 'customer_advances', 'advance_no', 100, 4);
  const actor = req.user.fullName || req.user.username;

  // 1. Central payments ledger row
  db.prepare(`
    INSERT INTO payments (id, receipt_no, order_id, customer_id, amount, payment_type, method, arrangement_type, transaction_ref, notes)
    VALUES (?, ?, ?, ?, ?, 'Advance', ?, 'Advance', ?, ?)
  `).run(payId, rcpNo, b.orderId || null, b.customerId, amount, b.method || 'Cash', b.referenceNo || null, b.notes || b.category || 'Order booking advance');

  // 2. Linked customer_advances record
  db.prepare(`
    INSERT INTO customer_advances (id, advance_no, payment_id, customer_id, order_id, original_amount, allocated_amount, refunded_amount, available_amount, method, status, advance_category, notes)
    VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 'Unallocated', ?, ?)
  `).run(advId, advNo, payId, b.customerId, b.orderId || null, amount, amount, b.method || 'Cash', b.category || 'Order Booking Advance', b.notes || '');

  logAudit(actor, 'Received Advance', 'Payments', `${advNo} / ${rcpNo}: LKR ${amount}`);
  res.status(201).json({ advance: db.prepare('SELECT * FROM customer_advances WHERE id=?').get(advId), receiptNo: rcpNo });
});

router.post('/advances/:id/allocate', (req, res) => {
  const { invoiceId, amount } = req.body || {};
  const amt = r2(amount);
  const adv = db.prepare('SELECT * FROM customer_advances WHERE id=?').get(req.params.id);
  if (!adv) return res.status(404).json({ message: 'Advance not found.' });
  if (!invoiceId || amt <= 0) return res.status(400).json({ message: 'Invoice and positive amount are required.' });
  if (amt > Number(adv.available_amount)) return res.status(400).json({ message: `Cannot allocate more than available balance (LKR ${adv.available_amount}).` });

  const newAlloc = r2(Number(adv.allocated_amount) + amt);
  const newAvail = r2(Number(adv.available_amount) - amt);
  const st = newAvail === 0 ? 'Fully Allocated' : 'Partially Allocated';
  db.prepare("UPDATE customer_advances SET allocated_amount=?, available_amount=?, status=?, updated_at=datetime('now') WHERE id=?").run(newAlloc, newAvail, st, adv.id);
  db.prepare('INSERT INTO payment_allocations (id, payment_id, invoice_id, order_id, allocated_amount, notes) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid('pal'), adv.payment_id, invoiceId, adv.order_id || null, amt, `Allocated from ${adv.advance_no}`);
  const inv = db.prepare('SELECT * FROM invoices WHERE id=?').get(invoiceId);
  if (inv) {
    const paid = r2(Number(inv.paid_amount || 0) + amt);
    const pStatus = paid >= Number(inv.grand_total || inv.total || 0) ? 'Paid' : 'Partial';
    db.prepare('UPDATE invoices SET paid_amount=?, payment_status=? WHERE id=?').run(paid, pStatus, inv.id);
  }
  res.json({ ok: true, available: newAvail, status: st });
});

router.post('/advances/:id/refund', (req, res) => {
  const { amount, reason = 'Advance refund' } = req.body || {};
  const amt = r2(amount);
  const adv = db.prepare('SELECT * FROM customer_advances WHERE id=?').get(req.params.id);
  if (!adv) return res.status(404).json({ message: 'Advance not found.' });
  if (amt <= 0 || amt > Number(adv.available_amount)) return res.status(400).json({ message: `Refund must be between 1 and available balance (${adv.available_amount}).` });

  const newRef = r2(Number(adv.refunded_amount) + amt);
  const newAvail = r2(Number(adv.available_amount) - amt);
  db.prepare("UPDATE customer_advances SET refunded_amount=?, available_amount=?, status=?, updated_at=datetime('now') WHERE id=?")
    .run(newRef, newAvail, newAvail === 0 ? 'Refunded' : 'Partially Refunded', adv.id);
  logAudit(req.user.fullName || req.user.username, 'Refunded Advance', 'Payments', `${adv.advance_no}: LKR ${amt} (${reason})`);
  res.json({ ok: true, available: newAvail });
});

// =========================================================================
// 3. CREDIT PAYMENT MANAGEMENT (With Limit Enforcement & Installments!)
// =========================================================================
router.get('/credit/dashboard', (_req, res) => {
  const accounts = db.prepare('SELECT ca.*, c.full_name, c.phone FROM credit_accounts ca JOIN customers c ON c.id = ca.customer_id').all();
  const sales = db.prepare('SELECT * FROM credit_sales').all();
  const installs = db.prepare('SELECT * FROM credit_installments').all();
  const apps = db.prepare("SELECT COUNT(*) AS cnt FROM credit_applications WHERE status='Pending'").get().cnt;
  const today = new Date().toISOString().slice(0, 10);
  const overdue = sales.filter((s) => s.status === 'Open' && s.balance_due > 0 && s.due_date < today);
  res.json({
    kpis: {
      creditCustomers: accounts.length,
      totalLimit: r2(accounts.reduce((s, a) => s + Number(a.credit_limit || 0), 0)),
      totalOutstanding: r2(accounts.reduce((s, a) => s + Number(a.outstanding_balance || 0), 0)),
      availableCredit: r2(accounts.reduce((s, a) => s + Math.max(0, Number(a.credit_limit) - Number(a.outstanding_balance)), 0)),
      pendingApps: apps,
      totalCreditSales: r2(sales.reduce((s, x) => s + Number(x.principal_amount || 0), 0)),
      overdueCount: overdue.length,
      overdueAmount: r2(overdue.reduce((s, x) => s + Number(x.balance_due || 0), 0)),
      pendingInstallments: installs.filter((i) => i.status !== 'Paid').length,
    },
    accounts,
  });
});

router.get('/credit/customers', (_req, res) => {
  const accounts = db.prepare(`
    SELECT ca.*, c.full_name, c.customer_code, c.phone, c.email,
           (ca.credit_limit - ca.outstanding_balance) AS available_credit
    FROM credit_accounts ca JOIN customers c ON c.id = ca.customer_id
    ORDER BY ca.outstanding_balance DESC
  `).all();
  res.json({ accounts });
});

router.get('/credit/applications', (_req, res) => {
  const applications = db.prepare(`
    SELECT a.*, c.full_name, c.phone
    FROM credit_applications a JOIN customers c ON c.id = a.customer_id
    ORDER BY a.submitted_at DESC
  `).all();
  res.json({ applications });
});

router.post('/credit/applications', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || Number(b.requestedLimit) <= 0) return res.status(400).json({ message: 'Customer and positive requested limit required.' });
  const id = uid('capp');
  const appNo = nextNo('CR-APP-', 'credit_applications', 'app_no', 101, 3);
  db.prepare('INSERT INTO credit_applications (id, app_no, customer_id, requested_limit, credit_period_days, justification) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, appNo, b.customerId, r2(b.requestedLimit), Number(b.creditPeriodDays || 30), b.justification || '');
  res.status(201).json({ application: db.prepare('SELECT * FROM credit_applications WHERE id=?').get(id) });
});

router.put('/credit/applications/:id', (req, res) => {
  const { status, reviewNote = '' } = req.body || {};
  if (!['Approved', 'Rejected'].includes(status)) return res.status(400).json({ message: 'Invalid status.' });
  const app = db.prepare('SELECT * FROM credit_applications WHERE id=?').get(req.params.id);
  if (!app) return res.status(404).json({ message: 'Application not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare("UPDATE credit_applications SET status=?, reviewed_by=?, review_note=?, decided_at=datetime('now') WHERE id=?").run(status, actor, reviewNote, app.id);

  if (status === 'Approved') {
    const existing = db.prepare('SELECT * FROM credit_accounts WHERE customer_id=?').get(app.customer_id);
    if (existing) {
      db.prepare('INSERT INTO credit_limits_history (id, account_id, old_limit, new_limit, reason, actor) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uid('clh'), existing.id, existing.credit_limit, app.requested_limit, `Approved ${app.app_no}`, actor);
      db.prepare('UPDATE credit_accounts SET credit_limit=?, credit_period_days=? WHERE id=?').run(app.requested_limit, app.credit_period_days, existing.id);
    } else {
      const accId = uid('cacc');
      const accNo = nextNo('HOT-CR-', 'credit_accounts', 'account_no', 2, 4);
      db.prepare('INSERT INTO credit_accounts (id, account_no, customer_id, credit_limit, outstanding_balance, credit_period_days, approved_by) VALUES (?, ?, ?, ?, 0, ?, ?)')
        .run(accId, accNo, app.customer_id, app.requested_limit, app.credit_period_days, actor);
      db.prepare('INSERT INTO credit_limits_history (id, account_id, old_limit, new_limit, reason, actor) VALUES (?, ?, 0, ?, ?, ?)')
        .run(uid('clh'), accId, app.requested_limit, `Approved ${app.app_no}`, actor);
    }
  }
  res.json({ ok: true });
});

router.put('/credit/limits/:accountId', (req, res) => {
  const { newLimit, reason = '' } = req.body || {};
  const acc = db.prepare('SELECT * FROM credit_accounts WHERE id=?').get(req.params.accountId);
  if (!acc) return res.status(404).json({ message: 'Credit account not found.' });
  const lim = r2(newLimit);
  if (lim < Number(acc.outstanding_balance)) {
    return res.status(400).json({ message: `New limit (${lim}) cannot be below current outstanding balance (${acc.outstanding_balance}).` });
  }
  db.prepare('INSERT INTO credit_limits_history (id, account_id, old_limit, new_limit, reason, actor) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid('clh'), acc.id, acc.credit_limit, lim, reason || 'Limit update', req.user.fullName || req.user.username);
  db.prepare('UPDATE credit_accounts SET credit_limit=? WHERE id=?').run(lim, acc.id);
  res.json({ ok: true });
});

router.get('/credit/sales', (_req, res) => {
  const sales = db.prepare(`
    SELECT s.*, ca.account_no, c.full_name, c.phone
    FROM credit_sales s JOIN credit_accounts ca ON ca.id = s.account_id JOIN customers c ON c.id = s.customer_id
    ORDER BY s.created_at DESC
  `).all();
  res.json({ sales });
});

router.post('/credit/sales', (req, res) => {
  const b = req.body || {};
  const acc = db.prepare('SELECT * FROM credit_accounts WHERE id=? OR customer_id=?').get(b.accountId || '', b.customerId || '');
  if (!acc) return res.status(404).json({ message: 'Customer does not have an approved credit account.' });
  if (acc.status !== 'Active') return res.status(400).json({ message: `Credit account is ${acc.status}.` });

  const principal = r2(b.principalAmount);
  const down = r2(b.downPayment || 0);
  const financed = r2(principal - down);
  const available = r2(Number(acc.credit_limit) - Number(acc.outstanding_balance));
  if (financed <= 0) return res.status(400).json({ message: 'Financed credit amount must be positive.' });
  if (financed > available) {
    return res.status(400).json({ message: `Credit limit exceeded! Available: LKR ${available}, Requested: LKR ${financed}.` });
  }

  const id = uid('csal');
  const sNo = nextNo('CRD-SL-', 'credit_sales', 'credit_sale_no', 101, 4);
  const dueDate = b.dueDate || new Date(Date.now() + Number(acc.credit_period_days) * 86400000).toISOString().slice(0, 10);
  const numInst = Math.max(0, parseInt(b.installments || 0, 10));
  const arrangement = numInst > 1 ? 'Installment' : b.arrangementType || 'Credit';

  db.prepare('INSERT INTO credit_sales (id, credit_sale_no, account_id, customer_id, invoice_id, order_id, principal_amount, down_payment, balance_due, due_date, arrangement_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, sNo, acc.id, acc.customer_id, b.invoiceId || null, b.orderId || null, principal, down, financed, dueDate, arrangement, req.user.fullName || req.user.username);
  db.prepare('UPDATE credit_accounts SET outstanding_balance=outstanding_balance+? WHERE id=?').run(financed, acc.id);

  if (numInst > 1) {
    const per = r2(Math.floor((financed / numInst) * 100) / 100);
    let rem = financed;
    for (let i = 1; i <= numInst; i += 1) {
      const amt = i === numInst ? r2(rem) : per;
      rem = r2(rem - amt);
      db.prepare('INSERT INTO credit_installments (id, credit_sale_id, installment_no, due_date, scheduled_amount) VALUES (?, ?, ?, ?, ?)')
        .run(uid('cins'), id, i, addMonths(new Date().toISOString().slice(0, 10), i), amt);
    }
  }
  res.status(201).json({ sale: db.prepare('SELECT * FROM credit_sales WHERE id=?').get(id), remainingLimit: r2(available - financed) });
});

router.post('/credit/settlements', (req, res) => {
  const { accountId, creditSaleId = null, amount, method = 'Cash', referenceNo = '' } = req.body || {};
  const amt = r2(amount);
  const acc = db.prepare('SELECT * FROM credit_accounts WHERE id=?').get(accountId);
  if (!acc) return res.status(404).json({ message: 'Credit account not found.' });
  if (amt <= 0 || amt > Number(acc.outstanding_balance)) {
    return res.status(400).json({ message: `Settlement must be positive and ≤ outstanding (LKR ${acc.outstanding_balance}).` });
  }
  const payId = uid('pay');
  const rcpNo = nextNo('RCP-2026-', 'payments', 'receipt_no', 950, 4);
  const stlNo = nextNo('STL-', 'credit_settlements', 'settlement_no', 100, 4);
  const actor = req.user.fullName || req.user.username;

  // Central payments ledger!
  db.prepare('INSERT INTO payments (id, receipt_no, customer_id, amount, payment_type, method, arrangement_type, transaction_ref, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(payId, rcpNo, acc.customer_id, amt, 'Credit Settlement', method, 'Credit Settlement', referenceNo || null, `Settlement ${stlNo} for ${acc.account_no}`);
  db.prepare('INSERT INTO credit_settlements (id, settlement_no, account_id, credit_sale_id, payment_id, amount, method, reference_no, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('cstl'), stlNo, acc.id, creditSaleId, payId, amt, method, referenceNo || null, actor);
  db.prepare('UPDATE credit_accounts SET outstanding_balance=MAX(0, outstanding_balance-?) WHERE id=?').run(amt, acc.id);
  if (creditSaleId) {
    const cs = db.prepare('SELECT * FROM credit_sales WHERE id=?').get(creditSaleId);
    if (cs) {
      const nextSettled = r2(Number(cs.settled_amount) + amt);
      const nextBal = Math.max(0, r2(Number(cs.balance_due) - amt));
      db.prepare('UPDATE credit_sales SET settled_amount=?, balance_due=?, status=? WHERE id=?').run(nextSettled, nextBal, nextBal === 0 ? 'Settled' : 'Open', cs.id);
    }
  }
  res.status(201).json({ settlementNo: stlNo, receiptNo: rcpNo });
});

router.get('/credit/installments', (_req, res) => {
  const installments = db.prepare(`
    SELECT i.*, s.credit_sale_no, c.full_name, ca.account_no
    FROM credit_installments i
    JOIN credit_sales s ON s.id = i.credit_sale_id
    JOIN credit_accounts ca ON ca.id = s.account_id
    JOIN customers c ON c.id = s.customer_id
    ORDER BY i.due_date ASC
  `).all();
  res.json({ installments });
});

router.post('/credit/installments/:id/pay', (req, res) => {
  const inst = db.prepare('SELECT * FROM credit_installments WHERE id=?').get(req.params.id);
  if (!inst) return res.status(404).json({ message: 'Installment not found.' });
  const sale = db.prepare('SELECT * FROM credit_sales WHERE id=?').get(inst.credit_sale_id);
  const rem = r2(Number(inst.scheduled_amount) - Number(inst.paid_amount));
  if (rem <= 0) return res.status(400).json({ message: 'Installment already paid.' });
  const payId = uid('pay');
  const rcpNo = nextNo('RCP-2026-', 'payments', 'receipt_no', 950, 4);
  db.prepare('INSERT INTO payments (id, receipt_no, customer_id, amount, payment_type, method, arrangement_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(payId, rcpNo, sale.customer_id, rem, 'Installment', req.body?.method || 'Cash', 'Installment', `Installment #${inst.installment_no} for ${sale.credit_sale_no}`);
  db.prepare("UPDATE credit_installments SET paid_amount=scheduled_amount, status='Paid', paid_at=datetime('now') WHERE id=?").run(inst.id);
  db.prepare('UPDATE credit_accounts SET outstanding_balance=MAX(0, outstanding_balance-?) WHERE id=?').run(rem, sale.account_id);
  const nextBal = Math.max(0, r2(Number(sale.balance_due) - rem));
  db.prepare('UPDATE credit_sales SET settled_amount=settled_amount+?, balance_due=?, status=? WHERE id=?').run(rem, nextBal, nextBal === 0 ? 'Settled' : 'Open', sale.id);
  res.json({ ok: true, receiptNo: rcpNo });
});

router.get('/credit/collections', (_req, res) => {
  res.json({ collections: db.prepare('SELECT cc.*, ca.account_no, c.full_name FROM credit_collections cc JOIN credit_accounts ca ON ca.id=cc.account_id JOIN customers c ON c.id=ca.customer_id ORDER BY cc.created_at DESC').all() });
});

router.post('/credit/collections', (req, res) => {
  const b = req.body || {};
  if (!b.accountId || !b.notes) return res.status(400).json({ message: 'Account and notes required.' });
  db.prepare('INSERT INTO credit_collections (id, account_id, contact_method, promised_date, promised_amount, notes, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('ccol'), b.accountId, b.contactMethod || 'Phone Call', b.promisedDate || null, Number(b.promisedAmount || 0), b.notes, req.user.fullName || req.user.username);
  res.status(201).json({ ok: true });
});

router.get('/credit/adjustments', (_req, res) => {
  res.json({ adjustments: db.prepare('SELECT a.*, ca.account_no, c.full_name FROM credit_adjustments a JOIN credit_accounts ca ON ca.id=a.account_id JOIN customers c ON c.id=ca.customer_id ORDER BY a.created_at DESC').all() });
});

router.get('/credit/history', (_req, res) => {
  const limits = db.prepare('SELECT h.*, ca.account_no, c.full_name FROM credit_limits_history h JOIN credit_accounts ca ON ca.id=h.account_id JOIN customers c ON c.id=ca.customer_id ORDER BY h.created_at DESC').all();
  const settlements = db.prepare('SELECT s.*, ca.account_no, c.full_name FROM credit_settlements s JOIN credit_accounts ca ON ca.id=s.account_id JOIN customers c ON c.id=ca.customer_id ORDER BY s.settled_at DESC').all();
  res.json({ limits, settlements });
});

router.get('/credit/settings', (_req, res) => res.json({ settings: db.prepare("SELECT * FROM credit_settings WHERE id='default'").get() }));
router.put('/credit/settings', (req, res) => {
  const b = req.body || {};
  db.prepare("UPDATE credit_settings SET default_credit_limit=?, default_period_days=?, max_installments=?, late_fee_pct=?, require_approval_above=?, auto_suspend_overdue_days=?, updated_at=datetime('now') WHERE id='default'")
    .run(Number(b.default_credit_limit || 50000), Number(b.default_period_days || 30), Number(b.max_installments || 6), Number(b.late_fee_pct || 0), Number(b.require_approval_above || 50000), Number(b.auto_suspend_overdue_days || 60));
  res.json({ ok: true });
});

// =========================================================================
// 4. GIFT VOUCHERS, CASH MOVEMENTS & PAYMENT ADMINISTRATION
// =========================================================================
router.get('/vouchers', (_req, res) => res.json({ vouchers: db.prepare('SELECT * FROM gift_vouchers ORDER BY created_at DESC').all() }));
router.post('/vouchers', (req, res) => {
  const b = req.body || {};
  const val = r2(b.value);
  if (!b.code || val <= 0) return res.status(400).json({ message: 'Code and positive voucher value required.' });
  const id = uid('gv');
  try {
    db.prepare('INSERT INTO gift_vouchers (id, code, original_value, remaining_balance, expires_at, notes) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, String(b.code).trim().toUpperCase(), val, val, b.expiresAt || null, b.notes || '');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Voucher code already exists.' });
    throw err;
  }
  res.status(201).json({ voucher: db.prepare('SELECT * FROM gift_vouchers WHERE id=?').get(id) });
});

router.get('/cash-movements', (_req, res) => {
  const movements = db.prepare('SELECT m.*, s.shift_no FROM pos_cash_movements m LEFT JOIN pos_register_shifts s ON s.id = m.shift_id ORDER BY m.created_at DESC LIMIT 100').all();
  const openShift = db.prepare("SELECT * FROM pos_register_shifts WHERE status='Open' ORDER BY opened_at DESC LIMIT 1").get() || null;
  res.json({ movements, openShift });
});

router.post('/cash-movements', (req, res) => {
  const { movementType = 'Cash In', amount, reason = '' } = req.body || {};
  const amt = r2(amount);
  if (amt <= 0 || !reason) return res.status(400).json({ message: 'Positive amount and reason required.' });
  const shift = db.prepare("SELECT * FROM pos_register_shifts WHERE status='Open' ORDER BY opened_at DESC LIMIT 1").get();
  if (!shift) return res.status(400).json({ message: 'No open cash register shift. Open a shift first.' });
  db.prepare('INSERT INTO pos_cash_movements (id, shift_id, movement_type, amount, reason, recorded_by) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid('cmv'), shift.id, movementType, amt, reason, req.user.fullName || req.user.username);
  res.status(201).json({ ok: true });
});

router.get('/admin/gateways', (_req, res) => res.json({ gateways: db.prepare('SELECT * FROM payment_gateway_configs').all() }));
router.get('/admin/banks', (_req, res) => res.json({ banks: db.prepare('SELECT * FROM payment_bank_configs').all() }));
router.post('/admin/banks', (req, res) => {
  const b = req.body || {};
  if (!b.bankName || !b.accountNo) return res.status(400).json({ message: 'Bank name and account number required.' });
  db.prepare('INSERT INTO payment_bank_configs (id, bank_name, branch, account_name, account_no) VALUES (?, ?, ?, ?, ?)')
    .run(uid('bnk'), b.bankName, b.branch || '', b.accountName || 'House of Tailors', b.accountNo);
  res.status(201).json({ ok: true });
});
router.get('/admin/fees', (_req, res) => res.json({ fees: db.prepare('SELECT * FROM payment_fee_rules').all() }));
router.get('/admin/approvals', (_req, res) => res.json({ rules: db.prepare('SELECT * FROM payment_approval_rules').all() }));
router.get('/admin/numbering', (_req, res) => res.json({ numbering: db.prepare("SELECT * FROM payment_numbering_configs WHERE id='default'").get() }));
router.put('/admin/numbering', (req, res) => {
  const b = req.body || {};
  db.prepare("UPDATE payment_numbering_configs SET receipt_prefix=?, advance_prefix=?, credit_prefix=?, settlement_prefix=?, refund_prefix=?, voucher_prefix=?, updated_at=datetime('now') WHERE id='default'")
    .run(b.receipt_prefix, b.advance_prefix, b.credit_prefix, b.settlement_prefix, b.refund_prefix, b.voucher_prefix);
  res.json({ ok: true });
});

export default router;
