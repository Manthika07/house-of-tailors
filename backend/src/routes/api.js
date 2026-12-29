import crypto from 'node:crypto';
import express from 'express';
import db, { hashPassword, logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

// ---------------- CUSTOMERS ----------------
router.get('/customers', (_req, res) => {
  const customers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all();
  res.json({ customers });
});

router.get('/customers/:id', (req, res) => {
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!customer) return res.status(404).json({ message: 'Customer not found.' });
  const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').all(req.params.id);
  const measurements = db.prepare('SELECT * FROM measurements WHERE customer_id = ? ORDER BY updated_at DESC').all(req.params.id);
  const payments = db.prepare('SELECT * FROM payments WHERE customer_id = ? ORDER BY paid_at DESC').all(req.params.id);
  const alterations = db
    .prepare(`
      SELECT a.*, o.order_no FROM alterations a
      JOIN orders o ON o.id = a.order_id
      WHERE o.customer_id = ?
      ORDER BY a.created_at DESC
    `)
    .all(req.params.id);
  res.json({ customer, orders, measurements, payments, alterations });
});

router.post('/customers', (req, res) => {
  const { fullName, phone, email, address, gender = 'Men', dob, preferences, status = 'Active' } = req.body || {};
  if (!fullName || !phone) return res.status(400).json({ message: 'Full name and phone are required.' });
  const id = uid('cus');
  const code = `CUS-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(`
    INSERT INTO customers (id, customer_code, full_name, phone, email, address, gender, dob, preferences, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, code, fullName, phone, email || null, address || null, gender, dob || null, preferences || null, status);
  logAudit(req.user.username, 'Created Customer', 'Customers', `${code} - ${fullName}`);
  res.status(201).json({ customer: db.prepare('SELECT * FROM customers WHERE id = ?').get(id) });
});

router.put('/customers/:id', (req, res) => {
  const { fullName, phone, email, address, gender, dob, preferences, status } = req.body || {};
  const existing = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Customer not found.' });
  db.prepare(`
    UPDATE customers SET full_name = ?, phone = ?, email = ?, address = ?, gender = ?, dob = ?, preferences = ?, status = ?
    WHERE id = ?
  `).run(
    fullName ?? existing.full_name,
    phone ?? existing.phone,
    email ?? existing.email,
    address ?? existing.address,
    gender ?? existing.gender,
    dob ?? existing.dob,
    preferences ?? existing.preferences,
    status ?? existing.status,
    req.params.id
  );
  logAudit(req.user.username, 'Updated Customer', 'Customers', existing.full_name);
  res.json({ customer: db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id) });
});

router.delete('/customers/:id', (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  logAudit(req.user.username, 'Deleted Customer', 'Customers', req.params.id);
  res.json({ ok: true });
});

// ---------------- MEASUREMENTS ----------------
router.get('/measurements', (req, res) => {
  const { customerId } = req.query;
  const rows = customerId
    ? db.prepare(`
        SELECT m.*, c.full_name AS customer_name FROM measurements m
        JOIN customers c ON c.id = m.customer_id
        WHERE m.customer_id = ? ORDER BY m.updated_at DESC
      `).all(customerId)
    : db.prepare(`
        SELECT m.*, c.full_name AS customer_name FROM measurements m
        JOIN customers c ON c.id = m.customer_id
        ORDER BY m.updated_at DESC
      `).all();
  res.json({ measurements: rows });
});

