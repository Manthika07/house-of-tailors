import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function logPosActivity(invoiceId, entityType, entityId, action, details, actor = 'Sinethyaa K.') {
  try {
    db.prepare(`
      INSERT INTO pos_activity_log (id, invoice_id, entity_type, entity_id, action, details, actor)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uid('pact'), invoiceId || null, entityType, entityId || null, action, details || '', actor);
  } catch {
    // non-blocking
  }
}

// Safely rebuild legacy invoices / payments tables if old rigid CHECK constraints exist
function migrateLegacyPosConstraints() {
  try {
    const invMeta = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='invoices'").get();
    if (invMeta?.sql && invMeta.sql.includes('CHECK')) {
      db.exec('PRAGMA foreign_keys = OFF;');
      const cols = db.prepare('PRAGMA table_info(invoices)').all().map((c) => c.name);
      db.exec(`
        CREATE TABLE IF NOT EXISTS invoices_v2 (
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
          issued_at TEXT NOT NULL DEFAULT (datetime('now')),
          invoice_type TEXT DEFAULT 'POS Sale',
          invoice_status TEXT DEFAULT 'Issued',
          payment_status TEXT DEFAULT 'Unpaid',
          item_discount REAL DEFAULT 0,
          invoice_discount REAL DEFAULT 0,
          discount_rule_id TEXT,
          discount_reason TEXT,
          tax_rule_id TEXT,
          tax_name_snapshot TEXT,
          tax_rate_snapshot REAL DEFAULT 0,
          tax_inclusive INTEGER DEFAULT 0,
          taxable_amount REAL DEFAULT 0,
          delivery_charge REAL DEFAULT 0,
          additional_charges REAL DEFAULT 0,
          credit_total REAL DEFAULT 0,
          cashier TEXT DEFAULT 'Sinethyaa K.',
          branch TEXT DEFAULT 'Colombo 07 - Flagship',
          notes TEXT,
          due_date TEXT,
          customization_json TEXT,
          cancelled_reason TEXT,
          cancelled_at TEXT,
          cancelled_by TEXT,
          updated_at TEXT
        );
      `);
      const targetCols = db.prepare('PRAGMA table_info(invoices_v2)').all().map((c) => c.name);
      const common = cols.filter((c) => targetCols.includes(c));
      db.exec(`INSERT INTO invoices_v2 (${common.join(',')}) SELECT ${common.join(',')} FROM invoices;`);
      db.exec('DROP TABLE invoices; ALTER TABLE invoices_v2 RENAME TO invoices;');
      db.exec('PRAGMA foreign_keys = ON;');
    }

    const payMeta = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='payments'").get();
    if (payMeta?.sql && payMeta.sql.includes('CHECK')) {
      db.exec('PRAGMA foreign_keys = OFF;');
      const cols = db.prepare('PRAGMA table_info(payments)').all().map((c) => c.name);
      db.exec(`
        CREATE TABLE IF NOT EXISTS payments_v2 (
          id TEXT PRIMARY KEY,
          receipt_no TEXT UNIQUE,
          order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
          invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
          customer_id TEXT REFERENCES customers(id),
          amount REAL NOT NULL,
          payment_type TEXT NOT NULL DEFAULT 'Advance',
          method TEXT NOT NULL DEFAULT 'Cash',
          notes TEXT,
          paid_at TEXT NOT NULL DEFAULT (datetime('now')),
          transaction_ref TEXT,
          status TEXT DEFAULT 'Completed',
          shift_id TEXT,
          recorded_by TEXT DEFAULT 'Sinethyaa K.',
          branch TEXT DEFAULT 'Colombo 07 - Flagship',
          card_last4 TEXT,
          bank_name TEXT
        );
      `);
      const targetCols = db.prepare('PRAGMA table_info(payments_v2)').all().map((c) => c.name);
      const common = cols.filter((c) => targetCols.includes(c));
      db.exec(`INSERT INTO payments_v2 (${common.join(',')}) SELECT ${common.join(',')} FROM payments;`);
      db.exec('DROP TABLE payments; ALTER TABLE payments_v2 RENAME TO payments;');
      db.exec('PRAGMA foreign_keys = ON;');
    }
  } catch (err) {
    console.warn('POS migration warning:', err.message);
    try { db.exec('PRAGMA foreign_keys = ON;'); } catch { /* ignore */ }
  }
}

function backfillInvoiceStatuses() {
  try {
    const rows = db.prepare('SELECT id, grand_total, paid_amount, status, invoice_status, payment_status FROM invoices').all();
    const upd = db.prepare('UPDATE invoices SET invoice_status = ?, payment_status = ?, taxable_amount = CASE WHEN taxable_amount = 0 THEN MAX(0, subtotal - discount) ELSE taxable_amount END WHERE id = ?');
    for (const r of rows) {
      const invStatus = r.invoice_status || 'Issued';
      let payStatus = r.payment_status;
      if (!payStatus || (payStatus === 'Unpaid' && Number(r.paid_amount) > 0)) {
        if (r.status === 'Refunded') payStatus = 'Refunded';
        else if (Number(r.paid_amount) > Number(r.grand_total) && Number(r.grand_total) > 0) payStatus = 'Overpaid';
        else if (Number(r.paid_amount) >= Number(r.grand_total) && Number(r.grand_total) > 0) payStatus = 'Paid';
        else if (Number(r.paid_amount) > 0) payStatus = 'Partial';
        else payStatus = 'Unpaid';
        upd.run(invStatus, payStatus, r.id);
      }
    }
  } catch (err) {
    console.warn('POS backfill warning:', err.message);
  }
}

function seedPosDefaults() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM pos_taxes').get().cnt === 0) {
      const insTax = db.prepare(`
        INSERT INTO pos_taxes (id, code, name, rate, is_inclusive, applies_to, is_default, status, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insTax.run('tax_exempt', 'TAX-0', 'Tax-Exempt (0%)', 0, 0, 'All', 1, 'Active', 'No tax applied — configurable per invoice or branch policy');
      insTax.run('tax_vat', 'VAT-18', 'VAT (Standard Sample)', 18, 0, 'All', 0, 'Active', 'Standard exclusive VAT rule (editable in Tax Configuration)');
      insTax.run('tax_sscl', 'SSCL-2.5', 'SSCL (Sample)', 2.5, 0, 'Garments', 0, 'Inactive', 'Optional Social Security Contribution Levy rule');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM pos_discounts').get().cnt === 0) {
      const insDisc = db.prepare(`
        INSERT INTO pos_discounts (id, code, name, discount_type, value, max_discount_amount, min_order_amount, applies_to, requires_approval, cashier_limit_pct, valid_from, valid_to, status, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insDisc.run('disc_loyal', 'LOYAL5', 'Loyalty Member 5%', 'Percentage', 5, 5000, 10000, 'All', 0, 10, '2026-01-01', '2027-12-31', 'Active', 'Standard returning client privilege discount');
      insDisc.run('disc_wed', 'BRIDAL12', 'Wedding Suite Package 12%', 'Percentage', 12, 25000, 50000, 'Bespoke', 1, 10, '2026-01-01', '2027-12-31', 'Active', 'Requires manager approval above 10% cashier limit');
      insDisc.run('disc_flat', 'WELCOME2000', 'First Bespoke Voucher', 'Fixed', 2000, 2000, 15000, 'All', 0, 10, '2026-01-01', '2027-06-30', 'Active', 'Flat LKR 2,000 off first bespoke garment');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM pos_registers').get().cnt === 0) {
      const insReg = db.prepare('INSERT INTO pos_registers (id, register_code, name, branch, status) VALUES (?, ?, ?, ?, ?)');
      insReg.run('reg_1', 'REG-HQ-01', 'Nugegoda Main Counter', 'No. 195, High-Level Road, Nugegoda', 'Active');
      insReg.run('reg_2', 'REG-HQ-02', 'Bespoke Consultation Desk', 'No. 195, High-Level Road, Nugegoda', 'Active');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM pos_register_shifts').get().cnt === 0) {
      db.prepare(`
        INSERT INTO pos_register_shifts (id, shift_no, register_id, register_name, branch, opened_by, opening_float, expected_cash, cash_sales, card_sales, bank_sales, digital_sales, cash_in_total, cash_out_total, cash_refunds, status, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run('shf_1', 'SHF-2026-101', 'reg_1', 'Nugegoda Main Counter', 'No. 195, High-Level Road, Nugegoda', 'Sinethyaa K.', 25000, 66500, 41500, 20000, 7000, 0, 0, 0, 0, 'Open', 'Morning shift float verified');
      db.prepare(`UPDATE payments SET shift_id = 'shf_1', recorded_by = 'Sinethyaa K.', status = 'Completed' WHERE shift_id IS NULL`).run();
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM pos_receipts').get().cnt === 0) {
      const payments = db.prepare('SELECT * FROM payments').all();
      const insRcp = db.prepare(`
        INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format, reprint_count, created_at)
        VALUES (?, ?, ?, ?, ?, 'Payment', ?, 'Compact', 0, ?)
      `);
      for (const p of payments) {
        if (p.receipt_no) {
          insRcp.run(uid('rcp'), p.receipt_no, p.invoice_id, p.id, p.customer_id, p.amount, p.paid_at);
        }
      }
    }
  } catch (err) {
    console.warn('POS seed warning:', err.message);
  }
}

migrateLegacyPosConstraints();
backfillInvoiceStatuses();
seedPosDefaults();

// Helper: recalculate invoice payment_status & legacy status
function refreshInvoiceFinancials(invoiceId) {
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  if (!inv) return null;

  const paidRow = db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN 0 ELSE amount END), 0) AS paid_sum,
           COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN amount ELSE 0 END), 0) AS refund_sum
    FROM payments
    WHERE invoice_id = ? AND status != 'Reversed'
  `).get(invoiceId);

  const creditRow = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS credit_sum
    FROM pos_credit_notes
    WHERE invoice_id = ? AND status != 'Void'
  `).get(invoiceId);

  const netPaid = r2(Math.max(0, Number(paidRow.paid_sum || 0) - Number(paidRow.refund_sum || 0)));
  const creditTotal = r2(Number(creditRow.credit_sum || 0));
  const netDue = r2(Math.max(0, Number(inv.grand_total || 0) - creditTotal));

  let payStatus = 'Unpaid';
  if (inv.invoice_status === 'Draft') {
    payStatus = netPaid > 0 ? 'Partial' : 'Unpaid';
  } else if (paidRow.refund_sum > 0 && netPaid === 0) {
    payStatus = 'Refunded';
  } else if (netPaid > netDue && netDue > 0) {
    payStatus = 'Overpaid';
  } else if (netPaid >= netDue && netDue > 0) {
    payStatus = 'Paid';
  } else if (netPaid > 0) {
    payStatus = 'Partial';
  } else if (creditTotal >= Number(inv.grand_total || 0) && Number(inv.grand_total || 0) > 0) {
    payStatus = 'Refunded';
  }

  // Keep legacy status column aligned for older views
  const legacyStatus = payStatus === 'Overpaid' ? 'Paid' : payStatus;
  db.prepare(`
    UPDATE invoices
    SET paid_amount = ?, credit_total = ?, payment_status = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(netPaid, creditTotal, payStatus, legacyStatus, invoiceId);

  return db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
}

// Helper: recalculate live cash register shift totals strictly excluding card/bank/digital from physical cash
function computeShiftTotals(shift) {
  if (!shift) return null;
  const pays = db.prepare(`
    SELECT method, payment_type, amount, status
    FROM payments
    WHERE shift_id = ? AND status != 'Reversed'
  `).all(shift.id);

  let cashSales = 0;
  let cardSales = 0;
  let bankSales = 0;
  let digitalSales = 0;
  let cashRefunds = 0;

  for (const p of pays) {
    const amt = Number(p.amount || 0);
    const m = String(p.method || '').toLowerCase();
    if (p.payment_type === 'Refund') {
      if (m === 'cash') cashRefunds += amt;
      continue;
    }
    if (m === 'cash') cashSales += amt;
    else if (m.includes('card')) cardSales += amt;
    else if (m.includes('bank')) bankSales += amt;
    else digitalSales += amt;
  }

  const moves = db.prepare('SELECT movement_type, amount FROM pos_cash_movements WHERE shift_id = ?').all(shift.id);
  let cashIn = 0;
  let cashOut = 0;
  for (const mv of moves) {
    if (mv.movement_type === 'Cash In') cashIn += Number(mv.amount || 0);
    else cashOut += Number(mv.amount || 0);
  }

  const expectedCash = r2(Number(shift.opening_float || 0) + cashSales + cashIn - cashRefunds - cashOut);
  return {
    ...shift,
    cash_sales: r2(cashSales),
    card_sales: r2(cardSales),
    bank_sales: r2(bankSales),
    digital_sales: r2(digitalSales),
    cash_in_total: r2(cashIn),
    cash_out_total: r2(cashOut),
    cash_refunds: r2(cashRefunds),
    expected_cash: expectedCash,
  };
}

// Decimal-safe invoice pricing engine (never hardcodes tax rate!)
function computeInvoiceTotals({ items = [], invoiceDiscount = 0, deliveryCharge = 0, additionalCharges = 0, taxRuleId = null }) {
  let subtotal = 0;
  let itemDiscount = 0;

  const normalizedItems = items.map((it) => {
    const qty = Math.max(1, Number(it.qty ?? it.quantity ?? 1));
    const unitPrice = Math.max(0, r2(it.price ?? it.unitPrice ?? 0));
    const lineGross = r2(qty * unitPrice);
    const lineDisc = Math.min(lineGross, Math.max(0, r2(it.discount ?? 0)));
    const lineNet = r2(lineGross - lineDisc);
    subtotal += lineGross;
    itemDiscount += lineDisc;
    return {
      code: it.code || it.itemCode || '',
      name: it.name || it.description || 'Garment / Service',
      category: it.category || 'Tailoring',
      qty,
      price: unitPrice,
      discount: lineDisc,
      total: lineNet,
      notes: it.notes || '',
      designId: it.designId || null,
      orderId: it.orderId || null,
      customization: it.customization || null,
    };
  });

  subtotal = r2(subtotal);
  itemDiscount = r2(itemDiscount);
  const invDisc = Math.min(Math.max(0, r2(subtotal - itemDiscount)), Math.max(0, r2(invoiceDiscount)));
  const totalDiscount = r2(itemDiscount + invDisc);
  const afterDiscount = r2(Math.max(0, subtotal - totalDiscount));
  const delChg = Math.max(0, r2(deliveryCharge));
  const addChg = Math.max(0, r2(additionalCharges));
  const taxableBase = r2(afterDiscount + addChg);

  // Look up configured tax rule (never hardcode rate!)
  let taxRule = null;
  if (taxRuleId) {
    taxRule = db.prepare('SELECT * FROM pos_taxes WHERE id = ?').get(taxRuleId);
  }
  if (!taxRule && taxRuleId !== 'none') {
    taxRule = db.prepare("SELECT * FROM pos_taxes WHERE is_default = 1 AND status = 'Active' LIMIT 1").get();
  }

  const taxRate = taxRule ? Number(taxRule.rate || 0) : 0;
  const taxInclusive = taxRule ? Number(taxRule.is_inclusive || 0) : 0;
  let taxAmount = 0;
  let taxableAmount = taxableBase;
  let grandTotal = 0;

  if (taxInclusive) {
    taxableAmount = taxRate > 0 ? r2(taxableBase / (1 + taxRate / 100)) : taxableBase;
    taxAmount = r2(taxableBase - taxableAmount);
    grandTotal = r2(taxableBase + delChg);
  } else {
    taxAmount = r2((taxableBase * taxRate) / 100);
    grandTotal = r2(taxableBase + taxAmount + delChg);
  }

  return {
    items: normalizedItems,
    subtotal,
    itemDiscount,
    invoiceDiscount: invDisc,
    totalDiscount,
    taxableAmount,
    taxRuleId: taxRule?.id || null,
    taxNameSnapshot: taxRule?.name || 'No Tax',
    taxRateSnapshot: taxRate,
    taxInclusive,
    taxAmount,
    deliveryCharge: delChg,
    additionalCharges: addChg,
    grandTotal,
  };
}

function getNextNumber(prefix, table, col) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 20`).all();
  let maxNum = 500;
  for (const r of rows) {
    const match = String(r.val || '').match(/(\d+)$/);
    if (match) maxNum = Math.max(maxNum, Number(match[1]));
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

// =========================================================================
// 1. DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  const invoices = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.phone AS customer_phone
    FROM invoices i
    LEFT JOIN customers c ON c.id = i.customer_id
    ORDER BY i.issued_at DESC
  `).all();

  const payments = db.prepare(`
    SELECT p.*, c.full_name AS customer_name
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    WHERE p.status != 'Reversed'
    ORDER BY p.paid_at DESC
  `).all();

  const refunds = db.prepare('SELECT * FROM pos_refunds').all();
  const openShiftRow = db.prepare("SELECT * FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  const openShift = computeShiftTotals(openShiftRow);

  const nonCancelled = invoices.filter((i) => i.invoice_status !== 'Cancelled' && i.invoice_status !== 'Draft');
  const todayInvoices = nonCancelled.filter((i) => String(i.issued_at || '').slice(0, 10) === today);
  const todaysSales = r2(todayInvoices.reduce((s, i) => s + Number(i.grand_total || 0), 0));
  const totalSales = r2(nonCancelled.reduce((s, i) => s + Number(i.grand_total || 0), 0));
  const paidInvoices = nonCancelled.filter((i) => i.payment_status === 'Paid' || i.payment_status === 'Overpaid').length;
  const unpaidInvoices = nonCancelled.filter((i) => i.payment_status === 'Unpaid').length;
  const partialInvoices = nonCancelled.filter((i) => i.payment_status === 'Partial').length;
  const advancePayments = r2(payments.filter((p) => p.payment_type === 'Advance').reduce((s, p) => s + Number(p.amount || 0), 0));
  const finalPayments = r2(payments.filter((p) => p.payment_type === 'Final').reduce((s, p) => s + Number(p.amount || 0), 0));
  const refundsToday = r2(
    refunds
      .filter((r) => String(r.created_at || '').slice(0, 10) === today && (r.status === 'Approved' || r.status === 'Completed'))
      .reduce((s, r) => s + Number(r.amount || 0), 0)
  );
  const totalRefunds = r2(refunds.filter((r) => r.status === 'Approved' || r.status === 'Completed').reduce((s, r) => s + Number(r.amount || 0), 0));
  const discountsGiven = r2(nonCancelled.reduce((s, i) => s + Number(i.discount || 0), 0));
  const taxCollected = r2(nonCancelled.reduce((s, i) => s + Number(i.tax || 0), 0));
  const outstandingTotal = r2(nonCancelled.reduce((s, i) => s + Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)), 0));

  // Payment method breakdown
  const byMethodMap = {};
  for (const p of payments) {
    if (p.payment_type === 'Refund') continue;
    const m = p.method || 'Cash';
    byMethodMap[m] = r2((byMethodMap[m] || 0) + Number(p.amount || 0));
  }
  const byMethod = Object.entries(byMethodMap).map(([method, amount]) => ({ method, amount }));

  // Sales by cashier
  const byCashierMap = {};
  for (const inv of nonCancelled) {
    const c = inv.cashier || 'Sinethyaa K.';
    byCashierMap[c] = r2((byCashierMap[c] || 0) + Number(inv.grand_total || 0));
  }
  const byCashier = Object.entries(byCashierMap).map(([cashier, amount]) => ({ cashier, amount }));

  // Sales by category (from items_json)
  const byCategoryMap = {};
  for (const inv of nonCancelled) {
    let items = [];
    try { items = JSON.parse(inv.items_json || '[]'); } catch { items = []; }
    for (const it of items) {
      const cat = it.category || 'Tailoring';
      const val = Number(it.total ?? Number(it.qty || 1) * Number(it.price || 0));
      byCategoryMap[cat] = r2((byCategoryMap[cat] || 0) + val);
    }
  }
  const byCategory = Object.entries(byCategoryMap).map(([category, amount]) => ({ category, amount }));

  // Outstanding balances by customer
  const outByCusMap = {};
  for (const inv of nonCancelled) {
    const bal = r2(Math.max(0, Number(inv.grand_total || 0) - Number(inv.credit_total || 0) - Number(inv.paid_amount || 0)));
    if (bal <= 0) continue;
    const key = inv.customer_name || 'Customer';
    outByCusMap[key] = r2((outByCusMap[key] || 0) + bal);
  }
  const topOutstanding = Object.entries(outByCusMap)
    .map(([customer, balance]) => ({ customer, balance }))
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 6);

  res.json({
    kpis: {
      todaysSales,
      totalSales,
      totalInvoices: invoices.length,
      paidInvoices,
      unpaidInvoices,
      partialInvoices,
      advancePayments,
      finalPayments,
      refundsToday,
      totalRefunds,
      discountsGiven,
      taxCollected,
      outstandingTotal,
      cashInRegister: openShift ? openShift.expected_cash : 0,
      hasOpenShift: Boolean(openShift),
    },
    charts: {
      byMethod,
      byCashier,
      byCategory,
      advanceVsFinal: [
        { label: 'Advance / Deposits', amount: advancePayments },
        { label: 'Partial Payments', amount: r2(payments.filter((p) => p.payment_type === 'Partial').reduce((s, p) => s + Number(p.amount || 0), 0)) },
        { label: 'Final Settlements', amount: finalPayments },
      ],
    },
    recentInvoices: invoices.slice(0, 8),
    topOutstanding,
    openShift,
  });
});

// =========================================================================
// 2. POS CATALOGUE (For Him / For Her / Services)
// =========================================================================
router.get('/catalog', (_req, res) => {
  const designs = db.prepare(`
    SELECT id, design_code AS code, name, audience, category, base_price AS price,
           default_fabric AS fabric, available_colors AS colors, image_url AS image, status
    FROM designs
    WHERE COALESCE(is_archived, 0) = 0 AND status = 'Active'
    ORDER BY audience, category, name
  `).all();

  const services = [
    { id: 'svc_bespoke', code: 'SRV-001', name: 'Bespoke Tailoring Consultation', audience: 'Services', category: 'Bespoke Tailoring', price: 2500, status: 'Active' },
    { id: 'svc_alt_hem', code: 'SRV-002', name: 'Trouser Hemming & Tapering', audience: 'Services', category: 'Alteration Services', price: 1200, status: 'Active' },
    { id: 'svc_alt_suit', code: 'SRV-003', name: 'Suit Jacket Fitting Adjustment', audience: 'Services', category: 'Alteration Services', price: 3500, status: 'Active' },
    { id: 'svc_measure', code: 'SRV-004', name: 'Home Measurement Visit', audience: 'Services', category: 'Measurement Services', price: 2000, status: 'Active' },
    { id: 'svc_del_std', code: 'SRV-005', name: 'Doorstep Delivery (Colombo)', audience: 'Services', category: 'Delivery Charges', price: 750, status: 'Active' },
    { id: 'svc_mono', code: 'SRV-006', name: 'Custom Monogram Embroidery', audience: 'Services', category: 'Customization', price: 1800, status: 'Active' },
    { id: 'svc_buttons', code: 'SRV-007', name: 'Premium Horn Button Set', audience: 'Services', category: 'Accessories', price: 1500, status: 'Active' },
  ];

  const taxes = db.prepare("SELECT * FROM pos_taxes WHERE status = 'Active' ORDER BY is_default DESC, name ASC").all();
  const discounts = db.prepare("SELECT * FROM pos_discounts WHERE status = 'Active' ORDER BY name ASC").all();
  const customers = db.prepare(`
    SELECT c.id, c.customer_code, c.full_name, c.phone, c.email, c.address,
           COALESCE((
             SELECT SUM(MAX(0, i.grand_total - COALESCE(i.credit_total, 0) - i.paid_amount))
             FROM invoices i
             WHERE i.customer_id = c.id AND i.invoice_status NOT IN ('Draft', 'Cancelled')
           ), 0) AS outstanding_balance
    FROM customers c
    WHERE COALESCE(c.is_archived, 0) = 0
    ORDER BY c.full_name ASC
  `).all();

  const orders = db.prepare(`
    SELECT id, order_no, customer_id, garment_category, garment_type, fabric, color, total_amount, advance_paid, status
    FROM orders
    WHERE COALESCE(is_archived, 0) = 0
    ORDER BY created_at DESC LIMIT 60
  `).all();

  const measurements = db.prepare(`
    SELECT id, customer_id, profile_name, garment_type, unit
    FROM measurements
    WHERE COALESCE(is_archived, 0) = 0
    ORDER BY updated_at DESC
  `).all();

  res.json({ designs, services, taxes, discounts, customers, orders, measurements });
});

// =========================================================================
// 3. INVOICES
// =========================================================================
router.get('/invoices', (req, res) => {
  const { search = '', invoiceStatus = '', paymentStatus = '', invoiceType = '', from = '', to = '' } = req.query;
  const rows = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email,
           o.order_no
    FROM invoices i
    LEFT JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    ORDER BY i.issued_at DESC
  `).all();

  const filtered = rows.filter((r) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.invoice_no} ${r.customer_name || ''} ${r.customer_code || ''} ${r.customer_phone || ''} ${r.order_no || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (invoiceStatus && r.invoice_status !== invoiceStatus) return false;
    if (paymentStatus && r.payment_status !== paymentStatus) return false;
    if (invoiceType && r.invoice_type !== invoiceType) return false;
    if (from && String(r.issued_at || '').slice(0, 10) < from) return false;
    if (to && String(r.issued_at || '').slice(0, 10) > to) return false;
    return true;
  });

  res.json({ invoices: filtered });
});

