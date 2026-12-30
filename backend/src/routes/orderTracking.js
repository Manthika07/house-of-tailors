import crypto from 'node:crypto';
import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const makeTrackToken = () => `trk_${crypto.randomBytes(12).toString('hex')}`;

const SEVEN_STAGES = [
  { stage: 'Order Confirmation', pct: 15 },
  { stage: 'Material Preparation', pct: 30 },
  { stage: 'Fabric Cutting', pct: 45 },
  { stage: 'Stitching', pct: 65 },
  { stage: 'Finishing', pct: 80 },
  { stage: 'Quality Inspection', pct: 92 },
  { stage: 'Ready for Delivery', pct: 100 },
];

const DELAY_CATEGORIES = [
  'Material shortage',
  'Tailor unavailable',
  'Production workload',
  'Machine or equipment issue',
  'Customer measurement issue',
  'Customer requested changes',
  'Quality inspection failure',
  'Fitting correction',
  'Delivery delay',
];

function backfillTrackingTokens() {
  try {
    const orders = db.prepare("SELECT id FROM orders WHERE tracking_token IS NULL OR tracking_token = ''").all();
    for (const o of orders) {
      db.prepare('UPDATE orders SET tracking_token=? WHERE id=?').run(makeTrackToken(), o.id);
    }
  } catch (err) {
    console.warn('Tracking token backfill warning:', err.message);
  }
}
backfillTrackingTokens();