router.post('/measurements', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.profileName || !b.garmentType) {
    return res.status(400).json({ message: 'Customer, profile name, and garment type are required.' });
  }
  const id = uid('mea');
  db.prepare(`
    INSERT INTO measurements (id, customer_id, profile_name, gender, garment_type, unit, chest, waist, hip, shoulder, sleeve_length, neck, inseam, outseam, garment_length, recorded_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, b.customerId, b.profileName, b.gender || 'Men', b.garmentType, b.unit || 'inches',
    b.chest || null, b.waist || null, b.hip || null, b.shoulder || null,
    b.sleeveLength || null, b.neck || null, b.inseam || null, b.outseam || null,
    b.garmentLength || null, req.user.username, b.notes || null
  );
  logAudit(req.user.username, 'Added Measurement', 'Measurements', b.profileName);
  res.status(201).json({ measurement: db.prepare('SELECT * FROM measurements WHERE id = ?').get(id) });
});

router.put('/measurements/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Measurement not found.' });
  db.prepare(`
    UPDATE measurements SET profile_name=?, gender=?, garment_type=?, unit=?, chest=?, waist=?, hip=?, shoulder=?, sleeve_length=?, neck=?, inseam=?, outseam=?, garment_length=?, notes=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.profileName ?? ex.profile_name, b.gender ?? ex.gender, b.garmentType ?? ex.garment_type, b.unit ?? ex.unit,
    b.chest ?? ex.chest, b.waist ?? ex.waist, b.hip ?? ex.hip, b.shoulder ?? ex.shoulder,
    b.sleeveLength ?? ex.sleeve_length, b.neck ?? ex.neck, b.inseam ?? ex.inseam, b.outseam ?? ex.outseam,
    b.garmentLength ?? ex.garment_length, b.notes ?? ex.notes, req.params.id
  );
  res.json({ measurement: db.prepare('SELECT * FROM measurements WHERE id = ?').get(req.params.id) });
});

// ---------------- DESIGNS & STYLES ----------------
router.get('/designs', (_req, res) => {
  res.json({ designs: db.prepare('SELECT * FROM designs ORDER BY created_at DESC').all() });
});

router.post('/designs', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category) return res.status(400).json({ message: 'Design name and category are required.' });
  const id = uid('des');
  const code = b.designCode || `DES-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(`
    INSERT INTO designs (id, design_code, name, audience, category, base_price, default_fabric, available_colors, status, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, code, b.name, b.audience || 'For Him', b.category, Number(b.basePrice || 0), b.defaultFabric || '', b.availableColors || '', b.status || 'Active', b.description || '');
  logAudit(req.user.username, 'Added Design', 'Designs', `${code} - ${b.name}`);
  res.status(201).json({ design: db.prepare('SELECT * FROM designs WHERE id = ?').get(id) });
});

router.put('/designs/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Design not found.' });
  db.prepare(`
    UPDATE designs SET name=?, audience=?, category=?, base_price=?, default_fabric=?, available_colors=?, status=?, description=? WHERE id=?
  `).run(b.name ?? ex.name, b.audience ?? ex.audience, b.category ?? ex.category, Number(b.basePrice ?? ex.base_price), b.defaultFabric ?? ex.default_fabric, b.availableColors ?? ex.available_colors, b.status ?? ex.status, b.description ?? ex.description, req.params.id);
  res.json({ design: db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) });
});

// ---------------- MATERIALS & STOCK ----------------
router.get('/materials', (_req, res) => {
  const materials = db.prepare('SELECT * FROM materials ORDER BY name ASC').all();
  const movements = db
    .prepare(`
      SELECT sm.*, m.name AS material_name, m.material_code
      FROM stock_movements sm
      JOIN materials m ON m.id = sm.material_id
      ORDER BY sm.created_at DESC LIMIT 50
    `)
    .all();
  res.json({ materials, movements });
});

router.post('/materials', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category) return res.status(400).json({ message: 'Material name and category are required.' });
  const id = uid('mat');
  const code = b.materialCode || `MAT-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(`
    INSERT INTO materials (id, material_code, name, category, unit, quantity, reorder_level, unit_cost, supplier_name, location)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, code, b.name, b.category, b.unit || 'meters', Number(b.quantity || 0), Number(b.reorderLevel || 10), Number(b.unitCost || 0), b.supplierName || '', b.location || 'Main Store');
  res.status(201).json({ material: db.prepare('SELECT * FROM materials WHERE id = ?').get(id) });
});