router.get('/invoices/:id', (req, res) => {
  const invoice = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           o.order_no, o.garment_type AS order_garment, o.status AS order_status, o.due_date AS order_due_date, o.total_amount AS order_total
    FROM invoices i
    LEFT JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    WHERE i.id = ? OR i.invoice_no = ?
  `).get(req.params.id, req.params.id);

  if (!invoice) return res.status(404).json({ message: 'Invoice not found.' });

  const payments = db.prepare('SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_at DESC').all(invoice.id);
  const refunds = db.prepare('SELECT * FROM pos_refunds WHERE invoice_id = ? ORDER BY created_at DESC').all(invoice.id);
  const creditNotes = db.prepare('SELECT * FROM pos_credit_notes WHERE invoice_id = ? ORDER BY created_at DESC').all(invoice.id);
  const activity = db.prepare('SELECT * FROM pos_activity_log WHERE invoice_id = ? ORDER BY created_at DESC').all(invoice.id);
  const receipts = db.prepare('SELECT * FROM pos_receipts WHERE invoice_id = ? ORDER BY created_at DESC').all(invoice.id);

  let items = [];
  let customization = null;
  try { items = JSON.parse(invoice.items_json || '[]'); } catch { items = []; }
  try { customization = invoice.customization_json ? JSON.parse(invoice.customization_json) : null; } catch { customization = null; }

  res.json({
    invoice: { ...invoice, items, customization },
    payments,
    refunds,
    creditNotes,
    activity,
    receipts,
  });
});

// Create invoice — IMPORTANT: NEVER auto-marks as Paid unless a confirmed payment is supplied separately
router.post('/invoices', (req, res) => {
  const b = req.body || {};
  if (!b.customerId) return res.status(400).json({ message: 'Customer is required to generate an invoice.' });
  if (!Array.isArray(b.items) || b.items.length === 0) {
    return res.status(400).json({ message: 'Add at least one garment or service item.' });
  }

  const calc = computeInvoiceTotals({
    items: b.items,
    invoiceDiscount: b.invoiceDiscount ?? b.discount ?? 0,
    deliveryCharge: b.deliveryCharge ?? 0,
    additionalCharges: b.additionalCharges ?? 0,
    taxRuleId: b.taxRuleId ?? null,
  });

  // Check discount rule approval flag
  let discountReason = b.discountReason || '';
  if (b.discountRuleId) {
    const rule = db.prepare('SELECT * FROM pos_discounts WHERE id = ?').get(b.discountRuleId);
    if (rule) {
      db.prepare('UPDATE pos_discounts SET usage_count = usage_count + 1 WHERE id = ?').run(rule.id);
      if (!discountReason) discountReason = `${rule.name} (${rule.code})`;
    }
  }

  const invStatus = b.saveAsDraft ? 'Draft' : 'Issued';
  const id = uid('inv');
  const invNo = getNextNumber(`INV-${new Date().getFullYear()}-`, 'invoices', 'invoice_no');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO invoices (
      id, invoice_no, order_id, customer_id, items_json, subtotal, discount, tax, grand_total, paid_amount, status,
      invoice_type, invoice_status, payment_status, item_discount, invoice_discount, discount_rule_id, discount_reason,
      tax_rule_id, tax_name_snapshot, tax_rate_snapshot, tax_inclusive, taxable_amount, delivery_charge, additional_charges,
      credit_total, cashier, branch, notes, due_date, customization_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Unpaid', ?, ?, 'Unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `).run(
    id,
    invNo,
    b.orderId || null,
    b.customerId,
    JSON.stringify(calc.items),
    calc.subtotal,
    calc.totalDiscount,
    calc.taxAmount,
    calc.grandTotal,
    b.invoiceType || 'POS Sale',
    invStatus,
    calc.itemDiscount,
    calc.invoiceDiscount,
    b.discountRuleId || null,
    discountReason,
    calc.taxRuleId,
    calc.taxNameSnapshot,
    calc.taxRateSnapshot,
    calc.taxInclusive,
    calc.taxableAmount,
    calc.deliveryCharge,
    calc.additionalCharges,
    actor,
    b.branch || 'No. 195, High-Level Road, Nugegoda',
    b.notes || '',
    b.dueDate || null,
    b.customization ? JSON.stringify(b.customization) : null
  );

  // Register receipt record for issued invoice
  let stockDeductions = [];
  if (invStatus === 'Issued') {
    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, 'Invoice', ?, 'A4')
    `).run(uid('rcp'), `DOC-${invNo}`, id, b.customerId, calc.grandTotal);
    stockDeductions = deductStockForInvoiceItems(calc.items, invNo, actor);
  }

  logPosActivity(id, 'Invoice', id, invStatus === 'Draft' ? 'Draft Saved' : 'Invoice Issued', `${invNo} — LKR ${calc.grandTotal.toLocaleString()}`, actor);
  logAudit(req.user.username, invStatus === 'Draft' ? 'Saved Draft Invoice' : 'Issued Invoice', 'POS & Billing', `${invNo} (LKR ${calc.grandTotal})`);

  // Note: If an explicit initialPayment object is sent (from Proceed to Payment), record it via the central payment flow
  let recordedPayment = null;
  let loyaltyAwarded = null;
  if (!b.saveAsDraft && b.initialPayment && Number(b.initialPayment.amount) > 0) {
    const p = b.initialPayment;
    const pAmt = r2(p.amount);
    const ref = String(p.transactionRef || '').trim() || null;
    if (ref) {
      const dup = db.prepare('SELECT id FROM payments WHERE transaction_ref = ?').get(ref);
      if (dup) {
        return res.status(409).json({ message: `Duplicate payment reference "${ref}" detected. Invoice ${invNo} was created as Unpaid.`, invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(id) });
      }
    }
    const openShift = db.prepare("SELECT id FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
    const payId = uid('pay');
    const rcpNo = getNextNumber(`RCP-${new Date().getFullYear()}-`, 'payments', 'receipt_no');
    const pType = pAmt >= calc.grandTotal ? 'Final' : p.paymentType || 'Advance';
    db.prepare(`
      INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes, transaction_ref, status, shift_id, recorded_by, branch, card_last4, bank_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Completed', ?, ?, ?, ?, ?)
    `).run(
      payId, rcpNo, b.orderId || null, id, b.customerId, pAmt, pType, p.method || 'Cash', p.notes || 'POS checkout payment',
      ref, openShift?.id || null, actor, b.branch || 'No. 195, High-Level Road, Nugegoda',
      p.cardLast4 ? String(p.cardLast4).slice(-4) : null, p.bankName || null
    );
    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, ?, 'Payment', ?, 'Compact')
    `).run(uid('rcp'), rcpNo, id, payId, b.customerId, pAmt);
    if (b.orderId) {
      db.prepare('UPDATE orders SET advance_paid = advance_paid + ? WHERE id = ?').run(pAmt, b.orderId);
    }
    refreshInvoiceFinancials(id);
    recordedPayment = db.prepare('SELECT * FROM payments WHERE id = ?').get(payId);
    loyaltyAwarded = awardLoyaltyPointsForPayment(b.customerId, pAmt, `${invNo} / ${rcpNo}`, actor);
    logPosActivity(id, 'Payment', payId, 'Payment Recorded', `${rcpNo} — ${p.method || 'Cash'} LKR ${pAmt.toLocaleString()}`, actor);
  }

  const created = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  res.status(201).json({ invoice: created, payment: recordedPayment, stockDeductions, loyaltyAwarded });
});

