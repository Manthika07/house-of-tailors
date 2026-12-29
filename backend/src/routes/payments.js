import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function logPayAudit(paymentId, entityType, entityId, action, details, actor = 'Sinethyaa K.') {
  try {
    db.prepare(`
      INSERT INTO payment_audit_logs (id, payment_id, entity_type, entity_id, action, details, actor)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uid('paud'), paymentId || null, entityType, entityId || null, action, details || '', actor);
  } catch {
    // non-blocking
  }
}

function getNextNo(prefix, table, col, start = 1000) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 30`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

function mapMethodToAccountId(method) {
  const m = String(method || '').toLowerCase();
  if (m === 'cash') return 'acc_cash';
  if (m.includes('bank') || m.includes('cheque')) return 'acc_bank';
  if (m.includes('card')) return 'acc_card';
  return 'acc_digital';
}

function refreshInvoiceSettlement(invoiceId) {
  if (!invoiceId) return null;
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  if (!inv) return null;

  // Direct payments linked to invoice (not reversed) + allocations targeting invoice
  const direct = db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN payment_type IN ('Refund','Reversal') THEN 0 ELSE amount END), 0) AS paid_sum,
           COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN amount ELSE 0 END), 0) AS refund_sum
    FROM payments
    WHERE invoice_id = ? AND status NOT IN ('Reversed', 'Failed', 'Pending')
      AND id NOT IN (SELECT DISTINCT payment_id FROM payment_allocations)
  `).get(invoiceId);

  const alloc = db.prepare(`
    SELECT COALESCE(SUM(pa.amount), 0) AS alloc_sum
    FROM payment_allocations pa
    JOIN payments p ON p.id = pa.payment_id
    WHERE pa.invoice_id = ? AND p.status NOT IN ('Reversed', 'Failed', 'Pending')
  `).get(invoiceId);

  const credit = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS credit_sum
    FROM pos_credit_notes
    WHERE invoice_id = ? AND status != 'Void'
  `).get(invoiceId);

  const totalSettled = r2(Math.max(0, Number(direct.paid_sum || 0) + Number(alloc.alloc_sum || 0) - Number(direct.refund_sum || 0)));
  const creditTotal = r2(Number(credit.credit_sum || 0));
  const netDue = r2(Math.max(0, Number(inv.grand_total || 0) - creditTotal));

  let payStatus = 'Unpaid';
  if (direct.refund_sum > 0 && totalSettled === 0) payStatus = 'Refunded';
  else if (totalSettled > netDue && netDue > 0) payStatus = 'Overpaid';
  else if (totalSettled >= netDue && netDue > 0) payStatus = 'Paid';
  else if (totalSettled > 0) payStatus = 'Partial';
  else if (creditTotal >= Number(inv.grand_total || 0) && Number(inv.grand_total || 0) > 0) payStatus = 'Refunded';

  const legacyStatus = payStatus === 'Overpaid' ? 'Paid' : payStatus;
  db.prepare(`
    UPDATE invoices SET paid_amount = ?, credit_total = ?, payment_status = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(totalSettled, creditTotal, payStatus, legacyStatus, invoiceId);
  return db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
}

// Compute live balance per financial account (separate Cash, Bank, Card, Digital)
function getAccountsWithBalances() {
  const accounts = db.prepare('SELECT * FROM financial_accounts ORDER BY account_code ASC').all();
  return accounts.map((acc) => {
    const agg = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN COALESCE(direction,'Incoming') = 'Incoming' AND payment_type NOT IN ('Refund','Reversal') THEN amount ELSE 0 END), 0) AS incoming,
        COALESCE(SUM(CASE WHEN direction = 'Outgoing' AND payment_type NOT IN ('Refund','Reversal') THEN amount ELSE 0 END), 0) AS outgoing,
        COALESCE(SUM(CASE WHEN payment_type = 'Refund' THEN amount ELSE 0 END), 0) AS refunds
      FROM payments
      WHERE COALESCE(account_id, CASE
        WHEN LOWER(method) = 'cash' THEN 'acc_cash'
        WHEN LOWER(method) LIKE '%bank%' OR LOWER(method) LIKE '%cheque%' THEN 'acc_bank'
        WHEN LOWER(method) LIKE '%card%' THEN 'acc_card'
        ELSE 'acc_digital'
      END) = ? AND status NOT IN ('Reversed', 'Failed', 'Pending')
    `).get(acc.id);

    const incoming = r2(agg.incoming);
    const outgoing = r2(agg.outgoing);
    const refunds = r2(agg.refunds);
    const currentBalance = r2(Number(acc.opening_balance || 0) + incoming - outgoing - refunds);
    return { ...acc, incoming, outgoing, refunds, current_balance: currentBalance };
  });
}

