import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();

const MONTHLY_HISTORY = [
  { month: 'Jul', count: 62, revenue: 1420000 },
  { month: 'Aug', count: 95, revenue: 1980000 },
  { month: 'Sep', count: 124, revenue: 2650000 },
  { month: 'Oct', count: 155, revenue: 3290000 },
  { month: 'Nov', count: 182, revenue: 3940000 },
  { month: 'Dec', count: 230, revenue: 4850000 },
];

router.get('/', authenticateToken, (_req, res) => {
  const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
  const inProduction = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'In Production'")
    .get().cnt;
  const readyForDelivery = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Ready for Delivery'")
    .get().cnt;
  const completedOrders = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Completed'")
    .get().cnt;
  const alterationOrders = db
    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE status = 'Alteration'")
    .get().cnt;
  const totalCustomers = db
    .prepare('SELECT COUNT(*) AS cnt FROM customers')
    .get().cnt;

  const revenueRow = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE payment_type != 'Refund'")
    .get();
  const pendingRow = db
    .prepare("SELECT COALESCE(SUM(total_amount - advance_paid), 0) AS pending FROM orders WHERE status != 'Cancelled'")
    .get();

  const recentOrders = db
    .prepare(`
      SELECT
        o.id,
        o.order_no AS orderNo,
        c.full_name AS customer,
        o.garment_type AS item,
        o.status,
        o.due_date AS dueDate,
        o.total_amount AS totalAmount
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      ORDER BY o.created_at DESC, o.order_no DESC
      LIMIT 6
    `)
    .all();

  const upcomingDeliveries = db
    .prepare(`
      SELECT d.id, d.delivery_no AS deliveryNo, o.order_no AS orderNo, c.full_name AS customer,
             d.delivery_type AS deliveryType, d.scheduled_date AS scheduledDate, d.status
      FROM deliveries d
      JOIN orders o ON o.id = d.order_id
      JOIN customers c ON c.id = o.customer_id
      ORDER BY d.scheduled_date ASC
      LIMIT 5
    `)
    .all();

  const lowStockItems = db
    .prepare(`
      SELECT id, material_code AS materialCode, name, category, quantity, reorder_level AS reorderLevel, unit
      FROM materials
      WHERE quantity <= reorder_level
      ORDER BY quantity ASC
    `)
    .all();

  const recentActivities = db
    .prepare('SELECT id, actor, action, module, details, created_at AS createdAt FROM audit_logs ORDER BY created_at DESC LIMIT 6')
    .all();

  const safeTotal = totalOrders || 1;
  const pct = (n) => Number(((n / safeTotal) * 100).toFixed(1));

  res.json({
    stats: {
      totalOrders,
      monthlyGrowth: '+12% This Month',
      inProduction,
      readyForDelivery,
      completedOrders,
      totalCustomers,
      totalRevenue: revenueRow.total,
      pendingPayments: Math.max(pendingRow.pending, 0),
      monthlySales: revenueRow.total,
    },
    orderStatus: [
      { label: 'In Production', count: inProduction, percentage: pct(inProduction), color: '#B48728' },
      { label: 'Ready for Delivery', count: readyForDelivery, percentage: pct(readyForDelivery), color: '#3B9B3F' },
      { label: 'Completed', count: completedOrders, percentage: pct(completedOrders), color: '#2F8BE6' },
      { label: 'Alteration', count: alterationOrders, percentage: pct(alterationOrders), color: '#A8ADB5' },
    ],
    monthlyOrders: MONTHLY_HISTORY,
    recentOrders,
    upcomingDeliveries,
    lowStockItems,
    recentActivities,
  });
});

export default router;