// Edit Draft invoice ONLY — issued invoices CANNOT be silently edited!
router.put('/invoices/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Invoice not found.' });

  if (existing.invoice_status !== 'Draft') {
    return res.status(400).json({
      message: 'Issued invoices cannot be silently edited. Use Credit Note, Refund, or Cancellation to preserve the audit trail.',
    });
  }

  const b = req.body || {};
  const itemsInput = Array.isArray(b.items) ? b.items : JSON.parse(existing.items_json || '[]');
  if (itemsInput.length === 0) return res.status(400).json({ message: 'Invoice must contain at least one item.' });

  const calc = computeInvoiceTotals({
    items: itemsInput,
    invoiceDiscount: b.invoiceDiscount ?? existing.invoice_discount ?? 0,
    deliveryCharge: b.deliveryCharge ?? existing.delivery_charge ?? 0,
    additionalCharges: b.additionalCharges ?? existing.additional_charges ?? 0,
    taxRuleId: b.taxRuleId !== undefined ? b.taxRuleId : existing.tax_rule_id,
  });

  const nextInvStatus = b.issueNow ? 'Issued' : 'Draft';
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    UPDATE invoices SET
      customer_id = ?, order_id = ?, items_json = ?, subtotal = ?, discount = ?, tax = ?, grand_total = ?,
      item_discount = ?, invoice_discount = ?, discount_reason = ?,
      tax_rule_id = ?, tax_name_snapshot = ?, tax_rate_snapshot = ?, tax_inclusive = ?, taxable_amount = ?,
      delivery_charge = ?, additional_charges = ?, notes = ?, due_date = ?, invoice_status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.customerId ?? existing.customer_id,
    b.orderId !== undefined ? b.orderId : existing.order_id,
    JSON.stringify(calc.items),
    calc.subtotal,
    calc.totalDiscount,
    calc.taxAmount,
    calc.grandTotal,
    calc.itemDiscount,
    calc.invoiceDiscount,
    b.discountReason ?? existing.discount_reason,
    calc.taxRuleId,
    calc.taxNameSnapshot,
    calc.taxRateSnapshot,
    calc.taxInclusive,
    calc.taxableAmount,
    calc.deliveryCharge,
    calc.additionalCharges,
    b.notes ?? existing.notes,
    b.dueDate ?? existing.due_date,
    nextInvStatus,
    existing.id
  );

  if (nextInvStatus === 'Issued') {
    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, 'Invoice', ?, 'A4')
    `).run(uid('rcp'), `DOC-${existing.invoice_no}`, existing.id, b.customerId ?? existing.customer_id, calc.grandTotal);
  }

  refreshInvoiceFinancials(existing.id);
  logPosActivity(existing.id, 'Invoice', existing.id, nextInvStatus === 'Issued' ? 'Draft Issued' : 'Draft Updated', `Updated total LKR ${calc.grandTotal.toLocaleString()}`, actor);
  res.json({ invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(existing.id) });
});

router.post('/invoices/:id/cancel', (req, res) => {
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Invoice not found.' });
  const reason = String(req.body?.reason || '').trim();
  if (!reason) return res.status(400).json({ message: 'Cancellation reason is required for audit compliance.' });

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare(`
    UPDATE invoices SET invoice_status = 'Cancelled', cancelled_reason = ?, cancelled_at = datetime('now'), cancelled_by = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(reason, actor, existing.id);

  logPosActivity(existing.id, 'Invoice', existing.id, 'Invoice Cancelled', reason, actor);
  logAudit(req.user.username, 'Cancelled Invoice', 'POS & Billing', `${existing.invoice_no}: ${reason}`);
  res.json({ invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(existing.id) });
});