function seedPaymentsModule() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM financial_accounts').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO financial_accounts (id, account_code, name, account_type, bank_name, account_number_masked, opening_balance, branch)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('acc_cash', 'ACC-CASH-01', 'Nugegoda Cash Drawer', 'Cash', null, null, 25000, 'No. 195, High-Level Road, Nugegoda');
      ins.run('acc_bank', 'ACC-BANK-01', 'Commercial Bank Corporate', 'Bank', 'Commercial Bank PLC', '•••• 4812', 450000, 'No. 195, High-Level Road, Nugegoda');
      ins.run('acc_card', 'ACC-CARD-01', 'Card Merchant Settlement', 'Card', 'Sampath Bank POS', '•••• 9021', 0, 'No. 195, High-Level Road, Nugegoda');
      ins.run('acc_digital', 'ACC-DIGI-01', 'Digital Wallet & Online', 'Digital', 'LankaQR / PayHere', '•••• 3304', 0, 'No. 195, High-Level Road, Nugegoda');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_methods').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO payment_methods (id, code, name, method_type, provider, linked_account_id, transaction_fee_pct, requires_approval, requires_reference, description, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('pm_cash', 'CASH', 'Cash', 'Cash', 'In-Store Drawer', 'acc_cash', 0, 0, 0, 'Physical LKR cash accepted at branch counter', 'Active');
      ins.run('pm_credit', 'CCARD', 'Credit Card', 'Card', 'Visa / Mastercard POS', 'acc_card', 2.5, 0, 1, 'Card terminal settlement (last 4 digits only)', 'Active');
      ins.run('pm_debit', 'DCARD', 'Debit Card', 'Card', 'Visa / Mastercard POS', 'acc_card', 1.5, 0, 1, 'Bank debit card terminal payment', 'Active');
      ins.run('pm_bank', 'BANK', 'Bank Transfer', 'Bank Transfer', 'CEFT / SLIPS', 'acc_bank', 0, 0, 1, 'Direct deposit or online transfer to corporate bank', 'Active');
      ins.run('pm_online', 'ONLINE', 'Online Payment Gateway', 'Online', 'PayHere / WebXPay', 'acc_digital', 2.9, 0, 1, 'Online invoice payment link', 'Active');
      ins.run('pm_wallet', 'WALLET', 'Digital Wallet', 'Digital Wallet', 'LankaQR / Frimi', 'acc_digital', 1.0, 0, 1, 'QR & mobile wallet settlements', 'Active');
      ins.run('pm_cheque', 'CHQ', 'Cheque', 'Cheque', 'Sri Lankan Banks', 'acc_bank', 0, 1, 1, 'Subject to clearance & manager approval', 'Inactive');
    }

    // Backfill tx_code, direction, account_id, allocated_amount on existing payments
    const existingPays = db.prepare('SELECT * FROM payments').all();
    const updPay = db.prepare(`
      UPDATE payments SET
        tx_code = COALESCE(tx_code, ?),
        direction = COALESCE(direction, ?),
        reference_type = COALESCE(reference_type, ?),
        reference_id = COALESCE(reference_id, ?),
        account_id = COALESCE(account_id, ?),
        reconciliation_status = COALESCE(reconciliation_status, 'Unreconciled'),
        allocated_amount = CASE WHEN allocated_amount = 0 AND invoice_id IS NOT NULL THEN amount ELSE allocated_amount END,
        description = COALESCE(description, ?)
      WHERE id = ?
    `);
    for (let i = 0; i < existingPays.length; i++) {
      const p = existingPays[i];
      const txCode = p.tx_code || `TXN-2026-${String(1001 + i)}`;
      const dir = p.payment_type === 'Refund' || p.payment_type === 'Supplier Payment' ? 'Outgoing' : 'Incoming';
      const refType = p.supplier_id ? 'Supplier' : p.invoice_id ? 'Invoice' : p.order_id ? 'Order' : 'Customer';
      const refId = p.supplier_id || p.invoice_id || p.order_id || p.customer_id;
      const desc = p.notes || `${p.payment_type} via ${p.method}`;
      updPay.run(txCode, dir, refType, refId, mapMethodToAccountId(p.method), desc, p.id);

      // Seed customer_advances for existing Advance payments if absent
      if (p.payment_type === 'Advance' && p.customer_id) {
        const existsAdv = db.prepare('SELECT id FROM customer_advances WHERE payment_id = ?').get(p.id);
        if (!existsAdv) {
          const allocated = p.invoice_id ? Number(p.amount) : 0;
          const avail = r2(Math.max(0, Number(p.amount) - allocated));
          db.prepare(`
            INSERT INTO customer_advances (id, advance_no, payment_id, customer_id, order_id, original_amount, allocated_amount, refunded_amount, available_amount, method, status, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
          `).run(
            uid('adv'),
            `ADV-2026-${String(101 + i)}`,
            p.id,
            p.customer_id,
            p.order_id,
            p.amount,
            allocated,
            avail,
            p.method,
            avail === 0 ? 'Allocated' : 'Unallocated',
            p.notes || 'Seeded order deposit',
            p.paid_at
          );
        }
      }

      // Seed payment_allocations for invoice-linked payments
      if (p.invoice_id) {
        const hasAlloc = db.prepare('SELECT id FROM payment_allocations WHERE payment_id = ?').get(p.id);
        if (!hasAlloc) {
          db.prepare(`
            INSERT INTO payment_allocations (id, payment_id, target_type, target_id, invoice_id, order_id, amount, notes, allocated_by, created_at)
            VALUES (?, ?, 'Invoice', ?, ?, ?, ?, 'Auto-linked to invoice', ?, ?)
          `).run(uid('pal'), p.id, p.invoice_id, p.invoice_id, p.order_id, p.amount, p.recorded_by || 'Sinethyaa K.', p.paid_at);
        }
      }
    }

    // Seed one open bank reconciliation session for demonstration if none exists
    if (db.prepare('SELECT COUNT(*) AS cnt FROM reconciliation_sessions').get().cnt === 0) {
      db.prepare(`
        INSERT INTO reconciliation_sessions (id, session_no, account_id, account_name, period_start, period_end, opening_statement_balance, closing_statement_balance, book_balance, difference, status, notes, created_by)
        VALUES ('rec_1', 'REC-2026-001', 'acc_bank', 'Commercial Bank Corporate', '2026-12-01', '2026-12-31', 450000, 457000, 457000, 0, 'Open', 'Monthly bank statement review', 'Sinethyaa K.')
      `).run();
      const bankPay = db.prepare("SELECT * FROM payments WHERE method LIKE '%Bank%' LIMIT 1").get();
      db.prepare(`
        INSERT INTO reconciliation_items (id, session_id, statement_tx_id, tx_date, description, statement_amount, internal_payment_id, internal_amount, difference, matching_status)
        VALUES (?, 'rec_1', ?, '2026-12-27', 'CEFT Customer Deposit - Ruwan', 7000, ?, 0, 7000, 'Unmatched')
      `).run(uid('rci'), 'CB-20261227-8841', bankPay?.id || null);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM payment_audit_logs').get().cnt === 0) {
      logPayAudit(null, 'System', 'ledger', 'Ledger Initialized', 'Central Payment Ledger linked to POS, Orders, Customers, Suppliers & Reconciliation', 'System');
    }
  } catch (err) {
    console.warn('Payments ledger seed warning:', err.message);
  }
}

seedPaymentsModule();

// =========================================================================
// 1. PAYMENT DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const payments = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, s.name AS supplier_name,
           i.invoice_no, o.order_no
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    LEFT JOIN orders o ON o.id = p.order_id
    ORDER BY p.paid_at DESC
  `).all();

  const invoices = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, o.due_date AS order_due_date
    FROM invoices i
    LEFT JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    WHERE i.invoice_status NOT IN ('Draft', 'Cancelled')
  `).all();

  const advances = db.prepare('SELECT * FROM customer_advances').all();
  const refunds = db.prepare('SELECT * FROM pos_refunds').all();
  const accounts = getAccountsWithBalances();
  const unreconciledItems = db.prepare("SELECT COUNT(*) AS cnt FROM reconciliation_items WHERE matching_status != 'Matched'").get().cnt;

  const validPays = payments.filter((p) => p.status !== 'Reversed' && p.status !== 'Failed');
  const incoming = validPays.filter((p) => (p.direction || 'Incoming') === 'Incoming' && p.payment_type !== 'Refund');
  const outgoing = validPays.filter((p) => p.direction === 'Outgoing' && p.payment_type !== 'Refund');
  const refundPays = validPays.filter((p) => p.payment_type === 'Refund');

  const totalReceived = r2(incoming.reduce((s, p) => s + Number(p.amount || 0), 0));
  const receivedToday = r2(incoming.filter((p) => String(p.paid_at || '').slice(0, 10) === today).reduce((s, p) => s + Number(p.amount || 0), 0));
  const totalAdvances = r2(advances.reduce((s, a) => s + Number(a.original_amount || 0), 0));
  const unallocatedAdvances = r2(advances.reduce((s, a) => s + Number(a.available_amount || 0), 0));
  const supplierPayments = r2(outgoing.reduce((s, p) => s + Number(p.amount || 0), 0));
  const totalRefunds = r2(refundPays.reduce((s, p) => s + Number(p.amount || 0), 0));
  const cashReceived = r2(incoming.filter((p) => String(p.method || '').toLowerCase() === 'cash').reduce((s, p) => s + Number(p.amount || 0), 0));
  const bankCardReceived = r2(incoming.filter((p) => String(p.method || '').toLowerCase() !== 'cash').reduce((s, p) => s + Number(p.amount || 0), 0));

  const fullyPaidInvoices = invoices.filter((i) => ['Paid', 'Overpaid'].includes(i.payment_status || i.status)).length;
  const partiallyPaidInvoices = invoices.filter((i) => (i.payment_status || i.status) === 'Partial').length;
  const outstandingReceivables = r2(invoices.reduce((s, i) => s + Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)), 0));
  const overdueCount = invoices.filter((i) => {
    const bal = Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0);
    const due = i.due_date || i.order_due_date;
    return bal > 0 && due && due < today;
  }).length;

  const byMethodMap = {};
  const byCashierMap = {};
  const byBranchMap = {};
  for (const p of incoming) {
    byMethodMap[p.method] = r2((byMethodMap[p.method] || 0) + Number(p.amount || 0));
    const c = p.recorded_by || 'Sinethyaa K.';
    byCashierMap[c] = r2((byCashierMap[c] || 0) + Number(p.amount || 0));
    const b = p.branch || 'Nugegoda';
    byBranchMap[b] = r2((byBranchMap[b] || 0) + Number(p.amount || 0));
  }

  res.json({
    kpis: {
      totalReceived,
      receivedToday,
      totalAdvances,
      unallocatedAdvances,
      fullyPaidInvoices,
      partiallyPaidInvoices,
      outstandingReceivables,
      supplierPayments,
      totalRefunds,
      cashReceived,
      bankCardReceived,
    },
    charts: {
      byMethod: Object.entries(byMethodMap).map(([method, amount]) => ({ method, amount })),
      byCashier: Object.entries(byCashierMap).map(([cashier, amount]) => ({ cashier, amount })),
      byBranch: Object.entries(byBranchMap).map(([branch, amount]) => ({ branch, amount })),
      inVsOut: [
        { label: 'Incoming Collections', amount: totalReceived },
        { label: 'Supplier / Outgoing', amount: supplierPayments },
        { label: 'Customer Refunds', amount: totalRefunds },
      ],
    },
    alerts: {
      overdueInvoices: overdueCount,
      pendingRefunds: refunds.filter((r) => r.status === 'Pending Approval').length,
      unreconciledItems,
      unallocatedAdvancesCount: advances.filter((a) => Number(a.available_amount || 0) > 0).length,
      pendingPayments: payments.filter((p) => p.status === 'Pending').length,
    },
    accounts,
    recentTransactions: payments.slice(0, 10),
  });
});