router.post('/materials/:id/move', (req, res) => {
  const { movementType, quantity, reason } = req.body || {};
  const mat = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!mat) return res.status(404).json({ message: 'Material not found.' });
  const qty = Number(quantity || 0);
  let nextQty = mat.quantity;
  if (movementType === 'IN') nextQty += qty;
  else if (movementType === 'OUT') nextQty = Math.max(0, nextQty - qty);
  else if (movementType === 'ADJUST') nextQty = qty;
  db.prepare("UPDATE materials SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(nextQty, mat.id);
  db.prepare('INSERT INTO stock_movements (id, material_id, movement_type, quantity, reason, recorded_by) VALUES (?, ?, ?, ?, ?, ?)').run(
    uid('stk'), mat.id, movementType, qty, reason || '', req.user.username
  );
  logAudit(req.user.username, `Stock ${movementType}`, 'Materials', `${mat.name}: ${qty} ${mat.unit}`);
  res.json({ material: db.prepare('SELECT * FROM materials WHERE id = ?').get(mat.id) });
});

// ---------------- ORDERS ----------------
router.get('/orders', (_req, res) => {
  const orders = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
           e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    ORDER BY o.created_at DESC
  `).all();
  res.json({ orders });
});

router.get('/orders/:id', (req, res) => {
  const order = db.prepare(`
    SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email, c.address AS customer_address,
           e.full_name AS tailor_name
    FROM orders o
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = o.assigned_tailor_id
    WHERE o.id = ?
  `).get(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  const payments = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY paid_at DESC').all(req.params.id);
  const production = db.prepare('SELECT * FROM production_tasks WHERE order_id = ?').get(req.params.id);
  res.json({ order, payments, production });
});

router.post('/orders', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.dueDate || !b.garmentType) {
    return res.status(400).json({ message: 'Customer, garment type, and due date are required.' });
  }
  const id = uid('ord');
  const orderNo = `HOT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const total = Number(b.totalAmount || 0);
  const advance = Number(b.advancePaid || 0);
  db.prepare(`
    INSERT INTO orders (id, order_no, customer_id, assigned_tailor_id, design_id, measurement_id, garment_category, garment_type, fabric, color, quantity, order_date, due_date, priority, status, total_amount, advance_paid, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'), ?, ?, ?, ?, ?, ?)
  `).run(
    id, orderNo, b.customerId, b.assignedTailorId || null, b.designId || null, b.measurementId || null,
    b.garmentCategory || 'For Him', b.garmentType, b.fabric || '', b.color || '',
    Number(b.quantity || 1), b.dueDate, b.priority || 'Normal', b.status || 'Confirmed', total, advance, b.notes || ''
  );

  // Create linked Production Task & Invoice automatically
  db.prepare(`
    INSERT INTO production_tasks (id, production_code, order_id, tailor_id, stage, progress_pct, expected_date, notes)
    VALUES (?, ?, ?, ?, 'Order Confirmation', 15, ?, ?)
  `).run(uid('prd'), `PRD-${Math.floor(1000 + Math.random() * 9000)}`, id, b.assignedTailorId || null, b.dueDate, b.notes || '');

  const invId = uid('inv');
  const invStatus = advance >= total && total > 0 ? 'Paid' : advance > 0 ? 'Partial' : 'Unpaid';
  db.prepare(`
    INSERT INTO invoices (id, invoice_no, order_id, customer_id, items_json, subtotal, grand_total, paid_amount, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(invId, `INV-${Math.floor(1000 + Math.random() * 9000)}`, id, b.customerId, JSON.stringify([{ name: b.garmentType, qty: Number(b.quantity || 1), price: total }]), total, total, advance, invStatus);

  if (advance > 0) {
    db.prepare(`
      INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes)
      VALUES (?, ?, ?, ?, ?, ?, 'Advance', 'Cash', 'Order creation advance')
    `).run(uid('pay'), `RCP-${Math.floor(1000 + Math.random() * 9000)}`, id, invId, b.customerId, advance);
  }

  logAudit(req.user.username, 'Created Order', 'Orders', `${orderNo} (${b.garmentType})`);
  res.status(201).json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(id) });
});

router.put('/orders/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Order not found.' });
  db.prepare(`
    UPDATE orders SET assigned_tailor_id=?, garment_category=?, garment_type=?, fabric=?, color=?, quantity=?, due_date=?, priority=?, status=?, total_amount=?, notes=?
    WHERE id=?
  `).run(
    b.assignedTailorId ?? ex.assigned_tailor_id, b.garmentCategory ?? ex.garment_category, b.garmentType ?? ex.garment_type,
    b.fabric ?? ex.fabric, b.color ?? ex.color, Number(b.quantity ?? ex.quantity),
    b.dueDate ?? ex.due_date, b.priority ?? ex.priority, b.status ?? ex.status,
    Number(b.totalAmount ?? ex.total_amount), b.notes ?? ex.notes, req.params.id
  );
  logAudit(req.user.username, 'Updated Order', 'Orders', `${ex.order_no} -> ${b.status ?? ex.status}`);
  res.json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) });
});

// ---------------- PRODUCTION ----------------
router.get('/production', (_req, res) => {
  const tasks = db.prepare(`
    SELECT p.*, o.order_no, o.garment_type, o.due_date, o.priority, c.full_name AS customer_name, e.full_name AS tailor_name
    FROM production_tasks p
    JOIN orders o ON o.id = p.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = p.tailor_id
    ORDER BY p.updated_at DESC
  `).all();
  res.json({ tasks });
});

router.put('/production/:id', (req, res) => {
  const { stage, progressPct, tailorId, notes } = req.body || {};
  const ex = db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Production task not found.' });
  db.prepare("UPDATE production_tasks SET stage=?, progress_pct=?, tailor_id=?, notes=?, updated_at=datetime('now') WHERE id=?").run(
    stage ?? ex.stage, Number(progressPct ?? ex.progress_pct), tailorId ?? ex.tailor_id, notes ?? ex.notes, req.params.id
  );
  if (stage === 'Ready for Delivery') {
    db.prepare("UPDATE orders SET status = 'Ready for Delivery' WHERE id = ?").run(ex.order_id);
  } else if (stage === 'Quality Inspection') {
    db.prepare("UPDATE orders SET status = 'Quality Checking' WHERE id = ?").run(ex.order_id);
  } else if (stage && stage !== 'Order Confirmation') {
    db.prepare("UPDATE orders SET status = 'In Production' WHERE id = ?").run(ex.order_id);
  }
  logAudit(req.user.username, 'Updated Production', 'Production', `${ex.production_code} -> ${stage}`);
  res.json({ task: db.prepare('SELECT * FROM production_tasks WHERE id = ?').get(req.params.id) });
});

// ---------------- ALTERATIONS ----------------
router.get('/alterations', (_req, res) => {
  const alterations = db.prepare(`
    SELECT a.*, o.order_no, c.full_name AS customer_name, e.full_name AS tailor_name
    FROM alterations a
    JOIN orders o ON o.id = a.order_id
    JOIN customers c ON c.id = o.customer_id
    LEFT JOIN employees e ON e.id = a.assigned_tailor_id
    ORDER BY a.created_at DESC
  `).all();
  res.json({ alterations });
});

router.post('/alterations', (req, res) => {
  const b = req.body || {};
  if (!b.orderId || !b.requirements) return res.status(400).json({ message: 'Order and alteration requirements are required.' });
  const id = uid('alt');
  const altNo = `ALT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(`
    INSERT INTO alterations (id, alteration_no, order_id, assigned_tailor_id, garment, requirements, charge, deadline, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `).run(id, altNo, b.orderId, b.assignedTailorId || null, b.garment || 'Garment', b.requirements, Number(b.charge || 0), b.deadline || null);
  logAudit(req.user.username, 'Created Alteration', 'Alterations', altNo);
  res.status(201).json({ alteration: db.prepare('SELECT * FROM alterations WHERE id = ?').get(id) });
});

