import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

export const ORDER_STATUSES = [
  'Draft',
  'Pending',
  'Confirmed',
  'In Production',
  'Quality Checking',
  'Ready for Delivery',
  'Delivered',
  'Completed',
  'Cancelled',
];

export const WORKFLOW_STAGES = [
  'Order Created',
  'Order Confirmation',
  'Material Preparation',
  'Fabric Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Ready for Delivery',
  'Delivered',
  'Completed',
];

const STAGE_TO_STATUS = {
  'Order Created': 'Pending',
  'Order Confirmation': 'Confirmed',
  'Material Preparation': 'In Production',
  'Fabric Cutting': 'In Production',
  'Stitching': 'In Production',
  'Finishing': 'In Production',
  'Quality Inspection': 'Quality Checking',
  'Ready for Delivery': 'Ready for Delivery',
  'Delivered': 'Delivered',
  'Completed': 'Completed',
};

const ALLOWED_TRANSITIONS = {
  Draft: ['Draft', 'Pending', 'Confirmed', 'Cancelled'],
  Pending: ['Draft', 'Pending', 'Confirmed', 'In Production', 'Cancelled'],
  Confirmed: ['Confirmed', 'In Production', 'Cancelled'],
  'In Production': ['In Production', 'Quality Checking', 'Ready for Delivery', 'Cancelled'],
  'Quality Checking': ['In Production', 'Quality Checking', 'Ready for Delivery', 'Cancelled'],
  'Ready for Delivery': ['Quality Checking', 'Ready for Delivery', 'Delivered', 'Completed', 'Cancelled'],
  Delivered: ['Delivered', 'Completed'],
  Completed: ['Completed'],
  Cancelled: ['Cancelled', 'Pending'],
  Alteration: ['Alteration', 'In Production', 'Quality Checking', 'Ready for Delivery', 'Completed'],
};