// =========================================================================
// 2. COMPLETE PAYMENT LEDGER & TRANSACTION DETAIL
// =========================================================================
router.get('/ledger', (req, res) => {
  const { search = '', direction = '', method = '', status = '', reconciliationStatus = '', from = '', to = '' } = req.query;
  const rows = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, c.customer_code,
           s.name AS supplier_name, s.supplier_code,
           i.invoice_no, o.order_no,
           fa.name AS account_name
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    LEFT JOIN orders o ON o.id = p.order_id
    LEFT JOIN financial_accounts fa ON fa.id = p.account_id
    ORDER BY p.paid_at DESC, p.rowid DESC
  `).all();

  const filtered = rows.filter((r) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.tx_code || ''} ${r.receipt_no || ''} ${r.customer_name || ''} ${r.supplier_name || ''} ${r.invoice_no || ''} ${r.order_no || ''} ${r.transaction_ref || ''} ${r.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (direction && (r.direction || 'Incoming') !== direction) return false;
    if (method && r.method !== method) return false;
    if (status && (r.status || 'Completed') !== status) return false;
    if (reconciliationStatus && (r.reconciliation_status || 'Unreconciled') !== reconciliationStatus) return false;
    if (from && String(r.paid_at || '').slice(0, 10) < from) return false;
    if (to && String(r.paid_at || '').slice(0, 10) > to) return false;
    return true;
  });

  const summary = {
    totalIncoming: r2(filtered.filter((r) => (r.direction || 'Incoming') === 'Incoming' && r.payment_type !== 'Refund' && r.status !== 'Reversed').reduce((s, r) => s + Number(r.amount || 0), 0)),
    totalOutgoing: r2(filtered.filter((r) => r.direction === 'Outgoing' && r.payment_type !== 'Refund' && r.status !== 'Reversed').reduce((s, r) => s + Number(r.amount || 0), 0)),
    totalRefunds: r2(filtered.filter((r) => r.payment_type === 'Refund' && r.status !== 'Reversed').reduce((s, r) => s + Number(r.amount || 0), 0)),
    unreconciledCount: filtered.filter((r) => (r.reconciliation_status || 'Unreconciled') !== 'Matched').length,
    customerReceivables: r2(db.prepare("SELECT COALESCE(SUM(MAX(0, grand_total - COALESCE(credit_total,0) - paid_amount)),0) AS s FROM invoices WHERE invoice_status NOT IN ('Draft','Cancelled')").get().s),
    supplierPayables: r2(db.prepare('SELECT COALESCE(SUM(MAX(0, balance_due)),0) AS s FROM suppliers').get().s),
    unallocatedAdvances: r2(db.prepare('SELECT COALESCE(SUM(available_amount),0) AS s FROM customer_advances').get().s),
  };

  res.json({ transactions: filtered, summary, accounts: getAccountsWithBalances() });
});

router.get('/transactions/:id', (req, res) => {
  const tx = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email,
           s.name AS supplier_name, s.supplier_code, s.phone AS supplier_phone,
           i.invoice_no, i.grand_total AS invoice_total, i.paid_amount AS invoice_paid, i.credit_total AS invoice_credit, i.payment_status AS invoice_payment_status,
           o.order_no, o.garment_type, o.status AS order_status,
           fa.name AS account_name, fa.account_type
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    LEFT JOIN orders o ON o.id = p.order_id
    LEFT JOIN financial_accounts fa ON fa.id = p.account_id
    WHERE p.id = ? OR p.tx_code = ? OR p.receipt_no = ?
  `).get(req.params.id, req.params.id, req.params.id);

  if (!tx) return res.status(404).json({ message: 'Transaction not found.' });

  const allocations = db.prepare(`
    SELECT pa.*, i.invoice_no, o.order_no
    FROM payment_allocations pa
    LEFT JOIN invoices i ON i.id = pa.invoice_id
    LEFT JOIN orders o ON o.id = pa.order_id
    WHERE pa.payment_id = ?
  `).all(tx.id);

  const supplierAllocations = db.prepare(`
    SELECT spa.*, s.name AS supplier_name, po.po_number
    FROM supplier_payment_allocations spa
    LEFT JOIN suppliers s ON s.id = spa.supplier_id
    LEFT JOIN purchase_orders po ON po.id = spa.purchase_order_id
    WHERE spa.payment_id = ?
  `).all(tx.id);

  const reconItems = db.prepare(`
    SELECT ri.*, rs.session_no
    FROM reconciliation_items ri
    JOIN reconciliation_sessions rs ON rs.id = ri.session_id
    WHERE ri.internal_payment_id = ?
  `).all(tx.id);

  const auditLogs = db.prepare('SELECT * FROM payment_audit_logs WHERE payment_id = ? ORDER BY created_at DESC').all(tx.id);
  const receipt = db.prepare('SELECT * FROM pos_receipts WHERE payment_id = ? LIMIT 1').get(tx.id);

  res.json({ transaction: tx, allocations, supplierAllocations, reconItems, auditLogs, receipt });
});