router.put('/alterations/:id', (req, res) => {
  const { status, assignedTailorId } = req.body || {};
  const ex = db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Alteration not found.' });
  db.prepare('UPDATE alterations SET status = ?, assigned_tailor_id = ? WHERE id = ?').run(status ?? ex.status, assignedTailorId ?? ex.assigned_tailor_id, req.params.id);
  res.json({ alteration: db.prepare('SELECT * FROM alterations WHERE id = ?').get(req.params.id) });
});

// ---------------- DELIVERIES ----------------
router.get('/deliveries', (_req, res) => {
  const deliveries = db.prepare(`
    SELECT d.*, o.order_no, o.garment_type, c.full_name AS customer_name, c.phone AS customer_phone
    FROM deliveries d
    JOIN orders o ON o.id = d.order_id
    JOIN customers c ON c.id = o.customer_id
    ORDER BY d.scheduled_date DESC
  `).all();
  res.json({ deliveries });
});

router.post('/deliveries', (req, res) => {
  const b = req.body || {};
  if (!b.orderId || !b.scheduledDate) return res.status(400).json({ message: 'Order and scheduled date are required.' });
  const id = uid('del');
  const delNo = `DEL-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(`
    INSERT INTO deliveries (id, delivery_no, order_id, delivery_type, address, delivery_person, scheduled_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Scheduled')
  `).run(id, delNo, b.orderId, b.deliveryType || 'Customer Pickup', b.address || '', b.deliveryPerson || 'Front Desk', b.scheduledDate);
  res.status(201).json({ delivery: db.prepare('SELECT * FROM deliveries WHERE id = ?').get(id) });
});

router.put('/deliveries/:id', (req, res) => {
  const { status, deliveryPerson } = req.body || {};
  const ex = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Delivery not found.' });
  const confirmedAt = status === 'Delivered' ? new Date().toISOString() : ex.confirmed_at;
  db.prepare('UPDATE deliveries SET status = ?, delivery_person = ?, confirmed_at = ? WHERE id = ?').run(
    status ?? ex.status, deliveryPerson ?? ex.delivery_person, confirmedAt, req.params.id
  );
  if (status === 'Delivered') {
    db.prepare("UPDATE orders SET status = 'Delivered' WHERE id = ?").run(ex.order_id);
  }
  res.json({ delivery: db.prepare('SELECT * FROM deliveries WHERE id = ?').get(req.params.id) });
});

// ---------------- POS, INVOICES & PAYMENTS ----------------
router.get('/invoices', (_req, res) => {
  const invoices = db.prepare(`
    SELECT i.*, c.full_name AS customer_name, c.phone AS customer_phone, o.order_no
    FROM invoices i
    JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    ORDER BY i.issued_at DESC
  `).all();
  res.json({ invoices });
});

router.post('/invoices', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !Array.isArray(b.items) || b.items.length === 0) {
    return res.status(400).json({ message: 'Customer and at least one line item are required.' });
  }
  const subtotal = b.items.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0);
  const discount = Number(b.discount || 0);
  const tax = Number(b.tax || 0);
  const grandTotal = Math.max(0, subtotal - discount + tax);
  const paidAmount = Number(b.paidAmount || 0);
  const status = paidAmount >= grandTotal && grandTotal > 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid';
  const id = uid('inv');
  const invNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(`
    INSERT INTO invoices (id, invoice_no, order_id, customer_id, items_json, subtotal, discount, tax, grand_total, paid_amount, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, invNo, b.orderId || null, b.customerId, JSON.stringify(b.items), subtotal, discount, tax, grandTotal, paidAmount, status);

  if (paidAmount > 0) {
    db.prepare(`
      INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid('pay'), `RCP-${Math.floor(1000 + Math.random() * 9000)}`, b.orderId || null, id, b.customerId, paidAmount, paidAmount >= grandTotal ? 'Final' : 'Advance', b.method || 'Cash');
  }
  logAudit(req.user.username, 'Created Invoice', 'POS & Billing', `${invNo} (LKR ${grandTotal})`);
  res.status(201).json({ invoice: db.prepare('SELECT * FROM invoices WHERE id = ?').get(id) });
});

router.get('/payments', (_req, res) => {
  const payments = db.prepare(`
    SELECT p.*, c.full_name AS customer_name, o.order_no, i.invoice_no
    FROM payments p
    LEFT JOIN customers c ON c.id = p.customer_id
    LEFT JOIN orders o ON o.id = p.order_id
    LEFT JOIN invoices i ON i.id = p.invoice_id
    ORDER BY p.paid_at DESC
  `).all();
  res.json({ payments });
});

router.post('/payments', (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount || 0);
  if (!amount) return res.status(400).json({ message: 'Valid payment amount is required.' });
  const id = uid('pay');
  const receiptNo = `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(`
    INSERT INTO payments (id, receipt_no, order_id, invoice_id, customer_id, amount, payment_type, method, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, receiptNo, b.orderId || null, b.invoiceId || null, b.customerId || null, amount, b.paymentType || 'Partial', b.method || 'Cash', b.notes || '');

  if (b.orderId && b.paymentType !== 'Refund') {
    db.prepare('UPDATE orders SET advance_paid = advance_paid + ? WHERE id = ?').run(amount, b.orderId);
  }
  if (b.invoiceId) {
    const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(b.invoiceId);
    if (inv) {
      const nextPaid = b.paymentType === 'Refund' ? Math.max(0, inv.paid_amount - amount) : inv.paid_amount + amount;
      const nextStatus = b.paymentType === 'Refund' ? 'Refunded' : nextPaid >= inv.grand_total ? 'Paid' : 'Partial';
      db.prepare('UPDATE invoices SET paid_amount = ?, status = ? WHERE id = ?').run(nextPaid, nextStatus, inv.id);
    }
  }
  logAudit(req.user.username, 'Recorded Payment', 'Payments', `${receiptNo} - LKR ${amount}`);
  res.status(201).json({ payment: db.prepare('SELECT * FROM payments WHERE id = ?').get(id) });
});

// ---------------- SUPPLIERS, EMPLOYEES, EXPENSES, APPOINTMENTS ----------------
router.get('/suppliers', (_req, res) => {
  res.json({ suppliers: db.prepare('SELECT * FROM suppliers ORDER BY name ASC').all() });
});

router.post('/suppliers', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.phone) return res.status(400).json({ message: 'Supplier name and phone are required.' });
  const id = uid('sup');
  db.prepare(`
    INSERT INTO suppliers (id, supplier_code, name, contact_person, phone, email, address, category, balance_due)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, `SUP-${Math.floor(100 + Math.random() * 900)}`, b.name, b.contactPerson || '', b.phone, b.email || '', b.address || '', b.category || 'Fabrics', Number(b.balanceDue || 0));
  res.status(201).json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id) });
});

