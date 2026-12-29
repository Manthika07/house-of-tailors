import crypto from 'node:crypto';
import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

// Customers
router.get('/customers', (_req, res) => {
  const customers = db
    .prepare('SELECT * FROM customers ORDER BY created_at DESC')
    .all();
  res.json({ customers });
});

router.post('/customers', (req, res) => {
  const { fullName, phone, email, address, gender = 'Men', preferences } = req.body || {};
  if (!fullName || !phone) {
    return res.status(400).json({ message: 'Customer name and phone are required.' });
  }
  const id = `cus_${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO customers (id, full_name, phone, email, address, gender, preferences)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, fullName, phone, email || null, address || null, gender, preferences || null);

  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  return res.status(201).json({ customer });
});

// Measurements
router.get('/measurements', (req, res) => {
  const { customerId } = req.query;
  const rows = customerId
    ? db
        .prepare('SELECT * FROM measurements WHERE customer_id = ? ORDER BY updated_at DESC')
        .all(customerId)
    : db.prepare('SELECT * FROM measurements ORDER BY updated_at DESC').all();
  res.json({ measurements: rows });
});

// Designs & Materials
router.get('/designs', (_req, res) => {
  const designs = db.prepare('SELECT * FROM designs ORDER BY name ASC').all();
  res.json({ designs });
});

router.get('/materials', (_req, res) => {
  const materials = db.prepare('SELECT * FROM materials ORDER BY name ASC').all();
  res.json({ materials });
});

// Orders
router.get('/orders', (_req, res) => {
  const orders = db
    .prepare(`
      SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      ORDER BY o.created_at DESC
    `)
    .all();
  res.json({ orders });
});

router.post('/orders', (req, res) => {
  const {
    customerId,
    dueDate,
    priority = 'Normal',
    garmentName,
    totalAmount = 0,
    advancePaid = 0,
    notes,
  } = req.body || {};

  if (!customerId || !dueDate || !garmentName) {
    return res.status(400).json({
      message: 'customerId, dueDate, and garmentName are required.',
    });
  }

  const id = `ord_${crypto.randomUUID().slice(0, 8)}`;
  const orderNo = `HOT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  db.prepare(`
    INSERT INTO orders (id, order_no, customer_id, due_date, priority, status, total_amount, advance_paid, notes)
    VALUES (?, ?, ?, ?, ?, 'In Production', ?, ?, ?)
  `).run(id, orderNo, customerId, dueDate, priority, totalAmount, advancePaid, notes || null);

  db.prepare(`
    INSERT INTO order_items (id, order_id, garment_name, quantity, unit_price)
    VALUES (?, ?, ?, 1, ?)
  `).run(`itm_${crypto.randomUUID().slice(0, 8)}`, id, garmentName, totalAmount);

  if (Number(advancePaid) > 0) {
    db.prepare(`
      INSERT INTO payments (id, order_id, amount, payment_type, method)
      VALUES (?, ?, ?, 'Advance', 'Cash')
    `).run(`pay_${crypto.randomUUID().slice(0, 8)}`, id, advancePaid);
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return res.status(201).json({ order });
});

export default router;