// Immutable Reversal: NEVER deletes original transaction!
router.post('/transactions/:id/reverse', (req, res) => {
  const original = db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id);
  if (!original) return res.status(404).json({ message: 'Transaction not found.' });
  if (original.status === 'Reversed') return res.status(400).json({ message: 'Transaction is already reversed.' });

  const reason = String(req.body?.reason || '').trim();
  if (!reason) return res.status(400).json({ message: 'Reversal reason is required for financial audit.' });

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const revId = uid('pay');
  const revTxCode = getNextNo(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code', 1000);
  const revReceipt = getNextNo(`REV-${new Date().getFullYear()}-`, 'payments', 'receipt_no', 100);
  const revDir = (original.direction || 'Incoming') === 'Incoming' ? 'Outgoing' : 'Incoming';

  db.prepare(`
    INSERT INTO payments (
      id, tx_code, receipt_no, order_id, invoice_id, customer_id, supplier_id, amount,
      payment_type, direction, method, account_id, notes, description, status,
      recorded_by, approved_by, reversed_payment_id, branch
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Reversal', ?, ?, ?, ?, ?, 'Completed', ?, ?, ?, ?)
  `).run(
    revId, revTxCode, revReceipt, original.order_id, original.invoice_id, original.customer_id, original.supplier_id,
    original.amount, revDir, original.method, original.account_id || mapMethodToAccountId(original.method),
    reason, `Reversal of ${original.tx_code || original.receipt_no}: ${reason}`, actor, actor, original.id, original.branch
  );

  db.prepare("UPDATE payments SET status = 'Reversed' WHERE id = ?").run(original.id);

  if (original.invoice_id) refreshInvoiceSettlement(original.invoice_id);
  const linkedAllocs = db.prepare('SELECT DISTINCT invoice_id FROM payment_allocations WHERE payment_id = ?').all(original.id);
  for (const a of linkedAllocs) {
    if (a.invoice_id) refreshInvoiceSettlement(a.invoice_id);
  }
  if (original.supplier_id) {
    db.prepare('UPDATE suppliers SET balance_due = balance_due + ? WHERE id = ?').run(original.amount, original.supplier_id);
  }

  db.prepare(`
    INSERT INTO payment_approvals (id, entity_type, entity_id, action, decision, amount, reason, requested_by, approved_by)
    VALUES (?, 'Payment', ?, 'Reversal', 'Approved', ?, ?, ?, ?)
  `).run(uid('pap'), original.id, original.amount, reason, actor, actor);

  logPayAudit(original.id, 'Payment', original.id, 'Transaction Reversed', `Reversed by ${revTxCode} (${reason})`, actor);
  logAudit(req.user.username, 'Reversed Payment', 'Payments & Receipts', `${original.tx_code || original.receipt_no} -> ${revTxCode}`);
  res.status(201).json({ reversal: db.prepare('SELECT * FROM payments WHERE id = ?').get(revId) });
});

// =========================================================================
// 3. RECEIVE PAYMENTS (Single, Multiple Invoices, or Unallocated Advance)
// =========================================================================
router.post('/receive', (req, res) => {
  const b = req.body || {};
  const amount = r2(b.amount || 0);
  if (!b.customerId) return res.status(400).json({ message: 'Customer is required.' });
  if (amount <= 0) return res.status(400).json({ message: 'Payment amount must be greater than zero.' });

  const txRef = String(b.transactionRef || '').trim() || null;
  if (txRef) {
    const dup = db.prepare('SELECT id, tx_code, receipt_no FROM payments WHERE transaction_ref = ?').get(txRef);
    if (dup) {
      return res.status(409).json({ message: `Duplicate payment reference blocked: "${txRef}" already recorded as ${dup.tx_code || dup.receipt_no}.` });
    }
  }

  const allocations = Array.isArray(b.allocations) ? b.allocations.filter((a) => Number(a.amount) > 0) : [];
  const totalAllocated = r2(allocations.reduce((s, a) => s + Number(a.amount || 0), 0));
  if (totalAllocated > amount) {
    return res.status(400).json({ message: `Allocated total (LKR ${totalAllocated}) exceeds payment amount (LKR ${amount}).` });
  }

  const unallocated = r2(amount - totalAllocated);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const payId = uid('pay');
  const txCode = getNextNo(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code', 1000);
  const receiptNo = getNextNo(`RCP-${new Date().getFullYear()}-`, 'payments', 'receipt_no', 900);
  const openShift = db.prepare("SELECT id FROM pos_register_shifts WHERE status = 'Open' ORDER BY opened_at DESC LIMIT 1").get();
  const isAdvance = Boolean(b.isAdvance) || (allocations.length === 0 && !b.invoiceId);
  const payType = isAdvance ? 'Advance' : (b.paymentType || (allocations.length > 1 ? 'Multi-Invoice' : 'Partial'));
  const primaryInvoiceId = b.invoiceId || (allocations.length === 1 ? allocations[0].invoiceId : null);
  const primaryOrderId = b.orderId || null;
  const status = b.saveAsDraft ? 'Pending' : 'Confirmed';
  const accountId = b.accountId || mapMethodToAccountId(b.method || 'Cash');

  db.prepare(`
    INSERT INTO payments (
      id, tx_code, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, direction,
      method, account_id, notes, description, transaction_ref, status, shift_id, recorded_by, branch,
      card_last4, bank_name, allocated_amount, unallocated_amount, reference_type, reference_id, paid_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Incoming', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
  `).run(
    payId, txCode, receiptNo, primaryOrderId, primaryInvoiceId, b.customerId, amount, payType,
    b.method || 'Cash', accountId, b.notes || '', b.description || `${payType} received via ${b.method || 'Cash'}`,
    txRef, status, openShift?.id || null, actor, b.branch || 'No. 195, High-Level Road, Nugegoda',
    b.cardLast4 ? String(b.cardLast4).slice(-4) : null, b.bankName || null,
    totalAllocated, unallocated,
    primaryInvoiceId ? 'Invoice' : primaryOrderId ? 'Order' : 'Customer',
    primaryInvoiceId || primaryOrderId || b.customerId,
    b.paymentDate ? `${b.paymentDate} 12:00:00` : null
  );

  // Insert explicit allocation rows
  const insAlloc = db.prepare(`
    INSERT INTO payment_allocations (id, payment_id, target_type, target_id, invoice_id, order_id, amount, notes, allocated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of allocations) {
    insAlloc.run(uid('pal'), payId, a.invoiceId ? 'Invoice' : 'Order', a.invoiceId || a.orderId, a.invoiceId || null, a.orderId || null, r2(a.amount), a.notes || '', actor);
    if (status === 'Confirmed' && a.invoiceId) refreshInvoiceSettlement(a.invoiceId);
  }
  if (status === 'Confirmed' && allocations.length === 0 && primaryInvoiceId) {
    insAlloc.run(uid('pal'), payId, 'Invoice', primaryInvoiceId, primaryInvoiceId, primaryOrderId, amount, 'Direct invoice settlement', actor);
    db.prepare('UPDATE payments SET allocated_amount = ?, unallocated_amount = 0 WHERE id = ?').run(amount, payId);
    refreshInvoiceSettlement(primaryInvoiceId);
  }

  // Register unallocated / advance portion in customer_advances
  if (isAdvance || unallocated > 0) {
    const advAmt = isAdvance && allocations.length === 0 ? amount : unallocated;
    db.prepare(`
      INSERT INTO customer_advances (id, advance_no, payment_id, customer_id, order_id, original_amount, allocated_amount, refunded_amount, available_amount, method, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 'Unallocated', ?)
    `).run(uid('adv'), getNextNo(`ADV-${new Date().getFullYear()}-`, 'customer_advances', 'advance_no', 100), payId, b.customerId, primaryOrderId, advAmt, advAmt, b.method || 'Cash', b.notes || 'Customer deposit / unallocated advance');
  }

  // Update order advance_paid when linked
  if (status === 'Confirmed' && primaryOrderId) {
    db.prepare('UPDATE orders SET advance_paid = advance_paid + ? WHERE id = ?').run(amount, primaryOrderId);
  }

  // Generate central receipt record
  if (status === 'Confirmed') {
    db.prepare(`
      INSERT OR IGNORE INTO pos_receipts (id, receipt_no, invoice_id, payment_id, customer_id, receipt_type, amount, format)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'A4')
    `).run(uid('rcp'), receiptNo, primaryInvoiceId, payId, b.customerId, isAdvance ? 'Advance Payment' : 'Payment', amount);
  }

  logPayAudit(payId, 'Payment', payId, status === 'Pending' ? 'Draft Payment Saved' : 'Payment Confirmed', `${txCode} / ${receiptNo} — LKR ${amount.toLocaleString()} (${b.method || 'Cash'})`, actor);
  res.status(201).json({ transaction: db.prepare('SELECT * FROM payments WHERE id = ?').get(payId) });
});

// =========================================================================
// 4. CUSTOMER PAYMENTS & PROFILES
// =========================================================================
router.get('/customer-payments', (_req, res) => {
  const customers = db.prepare(`
    SELECT c.id, c.customer_code, c.full_name, c.phone, c.email,
           (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) AS total_orders,
           COALESCE((SELECT SUM(grand_total) FROM invoices i WHERE i.customer_id = c.id AND i.invoice_status NOT IN ('Draft','Cancelled')), 0) AS total_invoiced,
           COALESCE((SELECT SUM(amount) FROM payments p WHERE p.customer_id = c.id AND COALESCE(p.direction,'Incoming')='Incoming' AND p.payment_type NOT IN ('Refund','Reversal') AND p.status NOT IN ('Reversed','Failed','Pending')), 0) AS total_paid,
           COALESCE((SELECT SUM(available_amount) FROM customer_advances a WHERE a.customer_id = c.id), 0) AS advance_balance,
           COALESCE((SELECT SUM(MAX(0, grand_total - COALESCE(credit_total,0) - paid_amount)) FROM invoices i WHERE i.customer_id = c.id AND i.invoice_status NOT IN ('Draft','Cancelled')), 0) AS outstanding_balance,
           COALESCE((SELECT SUM(amount) FROM payments p WHERE p.customer_id = c.id AND p.payment_type = 'Refund' AND p.status != 'Reversed'), 0) AS total_refunds
    FROM customers c
    WHERE COALESCE(c.is_archived, 0) = 0
    ORDER BY outstanding_balance DESC, c.full_name ASC
  `).all();
  res.json({ customers });
});

router.get('/customer-payments/:customerId', (req, res) => {
  const cid = req.params.customerId;
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(cid);
  if (!customer) return res.status(404).json({ message: 'Customer not found.' });

  const payments = db.prepare(`
    SELECT p.*, i.invoice_no, o.order_no
    FROM payments p
    LEFT JOIN invoices i ON i.id = p.invoice_id
    LEFT JOIN orders o ON o.id = p.order_id
    WHERE p.customer_id = ?
    ORDER BY p.paid_at DESC
  `).all(cid);
  const invoices = db.prepare(`
    SELECT i.*, o.order_no, o.due_date AS order_due_date
    FROM invoices i LEFT JOIN orders o ON o.id = i.order_id
    WHERE i.customer_id = ? ORDER BY i.issued_at DESC
  `).all(cid);
  const advances = db.prepare(`
    SELECT a.*, p.tx_code, p.receipt_no, o.order_no
    FROM customer_advances a
    JOIN payments p ON p.id = a.payment_id
    LEFT JOIN orders o ON o.id = a.order_id
    WHERE a.customer_id = ? ORDER BY a.created_at DESC
  `).all(cid);
  const refunds = db.prepare(`
    SELECT r.*, i.invoice_no FROM pos_refunds r LEFT JOIN invoices i ON i.id = r.invoice_id
    WHERE r.customer_id = ? ORDER BY r.created_at DESC
  `).all(cid);
  const receipts = db.prepare('SELECT * FROM pos_receipts WHERE customer_id = ? ORDER BY created_at DESC').all(cid);

  const summary = {
    totalInvoiced: r2(invoices.filter((i) => !['Draft', 'Cancelled'].includes(i.invoice_status)).reduce((s, i) => s + Number(i.grand_total || 0), 0)),
    totalPaid: r2(payments.filter((p) => (p.direction || 'Incoming') === 'Incoming' && !['Refund', 'Reversal'].includes(p.payment_type) && !['Reversed', 'Failed', 'Pending'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0)),
    advanceBalance: r2(advances.reduce((s, a) => s + Number(a.available_amount || 0), 0)),
    outstandingBalance: r2(invoices.filter((i) => !['Draft', 'Cancelled'].includes(i.invoice_status)).reduce((s, i) => s + Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)), 0)),
    totalRefunds: r2(payments.filter((p) => p.payment_type === 'Refund' && p.status !== 'Reversed').reduce((s, p) => s + Number(p.amount || 0), 0)),
  };

  res.json({ customer, summary, payments, invoices, advances, refunds, receipts });
});

// =========================================================================
// 5. ADVANCE PAYMENTS & ALLOCATION
// =========================================================================
router.get('/advances', (_req, res) => {
  const advances = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.customer_code, o.order_no, p.tx_code, p.receipt_no
    FROM customer_advances a
    JOIN customers c ON c.id = a.customer_id
    JOIN payments p ON p.id = a.payment_id
    LEFT JOIN orders o ON o.id = a.order_id
    ORDER BY a.created_at DESC
  `).all();
  const summary = {
    totalAdvances: r2(advances.reduce((s, a) => s + Number(a.original_amount || 0), 0)),
    allocatedAdvances: r2(advances.reduce((s, a) => s + Number(a.allocated_amount || 0), 0)),
    availableBalance: r2(advances.reduce((s, a) => s + Number(a.available_amount || 0), 0)),
    refundedAdvances: r2(advances.reduce((s, a) => s + Number(a.refunded_amount || 0), 0)),
    unallocatedCount: advances.filter((a) => Number(a.available_amount || 0) > 0).length,
  };
  res.json({ advances, summary });
});