function recordStatusHistory(orderId, fromStatus, toStatus, note, changedBy) {
  db.prepare(`
    INSERT INTO order_status_history (id, order_id, from_status, to_status, note, changed_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(uid('osh'), orderId, fromStatus || null, toStatus, note || '', changedBy || 'System');
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysStr(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// Seed extra demo orders if table only has 4 so Dashboard, Due/Overdue, Draft, Archived look rich
function ensureExtendedOrderSeeds() {
  try {
    const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
    if (cnt >= 8) return;

    const today = getTodayStr();
    const yesterday = addDaysStr(-2);
    const tomorrow = addDaysStr(1);
    const in3Days = addDaysStr(3);
    const lastMonth = addDaysStr(-35);

    const ins = db.prepare(`
      INSERT OR IGNORE INTO orders (
        id, order_no, customer_id, assigned_tailor_id, garment_category, garment_type,
        fabric, color, quantity, order_date, due_date, priority, status,
        total_amount, advance_paid, notes, order_type, branch, order_source, workflow_stage,
        delay_reason, is_archived, archived_at, archived_by, archive_reason, original_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    ins.run(
      'ord_5', 'HOT-2026-1049', 'cus_1', null, 'For Him', 'Linen Shirt',
      'Belgian Linen', 'Sandstone', 2, today, tomorrow, 'High', 'Pending',
      23000, 10000, 'Awaiting tailor assignment', 'Custom Tailoring', 'Colombo 07 - Flagship', 'Walk-in', 'Order Created',
      null, 0, null, null, null, null
    );
    ins.run(
      'ord_6', 'HOT-2026-1050', 'cus_2', 'emp_3', 'For Her', 'Pleated Midi Skirt',
      'Crepe Georgette', 'Black', 1, addDaysStr(-6), yesterday, 'Urgent', 'Quality Checking',
      13500, 7000, 'Final waist inspection pending', 'Custom Tailoring', 'Colombo 03 - Liberty', 'WhatsApp', 'Quality Inspection',
      'Awaiting imported concealed zipper', 0, null, null, null, null
    );
    ins.run(
      'ord_7', 'HOT-2026-1051', 'cus_3', 'emp_2', 'For Him', 'Casual Shirt',
      'Egyptian Cotton', 'Sky Blue', 1, today, in3Days, 'Normal', 'Confirmed',
      12000, 6000, 'Mother of pearl buttons', 'Custom Tailoring', 'Colombo 07 - Flagship', 'Phone', 'Order Confirmation',
      null, 0, null, null, null, null
    );
    ins.run(
      'ord_8', 'HOT-2026-1052', 'cus_4', null, 'For Her', 'Blouse (Custom)',
      'Raw Silk', 'Champagne Gold', 1, today, addDaysStr(7), 'Low', 'Draft',
      10500, 0, 'Customer reviewing sleeve style', 'Custom Tailoring', 'Colombo 07 - Flagship', 'Walk-in', 'Order Created',
      null, 0, null, null, null, null
    );
    ins.run(
      'ord_9', 'HOT-2026-0991', 'cus_1', 'emp_2', 'For Him', 'Formal Suit (2-Piece)',
      'Super 120s Wool', 'Charcoal', 1, lastMonth, addDaysStr(-20), 'Normal', 'Completed',
      42000, 42000, 'Completed and archived per retention policy', 'Custom Tailoring', 'Colombo 07 - Flagship', 'Walk-in', 'Completed',
      null, 1, addDaysStr(-5) + ' 14:20:00', 'Sinethyaa K.', 'Completed > 30 days retention', 'Completed'
    );
    ins.run(
      'ord_10', 'HOT-2026-1044', 'cus_3', null, 'For Him', 'Bespoke Selvedge Denim',
      'Japanese Selvedge', 'Indigo', 1, addDaysStr(-10), addDaysStr(-3), 'Normal', 'Cancelled',
      16500, 0, 'Customer cancelled before cutting', 'Custom Tailoring', 'Colombo 03 - Liberty', 'Online', 'Order Created',
      null, 0, null, null, null, null
    );

    // Ensure history entries exist
    const hCnt = db.prepare('SELECT COUNT(*) AS cnt FROM order_status_history').get().cnt;
    if (hCnt === 0) {
      recordStatusHistory('ord_1', 'Pending', 'Confirmed', 'Order confirmed with advance payment', 'Sinethyaa K.');
      recordStatusHistory('ord_1', 'Confirmed', 'In Production', 'Assigned to Kamal Perera', 'Sinethyaa K.');
      recordStatusHistory('ord_2', 'In Production', 'Ready for Delivery', 'Passed final steam and QC', 'Nadeesha Kumari');
      recordStatusHistory('ord_4', 'Ready for Delivery', 'Completed', 'Collected by customer', 'Dilani Fernando');
      recordStatusHistory('ord_6', 'In Production', 'Quality Checking', 'Moved to inspection', 'Nadeesha Kumari');
      recordStatusHistory('ord_10', 'Pending', 'Cancelled', 'Cancelled by customer request', 'Sinethyaa K.');
    }

    // Ensure every active order has a production task if missing
    const orders = db.prepare('SELECT id, assigned_tailor_id, due_date, workflow_stage, status FROM orders').all();
    for (const o of orders) {
      const hasTask = db.prepare('SELECT id FROM production_tasks WHERE order_id = ?').get(o.id);
      if (!hasTask && o.status !== 'Draft' && o.status !== 'Cancelled') {
        const idx = Math.max(0, WORKFLOW_STAGES.indexOf(o.workflow_stage || 'Order Confirmation'));
        const pct = Math.min(100, Math.round(((idx + 1) / 7) * 100));
        const prodStage = ['Order Confirmation', 'Material Preparation', 'Fabric Cutting', 'Stitching', 'Finishing', 'Quality Inspection', 'Ready for Delivery'].includes(o.workflow_stage)
          ? o.workflow_stage
          : o.status === 'Completed' || o.status === 'Delivered' ? 'Ready for Delivery' : 'Order Confirmation';
        db.prepare(`
          INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, progress_pct, expected_date, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, '')
        `).run(uid('prd'), `PRD-${Math.floor(1000 + Math.random() * 9000)}`, o.id, o.assigned_tailor_id, prodStage, pct, o.due_date);
      }
    }
  } catch (err) {
    console.warn('Extended order seed skipped:', err.message);
  }
}

ensureExtendedOrderSeeds();

// ---------------- SCREEN 01: ORDER DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const today = getTodayStr();
  const activeOrders = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE COALESCE(o.is_archived, 0) = 0
    ORDER BY o.created_at DESC
  `).all();

  const count = (fn) => activeOrders.filter(fn).length;
  const isOverdue = (o) =>
    o.due_date < today && !['Delivered', 'Completed', 'Cancelled'].includes(o.status);

  const summary = {
    totalOrders: activeOrders.length,
    newOrders: count((o) => o.order_date === today),
    draftOrders: count((o) => o.status === 'Draft'),
    pendingOrders: count((o) => o.status === 'Pending'),
    confirmedOrders: count((o) => o.status === 'Confirmed'),
    inProduction: count((o) => o.status === 'In Production'),
    qualityChecking: count((o) => o.status === 'Quality Checking'),
    readyForDelivery: count((o) => o.status === 'Ready for Delivery'),
    deliveredOrders: count((o) => o.status === 'Delivered'),
    completedOrders: count((o) => o.status === 'Completed'),
    cancelledOrders: count((o) => o.status === 'Cancelled'),
    overdueOrders: count(isOverdue),
  };

  const statusColors = {
    Draft: '#94A3B8',
    Pending: '#3B82F6',
    Confirmed: '#8B5CF6',
    'In Production': '#C49A3A',
    'Quality Checking': '#D97706',
    'Ready for Delivery': '#16A34A',
    Delivered: '#0D9488',
    Completed: '#059669',
    Cancelled: '#DC2626',
  };

  const statusDistribution = ORDER_STATUSES.map((st) => ({
    label: st,
    count: count((o) => o.status === st),
    color: statusColors[st] || '#999',
  })).filter((s) => s.count > 0);

  // By Garment Category
  const catMap = {};
  for (const o of activeOrders) {
    const k = o.garment_category || 'For Him';
    catMap[k] = (catMap[k] || 0) + 1;
  }
  const byCategory = Object.entries(catMap).map(([category, cnt]) => ({ category, count: cnt }));

  // By Assigned Tailor
  const tailorMap = {};
  for (const o of activeOrders) {
    const k = o.tailor_name || 'Unassigned';
    tailorMap[k] = (tailorMap[k] || 0) + 1;
  }
  const byTailor = Object.entries(tailorMap).map(([tailor, cnt]) => ({ tailor, count: cnt }));

  const onTime = activeOrders.filter((o) => !isOverdue(o) && o.status !== 'Cancelled').length;
  const delayed = activeOrders.filter(isOverdue).length;

  const monthlyVolume = [
    { month: 'Jul', orders: 42 },
    { month: 'Aug', orders: 58 },
    { month: 'Sep', orders: 74 },
    { month: 'Oct', orders: 86 },
    { month: 'Nov', orders: 102 },
    { month: 'Dec', orders: 118 + activeOrders.length },
  ];

  const dailyTrend = [
    { day: 'Mon', orders: 8 },
    { day: 'Tue', orders: 12 },
    { day: 'Wed', orders: 10 },
    { day: 'Thu', orders: 15 },
    { day: 'Fri', orders: 19 },
    { day: 'Sat', orders: 22 },
    { day: 'Sun', orders: 6 },
  ];

  const recentActivities = db.prepare(`
    SELECT h.*, o.order_no
    FROM order_status_history h
    JOIN orders o ON o.id = h.order_id
    ORDER BY h.created_at DESC
    LIMIT 8
  `).all();

  res.json({
    summary,
    statusDistribution,
    byCategory,
    byTailor,
    onTimeVsDelayed: { onTime, delayed },
    monthlyVolume,
    dailyTrend,
    recentOrders: activeOrders.slice(0, 5),
    upcomingDeadlines: activeOrders
      .filter((o) => o.due_date >= today && !['Delivered', 'Completed', 'Cancelled'].includes(o.status))
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 5),
    overdueOrders: activeOrders.filter(isOverdue),
    awaitingTailor: activeOrders.filter((o) => !o.assigned_tailor_id && !['Completed', 'Cancelled', 'Delivered'].includes(o.status)),
    awaitingQC: activeOrders.filter((o) => o.status === 'Quality Checking'),
    recentActivities,
  });
});

// ---------------- SCREEN 06: DUE & OVERDUE ORDERS ----------------
router.get('/due', (_req, res) => {
  const today = getTodayStr();
  const tomorrow = addDaysStr(1);
  const weekEnd = addDaysStr(7);

  const orders = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE COALESCE(o.is_archived, 0) = 0
      AND o.status NOT IN ('Delivered', 'Completed', 'Cancelled')
    ORDER BY o.due_date ASC
  `).all();

  const daysBetween = (d1, d2) =>
    Math.round((new Date(d2) - new Date(d1)) / (1000 * 60 * 60 * 24));

  const enriched = orders.map((o) => ({
    ...o,
    delay_days: o.due_date < today ? daysBetween(o.due_date, today) : 0,
  }));

  res.json({
    today,
    overdue: enriched.filter((o) => o.due_date < today),
    dueToday: enriched.filter((o) => o.due_date === today),
    dueTomorrow: enriched.filter((o) => o.due_date === tomorrow),
    dueThisWeek: enriched.filter((o) => o.due_date > tomorrow && o.due_date <= weekEnd),
    upcoming: enriched.filter((o) => o.due_date > weekEnd),
  });
});

