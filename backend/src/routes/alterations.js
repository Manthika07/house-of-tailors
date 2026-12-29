import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function logAltHistory(altId, action, note = '', actor = 'Sinethyaa K.') {
  try {
    db.prepare('INSERT INTO alteration_history (id, alteration_id, action, note, actor) VALUES (?, ?, ?, ?, ?)')
      .run(uid('alh'), altId, action, note, actor);
  } catch {
    // Non-blocking
  }
}

function ensureAltSeeds() {
  try {
    // Rebuild legacy alterations table if it still has the old rigid 3-status CHECK constraint
    const tableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='alterations'").get()?.sql || '';
    if (tableSql.includes("CHECK (status IN")) {
      db.exec('PRAGMA foreign_keys = OFF;');
      db.exec(`
        CREATE TABLE alterations_new (
          id TEXT PRIMARY KEY,
          alteration_no TEXT UNIQUE NOT NULL,
          order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          assigned_tailor_id TEXT REFERENCES employees(id),
          garment TEXT NOT NULL,
          requirements TEXT NOT NULL,
          charge REAL NOT NULL DEFAULT 0,
          deadline TEXT,
          status TEXT NOT NULL DEFAULT 'Requested',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          alteration_type TEXT DEFAULT 'Fitting Correction',
          reason TEXT,
          urgency TEXT DEFAULT 'Normal',
          garment_condition TEXT DEFAULT 'Good',
          assessment_result TEXT,
          assessment_notes TEXT,
          measurement_compare_json TEXT,
          charge_type TEXT DEFAULT 'Chargeable',
          labour_charge REAL DEFAULT 0,
          material_charge REAL DEFAULT 0,
          accessories_charge REAL DEFAULT 0,
          other_charge REAL DEFAULT 0,
          discount REAL DEFAULT 0,
          tax REAL DEFAULT 0,
          paid_amount REAL DEFAULT 0,
          payment_status TEXT DEFAULT 'Unpaid',
          approval_status TEXT DEFAULT 'Pending',
          qc_status TEXT DEFAULT 'Pending',
          qc_notes TEXT,
          appointment_date TEXT,
          appointment_time TEXT,
          updated_at TEXT
        );
        INSERT INTO alterations_new (
          id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status, created_at,
          alteration_type, reason, urgency, garment_condition, assessment_result, assessment_notes, measurement_compare_json,
          charge_type, labour_charge, material_charge, accessories_charge, other_charge, discount, tax, paid_amount,
          payment_status, approval_status, qc_status, qc_notes, appointment_date, appointment_time, updated_at
        )
        SELECT
          id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status, created_at,
          alteration_type, reason, urgency, garment_condition, assessment_result, assessment_notes, measurement_compare_json,
          charge_type, labour_charge, material_charge, accessories_charge, other_charge, discount, tax, paid_amount,
          payment_status, approval_status, qc_status, qc_notes, appointment_date, appointment_time, updated_at
        FROM alterations;
        DROP TABLE alterations;
        ALTER TABLE alterations_new RENAME TO alterations;
      `);
      db.exec('PRAGMA foreign_keys = ON;');
    }

    db.prepare("UPDATE alterations SET alteration_type='Blouse Adjustment', labour_charge=1200, charge=1200, payment_status='Unpaid', approval_status='Approved', appointment_date='2027-01-02', appointment_time='11:00' WHERE id='alt_1' AND (labour_charge IS NULL OR labour_charge=0)").run();

    const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM alterations').get().cnt;
    if (cnt < 3) {
      const ins = db.prepare(`
        INSERT OR IGNORE INTO alterations (
          id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status,
          alteration_type, urgency, charge_type, labour_charge, material_charge, paid_amount, payment_status,
          approval_status, qc_status, appointment_date, appointment_time, measurement_compare_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run(
        'alt_2', 'ALT-2026-013', 'ord_1', 'emp_2', 'Formal Suit (2-Piece)',
        'Adjust jacket sleeve length by 0.5 in shorter and taper cuff slightly', 2500, '2027-01-06',
        'Under Assessment', 'Shirt Sleeve Adjustment', 'High', 'Chargeable', 2000, 500, 0, 'Unpaid',
        'Pending', 'Pending', '2027-01-03', '14:00',
        JSON.stringify([
          { field: 'Sleeve Length', original: '25.0 in', current: '25.5 in', required: '25.0 in' },
          { field: 'Cuff Width', original: '5.5 in', current: '5.8 in', required: '5.4 in' },
        ])
      );
      ins.run(
        'alt_3', 'ALT-2026-014', 'ord_3', null, 'Formal Trousers',
        'Free warranty waist let-out by 1 inch', 0, '2027-01-04',
        'Awaiting Customer Approval', 'Waist Adjustment', 'Normal', 'Warranty / Free', 0, 0, 0, 'Free',
        'Pending', 'Pending', '2027-01-02', '15:30',
        JSON.stringify([
          { field: 'Waist', original: '36.0 in', current: '36.0 in', required: '37.0 in' },
        ])
      );
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM alteration_history').get().cnt === 0) {
      logAltHistory('alt_1', 'Requested', 'Customer requested taking in blouse side seams', 'Sinethyaa K.');
      logAltHistory('alt_1', 'Assigned', 'Assigned to Nadeesha Kumari', 'Sinethyaa K.');
      logAltHistory('alt_2', 'Under Assessment', 'Sleeve length inspection scheduled', 'Kamal Perera');
    }
  } catch (err) {
    console.warn('Alterations seed note:', err.message);
  }
}

ensureAltSeeds();

function getJoined() {
  const today = new Date().toISOString().slice(0, 10);
  return db.prepare(`
    SELECT a.*, o.order_no, o.customer_id, c.full_name AS customer_name, c.phone AS customer_phone, e.full_name AS tailor_name
    FROM alterations a
    JOIN orders o ON o.id = a.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = a.assigned_tailor_id
    ORDER BY a.created_at DESC
  `).all().map((r) => ({
    ...r,
    measurement_compare: (() => { try { return JSON.parse(r.measurement_compare_json || '[]'); } catch { return []; } })(),
    is_overdue: Boolean(r.deadline && r.deadline < today && !['Ready for Collection', 'Delivered / Collected', 'Cancelled', 'Rejected'].includes(r.status)),
  }));
}

// ---------------- DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const rows = getJoined();
  const c = (fn) => rows.filter(fn).length;
  const summary = {
    totalAlterations: rows.length,
    newRequests: c((r) => r.status === 'Requested'),
    pendingAssessment: c((r) => r.status === 'Under Assessment'),
    awaitingApproval: c((r) => r.status === 'Awaiting Customer Approval'),
    assigned: c((r) => r.assigned_tailor_id && r.status !== 'Delivered / Collected'),
    inProgress: c((r) => r.status === 'In Progress'),
    qualityInspection: c((r) => r.status === 'Quality Inspection'),
    readyForCollection: c((r) => r.status === 'Ready for Collection'),
    overdue: c((r) => r.is_overdue),
    totalCharges: rows.reduce((s, r) => s + Number(r.charge || 0), 0),
  };

  const freeCount = rows.filter((r) => r.charge_type === 'Warranty / Free' || Number(r.charge) === 0).length;
  const chargeableCount = rows.length - freeCount;

  const alerts = [
    ...rows.filter((r) => r.is_overdue).map((r) => ({ type: 'Overdue', text: `${r.alteration_no} (${r.garment}) overdue`, id: r.id })),
    ...rows.filter((r) => r.approval_status === 'Pending' && r.status === 'Awaiting Customer Approval').map((r) => ({ type: 'Approval', text: `${r.alteration_no} awaiting customer approval`, id: r.id })),
    ...rows.filter((r) => !r.assigned_tailor_id).map((r) => ({ type: 'Unassigned', text: `${r.alteration_no} needs tailor assignment`, id: r.id })),
    ...rows.filter((r) => r.qc_status === 'Failed').map((r) => ({ type: 'QC Failed', text: `${r.alteration_no} requires rework`, id: r.id })),
  ];

  res.json({
    summary,
    freeVsChargeable: { freeCount, chargeableCount },
    recent: rows.slice(0, 6),
    alerts,
  });
});

// ---------------- HISTORY ----------------
router.get('/history', (_req, res) => {
  const history = db.prepare(`
    SELECT h.*, a.alteration_no, c.full_name AS customer_name
    FROM alteration_history h
    JOIN alterations a ON a.id = h.alteration_id
    JOIN orders o ON o.id = a.order_id
    JOIN customers c ON c.id = o.customer_id
    ORDER BY h.created_at DESC LIMIT 100
  `).all();
  res.json({ alterations: getJoined(), history });
});

// ---------------- LIST ALL ----------------
router.get('/', (req, res) => {
  const { search = '', status = '', paymentStatus = '', chargeType = '', overdue = '' } = req.query;
  let rows = getJoined();
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((r) => `${r.alteration_no} ${r.order_no} ${r.customer_name} ${r.garment} ${r.alteration_type || ''}`.toLowerCase().includes(q));
  }
  if (status) rows = rows.filter((r) => r.status === status);
  if (paymentStatus) rows = rows.filter((r) => r.payment_status === paymentStatus);
  if (chargeType) rows = rows.filter((r) => r.charge_type === chargeType);
  if (overdue === 'true') rows = rows.filter((r) => r.is_overdue);
  res.json({ alterations: rows });
});

// ---------------- DETAILS ----------------
router.get('/:id', (req, res) => {
  const row = getJoined().find((r) => r.id === req.params.id);
  if (!row) return res.status(404).json({ message: 'Alteration not found.' });
  const assignments = db.prepare('SELECT * FROM alteration_assignments WHERE alteration_id = ? ORDER BY assigned_at DESC').all(req.params.id);
  const history = db.prepare('SELECT * FROM alteration_history WHERE alteration_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json({ alteration: row, assignments, history });
});

// ---------------- CREATE ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.orderId || !b.requirements) return res.status(400).json({ message: 'Order and alteration description are required.' });
  const id = uid('alt');
  const altNo = `ALT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const isFree = b.chargeType === 'Warranty / Free';
  const totalCharge = isFree ? 0 : Number(b.charge || 0);
  const status = b.status || 'Requested';

  db.prepare(`
    INSERT INTO alterations (
      id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status,
      alteration_type, reason, urgency, garment_condition, charge_type, labour_charge, payment_status,
      approval_status, appointment_date, appointment_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, altNo, b.orderId, b.assignedTailorId || null, b.garment || 'Garment', b.requirements, totalCharge,
    b.deadline || null, status, b.alterationType || 'Fitting Correction', b.reason || '', b.urgency || 'Normal',
    b.garmentCondition || 'Good', b.chargeType || 'Chargeable', totalCharge, isFree ? 'Free' : 'Unpaid',
    'Pending', b.appointmentDate || null, b.appointmentTime || null
  );
  logAltHistory(id, 'Created', `${altNo} — ${b.alterationType || 'Alteration'} (${status})`, req.user.username);
  logAudit(req.user.username, 'Created Alteration', 'Alterations', altNo);
  res.status(201).json({ alteration: getJoined().find((r) => r.id === id) });
});

// ---------------- UPDATE / ASSESSMENT ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Alteration not found.' });

  const nextStatus = b.status ?? ex.status;
  db.prepare(`
    UPDATE alterations SET
      garment=?, requirements=?, deadline=?, status=?, alteration_type=?, reason=?, urgency=?,
      garment_condition=?, assessment_result=?, assessment_notes=?, measurement_compare_json=?,
      appointment_date=?, appointment_time=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.garment ?? ex.garment, b.requirements ?? ex.requirements, b.deadline ?? ex.deadline, nextStatus,
    b.alterationType ?? ex.alteration_type, b.reason ?? ex.reason, b.urgency ?? ex.urgency,
    b.garmentCondition ?? ex.garment_condition, b.assessmentResult ?? ex.assessment_result,
    b.assessmentNotes ?? ex.assessment_notes,
    b.measurementCompare ? JSON.stringify(b.measurementCompare) : ex.measurement_compare_json,
    b.appointmentDate ?? ex.appointment_date, b.appointmentTime ?? ex.appointment_time,
    req.params.id
  );
  logAltHistory(ex.id, b.historyAction || 'Updated', b.assessmentNotes || `Status: ${nextStatus}`, req.user.username);
  res.json({ alteration: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- ASSIGN TAILOR ----------------
router.post('/:id/assign', (req, res) => {
  const { tailorId, estimatedHours = 3, instructions = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id);
  const tailor = db.prepare('SELECT * FROM employees WHERE id = ?').get(tailorId);
  if (!ex || !tailor) return res.status(404).json({ message: 'Alteration or tailor not found.' });
  db.prepare('UPDATE alteration_assignments SET is_current = 0 WHERE alteration_id = ?').run(ex.id);
  db.prepare('INSERT INTO alteration_assignments (id, alteration_id, tailor_id, tailor_name, estimated_hours, instructions, assigned_by, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .run(uid('aa'), ex.id, tailor.id, tailor.full_name, Number(estimatedHours), instructions, req.user.username);
  db.prepare("UPDATE alterations SET assigned_tailor_id=?, status=CASE WHEN status IN ('Requested','Approved','Under Assessment') THEN 'Assigned' ELSE status END, updated_at=datetime('now') WHERE id=?")
    .run(tailor.id, ex.id);
  logAltHistory(ex.id, 'Assigned Tailor', `Assigned to ${tailor.full_name}`, req.user.username);
  res.json({ ok: true });
});

// ---------------- CHARGES, APPROVAL & PAYMENT ----------------
router.put('/:id/charges', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Alteration not found.' });
  const isFree = b.chargeType === 'Warranty / Free';
  const labour = Number(b.labourCharge ?? ex.labour_charge ?? 0);
  const material = Number(b.materialCharge ?? ex.material_charge ?? 0);
  const accessories = Number(b.accessoriesCharge ?? ex.accessories_charge ?? 0);
  const other = Number(b.otherCharge ?? ex.other_charge ?? 0);
  const discount = Number(b.discount ?? ex.discount ?? 0);
  const tax = Number(b.tax ?? ex.tax ?? 0);
  const total = isFree ? 0 : Math.max(0, labour + material + accessories + other - discount + tax);
  const paid = Number(b.paidAmount ?? ex.paid_amount ?? 0);
  const payStatus = isFree ? 'Free' : paid >= total && total > 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';

  db.prepare(`
    UPDATE alterations SET
      charge_type=?, labour_charge=?, material_charge=?, accessories_charge=?, other_charge=?,
      discount=?, tax=?, charge=?, paid_amount=?, payment_status=?, approval_status=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.chargeType ?? ex.charge_type, labour, material, accessories, other, discount, tax, total,
    paid, payStatus, b.approvalStatus ?? ex.approval_status, req.params.id
  );
  logAltHistory(ex.id, 'Charges Updated', `Total: LKR ${total} (${b.approvalStatus ?? ex.approval_status})`, req.user.username);
  res.json({ alteration: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- QUALITY INSPECTION GATE ----------------
router.post('/:id/qc', (req, res) => {
  const { result, notes = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Alteration not found.' });
  if (result !== 'Passed' && !notes.trim()) {
    return res.status(400).json({ message: 'Rejection reason is required when inspection fails.' });
  }
  const nextStatus = result === 'Passed' ? 'Ready for Collection' : 'Rework Required';
  db.prepare("UPDATE alterations SET qc_status=?, qc_notes=?, status=?, updated_at=datetime('now') WHERE id=?")
    .run(result, notes, nextStatus, ex.id);
  logAltHistory(ex.id, `QC ${result}`, notes || `Inspection ${result}`, req.user.username);
  logAudit(req.user.username, `Alteration QC ${result}`, 'Alterations', ex.alteration_no);
  res.json({ alteration: getJoined().find((r) => r.id === ex.id) });
});

export default router;