router.post('/advances/:id/allocate', (req, res) => {
  const adv = db.prepare('SELECT * FROM customer_advances WHERE id = ?').get(req.params.id);
  if (!adv) return res.status(404).json({ message: 'Advance payment record not found.' });
  const { invoiceId, amount, notes = '' } = req.body || {};
  const allocAmt = r2(amount || 0);
  if (!invoiceId) return res.status(400).json({ message: 'Target invoice is required.' });
  if (allocAmt <= 0) return res.status(400).json({ message: 'Allocation amount must be greater than zero.' });
  if (allocAmt > Number(adv.available_amount || 0)) {
    return res.status(400).json({ message: `Amount exceeds available advance balance (LKR ${adv.available_amount}).` });
  }
  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId);
  if (!inv) return res.status(404).json({ message: 'Invoice not found.' });

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare(`
    INSERT INTO payment_allocations (id, payment_id, target_type, target_id, invoice_id, order_id, amount, notes, allocated_by)
    VALUES (?, ?, 'Invoice', ?, ?, ?, ?, ?, ?)
  `).run(uid('pal'), adv.payment_id, inv.id, inv.id, inv.order_id, allocAmt, notes || `Allocated from ${adv.advance_no}`, actor);

  const nextAllocated = r2(Number(adv.allocated_amount || 0) + allocAmt);
  const nextAvail = r2(Math.max(0, Number(adv.original_amount || 0) - nextAllocated - Number(adv.refunded_amount || 0)));
  const nextStatus = nextAvail === 0 ? 'Allocated' : 'Partially Allocated';

  db.prepare(`
    UPDATE customer_advances SET allocated_amount = ?, available_amount = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextAllocated, nextAvail, nextStatus, adv.id);

  db.prepare('UPDATE payments SET allocated_amount = allocated_amount + ?, unallocated_amount = MAX(0, unallocated_amount - ?) WHERE id = ?')
    .run(allocAmt, allocAmt, adv.payment_id);

  refreshInvoiceSettlement(inv.id);
  logPayAudit(adv.payment_id, 'Advance', adv.id, 'Advance Allocated', `${adv.advance_no} -> ${inv.invoice_no} (LKR ${allocAmt.toLocaleString()})`, actor);
  res.json({ advance: db.prepare('SELECT * FROM customer_advances WHERE id = ?').get(adv.id) });
});

// =========================================================================
// 6. OUTSTANDING PAYMENTS & AGING (strictly from configured due date!)
// =========================================================================
router.get('/outstanding', (_req, res) => {
  const todayMs = new Date(new Date().toISOString().slice(0, 10)).getTime();
  const rows = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone,
           o.order_no, o.due_date AS order_due_date
    FROM invoices i
    JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    WHERE i.invoice_status NOT IN ('Draft', 'Cancelled')
    ORDER BY COALESCE(i.due_date, o.due_date, date(i.issued_at)) ASC
  `).all();

  const aging = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };
  const outstanding = [];

  for (const r of rows) {
    const balance = r2(Math.max(0, Number(r.grand_total || 0) - Number(r.credit_total || 0) - Number(r.paid_amount || 0)));
    if (balance <= 0) continue;
    const dueDate = r.due_date || r.order_due_date || null;
    let daysOverdue = 0;
    let bucket = 'Current';
    if (dueDate) {
      const diff = Math.floor((todayMs - new Date(dueDate).getTime()) / 86400000);
      daysOverdue = Math.max(0, diff);
      if (diff <= 0) { bucket = 'Current'; aging.current = r2(aging.current + balance); }
      else if (diff <= 30) { bucket = '1–30 Days'; aging.d1_30 = r2(aging.d1_30 + balance); }
      else if (diff <= 60) { bucket = '31–60 Days'; aging.d31_60 = r2(aging.d31_60 + balance); }
      else if (diff <= 90) { bucket = '61–90 Days'; aging.d61_90 = r2(aging.d61_90 + balance); }
      else { bucket = '90+ Days'; aging.d90_plus = r2(aging.d90_plus + balance); }
    } else {
      aging.current = r2(aging.current + balance);
    }

    outstanding.push({ ...r, effective_due_date: dueDate, balance, days_overdue: daysOverdue, aging_bucket: bucket });
  }

  res.json({
    outstanding,
    aging,
    summary: {
      totalOutstanding: r2(outstanding.reduce((s, x) => s + x.balance, 0)),
      unpaidCount: outstanding.filter((x) => Number(x.paid_amount || 0) === 0).length,
      partialCount: outstanding.filter((x) => Number(x.paid_amount || 0) > 0).length,
      overdueCount: outstanding.filter((x) => x.days_overdue > 0).length,
    },
  });
});

