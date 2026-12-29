import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

const MONTHLY_HISTORY = [
  { month: 'Jul', count: 62 },
  { month: 'Aug', count: 95 },
  { month: 'Sep', count: 124 },
  { month: 'Oct', count: 155 },
  { month: 'Nov', count: 182 },
  { month: 'Dec', count: 230 },
];

router.get('/', authenticateToken, (_req, res) => {
  const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
  const inProduction = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'In Production'")
    .get().cnt;
  const readyForDelivery = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Ready for Delivery'")
    .get().cnt;
  const completed = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Completed'")
    .get().cnt;
  const alteration = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Alteration'")
    .get().cnt;
  const totalCustomers = db
    .prepare('SELECT COUNT(*) AS cnt FROM customers')
    .get().cnt;

  const recentRows = db
    .prepare(`
      SELECT
        o.order_no AS orderNo,
        c.full_name AS customer,
        COALESCE(
          (SELECT oi.garment_name FROM order_items oi WHERE oi.order_id = o.id LIMIT 1),
          'Custom Tailoring'
        ) AS item,
        o.status AS status,
        o.due_date AS dueDate
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      ORDER BY o.created_at DESC, o.order_no DESC
      LIMIT 6
    `)
    .all();

  const safeTotal = totalOrders || 1;
  const pct = (n) => Number(((n / safeTotal) * 100).toFixed(1));

  res.json({
    stats: {
      totalOrders,
      monthlyGrowth: '+12% This Month',
      inProduction,
      readyForDelivery,
      totalCustomers,
    },
    orderStatus: [
      { label: 'In Production', count: inProduction, percentage: pct(inProduction), color: '#B48728' },
      { label: 'Ready for Delivery', count: readyForDelivery, percentage: pct(readyForDelivery), color: '#3B9B3F' },
      { label: 'Completed', count: completed, percentage: pct(completed), color: '#2F8BE6' },
      { label: 'Alteration', count: alteration, percentage: pct(alteration), color: '#A8ADB5' },
    ],
    monthlyOrders: MONTHLY_HISTORY,
    recentOrders: recentRows,
  });
});

export default router;