// ---------------- SCREEN 07: ORDER HISTORY ----------------
router.get('/history', (_req, res) => {
  const orders = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE COALESCE(o.is_archived, 0) = 0
      AND o.status IN ('Completed', 'Delivered', 'Cancelled')
    ORDER BY o.created_at DESC
  `).all();

  const statusHistory = db.prepare(`
    SELECT h.*, o.order_no, c.full_name AS customer_name
    FROM order_status_history h
    JOIN orders o ON o.id = h.order_id
    JOIN customers c ON c.id = o.customer_id
    ORDER BY h.created_at DESC
    LIMIT 100
  `).all();

  res.json({ orders, statusHistory });
});

// ---------------- SCREEN 08: ARCHIVED ORDERS ----------------
router.get('/archived', (_req, res) => {
  const orders = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE COALESCE(o.is_archived, 0) = 1
    ORDER BY o.archived_at DESC
  `).all();
  res.json({ orders });
});

// ---------------- SCREEN 02: ALL ORDERS (WITH ADVANCED FILTERS) ----------------
router.get('/', (req, res) => {
  const {
    search = '',
    status = '',
    priority = '',
    category = '',
    garmentType = '',
    tailorId = '',
    orderDateFrom = '',
    orderDateTo = '',
    dueDateFrom = '',
    dueDateTo = '',
    paymentStatus = '',
    branch = '',
    includeArchived = 'false',
  } = req.query;

  const where = [];
  const params = [];

  if (includeArchived !== 'true') {
    where.push('COALESCE(o.is_archived, 0) = 0');
  }
  if (search) {
    where.push('(LOWER(o.order_no) LIKE ? OR LOWER(c.full_name) LIKE ? OR LOWER(c.phone) LIKE ? OR LOWER(o.garment_type) LIKE ?)');
    const q = `%${search.toLowerCase()}%`;
    params.push(q, q, q, q);
  }
  if (status) { where.push('o.status = ?'); params.push(status); }
  if (priority) { where.push('o.priority = ?'); params.push(priority); }
  if (category) { where.push('o.garment_category = ?'); params.push(category); }
  if (garmentType) { where.push('LOWER(o.garment_type) LIKE ?'); params.push(`%${garmentType.toLowerCase()}%`); }
  if (tailorId) { where.push('o.assigned_tailor_id = ?'); params.push(tailorId); }
  if (orderDateFrom) { where.push('o.order_date >= ?'); params.push(orderDateFrom); }
  if (orderDateTo) { where.push('o.order_date <= ?'); params.push(orderDateTo); }
  if (dueDateFrom) { where.push('o.due_date >= ?'); params.push(dueDateFrom); }
  if (dueDateTo) { where.push('o.due_date <= ?'); params.push(dueDateTo); }
  if (branch) { where.push('o.branch = ?'); params.push(branch); }

  const sql = `
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY o.created_at DESC
  `;

  let orders = db.prepare(sql).all(...params).map((o) => {
    const balance = Math.max(0, Number(o.total_amount || 0) - Number(o.advance_paid || 0));
    const payStatus =
      Number(o.total_amount || 0) > 0 && balance === 0
        ? 'Paid'
        : Number(o.advance_paid || 0) > 0
        ? 'Partial'
        : 'Unpaid';
    return { ...o, balance, payment_status: payStatus };
  });

  if (paymentStatus) {
    orders = orders.filter((o) => o.payment_status === paymentStatus);
  }

  res.json({ orders });
});