router.post('/invoices/:id/credit-note', (req, res) => {
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Invoice not found.' });
  if (existing.invoice_status === 'Draft') return res.status(400).json({ message: 'Draft invoices do not need credit notes. Edit or cancel instead.' });

  const amount = r2(req.body?.amount || 0);
  const reason = String(req.body?.reason || '').trim();
  if (amount <= 0) return res.status(400).json({ message: 'Credit note amount must be greater than zero.' });
  if (amount > Number(existing.grand_total || 0)) {
    return res.status(400).json({ message: 'Credit note cannot exceed the original invoice total.' });
  }
  if (!reason) return res.status(400).json({ message: 'Reason is required to issue a credit note.' });

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const cnId = uid('cn');
  const cnNo = getNextNumber(`CN-${new Date().getFullYear()}-`, 'pos_credit_notes', 'credit_note_no');
  db.prepare(`
    INSERT INTO pos_credit_notes (id, credit_note_no, invoice_id, customer_id, amount, reason, items_json, status, issued_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Issued', ?)
  `).run(cnId, cnNo, existing.id, existing.customer_id, amount, reason, JSON.stringify(req.body?.items || []), actor);

  db.prepare(`
    INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, customer_id, receipt_type, amount, format)
    VALUES (?, ?, ?, ?, 'Credit Note', ?, 'A4')
  `).run(uid('rcp'), cnNo, existing.id, existing.customer_id, amount);

  db.prepare("UPDATE invoices SET invoice_status = 'Credited', updated_at = datetime('now') WHERE id = ?").run(existing.id);
  refreshInvoiceFinancials(existing.id);
  logPosActivity(existing.id, 'Credit Note', cnId, 'Credit Note Issued', `${cnNo} — LKR ${amount.toLocaleString()} (${reason})`, actor);
  res.status(201).json({ creditNote: db.prepare('SELECT * FROM pos_credit_notes WHERE id = ?').get(cnId) });
});

router.post('/invoices/:id/duplicate', (req, res) => {
  const src = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!src) return res.status(404).json({ message: 'Invoice not found.' });
  const id = uid('inv');
  const invNo = getNextNumber(`INV-${new Date().getFullYear()}-`, 'invoices', 'invoice_no');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare(`
    INSERT INTO invoices (
      id, invoice_no, order_id, customer_id, items_json, subtotal, discount, tax, grand_total, paid_amount, status,
      invoice_type, invoice_status, payment_status, item_discount, invoice_discount, discount_reason,
      tax_rule_id, tax_name_snapshot, tax_rate_snapshot, tax_inclusive, taxable_amount, delivery_charge, additional_charges,
      credit_total, cashier, branch, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Unpaid', ?, 'Draft', 'Unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    id, invNo, src.order_id, src.customer_id, src.items_json, src.subtotal, src.discount, src.tax, src.grand_total,
    src.invoice_type, src.item_discount, src.invoice_discount, src.discount_reason,
    src.tax_rule_id, src.tax_name_snapshot, src.tax_rate_snapshot, src.tax_inclusive, src.taxable_amount,
    src.delivery_charge, src.additional_charges, actor, src.branch, `Duplicated from ${src.invoice_no}`
  );
  logPosActivity(id, 'Invoice', id, 'Duplicated Draft', `Created from ${src.invoice_no}`, actor);
  res.status(201).json({ invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(id) });
});

// =========================================================================
// 4. PAYMENTS (Central ledger — no duplicate transactions!)
// =========================================================================
router.get('/payments', (req, res) => {
  const { search = '', method = '', paymentType = '', status = '' } = req.query;
  const rows = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, c.phone AS customer_phone,
           o.order_no, i.invoice_no, i.grand_total AS invoice_total, i.payment_status AS invoice_payment_status
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN orders o ON o.id = p.order_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    ORDER BY p.paid_at DESC
  `).all();

  const filtered = rows.filter((r) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.receipt_no || ''} ${r.customer_name || ''} ${r.invoice_no || ''} ${r.order_no || ''} ${r.transaction_ref || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (method && r.method !== method) return false;
    if (paymentType && r.payment_type !== paymentType) return false;
    if (status && r.status !== status) return false;
    return true;
  });

  res.json({ payments: filtered });
});