// =========================================================================
// 7. SUPPLIER PAYMENTS (integrated with Suppliers & Purchase Orders)
// =========================================================================
router.get('/supplier-payments', (_req, res) => {
  const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY balance_due DESC, name ASC').all();
  const purchaseOrders = db.prepare('SELECT * FROM purchase_orders ORDER BY order_date DESC').all();
  const history = db.prepare(`
    SELECT p.*, s.name AS supplier_name, s.supplier_code,
           spa.purchase_order_id, spa.supplier_invoice_no, spa.grn_no, po.po_number
    FROM payments p
    JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN supplier_payment_allocations spa ON spa.payment_id = p.id
    LEFT JOIN purchase_orders po ON po.id = spa.purchase_order_id
    WHERE p.direction = 'Outgoing' AND p.supplier_id IS NOT NULL
    ORDER BY p.paid_at DESC
  `).all();

  const summary = {
    totalSupplierPaid: r2(history.filter((h) => h.status !== 'Reversed').reduce((s, h) => s + Number(h.amount || 0), 0)),
    totalPayables: r2(suppliers.reduce((s, x) => s + Math.max(0, Number(x.balance_due || 0)), 0)),
    pendingPoCount: purchaseOrders.filter((p) => !['Completed', 'Cancelled'].includes(p.status)).length,
  };

  res.json({ suppliers, purchaseOrders, history, summary });
});

router.post('/supplier-payments', (req, res) => {
  const b = req.body || {};
  const amount = r2(b.amount || 0);
  if (!b.supplierId) return res.status(400).json({ message: 'Supplier is required.' });
  if (amount <= 0) return res.status(400).json({ message: 'Payment amount must be greater than zero.' });

  const sup = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(b.supplierId);
  if (!sup) return res.status(404).json({ message: 'Supplier not found.' });

  const txRef = String(b.transactionRef || '').trim() || null;
  if (txRef) {
    const dup = db.prepare('SELECT id, tx_code FROM payments WHERE transaction_ref = ?').get(txRef);
    if (dup) return res.status(409).json({ message: `Duplicate payment reference "${txRef}" blocked.` });
  }

  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const payId = uid('pay');
  const txCode = getNextNo(`TXN-${new Date().getFullYear()}-`, 'payments', 'tx_code', 1000);
  const vchNo = getNextNo(`VCH-${new Date().getFullYear()}-`, 'payments', 'receipt_no', 200);
  const accountId = b.accountId || mapMethodToAccountId(b.method || 'Bank Transfer');

  db.prepare(`
    INSERT INTO payments (
      id, tx_code, receipt_no, supplier_id, amount, payment_type, direction, method, account_id,
      transaction_ref, status, recorded_by, notes, description, reference_type, reference_id, allocated_amount, paid_at
    ) VALUES (?, ?, ?, ?, ?, 'Supplier Payment', 'Outgoing', ?, ?, ?, 'Confirmed', ?, ?, ?, 'Supplier', ?, ?, COALESCE(?, datetime('now')))
  `).run(
    payId, txCode, vchNo, sup.id, amount, b.method || 'Bank Transfer', accountId, txRef, actor,
    b.notes || '', `Supplier payment to ${sup.name}${b.supplierInvoiceNo ? ` (Inv ${b.supplierInvoiceNo})` : ''}`,
    sup.id, amount, b.paymentDate ? `${b.paymentDate} 12:00:00` : null
  );

  db.prepare(`
    INSERT INTO supplier_payment_allocations (id, payment_id, supplier_id, purchase_order_id, supplier_invoice_no, grn_no, invoice_amount, amount, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('spa'), payId, sup.id, b.purchaseOrderId || null, b.supplierInvoiceNo || null, b.grnNo || null, r2(b.invoiceAmount || amount), amount, b.notes || '');

  db.prepare('UPDATE suppliers SET balance_due = MAX(0, balance_due - ?) WHERE id = ?').run(amount, sup.id);
  db.prepare(`
    INSERT OR IGNORE INTO pos_receipts (id, receipt_no, payment_id, receipt_type, amount, format)
    VALUES (?, ?, ?, 'Supplier Payment Voucher', ?, 'A4')
  `).run(uid('rcp'), vchNo, payId, amount);

  logPayAudit(payId, 'Supplier Payment', payId, 'Supplier Payment Recorded', `${vchNo} to ${sup.name} — LKR ${amount.toLocaleString()}`, actor);
  res.status(201).json({ payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(payId) });
});

// =========================================================================
// 8. REFUNDS (Shared with POS — single source of truth!)
// =========================================================================
router.get('/refunds', (_req, res) => {
  const refunds = db.prepare(`
    SELECT r.*, i.invoice_no, c.full_name AS customer_name, cn.credit_note_no, p.receipt_no AS orig_receipt_no
    FROM pos_refunds r
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN pos_credit_notes cn ON cn.id = r.credit_note_id
    LEFT JOIN payments p ON p.id = r.original_payment_id
    ORDER BY r.created_at DESC
  `).all();
  res.json({ refunds });
});

router.get('/refunds/:id', (req, res) => {
  const refund = db.prepare(`
    SELECT r.*, i.invoice_no, i.grand_total AS invoice_total, c.full_name AS customer_name, c.phone AS customer_phone,
           cn.credit_note_no, p.receipt_no AS orig_receipt_no, p.tx_code AS orig_tx_code
    FROM pos_refunds r
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN pos_credit_notes cn ON cn.id = r.credit_note_id
    LEFT JOIN payments p ON p.id = r.original_payment_id
    WHERE r.id = ? OR r.refund_no = ?
  `).get(req.params.id, req.params.id);
  if (!refund) return res.status(404).json({ message: 'Refund record not found.' });
  const approvals = db.prepare("SELECT * FROM payment_approvals WHERE entity_type = 'Refund' AND entity_id = ? ORDER BY created_at DESC").all(refund.id);
  res.json({ refund, approvals });
});

// =========================================================================
// 9. RECEIPTS
// =========================================================================
router.get('/receipts', (_req, res) => {
  const receipts = db.prepare(`
    SELECT r.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           i.invoice_no, i.grand_total AS invoice_total, i.paid_amount AS invoice_paid,
           p.tx_code, p.method, p.payment_type, p.transaction_ref, p.recorded_by,
           s.name AS supplier_name
    FROM pos_receipts r
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN payments p ON p.id = r.payment_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    ORDER BY r.created_at DESC
  `).all();
  res.json({ receipts });
});

router.get('/receipts/:id', (req, res) => {
  const receipt = db.prepare(`
    SELECT r.*, c.full_name AS customer_name, c.customer_code, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           i.invoice_no, i.grand_total AS invoice_total, i.paid_amount AS invoice_paid, i.credit_total AS invoice_credit,
           o.order_no,
           p.tx_code, p.method, p.payment_type, p.transaction_ref, p.recorded_by, p.paid_at, p.notes,
           s.name AS supplier_name
    FROM pos_receipts r
    LEFT JOIN customers c ON c.id = r.customer_id
    LEFT JOIN invoices i ON i.id = r.invoice_id
    LEFT JOIN orders o ON o.id = i.order_id
    LEFT JOIN payments p ON p.id = r.payment_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    WHERE r.id = ? OR r.receipt_no = ?
  `).get(req.params.id, req.params.id);
  if (!receipt) return res.status(404).json({ message: 'Receipt not found.' });
  res.json({ receipt });
});

// =========================================================================
// 10. PAYMENT RECONCILIATION (never auto-reconciles unmatched!)
// =========================================================================
router.get('/reconciliation', (_req, res) => {
  const sessions = db.prepare('SELECT * FROM reconciliation_sessions ORDER BY created_at DESC').all();
  const accounts = getAccountsWithBalances();
  const stats = {
    unreconciledCount: db.prepare("SELECT COUNT(*) AS cnt FROM reconciliation_items WHERE matching_status IN ('Unmatched','Under Investigation','Partially Matched')").get().cnt,
    matchedCount: db.prepare("SELECT COUNT(*) AS cnt FROM reconciliation_items WHERE matching_status IN ('Matched','Adjusted')").get().cnt,
  };
  res.json({ sessions, accounts, stats });
});

router.post('/reconciliation', (req, res) => {
  const b = req.body || {};
  if (!b.accountId || !b.periodStart || !b.periodEnd) {
    return res.status(400).json({ message: 'Account and statement period dates are required.' });
  }
  const accounts = getAccountsWithBalances();
  const acc = accounts.find((a) => a.id === b.accountId);
  if (!acc) return res.status(404).json({ message: 'Financial account not found.' });

  const id = uid('rec');
  const sessionNo = getNextNo(`REC-${new Date().getFullYear()}-`, 'reconciliation_sessions', 'session_no', 100);
  const closing = r2(b.closingStatementBalance || 0);
  const diff = r2(closing - acc.current_balance);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO reconciliation_sessions (id, session_no, account_id, account_name, period_start, period_end, opening_statement_balance, closing_statement_balance, book_balance, difference, status, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)
  `).run(id, sessionNo, acc.id, acc.name, b.periodStart, b.periodEnd, r2(b.openingStatementBalance || 0), closing, acc.current_balance, diff, b.notes || '', actor);

  res.status(201).json({ session: db.prepare('SELECT * FROM reconciliation_sessions WHERE id = ?').get(id) });
});