function getEnrichedOrders() {
  const today = new Date().toISOString().slice(0, 10);
  const rows = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           e.full_name AS tailor_name,
           pt.id AS prod_id, pt.production_code, pt.stage AS prod_stage, pt.progress_pct,
           (SELECT COUNT(*) FROM order_delays d WHERE d.order_id = o.id AND d.status = 'Open') AS open_delays,
           (SELECT COUNT(*) FROM alterations a WHERE a.order_id = o.id) AS alteration_count,
           (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid_total,
           (SELECT d2.status FROM deliveries d2 WHERE d2.order_id = o.id ORDER BY d2.created_at DESC LIMIT 1) AS delivery_status
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    LEFT JOIN production_tasks pt ON pt.order_id = o.id
    ORDER BY o.due_date ASC, o.created_at DESC
  `).all();

  return rows.map((r) => {
    const isCompleted = ['Completed', 'Delivered', 'Cancelled'].includes(r.status);
    const isOverdue = !isCompleted && Boolean(r.due_date) && r.due_date < today;
    const isDelayed = isOverdue || Number(r.open_delays || 0) > 0;
    const balance = Math.max(0, Number(r.total_amount || 0) - Math.max(Number(r.advance_paid || 0), Number(r.paid_total || 0)));
    const paymentStatus = balance <= 0 ? 'Paid' : (Number(r.advance_paid || 0) > 0 || Number(r.paid_total || 0) > 0) ? 'Partial' : 'Unpaid';
    return {
      ...r,
      currentStage: r.prod_stage || (r.status === 'Completed' || r.status === 'Delivered' ? 'Ready for Delivery' : 'Order Confirmation'),
      progressPct: Number(r.progress_pct || (r.status === 'Completed' || r.status === 'Delivered' ? 100 : 15)),
      isOverdue,
      isDelayed,
      balance,
      paymentStatus,
      deliveryStatus: r.delivery_status || (r.status === 'Delivered' ? 'Delivered' : r.status === 'Ready for Delivery' ? 'Ready' : 'Pending'),
    };
  });
}

// =========================================================================
// PUBLIC SAFE CUSTOMER-FACING TRACKING (NO AUTH, NO INTERNAL NOTES / PII!)
// =========================================================================
router.get('/public/:token', (req, res) => {
  const tok = String(req.params.token || '').trim();
  const order = db.prepare(`
    SELECT o.order_no, o.garment_category, o.garment_type, o.quantity, o.order_date, o.due_date, o.status, o.total_amount, o.advance_paid,
           pt.stage AS prod_stage, pt.progress_pct,
           (SELECT d2.status FROM deliveries d2 WHERE d2.order_id = o.id ORDER BY d2.created_at DESC LIMIT 1) AS delivery_status
    FROM orders o
    LEFT JOIN production_tasks pt ON pt.order_id = o.id
    WHERE o.tracking_token = ?
  `).get(tok);
  if (!order) return res.status(404).json({ message: 'Tracking code not found or expired.' });

  const balance = Math.max(0, Number(order.total_amount || 0) - Number(order.advance_paid || 0));
  const curStage = order.prod_stage || (order.status === 'Completed' || order.status === 'Delivered' ? 'Ready for Delivery' : 'Order Confirmation');
  const curIdx = SEVEN_STAGES.findIndex((s) => s.stage === curStage);
  res.json({
    orderNo: order.order_no,
    garment: `${order.quantity}× ${order.garment_type}`,
    category: order.garment_category,
    orderDate: order.order_date,
    expectedCompletion: order.due_date,
    status: order.status,
    currentStage: curStage,
    progressPct: Number(order.progress_pct || (order.status === 'Completed' ? 100 : 15)),
    deliveryStatus: order.delivery_status || 'Pending',
    paymentBalance: balance,
    stages: SEVEN_STAGES.map((s, i) => ({
      stage: s.stage,
      state: i < curIdx || order.status === 'Completed' || order.status === 'Delivered' ? 'Completed' : i === curIdx ? 'In Progress' : 'Pending',
    })),
  });
});

// =========================================================================
// AUTHENTICATED STAFF ORDER TRACKING ENDPOINTS
// =========================================================================
router.use(authenticateToken);

router.get('/dashboard', (_req, res) => {
  const all = getEnrichedOrders();
  const stageMap = Object.fromEntries(SEVEN_STAGES.map((s) => [s.stage, 0]));
  for (const o of all) {
    if (stageMap[o.currentStage] !== undefined) stageMap[o.currentStage] += 1;
  }
  res.json({
    kpis: {
      total: all.length,
      pending: all.filter((o) => o.status === 'Pending').length,
      confirmed: all.filter((o) => o.status === 'Confirmed').length,
      materialPending: all.filter((o) => o.currentStage === 'Material Preparation').length,
      inProduction: all.filter((o) => ['In Production', 'Quality Checking'].includes(o.status)).length,
      qualityInspection: all.filter((o) => o.currentStage === 'Quality Inspection').length,
      fittingRework: all.filter((o) => Number(o.alteration_count || 0) > 0).length,
      ready: all.filter((o) => o.status === 'Ready for Delivery').length,
      delivered: all.filter((o) => ['Delivered', 'Completed'].includes(o.status)).length,
      delayed: all.filter((o) => o.isDelayed).length,
      overdue: all.filter((o) => o.isOverdue).length,
      cancelled: all.filter((o) => o.status === 'Cancelled').length,
    },
    stageDistribution: SEVEN_STAGES.map((s) => ({ stage: s.stage, count: stageMap[s.stage] || 0 })),
    recentDelayed: all.filter((o) => o.isDelayed).slice(0, 6),
    delayCategories: DELAY_CATEGORIES,
  });
});

router.get('/orders', (req, res) => {
  const { view = '', search = '', stage = '' } = req.query;
  let rows = getEnrichedOrders();
  if (view === 'pending') rows = rows.filter((o) => ['Pending', 'Draft'].includes(o.status));
  else if (view === 'confirmed') rows = rows.filter((o) => o.status === 'Confirmed');
  else if (view === 'production') rows = rows.filter((o) => ['In Production', 'Quality Checking'].includes(o.status));
  else if (view === 'quality') rows = rows.filter((o) => o.currentStage === 'Quality Inspection');
  else if (view === 'fitting' || view === 'rework') rows = rows.filter((o) => Number(o.alteration_count || 0) > 0);
  else if (view === 'collection' || view === 'ready') rows = rows.filter((o) => o.status === 'Ready for Delivery');
  else if (view === 'delivery') rows = rows.filter((o) => ['Ready for Delivery', 'Out for Delivery', 'Delivered'].includes(o.deliveryStatus) || o.status === 'Delivered');
  else if (view === 'delayed') rows = rows.filter((o) => o.isDelayed);
  else if (view === 'overdue') rows = rows.filter((o) => o.isOverdue);
  else if (view === 'completed') rows = rows.filter((o) => ['Completed', 'Delivered'].includes(o.status));
  else if (view === 'cancelled') rows = rows.filter((o) => o.status === 'Cancelled');
  if (stage) rows = rows.filter((o) => o.currentStage === stage);
  if (search.trim()) {
    const q = search.trim().toLowerCase();
    rows = rows.filter((o) => `${o.order_no} ${o.customer_name} ${o.garment_type} ${o.tailor_name || ''}`.toLowerCase().includes(q));
  }
  res.json({ orders: rows, stages: SEVEN_STAGES, delayCategories: DELAY_CATEGORIES });
});

router.get('/orders/:orderId', (req, res) => {
  const target = getEnrichedOrders().find((o) => o.id === req.params.orderId || o.order_no === req.params.orderId);
  if (!target) return res.status(404).json({ message: 'Order not found.' });
  const delays = db.prepare('SELECT * FROM order_delays WHERE order_id=? ORDER BY created_at DESC').all(target.id);
  const events = db.prepare('SELECT * FROM order_tracking_events WHERE order_id=? ORDER BY created_at DESC').all(target.id);
  const alterations = db.prepare('SELECT * FROM alterations WHERE order_id=? ORDER BY created_at DESC').all(target.id);
  const appointments = db.prepare('SELECT * FROM appointments WHERE customer_id=? ORDER BY appointment_date DESC LIMIT 10').all(target.customer_id);
  const deliveries = db.prepare('SELECT * FROM deliveries WHERE order_id=? ORDER BY created_at DESC').all(target.id);
  res.json({ order: target, delays, events, alterations, appointments, deliveries, stages: SEVEN_STAGES, delayCategories: DELAY_CATEGORIES });
});

router.post('/orders/:orderId/delays', (req, res) => {
  const { delayCategory, daysDelayed = 1, revisedDueDate = null, notes = '', escalated = false } = req.body || {};
  if (!delayCategory) return res.status(400).json({ message: 'Delay category is required.' });
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.orderId);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare('INSERT INTO order_delays (id, order_id, delay_category, days_delayed, revised_due_date, notes, reported_by, escalated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('odl'), order.id, delayCategory, Number(daysDelayed || 1), revisedDueDate || null, notes, actor, escalated ? 1 : 0);
  if (revisedDueDate) db.prepare('UPDATE orders SET due_date=? WHERE id=?').run(revisedDueDate, order.id);
  db.prepare('INSERT INTO order_tracking_events (id, order_id, event_type, description, is_customer_visible, actor) VALUES (?, ?, ?, ?, 0, ?)')
    .run(uid('oev'), order.id, 'Delay Logged', `${delayCategory}: ${notes || `${daysDelayed} day(s)`}`, actor);
  res.status(201).json({ ok: true });
});

router.post('/orders/:orderId/stage', (req, res) => {
  const { stage, notes = '' } = req.body || {};
  const def = SEVEN_STAGES.find((s) => s.stage === stage);
  if (!def) return res.status(400).json({ message: 'Invalid production stage.' });
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.orderId);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  const pt = db.prepare('SELECT * FROM production_tasks WHERE order_id=?').get(order.id);
  const actor = req.user.fullName || req.user.username;

  if (pt) {
    db.prepare("UPDATE production_tasks SET stage=?, progress_pct=?, notes=?, updated_at=datetime('now') WHERE id=?").run(def.stage, def.pct, notes || pt.notes, pt.id);
  } else {
    db.prepare('INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, progress_pct, notes) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('prd'), `PRD-${Date.now().toString().slice(-4)}`, order.id, order.assigned_tailor_id || null, def.stage, def.pct, notes);
  }
  const nextOrderStatus = def.stage === 'Ready for Delivery' ? 'Ready for Delivery' : def.stage === 'Quality Inspection' ? 'Quality Checking' : 'In Production';
  db.prepare('UPDATE orders SET status=? WHERE id=?').run(nextOrderStatus, order.id);
  db.prepare('INSERT INTO order_tracking_events (id, order_id, event_type, stage, description, is_customer_visible, actor) VALUES (?, ?, ?, ?, ?, 1, ?)')
    .run(uid('oev'), order.id, 'Stage Update', def.stage, notes || `Moved to ${def.stage} (${def.pct}%)`, actor);
  res.json({ ok: true, stage: def.stage, progressPct: def.pct });
});

router.get('/export-csv', (_req, res) => {
  const rows = getEnrichedOrders();
  const header = 'Order No,Customer,Garment,Stage,Progress %,Due Date,Payment Status,Balance LKR,Status';
  const lines = rows.map((r) => [r.order_no, r.customer_name, r.garment_type, r.currentStage, r.progressPct, r.due_date, r.paymentStatus, r.balance, r.status].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="house-of-tailors-order-tracking.csv"');
  res.send([header, ...lines].join('\n'));
});

export default router;