router.get('/employees', (_req, res) => {
  res.json({ employees: db.prepare('SELECT * FROM employees ORDER BY emp_code ASC').all() });
});

router.post('/employees', (req, res) => {
  const b = req.body || {};
  if (!b.fullName || !b.role || !b.phone) return res.status(400).json({ message: 'Name, role, and phone are required.' });
  const id = uid('emp');
  db.prepare(`
    INSERT INTO employees (id, emp_code, full_name, role, phone, email, branch, salary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, `EMP-${Math.floor(100 + Math.random() * 900)}`, b.fullName, b.role, b.phone, b.email || '', b.branch || 'Colombo 07 - Flagship', Number(b.salary || 0));
  res.status(201).json({ employee: db.prepare('SELECT * FROM employees WHERE id = ?').get(id) });
});

router.get('/expenses', (_req, res) => {
  res.json({ expenses: db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC').all() });
});

router.post('/expenses', (req, res) => {
  const b = req.body || {};
  if (!b.category || !b.description || !b.amount) return res.status(400).json({ message: 'Category, description, and amount are required.' });
  const id = uid('exp');
  db.prepare(`
    INSERT INTO expenses (id, expense_date, category, description, amount, payment_method, receipt_ref)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, b.expenseDate || new Date().toISOString().slice(0, 10), b.category, b.description, Number(b.amount), b.paymentMethod || 'Cash', b.receiptRef || '');
  res.status(201).json({ expense: db.prepare('SELECT * FROM expenses WHERE id = ?').get(id) });
});

