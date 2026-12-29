import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function addTrackingEvent(deliveryId, status, locationNote = '', notes = '', user = 'Sinethyaa K.') {
  try {
    db.prepare(`
      INSERT INTO delivery_tracking_events (id, delivery_id, status, location_note, notes, recorded_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uid('dte'), deliveryId, status, locationNote, notes, user);
  } catch {
    // Non-blocking
  }
}

function ensureDeliverySeeds() {
  try {
    // Rebuild legacy deliveries table if CHECK constraint exists
    const tableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='deliveries'").get()?.sql || '';
    if (tableSql.includes('CHECK (')) {
      db.exec('PRAGMA foreign_keys = OFF;');
      db.exec(`
        CREATE TABLE deliveries_new (
          id TEXT PRIMARY KEY,
          delivery_no TEXT UNIQUE NOT NULL,
          order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          delivery_type TEXT NOT NULL DEFAULT 'Customer Pickup',
          address TEXT,
          delivery_person TEXT,
          scheduled_date TEXT,
          scheduled_time TEXT DEFAULT '10:00 - 12:00',
          status TEXT NOT NULL DEFAULT 'Scheduled',
          confirmed_at TEXT
        );
        INSERT INTO deliveries_new (id, delivery_no, order_id, delivery_type, address, delivery_person, scheduled_date, status, confirmed_at)
        SELECT id, delivery_no, order_id, delivery_type, address, delivery_person, scheduled_date, status, confirmed_at FROM deliveries;
        DROP TABLE deliveries;
        ALTER TABLE deliveries_new RENAME TO deliveries;
      `);
      db.exec('PRAGMA foreign_keys = ON;');
    }

    const extraCols = [
      "ALTER TABLE deliveries ADD COLUMN scheduled_time TEXT DEFAULT '10:00 - 12:00'",
      "ALTER TABLE deliveries ADD COLUMN staff_id TEXT",
      "ALTER TABLE deliveries ADD COLUMN vehicle TEXT",
      "ALTER TABLE deliveries ADD COLUMN branch TEXT DEFAULT 'Colombo 07 - Flagship'",
      "ALTER TABLE deliveries ADD COLUMN priority TEXT DEFAULT 'Normal'",
      "ALTER TABLE deliveries ADD COLUMN city TEXT DEFAULT 'Colombo'",
      "ALTER TABLE deliveries ADD COLUMN instructions TEXT",
      "ALTER TABLE deliveries ADD COLUMN base_charge REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN distance_charge REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN additional_charge REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN discount REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN tax REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN total_charge REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN paid_amount REAL DEFAULT 0",
      "ALTER TABLE deliveries ADD COLUMN payment_status TEXT DEFAULT 'Unpaid'",
      "ALTER TABLE deliveries ADD COLUMN charge_type TEXT DEFAULT 'Standard Delivery'",
      "ALTER TABLE deliveries ADD COLUMN failure_reason TEXT",
      "ALTER TABLE deliveries ADD COLUMN received_by TEXT",
      "ALTER TABLE deliveries ADD COLUMN eta TEXT",
      "ALTER TABLE deliveries ADD COLUMN created_at TEXT DEFAULT '2026-12-28 10:00:00'",
    ];
    for (const sql of extraCols) {
      try { db.exec(sql); } catch { /* exists */ }
    }

    // Seed richer defaults
    db.prepare("UPDATE deliveries SET status='Ready for Pickup', payment_status='Waived', base_charge=0, total_charge=0, city='Colombo 07', scheduled_time='14:00 - 16:00' WHERE id='del_1' AND status='Scheduled'").run();
    db.prepare("UPDATE deliveries SET base_charge=1200, distance_charge=600, total_charge=1800, paid_amount=1800, payment_status='Paid', city='Galle', staff_id='emp_6', vehicle='Delivery Van - WP-KA-1977', received_by='Malsha Jayasinghe' WHERE id='del_2' AND (total_charge IS NULL OR total_charge=0)").run();

    if (db.prepare("SELECT id FROM deliveries WHERE id='del_3'").get() == null) {
      db.prepare(`
        INSERT INTO deliveries (id, delivery_no, order_id, delivery_type, address, city, delivery_person, staff_id, vehicle, scheduled_date, scheduled_time, status, priority, base_charge, distance_charge, total_charge, paid_amount, payment_status, eta)
        VALUES ('del_3', 'DEL-2026-082', 'ord_1', 'Doorstep Delivery', '42 Ward Place, Colombo 07', 'Colombo 07', 'Kasun Silva', 'emp_6', 'Delivery Van - WP-KA-1977', date('now'), '15:00 - 17:00', 'Out for Delivery', 'High', 800, 200, 1000, 1000, 'Paid', '15:45')
      `).run();
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM delivery_tracking_events').get().cnt === 0) {
      addTrackingEvent('del_1', 'Ready for Pickup', 'Colombo 07 - Flagship', 'Garment steamed and ready at front desk', 'Sinethyaa K.');
      addTrackingEvent('del_2', 'Delivered', '9 Lighthouse St, Galle Fort', 'Handed over to Malsha Jayasinghe', 'Kasun Silva');
      addTrackingEvent('del_3', 'Scheduled', 'Colombo 07 - Flagship', 'Confirmed afternoon delivery slot', 'Sinethyaa K.');
      addTrackingEvent('del_3', 'Out for Delivery', 'Ward Place Route', 'Dispatched with Kasun Silva', 'Kasun Silva');
    }
  } catch (err) {
    console.warn('Delivery seed note:', err.message);
  }
}

ensureDeliverySeeds();

function getJoined() {
  const today = new Date().toISOString().slice(0, 10);
  return db.prepare(`
    SELECT d.*, o.order_no, o.customer_id, o.garment_type, o.total_amount AS order_total, o.advance_paid AS order_paid,
           c.full_name AS customer_name, c.phone AS customer_phone, c.address AS customer_address
    FROM deliveries d
    JOIN orders o ON o.id = d.order_id
    JOIN customers c ON c.id = o.customer_id
    ORDER BY d.scheduled_date DESC, d.delivery_no DESC
  `).all().map((r) => ({
    ...r,
    order_balance: Math.max(0, Number(r.order_total || 0) - Number(r.order_paid || 0)),
    is_overdue: Boolean(r.scheduled_date && r.scheduled_date < today && !['Delivered', 'Collected', 'Cancelled'].includes(r.status)),
  }));
}

// ---------------- DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const rows = getJoined();
  const c = (fn) => rows.filter(fn).length;

  const summary = {
    totalDeliveries: rows.length,
    pendingDeliveries: c((r) => r.status === 'Pending' || r.status === 'Draft'),
    scheduledToday: c((r) => r.scheduled_date === today),
    outForDelivery: c((r) => r.status === 'Out for Delivery'),
    delivered: c((r) => r.status === 'Delivered'),
    readyForPickup: c((r) => r.status === 'Ready for Pickup'),
    collectedToday: c((r) => r.status === 'Collected' && String(r.confirmed_at || '').startsWith(today)),
    failedDeliveries: c((r) => r.status === 'Delivery Failed'),
    overdueDeliveries: c((r) => r.is_overdue),
    totalCharges: rows.reduce((s, r) => s + Number(r.total_charge || 0), 0),
  };

  const pickupCount = c((r) => r.delivery_type === 'Customer Pickup');
  const doorstepCount = c((r) => r.delivery_type === 'Doorstep Delivery');

  const alerts = [
    ...rows.filter((r) => r.is_overdue).map((r) => ({ type: 'Overdue', text: `${r.delivery_no} (${r.customer_name}) overdue`, id: r.id })),
    ...rows.filter((r) => r.delivery_type === 'Doorstep Delivery' && !r.delivery_person).map((r) => ({ type: 'Unassigned', text: `${r.delivery_no} needs driver assignment`, id: r.id })),
    ...rows.filter((r) => r.status === 'Ready for Pickup').map((r) => ({ type: 'Pickup', text: `${r.delivery_no} waiting for customer collection`, id: r.id })),
    ...rows.filter((r) => r.status === 'Delivery Failed').map((r) => ({ type: 'Failed', text: `${r.delivery_no} failed: ${r.failure_reason || 'Retry needed'}`, id: r.id })),
  ];

  res.json({
    summary,
    fulfilmentSplit: { pickupCount, doorstepCount },
    todaysSchedule: rows.filter((r) => r.scheduled_date === today || r.status === 'Out for Delivery' || r.status === 'Ready for Pickup'),
    alerts,
  });
});

// ---------------- HISTORY ----------------
router.get('/history', (_req, res) => {
  const deliveries = getJoined();
  const events = db.prepare(`
    SELECT e.*, d.delivery_no
    FROM delivery_tracking_events e JOIN deliveries d ON d.id = e.delivery_id
    ORDER BY e.created_at DESC LIMIT 100
  `).all();
  res.json({ deliveries, events });
});

// ---------------- LIST ----------------
router.get('/', (req, res) => {
  const { search = '', type = '', status = '', paymentStatus = '' } = req.query;
  let rows = getJoined();
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((r) => `${r.delivery_no} ${r.order_no} ${r.customer_name} ${r.city || ''} ${r.address || ''}`.toLowerCase().includes(q));
  }
  if (type) rows = rows.filter((r) => r.delivery_type === type);
  if (status) rows = rows.filter((r) => r.status === status);
  if (paymentStatus) rows = rows.filter((r) => r.payment_status === paymentStatus);
  res.json({ deliveries: rows });
});

// ---------------- DETAILS ----------------
router.get('/:id', (req, res) => {
  const delivery = getJoined().find((r) => r.id === req.params.id);
  if (!delivery) return res.status(404).json({ message: 'Delivery not found.' });
  const events = db.prepare('SELECT * FROM delivery_tracking_events WHERE delivery_id = ? ORDER BY created_at DESC').all(req.params.id);
  const attempts = db.prepare('SELECT * FROM delivery_attempts WHERE delivery_id = ? ORDER BY created_at DESC').all(req.params.id);
  const proofs = db.prepare('SELECT * FROM delivery_proofs WHERE delivery_id = ? ORDER BY created_at DESC').all(req.params.id);
  const assignments = db.prepare('SELECT * FROM delivery_assignments WHERE delivery_id = ? ORDER BY assigned_at DESC').all(req.params.id);
  res.json({ delivery, events, attempts, proofs, assignments });
});

// ---------------- CREATE ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.orderId || !b.scheduledDate) return res.status(400).json({ message: 'Order and scheduled date are required.' });
  const id = uid('del');
  const delNo = `DEL-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const isPickup = b.deliveryType === 'Customer Pickup';
  const base = isPickup ? 0 : Number(b.baseCharge || 0);
  const dist = isPickup ? 0 : Number(b.distanceCharge || 0);
  const add = Number(b.additionalCharge || 0);
  const disc = Number(b.discount || 0);
  const tax = Number(b.tax || 0);
  const total = Math.max(0, base + dist + add - disc + tax);
  const status = b.status || (isPickup ? 'Ready for Pickup' : 'Scheduled');

  db.prepare(`
    INSERT INTO deliveries (
      id, delivery_no, order_id, delivery_type, address, city, delivery_person, staff_id, vehicle,
      branch, priority, scheduled_date, scheduled_time, status, instructions,
      base_charge, distance_charge, additional_charge, discount, tax, total_charge, paid_amount, payment_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, datetime('now'))
  `).run(
    id, delNo, b.orderId, b.deliveryType || 'Customer Pickup', b.address || '', b.city || 'Colombo',
    b.deliveryPerson || (isPickup ? 'Front Desk' : ''), b.staffId || null, b.vehicle || '',
    b.branch || 'Colombo 07 - Flagship', b.priority || 'Normal', b.scheduledDate, b.scheduledTime || '10:00 - 12:00',
    status, b.instructions || '', base, dist, add, disc, tax, total, total === 0 ? 'Waived' : 'Unpaid'
  );
  addTrackingEvent(id, status, b.city || b.branch || 'Colombo 07', b.instructions || 'Delivery record created', req.user.username);
  logAudit(req.user.username, 'Created Delivery', 'Deliveries', `${delNo} (${b.deliveryType})`);
  res.status(201).json({ delivery: getJoined().find((r) => r.id === id) });
});

// ---------------- UPDATE / RESCHEDULE ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  const nextStatus = b.status ?? ex.status;
  db.prepare(`
    UPDATE deliveries SET address=?, city=?, scheduled_date=?, scheduled_time=?, priority=?, status=?, instructions=?, eta=?
    WHERE id=?
  `).run(
    b.address ?? ex.address, b.city ?? ex.city, b.scheduledDate ?? ex.scheduled_date,
    b.scheduledTime ?? ex.scheduled_time, b.priority ?? ex.priority, nextStatus,
    b.instructions ?? ex.instructions, b.eta ?? ex.eta, req.params.id
  );
  addTrackingEvent(ex.id, nextStatus, b.locationNote || ex.city || '', b.note || 'Updated delivery details', req.user.username);
  res.json({ delivery: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- ASSIGN STAFF ----------------
router.post('/:id/assign', (req, res) => {
  const { staffId, staffName, vehicle = '', instructions = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  db.prepare('UPDATE delivery_assignments SET is_current = 0 WHERE delivery_id = ?').run(ex.id);
  db.prepare('INSERT INTO delivery_assignments (id, delivery_id, staff_id, staff_name, vehicle, instructions, assigned_by, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .run(uid('das'), ex.id, staffId || null, staffName, vehicle, instructions, req.user.username);
  db.prepare("UPDATE deliveries SET staff_id=?, delivery_person=?, vehicle=?, status=CASE WHEN status IN ('Pending','Scheduled','Awaiting Assignment') THEN 'Assigned' ELSE status END WHERE id=?")
    .run(staffId || null, staffName, vehicle, ex.id);
  addTrackingEvent(ex.id, 'Assigned', vehicle || 'Branch Dispatch', `Assigned to ${staffName}`, req.user.username);
  res.json({ ok: true });
});

// ---------------- CHARGES ----------------
router.put('/:id/charges', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  const base = Number(b.baseCharge ?? ex.base_charge ?? 0);
  const dist = Number(b.distanceCharge ?? ex.distance_charge ?? 0);
  const add = Number(b.additionalCharge ?? ex.additional_charge ?? 0);
  const disc = Number(b.discount ?? ex.discount ?? 0);
  const tax = Number(b.tax ?? ex.tax ?? 0);
  const total = Math.max(0, base + dist + add - disc + tax);
  const paid = Number(b.paidAmount ?? ex.paid_amount ?? 0);
  const payStatus = b.paymentStatus || (total === 0 ? 'Waived' : paid >= total ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid');
  db.prepare('UPDATE deliveries SET charge_type=?, base_charge=?, distance_charge=?, additional_charge=?, discount=?, tax=?, total_charge=?, paid_amount=?, payment_status=? WHERE id=?')
    .run(b.chargeType ?? ex.charge_type, base, dist, add, disc, tax, total, paid, payStatus, ex.id);
  res.json({ delivery: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- TRACKING UPDATE ----------------
router.post('/:id/track', (req, res) => {
  const { status, locationNote = '', notes = '', eta = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  db.prepare('UPDATE deliveries SET status=?, eta=COALESCE(NULLIF(?,\'\'), eta) WHERE id=?').run(status, eta, ex.id);
  addTrackingEvent(ex.id, status, locationNote, notes, req.user.username);
  res.json({ delivery: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- PROOF OF DELIVERY / COLLECTION CONFIRMATION ----------------
router.post('/:id/confirm', (req, res) => {
  const { receivedBy, verificationMethod = 'Signature / ID', notes = '' } = req.body || {};
  if (!receivedBy || !receivedBy.trim()) {
    return res.status(400).json({ message: 'Recipient / collector name is required for proof of delivery.' });
  }
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  const finalStatus = ex.delivery_type === 'Customer Pickup' ? 'Collected' : 'Delivered';
  db.prepare("INSERT INTO delivery_proofs (id, delivery_id, received_by, verification_method, notes, recorded_by) VALUES (?, ?, ?, ?, ?, ?)")
    .run(uid('prf'), ex.id, receivedBy.trim(), verificationMethod, notes, req.user.username);
  db.prepare("INSERT INTO delivery_attempts (id, delivery_id, outcome, notes, recorded_by) VALUES (?, ?, 'Success', ?, ?)")
    .run(uid('dat'), ex.id, `Received by ${receivedBy.trim()}`, req.user.username);
  db.prepare("UPDATE deliveries SET status=?, received_by=?, confirmed_at=datetime('now') WHERE id=?").run(finalStatus, receivedBy.trim(), ex.id);
  db.prepare("UPDATE orders SET status='Delivered' WHERE id=?").run(ex.order_id);
  addTrackingEvent(ex.id, finalStatus, ex.address || ex.branch, `Confirmed handover to ${receivedBy.trim()}`, req.user.username);
  logAudit(req.user.username, `Delivery ${finalStatus}`, 'Deliveries', `${ex.delivery_no} -> ${receivedBy.trim()}`);
  res.json({ delivery: getJoined().find((r) => r.id === ex.id) });
});

// ---------------- FAILED DELIVERY HANDLING ----------------
router.post('/:id/fail', (req, res) => {
  const { failureReason, notes = '' } = req.body || {};
  if (!failureReason || !failureReason.trim()) {
    return res.status(400).json({ message: 'A failure reason is required for failed deliveries.' });
  }
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  db.prepare("INSERT INTO delivery_attempts (id, delivery_id, outcome, failure_reason, notes, recorded_by) VALUES (?, ?, 'Failed', ?, ?, ?)")
    .run(uid('dat'), ex.id, failureReason, notes, req.user.username);
  db.prepare("UPDATE deliveries SET status='Delivery Failed', failure_reason=? WHERE id=?").run(failureReason, ex.id);
  addTrackingEvent(ex.id, 'Delivery Failed', ex.city || '', `${failureReason}${notes ? ` — ${notes}` : ''}`, req.user.username);
  res.json({ delivery: getJoined().find((r) => r.id === ex.id) });
});

export default router;