// ---------------- BULK STATUS UPDATE ----------------
router.patch('/bulk-status', (req, res) => {
  const { orderIds = [], status, note = 'Bulk status update' } = req.body || {};
  if (!Array.isArray(orderIds) || orderIds.length === 0 || !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Valid orderIds array and status are required.' });
  }
  const update = db.prepare('UPDATE orders SET status = ? WHERE id = ?');
  const get = db.prepare('SELECT id, status FROM orders WHERE id = ?');
  let updated = 0;
  for (const id of orderIds) {
    const ex = get.get(id);
    if (!ex) continue;
    update.run(status, id);
    recordStatusHistory(id, ex.status, status, note, req.user.username);
    updated++;
  }
  logAudit(req.user.username, 'Bulk Status Update', 'Orders', `${updated} orders -> ${status}`);
  res.json({ updated });
});

// ---------------- SCREEN 04: ORDER DETAILS ----------------
router.get('/:id', (req, res) => {
  const order = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           c.address AS customer_address, c.gender AS customer_gender, c.customer_code,
           e.full_name AS tailor_name, e.role AS tailor_role, e.phone AS tailor_phone
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE o.id = ?
  `).get(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
  const payments = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at DESC').all(req.params.id);
  const production = db.prepare('SELECT * FROM production_tasks WHERE order_id = ?').get(req.params.id);
  const alterations = db.prepare('SELECT * FROM alterations WHERE order_id = ? ORDER BY created_at DESC').all(req.params.id);
  const deliveries = db.prepare('SELECT * FROM deliveries WHERE order_id = ? ORDER BY scheduled_date DESC').all(req.params.id);
  const measurements = db.prepare('SELECT * FROM measurements WHERE customer_id = ? ORDER BY updated_at DESC').all(order.customer_id);
  const designs = order.design_id ? db.prepare('SELECT * FROM designs WHERE id = ?').all(order.design_id) : [];
  const materials = db.prepare('SELECT * FROM materials ORDER BY name ASC LIMIT 8').all();
  const statusHistory = db.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC').all(req.params.id);

  res.json({
    order,
    items,
    payments,
    production,
    alterations,
    deliveries,
    measurements,
    designs,
    materials,
    statusHistory,
  });
});

// ---------------- SCREEN 03: CREATE NEW ORDER ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.dueDate) {
    return res.status(400).json({ message: 'Customer and expected delivery date are required.' });
  }

  const items = Array.isArray(b.items) && b.items.length > 0
    ? b.items
    : [{
        garmentCategory: b.garmentCategory || 'For Him',
        garmentType: b.garmentType || 'Formal Suit (2-Piece)',
        designId: b.designId || null,
        style: b.style || '',
        fabric: b.fabric || '',
        color: b.color || '',
        quantity: Number(b.quantity || 1),
        unitPrice: Number(b.totalAmount || 0),
        notes: b.notes || '',
      }];

  const subtotal = items.reduce((s, it) => s + Number(it.quantity || 1) * Number(it.unitPrice || 0), 0);
  const serviceCharges = Number(b.serviceCharges || 0);
  const materialCharges = Number(b.materialCharges || 0);
  const discount = Number(b.discount || 0);
  const tax = Number(b.tax || 0);
  const computedTotal = subtotal + serviceCharges + materialCharges - discount + tax;
  const totalAmount = Number(b.totalAmount ?? computedTotal) || computedTotal;
  const advancePaid = Number(b.advancePaid || 0);
  const primaryItem = items[0];

  const id = uid('ord');
  const orderNo = `HOT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const status = ORDER_STATUSES.includes(b.status) ? b.status : 'Confirmed';
  const workflowStage = status === 'Draft' || status === 'Pending' ? 'Order Created' : 'Order Confirmation';

  db.prepare(`
    INSERT INTO orders (
      id, order_no, customer_id, assigned_tailor_id, design_id, measurement_id,
      garment_category, garment_type, fabric, color, quantity,
      order_date, due_date, priority, status, total_amount, advance_paid, notes,
      order_type, branch, order_source, discount, tax, service_charges, material_charges,
      payment_method, payment_reference, attachments_json, production_instructions, workflow_stage
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, orderNo, b.customerId, b.assignedTailorId || null, primaryItem.designId || null, b.measurementId || null,
    primaryItem.garmentCategory || 'For Him', primaryItem.garmentType || 'Custom Garment',
    primaryItem.fabric || '', primaryItem.color || '',
    items.reduce((s, it) => s + Number(it.quantity || 1), 0),
    b.orderDate || getTodayStr(), b.dueDate, b.priority || 'Normal', status,
    totalAmount, advancePaid, b.notes || '',
    b.orderType || 'Custom Tailoring', b.branch || 'Colombo 07 - Flagship', b.orderSource || 'Walk-in',
    discount, tax, serviceCharges, materialCharges,
    b.paymentMethod || 'Cash', b.paymentReference || '', JSON.stringify(b.attachments || []),
    b.productionInstructions || '', workflowStage
  );

  const insItem = db.prepare(`
    INSERT INTO order_items (id, order_id, design_id, measurement_id, garment_category, garment_name, style, fabric, color, quantity, unit_price, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const it of items) {
    insItem.run(
      uid('itm'), id, it.designId || null, b.measurementId || null,
      it.garmentCategory || 'For Him', it.garmentType || 'Garment', it.style || '',
      it.fabric || '', it.color || '', Number(it.quantity || 1), Number(it.unitPrice || 0), it.notes || ''
    );
  }

  recordStatusHistory(id, null, status, status === 'Draft' ? 'Saved as draft' : 'Order created', req.user.username);

  if (status !== 'Draft') {
    db.prepare(`
      INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, progress_pct, expected_date, notes)
      VALUES (?, ?, ?, ?, 'Order Confirmation', 15, ?, ?)
    `).run(uid('prd'), `PRD-${Math.floor(1000 + Math.random() * 9000)}`, id, b.assignedTailorId || null, b.dueDate, b.productionInstructions || '');

    const invId = uid('inv');
    const invStatus = advancePaid >= totalAmount && totalAmount > 0 ? 'Paid' : advancePaid > 0 ? 'Partial' : 'Unpaid';
    db.prepare(`
      INSERT INTO invoices (id, invoice_no, order_id, customer_id, items_json, subtotal, discount, tax, grand_total, paid_amount, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invId, `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`, id, b.customerId,
      JSON.stringify(items.map((it) => ({ name: it.garmentType, qty: Number(it.quantity || 1), price: Number(it.unitPrice || 0) }))),
      subtotal, discount, tax, totalAmount, advancePaid, invStatus
    );

    if (advancePaid > 0) {
      db.prepare(`
        INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes)
        VALUES (?, ?, ?, ?, ?, ?, 'Advance', ?, ?)
      `).run(uid('pay'), `RCP-${Math.floor(1000 + Math.random() * 9000)}`, id, invId, b.customerId, advancePaid, b.paymentMethod || 'Cash', b.paymentReference || 'Order advance payment');
    }
  }

  logAudit(req.user.username, 'Created Order', 'Orders', `${orderNo} (${status})`);
  res.status(201).json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(id) });
});

// ---------------- UPDATE ORDER ----------------
router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });

  const nextStatus = b.status ?? ex.status;
  db.prepare(`
    UPDATE orders SET
      assigned_tailor_id=?, garment_category=?, garment_type=?, fabric=?, color=?,
      quantity=?, due_date=?, priority=?, status=?, total_amount=?, notes=?,
      order_type=?, branch=?, order_source=?, discount=?, tax=?,
      service_charges=?, material_charges=?, production_instructions=?, delay_reason=?
    WHERE id=?
  `).run(
    b.assignedTailorId ?? ex.assigned_tailor_id,
    b.garmentCategory ?? ex.garment_category,
    b.garmentType ?? ex.garment_type,
    b.fabric ?? ex.fabric,
    b.color ?? ex.color,
    Number(b.quantity ?? ex.quantity),
    b.dueDate ?? ex.due_date,
    b.priority ?? ex.priority,
    nextStatus,
    Number(b.totalAmount ?? ex.total_amount),
    b.notes ?? ex.notes,
    b.orderType ?? ex.order_type,
    b.branch ?? ex.branch,
    b.orderSource ?? ex.order_source,
    Number(b.discount ?? ex.discount),
    Number(b.tax ?? ex.tax),
    Number(b.serviceCharges ?? ex.service_charges),
    Number(b.materialCharges ?? ex.material_charges),
    b.productionInstructions ?? ex.production_instructions,
    b.delayReason ?? ex.delay_reason,
    req.params.id
  );

  if (nextStatus !== ex.status) {
    recordStatusHistory(req.params.id, ex.status, nextStatus, b.statusNote || 'Updated order details', req.user.username);
  }
  logAudit(req.user.username, 'Updated Order', 'Orders', ex.order_no);
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) });
});

// ---------------- STATUS TRANSITION (VALIDATED) ----------------
router.patch('/:id/status', (req, res) => {
  const { status, note = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });
  const allowed = ALLOWED_TRANSITIONS[ex.status] || ORDER_STATUSES;
  if (!allowed.includes(status)) {
    return res.status(400).json({ message: `Invalid workflow transition from ${ex.status} to ${status}.` });
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, ex.id);
  recordStatusHistory(ex.id, ex.status, status, note || `Status changed to ${status}`, req.user.username);
  logAudit(req.user.username, 'Status Changed', 'Orders', `${ex.order_no}: ${ex.status} -> ${status}`);
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(ex.id) });
});

// ---------------- 10-STAGE WORKFLOW UPDATE ----------------
router.patch('/:id/workflow', (req, res) => {
  const { stage, tailorId, note = '' } = req.body || {};
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });
  if (!WORKFLOW_STAGES.includes(stage)) {
    return res.status(400).json({ message: 'Invalid workflow stage.' });
  }
  const nextStatus = STAGE_TO_STATUS[stage] || ex.status;
  db.prepare('UPDATE orders SET workflow_stage = ?, status = ?, assigned_tailor_id = COALESCE(?, assigned_tailor_id) WHERE id = ?')
    .run(stage, nextStatus, tailorId || null, ex.id);

  const stageIdx = WORKFLOW_STAGES.indexOf(stage);
  const pct = Math.round(((stageIdx + 1) / WORKFLOW_STAGES.length) * 100);
  const prod = db.prepare('SELECT id FROM production_tasks WHERE order_id = ?').get(ex.id);
  if (prod) {
    const mappedProdStage = ['Order Confirmation', 'Material Preparation', 'Fabric Cutting', 'Stitching', 'Finishing', 'Quality Inspection', 'Ready for Delivery'].includes(stage)
      ? stage
      : stage === 'Order Created' ? 'Order Confirmation' : 'Ready for Delivery';
    db.prepare("UPDATE production_tasks SET stage = ?, progress_pct = ?, notes = ?, tailor_id = COALESCE(?, tailor_id), updated_at = datetime('now') WHERE id = ?")
      .run(mappedProdStage, pct, note, tailorId || null, prod.id);
  }

  recordStatusHistory(ex.id, ex.status, nextStatus, `Stage: ${stage}${note ? ` — ${note}` : ''}`, req.user.username);
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(ex.id) });
});

// ---------------- ARCHIVE & RESTORE ----------------
router.patch('/:id/archive', (req, res) => {
  const { reason = 'Archived per retention policy' } = req.body || {};
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });
  db.prepare(`
    UPDATE orders SET is_archived = 1, archived_at = datetime('now'), archived_by = ?, archive_reason = ?, original_status = ?
    WHERE id = ?
  `).run(req.user.username, reason, ex.status, ex.id);
  logAudit(req.user.username, 'Archived Order', 'Orders', `${ex.order_no}: ${reason}`);
  res.json({ ok: true });
});

router.patch('/:id/restore', (req, res) => {
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });
  db.prepare(`
    UPDATE orders SET is_archived = 0, status = COALESCE(original_status, status), archived_at = NULL, archived_by = NULL, archive_reason = NULL
    WHERE id = ?
  `).run(ex.id);
  logAudit(req.user.username, 'Restored Order', 'Orders', ex.order_no);
  res.json({ ok: true });
});

export default router;