router.get('/appointments', (_req, res) => {
  const appointments = db.prepare(`
    SELECT a.*, c.full_name AS customer_name, c.phone AS customer_phone
    FROM appointments a
    JOIN customers c ON c.id = a.customer_id
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
  `).all();
  res.json({ appointments });
});

router.post('/appointments', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.appointmentType || !b.appointmentDate || !b.appointmentTime) {
    return res.status(400).json({ message: 'Customer, type, date, and time are required.' });
  }
  const id = uid('app');
  db.prepare(`
    INSERT INTO appointments (id, customer_id, appointment_type, appointment_date, appointment_time, assigned_staff, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, b.customerId, b.appointmentType, b.appointmentDate, b.appointmentTime, b.assignedStaff || 'Kamal Perera', b.notes || '');
  res.status(201).json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) });
});

router.put('/appointments/:id', (req, res) => {
  const { status, appointmentDate, appointmentTime } = req.body || {};
  const ex = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Appointment not found.' });
  db.prepare('UPDATE appointments SET status = ?, appointment_date = ?, appointment_time = ? WHERE id = ?').run(
    status ?? ex.status, appointmentDate ?? ex.appointment_date, appointmentTime ?? ex.appointment_time, req.params.id
  );
  res.json({ appointment: db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id) });
});

// ---------------- SETTINGS, USERS, BRANCHES, AUDIT ----------------
router.get('/settings', (_req, res) => {
  const settingsRows = db.prepare('SELECT key, value FROM system_settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
  const users = db.prepare('SELECT id, username, email, full_name, role, branch, is_active, created_at FROM users').all();
  const branches = db.prepare('SELECT * FROM branches').all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40').all();
  res.json({ settings, users, branches, auditLogs });
});

router.put('/settings', (req, res) => {
  const updates = req.body || {};
  const stmt = db.prepare('INSERT INTO system_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(updates)) {
    stmt.run(k, String(v));
  }
  logAudit(req.user.username, 'Updated Settings', 'Settings', Object.keys(updates).join(', '));
  res.json({ ok: true });
});

router.post('/settings/users', (req, res) => {
  const { username, email, fullName, role = 'Staff', branch = 'Colombo 07 - Flagship', password = 'tailor1977' } = req.body || {};
  if (!username || !email || !fullName) return res.status(400).json({ message: 'Username, email, and full name are required.' });
  const firstName = fullName.split(' ')[0];
  const initials = fullName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const id = uid('usr');
  db.prepare(`
    INSERT INTO users (id, username, email, full_name, first_name, initials, role, branch, password_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, email, fullName, firstName, initials, role, branch, hashPassword(password));
  logAudit(req.user.username, 'Created User', 'Settings', `${username} (${role})`);
  res.status(201).json({ ok: true });
});

export default router;