router.get('/payments/:id', (req, res) => {
  const payment = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           o.order_no, o.garment_type, i.invoice_no, i.grand_total AS invoice_total, i.paid_amount AS invoice_paid, i.credit_total AS invoice_credit, i.payment_status AS invoice_payment_status
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN orders o ON o.id = p.order_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    WHERE p.id = ? OR p.receipt_no = ?
  `).get(req.params.id, req.params.id);

  if (!payment) return res.status(404).json({ message: 'Payment record not found.' });
  res.json({ payment });
});

router.post('/payments', (req, res) => {
  const b = req.body || {};
  const amount = r2(b.amount || 0);
  if (amount <= 0) return res.status(400).json({ message: 'Payment amount must be greater than zero.' });

  const txRef = String(b.transactionRef || '').trim() || null;
  if (txRef) {
    const dup = db.prepare('SELECT id, receipt_no FROM payments WHERE transaction_ref = ?').get(txRef);
    if (dup) {
      return res.status(409).json({ message: `Duplicate payment submission blocked: reference "${txRef}" already recorded under ${dup.receipt_no}.` });
    }
  }

  let invoice = null;
  if (b.invoiceId) {
    invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(b.invoiceId);
    if (!invoice) return res.status(404).json({ message: 'Selected invoice not found.' });
    if (invoice.invoice_status === 'Draft') return res.status(400).json({ message: 'Issue the draft invoice before recording payments.' });
    if (invoice.invoice_status === 'Cancelled') return res.status(400).json({ message: 'Cannot record payment against a cancelled invoice.' });
  }

  const openShift = db.prepare("SELECT id FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  const id = uid('pay');
  const receiptNo = getNextNumber(`RCP-${new Date().getFullYear()}-`, 'payments', 'receipt_no');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  const customerId = b.customerId || invoice?.customer_id || null;
  const orderId = b.orderId || invoice?.order_id || null;
  const cardLast4 = b.cardLast4 ? String(b.cardLast4).replace(/\D/g, '').slice(-4) : null;

  db.prepare(`
    INSERT INTO payments (
      id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes,
      transaction_ref, status, shift_id, recorded_by, branch, card_last4, bank_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Completed', ?, ?, ?, ?, ?)
  `).run(
    id,
    receiptNo,
    orderId,
    invoice?.id || null,
    customerId,
    amount,
    b.paymentType || 'Partial',
    b.method || 'Cash',
    b.notes || '',
    txRef,
    b.shiftId || openShift?.id || null,
    actor,
    b.branch || 'No. 195, High-Level Road, Nugegoda',
    cardLast4,
    b.bankName || null
  );

  db.prepare(`
    INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format)
    VALUES (?, ?, ?, ?, ?, 'Payment', ?, 'Compact')
  `).run(uid('rcp'), receiptNo, invoice?.id || null, id, customerId, amount);

  if (orderId && b.paymentType !== 'Refund') {
    db.prepare('UPDATE orders SET advance_paid = advance_paid + ? WHERE id = ?').run(amount, orderId);
  }

  let updatedInvoice = null;
  if (invoice) {
    updatedInvoice = refreshInvoiceFinancials(invoice.id);
    logPosActivity(invoice.id, 'Payment', id, 'Payment Recorded', `${receiptNo} — ${b.method || 'Cash'} LKR ${amount.toLocaleString()}`, actor);
  }

  logAudit(req.user.username, 'Recorded Payment', 'POS & Billing', `${receiptNo} - LKR ${amount}`);
  res.status(201).json({
    payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(id),
    invoice: updatedInvoice,
  });
});

// =========================================================================
// 5. DISCOUNTS
// =========================================================================
router.get('/discounts', (_req, res) => {
  res.json({ discounts: db.prepare('SELECT * FROM pos_discounts ORDER BY created_at DESC').all() });
});

router.post('/discounts', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Discount code and name are required.' });
  const id = uid('disc');
  try {
    db.prepare(`
      INSERT INTO pos_discounts (id, code, name, discount_type, value, max_discount_amount, min_order_amount, applies_to, requires_approval, cashier_limit_pct, valid_from, valid_to, status, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, String(b.code).trim().toUpperCase(), b.name, b.discountType || 'Percentage', Number(b.value || 0),
      Number(b.maxDiscountAmount || 0), Number(b.minOrderAmount || 0), b.appliesTo || 'All',
      b.requiresApproval ? 1 : 0, Number(b.cashierLimitPct ?? 10),
      b.validFrom || null, b.validTo || null, b.status || 'Active', b.description || ''
    );
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: `Discount code "${b.code}" already exists.` });
    throw err;
  }
  logAudit(req.user.username, 'Created Discount Rule', 'POS & Billing', `${b.code} - ${b.name}`);
  res.status(201).json({ discount: db.prepare('SELECT * FROM pos_discounts WHERE id = ?').get(id) });
});