router.get('/reconciliation/:id', (req, res) => {
  const session = db.prepare('SELECT * FROM reconciliation_sessions WHERE id = ? OR session_no = ?').get(req.params.id, req.params.id);
  if (!session) return res.status(404).json({ message: 'Reconciliation session not found.' });
  const items = db.prepare(`
    SELECT ri.*, p.tx_code, p.receipt_no, p.method
    FROM reconciliation_items ri
    LEFT JOIN payments p ON p.id = ri.internal_payment_id
    WHERE ri.session_id = ?
    ORDER BY ri.tx_date DESC
  `).all(session.id);
  const candidatePayments = db.prepare("SELECT id, tx_code, receipt_no, amount, method, paid_at, reconciliation_status FROM payments WHERE status != 'Reversed' ORDER BY paid_at DESC LIMIT 80").all();
  res.json({ session, items, candidatePayments });
});

router.post('/reconciliation/:id/items', (req, res) => {
  const session = db.prepare('SELECT * FROM reconciliation_sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ message: 'Session not found.' });
  const b = req.body || {};
  if (!b.description || b.statementAmount === undefined) {
    return res.status(400).json({ message: 'Description and statement amount are required.' });
  }
  const id = uid('rci');
  const amt = r2(b.statementAmount);
  // Always start as Unmatched — never auto-mark reconciled!
  db.prepare(`
    INSERT INTO reconciliation_items (id, session_id, statement_tx_id, tx_date, description, statement_amount, internal_amount, difference, matching_status)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'Unmatched')
  `).run(id, session.id, b.statementTxId || `STMT-${Date.now().toString().slice(-6)}`, b.txDate || new Date().toISOString().slice(0, 10), b.description, amt, amt);
  res.status(201).json({ item: db.prepare('SELECT * FROM reconciliation_items WHERE id = ?').get(id) });
});

router.patch('/reconciliation/items/:itemId', (req, res) => {
  const item = db.prepare('SELECT * FROM reconciliation_items WHERE id = ?').get(req.params.itemId);
  if (!item) return res.status(404).json({ message: 'Statement line not found.' });
  const b = req.body || {};
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  let internalAmt = Number(item.internal_amount || 0);
  if (b.internalPaymentId) {
    const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(b.internalPaymentId);
    if (!p) return res.status(404).json({ message: 'Internal payment not found.' });
    internalAmt = r2(p.amount);
  }
  const status = b.matchingStatus || item.matching_status;
  if (status === 'Adjusted' && !String(b.adjustmentRef || '').trim()) {
    return res.status(400).json({ message: 'Authorized adjustment requires a supporting reference.' });
  }
  const diff = r2(Number(item.statement_amount) - internalAmt);
  db.prepare(`
    UPDATE reconciliation_items SET
      internal_payment_id = ?, internal_amount = ?, difference = ?, matching_status = ?,
      adjustment_note = ?, adjustment_ref = ?, updated_by = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(b.internalPaymentId ?? item.internal_payment_id, internalAmt, diff, status, b.adjustmentNote ?? item.adjustment_note, b.adjustmentRef ?? item.adjustment_ref, actor, item.id);

  if (b.internalPaymentId && (status === 'Matched' || status === 'Adjusted')) {
    db.prepare('UPDATE payments SET reconciliation_status = ? WHERE id = ?').run(status, b.internalPaymentId);
    logPayAudit(b.internalPaymentId, 'Reconciliation', item.session_id, `Marked ${status}`, `${item.statement_tx_id} diff ${diff}`, actor);
  }
  res.json({ item: db.prepare('SELECT * FROM reconciliation_items WHERE id = ?').get(item.id) });
});

router.post('/reconciliation/:id/approve', (req, res) => {
  const session = db.prepare('SELECT * FROM reconciliation_sessions WHERE id = ?').get(req.params.id);
  if (!session) return res.status(404).json({ message: 'Session not found.' });
  const unmatched = db.prepare("SELECT COUNT(*) AS cnt FROM reconciliation_items WHERE session_id = ? AND matching_status IN ('Unmatched','Under Investigation')").get(session.id).cnt;
  if (unmatched > 0) {
    return res.status(400).json({ message: `Cannot close reconciliation: ${unmatched} unmatched/investigating item(s) remain. Never auto-reconcile unmatched records.` });
  }
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare("UPDATE reconciliation_sessions SET status = 'Reconciled', approved_by = ?, approved_at = datetime('now') WHERE id = ?").run(actor, session.id);
  res.json({ session: db.prepare('SELECT * FROM reconciliation_sessions WHERE id = ?').get(session.id) });
});

// =========================================================================
// 11. PAYMENT METHODS
// =========================================================================
router.get('/methods', (_req, res) => {
  const methods = db.prepare(`
    SELECT pm.*, fa.name AS account_name
    FROM payment_methods pm
    LEFT JOIN financial_accounts fa ON fa.id = pm.linked_account_id
    ORDER BY pm.name ASC
  `).all();
  res.json({ methods, accounts: getAccountsWithBalances() });
});

router.post('/methods', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Code and name are required.' });
  const id = uid('pm');
  try {
    db.prepare(`
      INSERT INTO payment_methods (id, code, name, method_type, provider, linked_account_id, transaction_fee_pct, requires_approval, requires_reference, description, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, String(b.code).trim().toUpperCase(), b.name, b.methodType || 'Other', b.provider || '', b.linkedAccountId || 'acc_bank', Number(b.transactionFeePct || 0), b.requiresApproval ? 1 : 0, b.requiresReference ? 1 : 0, b.description || '', b.status || 'Active');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Method code already exists.' });
    throw err;
  }
  res.status(201).json({ method: db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(id) });
});

router.put('/methods/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Payment method not found.' });
  const b = req.body || {};
  db.prepare(`
    UPDATE payment_methods SET name=?, method_type=?, provider=?, linked_account_id=?, transaction_fee_pct=?, requires_approval=?, requires_reference=?, description=?, status=?
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.methodType ?? ex.method_type, b.provider ?? ex.provider,
    b.linkedAccountId ?? ex.linked_account_id, Number(b.transactionFeePct ?? ex.transaction_fee_pct),
    b.requiresApproval !== undefined ? (b.requiresApproval ? 1 : 0) : ex.requires_approval,
    b.requiresReference !== undefined ? (b.requiresReference ? 1 : 0) : ex.requires_reference,
    b.description ?? ex.description, b.status ?? ex.status, ex.id
  );
  res.json({ method: db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 12. PAYMENT REPORTS (16 live report feeds)
// =========================================================================
router.get('/reports', (req, res) => {
  const { type = 'ledger', from = '', to = '', method = '' } = req.query;
  const dateFilter = (d) => (!from || String(d || '').slice(0, 10) >= from) && (!to || String(d || '').slice(0, 10) <= to);

  const allPayments = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, s.name AS supplier_name, i.invoice_no, o.order_no
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    LEFT JOIN orders o ON o.id = p.order_id
    ORDER BY p.paid_at DESC
  `).all().filter((p) => dateFilter(p.paid_at) && (!method || p.method === method));

  let rows = [];
  if (type === 'advance' || type === 'unallocated-advance') {
    rows = db.prepare(`
      SELECT a.advance_no, c.full_name AS customer, o.order_no, a.original_amount, a.allocated_amount, a.available_amount, a.method, a.status, a.created_at
      FROM customer_advances a JOIN customers c ON c.id = a.customer_id LEFT JOIN orders o ON o.id = a.order_id
      ORDER BY a.created_at DESC
    `).all();
    if (type === 'unallocated-advance') rows = rows.filter((r) => Number(r.available_amount || 0) > 0);
  } else if (type === 'supplier') {
    rows = allPayments.filter((p) => p.direction === 'Outgoing' && p.supplier_id).map((p) => ({ tx_code: p.tx_code, receipt_no: p.receipt_no, supplier: p.supplier_name, method: p.method, amount: p.amount, status: p.status, date: String(p.paid_at).slice(0, 10) }));
  } else if (type === 'refund') {
    rows = allPayments.filter((p) => p.payment_type === 'Refund').map((p) => ({ tx_code: p.tx_code, receipt_no: p.receipt_no, customer: p.customer_name, method: p.method, amount: p.amount, notes: p.notes, date: String(p.paid_at).slice(0, 10) }));
  } else if (type === 'method-summary') {
    const map = {};
    for (const p of allPayments.filter((x) => x.status !== 'Reversed')) {
      if (!map[p.method]) map[p.method] = { method: p.method, count: 0, incoming: 0, outgoing: 0 };
      map[p.method].count += 1;
      if ((p.direction || 'Incoming') === 'Incoming' && p.payment_type !== 'Refund') map[p.method].incoming = r2(map[p.method].incoming + Number(p.amount));
      else map[p.method].outgoing = r2(map[p.method].outgoing + Number(p.amount));
    }
    rows = Object.values(map);
  } else if (type === 'cashier') {
    const map = {};
    for (const p of allPayments.filter((x) => x.status !== 'Reversed' && (x.direction || 'Incoming') === 'Incoming')) {
      const k = p.recorded_by || 'Sinethyaa K.';
      if (!map[k]) map[k] = { cashier: k, count: 0, collected: 0 };
      map[k].count += 1;
      map[k].collected = r2(map[k].collected + Number(p.amount));
    }
    rows = Object.values(map);
  } else if (type === 'branch') {
    const map = {};
    for (const p of allPayments.filter((x) => x.status !== 'Reversed' && (x.direction || 'Incoming') === 'Incoming')) {
      const k = p.branch || 'Nugegoda';
      if (!map[k]) map[k] = { branch: k, count: 0, collected: 0 };
      map[k].count += 1;
      map[k].collected = r2(map[k].collected + Number(p.amount));
    }
    rows = Object.values(map);
  } else if (type === 'cash') {
    rows = allPayments.filter((p) => String(p.method).toLowerCase() === 'cash').map((p) => ({ tx_code: p.tx_code, receipt_no: p.receipt_no, party: p.customer_name || p.supplier_name, direction: p.direction, amount: p.amount, date: String(p.paid_at).slice(0, 10) }));
  } else if (type === 'bank') {
    rows = allPayments.filter((p) => String(p.method).toLowerCase().includes('bank')).map((p) => ({ tx_code: p.tx_code, receipt_no: p.receipt_no, party: p.customer_name || p.supplier_name, direction: p.direction, amount: p.amount, reconciliation: p.reconciliation_status, date: String(p.paid_at).slice(0, 10) }));
  } else if (type === 'reconciliation') {
    rows = db.prepare('SELECT session_no, account_name, period_start, period_end, closing_statement_balance, book_balance, difference, status FROM reconciliation_sessions').all();
  } else if (type === 'outstanding') {
    rows = db.prepare("SELECT i.invoice_no, c.full_name AS customer, i.grand_total, i.paid_amount, MAX(0, i.grand_total - COALESCE(i.credit_total,0) - i.paid_amount) AS balance, COALESCE(i.due_date, o.due_date) AS due_date FROM invoices i JOIN customers c ON c.id = i.customer_id LEFT JOIN orders o ON o.id = i.order_id WHERE i.invoice_status NOT IN ('Draft','Cancelled')").all().filter((x) => Number(x.balance) > 0);
  } else {
    rows = allPayments.map((p) => ({ tx_code: p.tx_code, receipt_no: p.receipt_no, party: p.customer_name || p.supplier_name || '—', type: p.payment_type, direction: p.direction || 'Incoming', method: p.method, amount: p.amount, status: p.status, reconciliation: p.reconciliation_status, date: String(p.paid_at).slice(0, 10) }));
  }

  res.json({ type, rows, accounts: getAccountsWithBalances() });
});

export default router;