router.put('/discounts/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM pos_discounts WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Discount rule not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE pos_discounts SET name=?, discount_type=?, value=?, max_discount_amount=?, min_order_amount=?, applies_to=?, requires_approval=?, cashier_limit_pct=?, valid_from=?, valid_to=?, status=?, description=?
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.discountType ?? ex.discount_type, Number(b.value ?? ex.value),
    Number(b.maxDiscountAmount ?? ex.max_discount_amount), Number(b.minOrderAmount ?? ex.min_order_amount),
    b.appliesTo ?? ex.applies_to, b.requiresApproval !== undefined ? (b.requiresApproval ? 1 : 0) : ex.requires_approval,
    Number(b.cashierLimitPct ?? ex.cashier_limit_pct), b.validFrom ?? ex.valid_from, b.validTo ?? ex.valid_to,
    b.status ?? ex.status, b.description ?? ex.description, ex.id
  );
  res.json({ discount: db.prepare('SELECT * FROM pos_discounts WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 6. TAXES (Configurable — never hardcoded!)
// =========================================================================
router.get('/taxes', (_req, res) => {
  res.json({ taxes: db.prepare('SELECT * FROM pos_taxes ORDER BY is_default DESC, created_at DESC').all() });
});

router.post('/taxes', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Tax code and name are required.' });
  const rate = Number(b.rate ?? 0);
  if (rate < 0 || rate > 100) return res.status(400).json({ message: 'Tax rate must be between 0% and 100%.' });
  const id = uid('tax');
  if (b.isDefault) db.prepare('UPDATE pos_taxes SET is_default = 0').run();
  try {
    db.prepare(`
      INSERT INTO pos_taxes (id, code, name, rate, is_inclusive, applies_to, is_default, status, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, String(b.code).trim().toUpperCase(), b.name, rate, b.isInclusive ? 1 : 0, b.appliesTo || 'All', b.isDefault ? 1 : 0, b.status || 'Active', b.description || '');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: `Tax code "${b.code}" already exists.` });
    throw err;
  }
  logAudit(req.user.username, 'Created Tax Rule', 'POS & Billing', `${b.code} (${rate}%)`);
  res.status(201).json({ tax: db.prepare('SELECT * FROM pos_taxes WHERE id = ?').get(id) });
});

router.put('/taxes/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM pos_taxes WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Tax rule not found.' });
  const b = req.body || {};
  if (b.isDefault) db.prepare('UPDATE pos_taxes SET is_default = 0').run();
  db.prepare(`
    UPDATE pos_taxes SET name=?, rate=?, is_inclusive=?, applies_to=?, is_default=?, status=?, description=?
    WHERE id=?
  `).run(
    b.name ?? ex.name, Number(b.rate ?? ex.rate),
    b.isInclusive !== undefined ? (b.isInclusive ? 1 : 0) : ex.is_inclusive,
    b.appliesTo ?? ex.applies_to,
    b.isDefault !== undefined ? (b.isDefault ? 1 : 0) : ex.is_default,
    b.status ?? ex.status, b.description ?? ex.description, ex.id
  );
  res.json({ tax: db.prepare('SELECT * FROM pos_taxes WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 7. REFUNDS & CREDIT NOTES (Approval workflow — preserves original invoice!)
// =========================================================================
router.get('/refunds', (_req, res) => {
  const refunds = db.prepare(`
    SELECT r.*, i.invoice_no, i.grand_total AS invoice_total, c.full_name AS customer_name, cn.credit_note_no
    FROM pos_refunds r
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN pos_credit_notes cn ON cn.id = r.credit_note_id
    ORDER BY r.created_at DESC
  `).all();
  const creditNotes = db.prepare(`
    SELECT cn.*, i.invoice_no, c.full_name AS customer_name
    FROM pos_credit_notes cn
    LEFT JOIN invoices i ON i.id = cn.invoice_id
    LEFT JOIN customers c ON c.id = cn.customer_id
    ORDER BY cn.created_at DESC
  `).all();
  res.json({ refunds, creditNotes });
});

router.post('/refunds', (req, res) => {
  const b = req.body || {};
  if (!b.invoiceId) return res.status(400).json({ message: 'Original invoice is required.' });
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(b.invoiceId);
  if (!inv) return res.status(404).json({ message: 'Invoice not found.' });
  if (inv.invoice_status === 'Draft') return res.status(400).json({ message: 'Draft invoices cannot be refunded.' });

  const amount = r2(b.amount || 0);
  if (amount <= 0) return res.status(400).json({ message: 'Refund amount must be greater than zero.' });
  if (amount > Number(inv.grand_total || 0)) {
    return res.status(400).json({ message: 'Refund amount cannot exceed original invoice total.' });
  }
  const reason = String(b.reason || '').trim();
  if (!reason) return res.status(400).json({ message: 'Refund reason is required.' });

  const id = uid('ref');
  const refundNo = getNextNumber(`REF-${new Date().getFullYear()}-`, 'pos_refunds', 'refund_no');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO pos_refunds (id, refund_no, invoice_id, customer_id, original_payment_id, refund_type, amount, method, reason, items_json, status, requested_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Approval', ?)
  `).run(
    id, refundNo, inv.id, inv.customer_id, b.originalPaymentId || null,
    b.refundType || 'Partial Refund', amount, b.method || 'Cash', reason, JSON.stringify(b.items || []), actor
  );

  logPosActivity(inv.id, 'Refund', id, 'Refund Requested', `${refundNo} — LKR ${amount.toLocaleString()} (${reason})`, actor);
  res.status(201).json({ refund: db.prepare('SELECT * FROM pos_refunds WHERE id = ?').get(id) });
});

router.post('/refunds/:id/decision', (req, res) => {
  const ref = db.prepare('SELECT * FROM pos_refunds WHERE id = ?').get(req.params.id);
  if (!ref) return res.status(404).json({ message: 'Refund request not found.' });
  if (ref.status !== 'Pending Approval' && ref.status !== 'Approved') {
    return res.status(400).json({ message: `Refund is already ${ref.status}.` });
  }

  const { decision, decisionNote = '' } = req.body || {};
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  if (decision === 'reject') {
    db.prepare(`
      UPDATE pos_refunds SET status = 'Rejected', approved_by = ?, decision_note = ?, decided_at = datetime('now')
      WHERE id = ?
    `).run(actor, decisionNote, ref.id);
    logPosActivity(ref.invoice_id, 'Refund', ref.id, 'Refund Rejected', `${ref.refund_no}: ${decisionNote || 'Declined'}`, actor);
    return res.json({ refund: db.prepare('SELECT * FROM pos_refunds WHERE id = ?').get(ref.id) });
  }

  if (decision === 'approve' || decision === 'complete') {
    // Generate Credit Note automatically & record negative refund entry in central payments ledger
    let creditNoteId = ref.credit_note_id;
    if (!creditNoteId) {
      creditNoteId = uid('cn');
      const cnNo = getNextNumber(`CN-${new Date().getFullYear()}-`, 'pos_credit_notes', 'credit_note_no');
      db.prepare(`
        INSERT INTO pos_credit_notes (id, credit_note_no, invoice_id, refund_id, customer_id, amount, reason, items_json, status, issued_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Issued', ?)
      `).run(creditNoteId, cnNo, ref.invoice_id, ref.id, ref.customer_id, ref.amount, `Refund ${ref.refund_no}: ${ref.reason}`, ref.items_json, actor);
      db.prepare(`
        INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, customer_id, receipt_type, amount, format)
        VALUES (?, ?, ?, ?, 'Credit Note', ?, 'A4')
      `).run(uid('rcp'), cnNo, ref.invoice_id, ref.customer_id, ref.amount);
    }

    const openShift = db.prepare("SELECT id FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
    const payId = uid('pay');
    const rcpNo = getNextNumber(`RCP-${new Date().getFullYear()}-`, 'payments', 'receipt_no');
    db.prepare(`
      INSERT INTO payments (id, receipt_no, invoice_id, customer_id, amount, payment_type, method, notes, status, shift_id, recorded_by)
      VALUES (?, ?, ?, ?, ?, 'Refund', ?, ?, 'Completed', ?, ?)
    `).run(payId, rcpNo, ref.invoice_id, ref.customer_id, ref.amount, ref.method || 'Cash', `Refund ${ref.refund_no}: ${ref.reason}`, openShift?.id || null, actor);

    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, ?, 'Refund', ?, 'Compact')
    `).run(uid('rcp'), rcpNo, ref.invoice_id, payId, ref.customer_id, ref.amount);

    db.prepare(`
      UPDATE pos_refunds SET status = 'Completed', approved_by = ?, decision_note = ?, credit_note_id = ?, decided_at = datetime('now')
      WHERE id = ?
    `).run(actor, decisionNote, creditNoteId, ref.id);

    refreshInvoiceFinancials(ref.invoice_id);
    logPosActivity(ref.invoice_id, 'Refund', ref.id, 'Refund Completed', `${ref.refund_no} — LKR ${Number(ref.amount).toLocaleString()} refunded via ${ref.method}`, actor);
    logAudit(req.user.username, 'Approved & Completed Refund', 'POS & Billing', `${ref.refund_no} (LKR ${ref.amount})`);
    return res.json({ refund: db.prepare('SELECT * FROM pos_refunds WHERE id = ?').get(ref.id) });
  }

  res.status(400).json({ message: 'Invalid decision. Use approve, complete, or reject.' });
});

// =========================================================================
// 8. CASH REGISTER & SHIFTS
// =========================================================================
router.get('/register', (_req, res) => {
  const registers = db.prepare('SELECT * FROM pos_registers ORDER BY register_code ASC').all();
  const shiftsRaw = db.prepare('SELECT * FROM pos_register_shifts ORDER BY opened_at DESC').all();
  const shifts = shiftsRaw.map((s) => (s.status === 'Open' ? computeShiftTotals(s) : s));
  const openShift = shifts.find((s) => s.status === 'Open') || null;
  const movements = openShift
    ? db.prepare('SELECT * FROM pos_cash_movements WHERE shift_id = ? ORDER BY created_at DESC').all(openShift.id)
    : [];

  res.json({ registers, openShift, movements, shifts });
});

router.post('/register/open', (req, res) => {
  const b = req.body || {};
  const existingOpen = db.prepare("SELECT id, shift_no FROM pos_register_shifts WHERE status = 'Open' LIMIT 1").get();
  if (existingOpen) {
    return res.status(400).json({ message: `Shift ${existingOpen.shift_no} is already open. Close it before opening a new shift.` });
  }
  const reg = b.registerId
    ? db.prepare('SELECT * FROM pos_registers WHERE id = ?').get(b.registerId)
    : db.prepare('SELECT * FROM pos_registers LIMIT 1').get();
  const id = uid('shf');
  const shiftNo = getNextNumber(`SHF-${new Date().getFullYear()}-`, 'pos_register_shifts', 'shift_no');
  const openingFloat = r2(Math.max(0, Number(b.openingFloat || 0)));
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO pos_register_shifts (id, shift_no, register_id, register_name, branch, opened_by, opening_float, expected_cash, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?)
  `).run(id, shiftNo, reg?.id || null, reg?.name || 'Main Counter', reg?.branch || 'No. 195, High-Level Road, Nugegoda', actor, openingFloat, openingFloat, b.notes || '');

  logAudit(req.user.username, 'Opened Cash Register', 'POS & Billing', `${shiftNo} (Float LKR ${openingFloat})`);
  res.status(201).json({ shift: computeShiftTotals(db.prepare('SELECT * FROM pos_register_shifts WHERE id = ?').get(id)) });
});

router.post('/register/movement', (req, res) => {
  const b = req.body || {};
  const openShift = b.shiftId
    ? db.prepare("SELECT * FROM pos_register_shifts WHERE id = ? AND status = 'Open'").get(b.shiftId)
    : db.prepare("SELECT * FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  if (!openShift) return res.status(400).json({ message: 'No open cash register shift found.' });

  const amount = r2(Number(b.amount || 0));
  if (amount <= 0) return res.status(400).json({ message: 'Movement amount must be greater than zero.' });
  const reason = String(b.reason || '').trim();
  if (!reason) return res.status(400).json({ message: 'Reason is required for cash movements.' });

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const id = uid('cmv');
  db.prepare(`
    INSERT INTO pos_cash_movements (id, shift_id, movement_type, amount, reason, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, openShift.id, b.movementType || 'Cash Out', amount, reason, actor);

  const updated = computeShiftTotals(openShift);
  db.prepare('UPDATE pos_register_shifts SET expected_cash = ?, cash_in_total = ?, cash_out_total = ? WHERE id = ?')
    .run(updated.expected_cash, updated.cash_in_total, updated.cash_out_total, openShift.id);

  res.status(201).json({ movement: db.prepare('SELECT * FROM pos_cash_movements WHERE id = ?').get(id), shift: updated });
});

router.post('/register/close', (req, res) => {
  const b = req.body || {};
  const openShift = b.shiftId
    ? db.prepare("SELECT * FROM pos_register_shifts WHERE id = ? AND status = 'Open'").get(b.shiftId)
    : db.prepare("SELECT * FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  if (!openShift) return res.status(400).json({ message: 'No open cash register shift to close.' });

  const actualCash = r2(Number(b.actualCash ?? 0));
  if (actualCash < 0) return res.status(400).json({ message: 'Actual counted cash cannot be negative.' });

  const totals = computeShiftTotals(openShift);
  const variance = r2(actualCash - totals.expected_cash);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    UPDATE pos_register_shifts SET
      closed_by = ?, closed_at = datetime('now'), expected_cash = ?, actual_cash = ?, variance = ?,
      cash_sales = ?, card_sales = ?, bank_sales = ?, digital_sales = ?,
      cash_in_total = ?, cash_out_total = ?, cash_refunds = ?, status = 'Closed', notes = ?
    WHERE id = ?
  `).run(
    actor, totals.expected_cash, actualCash, variance,
    totals.cash_sales, totals.card_sales, totals.bank_sales, totals.digital_sales,
    totals.cash_in_total, totals.cash_out_total, totals.cash_refunds, b.notes || openShift.notes || '', openShift.id
  );

  logAudit(req.user.username, 'Closed Cash Register', 'POS & Billing', `${openShift.shift_no} (Expected ${totals.expected_cash}, Actual ${actualCash}, Var ${variance})`);
  res.json({ shift: db.prepare('SELECT * FROM pos_register_shifts WHERE id = ?').get(openShift.id) });
});

// =========================================================================
// 9. HELD SALES
// =========================================================================
router.get('/held-sales', (_req, res) => {
  res.json({ heldSales: db.prepare('SELECT * FROM pos_held_sales ORDER BY created_at DESC').all() });
});

router.post('/held-sales', (req, res) => {
  const b = req.body || {};
  if (!Array.isArray(b.cart) || b.cart.length === 0) return res.status(400).json({ message: 'Cannot hold an empty cart.' });
  const id = uid('hld');
  const holdNo = getNextNumber('HOLD-', 'pos_held_sales', 'hold_no');
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare(`
    INSERT INTO pos_held_sales (id, hold_no, customer_id, customer_name, cart_json, billing_json, notes, held_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, holdNo, b.customerId || null, b.customerName || 'Walk-in', JSON.stringify(b.cart), JSON.stringify(b.billing || {}), b.notes || '', actor);
  res.status(201).json({ heldSale: db.prepare('SELECT * FROM pos_held_sales WHERE id = ?').get(id) });
});

router.delete('/held-sales/:id', (req, res) => {
  db.prepare('DELETE FROM pos_held_sales WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// =========================================================================
// 10. SALES HISTORY & RECEIPTS
// =========================================================================
router.get('/history', (_req, res) => {
  const invoices = db.prepare(`
    SELECT i.id, i.invoice_no AS ref_no, 'Invoice' AS entry_type, c.full_name AS customer_name,
           i.grand_total AS amount, i.paid_amount, i.invoice_status, i.payment_status, i.cashier AS actor, i.issued_at AS timestamp
    FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id
    ORDER BY i.issued_at DESC
  `).all();
  const payments = db.prepare(`
    SELECT p.id, p.receipt_no AS ref_no, CASE WHEN p.payment_type = 'Refund' THEN 'Refund' ELSE 'Payment' END AS entry_type,
           c.full_name AS customer_name, p.amount, p.method, p.payment_type, p.status, p.recorded_by AS actor, p.paid_at AS timestamp
    FROM payments p LEFT JOIN customers c ON c.id = p.customer_id
    ORDER BY p.paid_at DESC
  `).all();
  const activity = db.prepare('SELECT * FROM pos_activity_log ORDER BY created_at DESC LIMIT 100').all();
  res.json({ invoices, payments, activity });
});

router.get('/receipts', (_req, res) => {
  const receipts = db.prepare(`
    SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           i.invoice_no, p.method AS payment_method, p.payment_type
    FROM pos_receipts r
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN payments p ON p.id = r.payment_id
    ORDER BY r.created_at DESC
  `).all();
  res.json({ receipts });
});

router.post('/receipts/:id/mark-printed', (req, res) => {
  const r = db.prepare('SELECT * FROM pos_receipts WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ message: 'Receipt not found.' });
  db.prepare("UPDATE pos_receipts SET reprint_count = reprint_count + 1, last_printed_at = datetime('now') WHERE id = ?").run(r.id);
  res.json({ receipt: db.prepare('SELECT * FROM pos_receipts WHERE id = ?').get(r.id) });
});

router.post('/receipts/:id/mark-sent', (req, res) => {
  const r = db.prepare('SELECT * FROM pos_receipts WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ message: 'Receipt not found.' });
  const to = String(req.body?.sentTo || '').trim() || 'Customer';
  db.prepare("UPDATE pos_receipts SET sent_to = ?, last_sent_at = datetime('now') WHERE id = ?").run(to, r.id);
  res.json({ receipt: db.prepare('SELECT * FROM pos_receipts WHERE id = ?').get(r.id) });
});

// =========================================================================
// 11. ADVANCED POS: CUSTOMER PREVIEW, BESPOKE ORDER & SPLIT CHECKOUT
// =========================================================================
router.get('/customer-preview/:customerId', (req, res) => {
  const cid = req.params.customerId;
  const customer = db.prepare('SELECT id, customer_code, full_name, phone, email, address, gender, loyalty_points, customer_type, preferences FROM customers WHERE id = ?').get(cid);
  if (!customer) return res.status(404).json({ message: 'Customer not found.' });

  const orders = db.prepare('SELECT id, order_no, garment_type, due_date, total_amount, advance_paid, status FROM orders WHERE customer_id = ? AND COALESCE(is_archived,0) = 0 ORDER BY created_at DESC LIMIT 5').all(cid);
  const measurements = db.prepare('SELECT id, profile_name, garment_type, unit, measured_date FROM measurements WHERE customer_id = ? AND COALESCE(is_archived,0) = 0 ORDER BY updated_at DESC LIMIT 6').all(cid);
  const invoices = db.prepare("SELECT grand_total, paid_amount, COALESCE(credit_total,0) AS credit_total FROM invoices WHERE customer_id = ? AND COALESCE(invoice_status,'Issued') NOT IN ('Draft','Cancelled')").all(cid);
  const totalSpent = r2(invoices.reduce((s, i) => s + Number(i.grand_total || 0), 0));
  const outstandingBalance = r2(invoices.reduce((s, i) => s + Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)), 0));
  const availableAdvances = db.prepare('SELECT id, advance_no, available_amount, original_amount, method FROM customer_advances WHERE customer_id = ? AND available_amount > 0').all(cid);
  const advanceTotal = r2(availableAdvances.reduce((s, a) => s + Number(a.available_amount || 0), 0));

  res.json({
    customer,
    stats: { orderCount: orders.length, totalSpent, outstandingBalance, advanceTotal },
    orders,
    measurements,
    availableAdvances,
  });
});

router.post('/bespoke-order', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.garmentType || !b.dueDate) {
    return res.status(400).json({ message: 'Customer, garment type, and expected completion date are required.' });
  }
  const price = r2(b.price || 0);
  if (price <= 0) return res.status(400).json({ message: 'Garment price must be greater than zero.' });

  const id = uid('ord');
  const orderNo = getNextNumber(`HOT-${new Date().getFullYear()}-`, 'orders', 'order_no');
  const qty = Math.max(1, Number(b.quantity || 1));
  const total = r2(price * qty);
  const customNote = [
    b.fit ? `Fit: ${b.fit}` : '',
    b.lapel ? `Lapel/Collar: ${b.lapel}` : '',
    b.cuff ? `Cuff/Buttons: ${b.cuff}` : '',
    b.lining ? `Lining/Detail: ${b.lining}` : '',
    b.instructions || '',
  ].filter(Boolean).join(' • ');

  db.prepare(`
    INSERT INTO orders (
      id, order_no, customer_id, design_id, measurement_id, garment_category, garment_type,
      fabric, color, quantity, order_date, due_date, priority, status, total_amount, advance_paid,
      order_type, order_source, notes, production_instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'), ?, ?, 'Confirmed', ?, 0, 'Bespoke POS Order', 'POS Terminal', ?, ?)
  `).run(
    id, orderNo, b.customerId, b.designId || null, b.measurementId || null,
    b.garmentCategory || 'For Him', b.garmentType, b.fabric || '', b.color || '',
    qty, b.dueDate, b.priority || 'Normal', total, customNote, customNote
  );

  // Create linked Production Task automatically
  const prdId = uid('prd');
  const prdCode = getNextNumber(`PRD-${new Date().getFullYear()}-`, 'production_tasks', 'production_code');
  db.prepare(`
    INSERT INTO production_tasks (id, production_code, order_id, stage, progress_pct, expected_date, notes)
    VALUES (?, ?, ?, 'Order Confirmation', 15, ?, ?)
  `).run(prdId, prdCode, id, b.dueDate, `From POS Bespoke Order ${orderNo}: ${customNote}`);

  logAudit(req.user.username, 'POS Bespoke Order', 'Orders', `${orderNo} — ${b.garmentType} (${total})`);
  res.status(201).json({
    order: db.prepare('SELECT * FROM orders WHERE id = ?').get(id),
    productionCode: prdCode,
    cartItem: {
      code: orderNo,
      name: `${b.garmentType} (Bespoke)`,
      category: b.garmentCategory || 'Bespoke',
      price,
      qty,
      discount: 0,
      notes: `${b.fabric || ''} ${b.color || ''} ${customNote}`.trim(),
      orderId: id,
      designId: b.designId || null,
      isCustom: true,
    },
  });
});

// Atomic multi-method split payment checkout against an invoice!
router.post('/invoices/:id/checkout-split', (req, res) => {
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!inv) return res.status(404).json({ message: 'Invoice not found.' });
  if (inv.invoice_status === 'Cancelled') return res.status(400).json({ message: 'Cannot pay a cancelled invoice.' });

  const b = req.body || {};
  const legs = Array.isArray(b.payments) ? b.payments.filter((p) => Number(p.amount) > 0) : [];
  const advanceApp = b.applyAdvance || null;
  if (legs.length === 0 && !(advanceApp && Number(advanceApp.amount) > 0)) {
    return res.status(400).json({ message: 'Add at least one payment method or advance allocation.' });
  }

  // Pre-check duplicate transactionRef across all split legs
  for (const leg of legs) {
    const ref = String(leg.transactionRef || '').trim();
    if (ref) {
      const dup = db.prepare('SELECT receipt_no FROM payments WHERE transaction_ref = ?').get(ref);
      if (dup) return res.status(409).json({ message: `Duplicate payment reference "${ref}" already recorded under ${dup.receipt_no}.` });
    }
  }

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const openShift = db.prepare("SELECT id FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  const recorded = [];

  // 1) Issue draft invoice if still draft
  if (inv.invoice_status === 'Draft') {
    db.prepare("UPDATE invoices SET invoice_status = 'Issued', updated_at = datetime('now') WHERE id = ?").run(inv.id);
  }

  // 2) Apply existing customer advance if selected
  if (advanceApp && advanceApp.advanceId && Number(advanceApp.amount) > 0) {
    const adv = db.prepare('SELECT * FROM customer_advances WHERE id = ? AND customer_id = ?').get(advanceApp.advanceId, inv.customer_id);
    if (!adv) return res.status(404).json({ message: 'Selected customer advance not found.' });
    const appAmt = r2(Math.min(Number(advanceApp.amount), Number(adv.available_amount || 0)));
    if (appAmt > 0) {
      db.prepare(`
        INSERT INTO payment_allocations (id, payment_id, target_type, target_id, invoice_id, order_id, amount, notes, allocated_by)
        VALUES (?, ?, 'Invoice', ?, ?, ?, ?, ?, ?)
      `).run(uid('pal'), adv.payment_id, inv.id, inv.id, inv.order_id, appAmt, `Applied at POS checkout (${adv.advance_no})`, actor);
      const nextAlloc = r2(Number(adv.allocated_amount || 0) + appAmt);
      const nextAvail = r2(Math.max(0, Number(adv.original_amount || 0) - nextAlloc - Number(adv.refunded_amount || 0)));
      db.prepare("UPDATE customer_advances SET allocated_amount=?, available_amount=?, status=?, updated_at=datetime('now') WHERE id=?")
        .run(nextAlloc, nextAvail, nextAvail === 0 ? 'Allocated' : 'Partially Allocated', adv.id);
      logPosActivity(inv.id, 'Advance Applied', adv.id, 'Advance Applied', `${adv.advance_no} — LKR ${appAmt.toLocaleString()}`, actor);
    }
  }

  // 3) Insert each split payment leg into central `payments` ledger
  const mapAcc = (m) => {
    const s = String(m || '').toLowerCase();
    if (s === 'cash') return 'acc_cash';
    if (s.includes('bank') || s.includes('cheque')) return 'acc_bank';
    if (s.includes('card')) return 'acc_card';
    return 'acc_digital';
  };

  for (const leg of legs) {
    const amt = r2(leg.amount);
    const payId = uid('pay');
    const txCode = getNextNumber(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code');
    const rcpNo = getNextNumber(`RCP-${new Date().getFullYear()}-`, 'payments', 'receipt_no');
    const method = leg.method || 'Cash';
    const ref = String(leg.transactionRef || '').trim() || null;

    db.prepare(`
      INSERT INTO payments (
        id, tx_code, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, direction,
        method, account_id, notes, description, transaction_ref, status, shift_id, recorded_by, branch, card_last4, allocated_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Incoming', ?, ?, ?, ?, ?, 'Confirmed', ?, ?, ?, ?, ?)
    `).run(
      payId, txCode, rcpNo, inv.order_id, inv.id, inv.customer_id, amt,
      amt >= Number(inv.grand_total) ? 'Final' : 'Partial',
      method, mapAcc(method), leg.notes || 'POS split checkout', `POS Split Checkout (${inv.invoice_no})`,
      ref, openShift?.id || null, actor, inv.branch || 'No. 195, High-Level Road, Nugegoda',
      leg.cardLast4 ? String(leg.cardLast4).slice(-4) : null, amt
    );

    db.prepare(`
      INSERT INTO payment_allocations (id, payment_id, target_type, target_id, invoice_id, order_id, amount, notes, allocated_by)
      VALUES (?, ?, 'Invoice', ?, ?, ?, ?, 'POS split checkout', ?)
    `).run(uid('pal'), payId, inv.id, inv.id, inv.order_id, amt, actor);

    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, ?, 'Payment', ?, 'Compact')
    `).run(uid('rcp'), rcpNo, inv.id, payId, inv.customer_id, amt);

    if (inv.order_id) {
      db.prepare('UPDATE orders SET advance_paid = advance_paid + ? WHERE id = ?').run(amt, inv.order_id);
    }
    recorded.push(db.prepare('SELECT * FROM payments WHERE id = ?').get(payId));
    logPosActivity(inv.id, 'Payment', payId, 'Split Payment Recorded', `${rcpNo} — ${method} LKR ${amt.toLocaleString()}`, actor);
  }

  // Recompute invoice totals strictly including direct + allocated payments
  const updatedInv = refreshInvoiceFinancials(inv.id);
  const allocSum = db.prepare(`
    SELECT COALESCE(SUM(pa.amount),0) AS s FROM payment_allocations pa
    JOIN payments p ON p.id = pa.payment_id
    WHERE pa.invoice_id = ? AND p.status NOT IN ('Reversed','Failed','Pending')
  `).get(inv.id).s;
  const creditSum = Number(updatedInv.credit_total || 0);
  const netPaid = r2(Math.max(Number(updatedInv.paid_amount || 0), Number(allocSum || 0)));
  const netDue = r2(Math.max(0, Number(updatedInv.grand_total || 0) - creditSum));
  const payStatus = netPaid > netDue && netDue > 0 ? 'Overpaid' : netPaid >= netDue && netDue > 0 ? 'Paid' : netPaid > 0 ? 'Partial' : 'Unpaid';
  db.prepare("UPDATE invoices SET paid_amount=?, payment_status=?, status=? WHERE id=?").run(netPaid, payStatus, payStatus === 'Overpaid' ? 'Paid' : payStatus, inv.id);

  const totalLegAmt = r2(recorded.reduce((s, p) => s + Number(p.amount || 0), 0));
  const loyaltyAwarded = totalLegAmt > 0
    ? awardLoyaltyPointsForPayment(inv.customer_id, totalLegAmt, `${inv.invoice_no} (Split Checkout)`, actor)
    : null;

  res.status(201).json({
    invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(inv.id),
    payments: recorded,
    loyaltyAwarded,
  });
});

// =========================================================================
// 3-LAYER INTEGRATION HELPERS: INVENTORY DEDUCTION, LOYALTY & HEALTH
// =========================================================================
function deductStockForInvoiceItems(items = [], invNo, actor) {
  const deductions = [];
  for (const item of items) {
    if (item.isCustom || item.orderId) continue; // bespoke garments use production BOM, not ready-made SKU deduction
    const qty = Math.max(0, Number(item.qty || item.quantity || 0));
    if (qty <= 0) continue;
    let mat = null;
    if (item.materialId) {
      mat = db.prepare('SELECT * FROM materials WHERE id = ?').get(item.materialId);
    } else if (item.code) {
      mat = db.prepare('SELECT * FROM materials WHERE UPPER(material_code) = UPPER(?)').get(String(item.code).trim());
    }
    if (!mat) continue;
    const avail = Math.max(0, Number(mat.quantity || 0));
    const deductQty = Math.min(avail, qty);
    if (deductQty <= 0) continue;
    const nextQty = r2(avail - deductQty);
    db.prepare('UPDATE materials SET quantity = ? WHERE id = ?').run(nextQty, mat.id);
    db.prepare(`
      INSERT INTO stock_movements (id, material_id, movement_type, qty, reference, notes, performed_by)
      VALUES (?, ?, 'OUT', ?, ?, ?, ?)
    `).run(uid('smv'), mat.id, deductQty, invNo, `POS sale deduction (${item.name || mat.name})`, actor);
    deductions.push({ materialId: mat.id, materialCode: mat.material_code, name: mat.name, deductedQty: deductQty, remainingQty: nextQty });
  }
  return deductions;
}

function awardLoyaltyPointsForPayment(customerId, amountPaid, refLabel, actor) {
  try {
    const mem = db.prepare(`
      SELECT m.*, t.name AS tier_name, t.points_multiplier
      FROM loyalty_memberships m
      LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
      WHERE m.customer_id = ? AND m.status = 'Active'
    `).get(customerId);
    if (!mem) return null;
    const mult = Number(mem.points_multiplier || 1);
    const pts = Math.floor((Number(amountPaid || 0) / 100) * mult);
    if (pts <= 0) return null;
    const nextBal = Number(mem.points_balance || 0) + pts;
    db.prepare('INSERT INTO loyalty_points_ledger (id, customer_id, tx_type, points, balance_after, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('lpt'), customerId, 'POS Sale Earned', pts, nextBal, `Earned from ${refLabel} (${mult}× tier)`, actor);
    db.prepare('UPDATE loyalty_memberships SET points_balance=?, lifetime_earned=lifetime_earned+? WHERE customer_id=?')
      .run(nextBal, pts, customerId);
    db.prepare('UPDATE customers SET loyalty_points=? WHERE id=?').run(nextBal, customerId);
    return { pointsEarned: pts, newBalance: nextBal, tierName: mem.tier_name || 'Silver', multiplier: mult };
  } catch (err) {
    console.warn('POS loyalty award warning:', err.message);
    return null;
  }
}

router.get('/architecture-health', (_req, res) => {
  const safeCount = (sql) => {
    try { return Number(db.prepare(sql).get()?.cnt || 0); } catch { return 0; }
  };
  const safeSum = (sql) => {
    try { return r2(db.prepare(sql).get()?.s || 0); } catch { return 0; }
  };

  res.json({
    salesLayer: {
      totalInvoices: safeCount('SELECT COUNT(*) AS cnt FROM invoices'),
      issuedInvoices: safeCount("SELECT COUNT(*) AS cnt FROM invoices WHERE invoice_status = 'Issued'"),
      draftInvoices: safeCount("SELECT COUNT(*) AS cnt FROM invoices WHERE invoice_status = 'Draft'"),
      heldSales: safeCount('SELECT COUNT(*) AS cnt FROM pos_held_sales'),
      activePromotions: safeCount("SELECT COUNT(*) AS cnt FROM promotion_campaigns WHERE status = 'Active'"),
      activeDiscounts: safeCount("SELECT COUNT(*) AS cnt FROM pos_discounts WHERE status = 'Active'"),
      activeTaxRules: safeCount("SELECT COUNT(*) AS cnt FROM pos_taxes WHERE status = 'Active'"),
    },
    transactionLayer: {
      totalTransactions: safeCount('SELECT COUNT(*) AS cnt FROM payments'),
      totalIncomingLkr: safeSum("SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE direction='Incoming' AND status NOT IN ('Reversed','Failed')"),
      openShifts: safeCount("SELECT COUNT(*) AS cnt FROM pos_register_shifts WHERE status = 'Open'"),
      availableAdvancesLkr: safeSum('SELECT COALESCE(SUM(available_amount),0) AS s FROM customer_advances'),
      creditAccounts: safeCount("SELECT COUNT(*) AS cnt FROM customer_credit_accounts WHERE status = 'Active'"),
      pendingRefunds: safeCount("SELECT COUNT(*) AS cnt FROM pos_refunds WHERE status = 'Pending'"),
      unreconciledCount: safeCount("SELECT COUNT(*) AS cnt FROM payments WHERE COALESCE(reconciliation_status,'Unreconciled') = 'Unreconciled'"),
    },
    operationsLayer: {
      materialsCount: safeCount('SELECT COUNT(*) AS cnt FROM materials'),
      stockOutMoves: safeCount("SELECT COUNT(*) AS cnt FROM stock_movements WHERE movement_type = 'OUT'"),
      bespokePosOrders: safeCount("SELECT COUNT(*) AS cnt FROM orders WHERE order_source = 'POS Terminal'"),
      productionTasks: safeCount('SELECT COUNT(*) AS cnt FROM production_tasks'),
      deliveriesCount: safeCount('SELECT COUNT(*) AS cnt FROM deliveries'),
      loyaltyMembers: safeCount("SELECT COUNT(*) AS cnt FROM loyalty_memberships WHERE status = 'Active'"),
      activeMemberships: safeCount("SELECT COUNT(*) AS cnt FROM membership_accounts WHERE status = 'Active'"),
    },
    verifiedAt: new Date().toISOString(),
  });
});

export default router;
