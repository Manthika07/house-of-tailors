import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function getNextNo(prefix, table, col, start = 100) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 30`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function seedGrowthModules() {
  try {
    // 1. Promotions
    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_campaigns').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO promotion_campaigns (id, code, name, description, campaign_type, discount_value, min_purchase, max_discount, target_audience, applicable_products, is_stackable, start_date, end_date, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('prm_ny27', 'NEWYEAR2027', 'New Year Formal Wear 10%', '10% off eligible formal suits and shirts for the New Year season', 'Percentage Discount', 10, 10000, 10000, 'All Customers', 'For Him', 0, '2026-12-20', '2027-01-31', 'Active');
      ins.run('prm_loyal', 'LOYAL1000', 'Loyal Customer Offer', 'LKR 1,000 off orders above LKR 15,000 for returning clients', 'Fixed Discount', 1000, 15000, 1000, 'Returning Customers', 'All Products', 1, '2026-12-01', '2027-03-31', 'Active');
      ins.run('prm_wed', 'WEDDING15', 'Bridal & Groom Suite Bundle', 'Scheduled wedding season bespoke bundle promotion', 'Bundle Offer', 15, 75000, 20000, 'All Customers', 'Formal Suits', 0, '2027-02-01', '2027-04-30', 'Scheduled');
      ins.run('prm_old', 'XMAS2026', 'Christmas Express Promo', 'Completed holiday promotion', 'Percentage Discount', 5, 5000, 3000, 'All Customers', 'All Products', 0, '2026-12-01', '2026-12-25', 'Expired');
    }

    // 2. Loyalty Tiers, Memberships & Rewards
    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_tiers').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO loyalty_tiers (id, code, name, min_lifetime_spend, discount_pct, points_multiplier, benefits) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('tier_sil', 'SILVER', 'Silver', 0, 3, 1.0, '3% eligible purchase discount, 1pt / LKR 100');
      ins.run('tier_gld', 'GOLD', 'Gold', 30000, 5, 1.25, '5% eligible discount, priority fittings, 1.25× points');
      ins.run('tier_plt', 'PLATINUM', 'Platinum', 100000, 8, 1.5, '8% eligible discount, complimentary alterations, 1.5× points');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_memberships').get().cnt === 0) {
      const cus = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0) = 0').all();
      const insM = db.prepare('INSERT OR IGNORE INTO loyalty_memberships (id, member_no, customer_id, tier_id, points_balance, lifetime_earned, expiry_date) VALUES (?, ?, ?, ?, ?, ?, ?)');
      const insL = db.prepare('INSERT INTO loyalty_points_ledger (id, customer_id, tx_type, points, balance_after, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)');
      cus.forEach((c, idx) => {
        const pts = Number(c.loyalty_points || 0);
        const tierId = pts >= 200 ? 'tier_gld' : 'tier_sil';
        insM.run(uid('lmb'), `HOT-M-${String(1001 + idx)}`, c.id, tierId, pts, pts, '2027-12-31');
        if (pts > 0) insL.run(uid('lpt'), c.id, 'Opening Balance', pts, pts, 'Seeded loyalty balance', 'System');
      });
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_rewards').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO loyalty_rewards (id, code, name, reward_type, points_required, value_lkr, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('rwd_100', 'RWD-500', 'LKR 500 Off Voucher', 'Fixed Discount Voucher', 100, 500, 'Redeem 100 points for LKR 500 off');
      ins.run('rwd_alt', 'RWD-ALT', 'Complimentary Alteration', 'Free Alteration Service', 150, 1200, 'One standard trouser/blouse adjustment');
      ins.run('rwd_1000', 'RWD-1000', 'LKR 1,500 VIP Voucher', 'Fixed Discount Voucher', 250, 1500, 'Exclusive Gold & Platinum reward');
    }

    // 3. Support Tickets & Knowledge Base
    if (db.prepare('SELECT COUNT(*) AS cnt FROM support_tickets').get().cnt === 0) {
      db.prepare(`
        INSERT INTO support_tickets (id, ticket_no, customer_id, customer_name, contact_number, category, subject, description, priority, order_id, status, due_date)
        VALUES ('tkt_1', 'SUP-TKT-101', 'cus_1', 'Nimal Perera', '+94 77 123 4567', 'Order Enquiry', 'Confirm first fitting time', 'Customer called to check whether Friday morning fitting slot is ready.', 'Medium', 'ord_1', 'Open', '2027-01-02')
      `).run();
      db.prepare(`
        INSERT INTO support_tickets (id, ticket_no, customer_id, customer_name, contact_number, category, subject, description, priority, status, due_date)
        VALUES ('tkt_2', 'SUP-TKT-102', 'cus_4', 'Malsha Jayasinghe', '+94 76 456 7890', 'Alteration Request', 'Slight sleeve adjustment requested', 'Customer requested taking in ivory blouse side seam by 0.5 inches.', 'High', 'In Progress', '2026-12-31')
      `).run();
      db.prepare(`
        INSERT INTO support_messages (id, ticket_id, sender_name, sender_type, message)
        VALUES (?, 'tkt_1', 'Sinethyaa K.', 'Staff', 'Checked with Master Tailor Kamal Perera — basted suit fitting confirmed for 2027-01-02 10:30.')
      `).run(uid('smsg'));
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM support_knowledge_articles').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO support_knowledge_articles (id, code, title, category, content) VALUES (?, ?, ?, ?, ?)');
      const arts = [
        ['kb_1', 'KB-001', 'How to Place a Bespoke Tailoring Order', 'Orders', 'Select customer, garment category, fabric, colour, measurement profile, and expected completion date in Orders or the Advanced POS Terminal.'],
        ['kb_2', 'KB-002', 'How to Book a Measurement Appointment', 'Appointments', 'Open Appointments -> Create, choose customer and Measurement Session, select an available tailor without conflicts, and confirm.'],
        ['kb_3', 'KB-003', 'Refund and Return Procedures', 'Payments', 'Original invoices and payments are never deleted. Submit a refund request under POS -> Refunds for manager approval and credit note issuance.'],
        ['kb_4', 'KB-004', 'Customer Loyalty Programme Guide', 'Loyalty', 'Members earn points on eligible net purchases across Silver, Gold, and Platinum tiers. Points are reversed on refunded transactions.'],
      ];
      for (const [id, code, title, cat, content] of arts) ins.run(id, code, title, cat, content);
    }
  } catch (err) {
    console.warn('Growth modules seed warning:', err.message);
  }
}

seedGrowthModules();

// =========================================================================
// 1. PROMOTION CAMPAIGNS
// =========================================================================
router.get('/promotions/dashboard', (_req, res) => {
  const all = db.prepare('SELECT * FROM promotion_campaigns ORDER BY created_at DESC').all();
  res.json({
    kpis: {
      total: all.length,
      active: all.filter((c) => c.status === 'Active').length,
      scheduled: all.filter((c) => c.status === 'Scheduled').length,
      expired: all.filter((c) => c.status === 'Expired').length,
      totalDiscountValue: r2(all.reduce((s, c) => s + Number(c.total_discount_given || 0), 0)),
      campaignSales: r2(all.reduce((s, c) => s + Number(c.campaign_sales || 0), 0)),
      redemptions: all.reduce((s, c) => s + Number(c.redemption_count || 0), 0),
    },
    campaigns: all,
  });
});

router.get('/promotions', (req, res) => {
  const { status = '' } = req.query;
  const rows = db.prepare('SELECT * FROM promotion_campaigns ORDER BY created_at DESC').all();
  res.json({ campaigns: status ? rows.filter((c) => c.status === status) : rows });
});

router.get('/promotions/:id', (req, res) => {
  const campaign = db.prepare('SELECT * FROM promotion_campaigns WHERE id = ? OR code = ?').get(req.params.id, req.params.id);
  if (!campaign) return res.status(404).json({ message: 'Campaign not found.' });
  const redemptions = db.prepare('SELECT * FROM promotion_redemptions WHERE campaign_id = ? ORDER BY redeemed_at DESC').all(campaign.id);
  res.json({ campaign, redemptions });
});

router.post('/promotions', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.code || !b.startDate || !b.endDate) return res.status(400).json({ message: 'Name, code, start and end dates are required.' });
  const id = uid('prm');
  try {
    db.prepare(`
      INSERT INTO promotion_campaigns (id, code, name, description, campaign_type, discount_value, min_purchase, max_discount, target_audience, applicable_products, eligible_branches, max_redemptions, is_stackable, coupon_required, start_date, end_date, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, String(b.code).trim().toUpperCase(), b.name, b.description || '', b.campaignType || 'Percentage Discount',
      Number(b.discountValue || 0), Number(b.minPurchase || 0), Number(b.maxDiscount || 0),
      b.targetAudience || 'All Customers', b.applicableProducts || 'All Products', b.eligibleBranches || 'All Branches',
      Number(b.maxRedemptions || 0), b.isStackable ? 1 : 0, b.couponRequired ? 1 : 0,
      b.startDate, b.endDate, b.status || 'Draft', req.user.fullName || req.user.username
    );
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Campaign code already exists.' });
    throw err;
  }
  logAudit(req.user.username, 'Created Promotion', 'Promotions', `${b.code} - ${b.name}`);
  res.status(201).json({ campaign: db.prepare('SELECT * FROM promotion_campaigns WHERE id = ?').get(id) });
});

router.put('/promotions/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM promotion_campaigns WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Campaign not found.' });
  const b = req.body || {};
  db.prepare('UPDATE promotion_campaigns SET name=?, description=?, discount_value=?, min_purchase=?, max_discount=?, start_date=?, end_date=?, status=? WHERE id=?')
    .run(b.name ?? ex.name, b.description ?? ex.description, Number(b.discountValue ?? ex.discount_value), Number(b.minPurchase ?? ex.min_purchase), Number(b.maxDiscount ?? ex.max_discount), b.startDate ?? ex.start_date, b.endDate ?? ex.end_date, b.status ?? ex.status, ex.id);
  res.json({ campaign: db.prepare('SELECT * FROM promotion_campaigns WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 2. CUSTOMER LOYALTY & POINTS LEDGER
// =========================================================================
router.get('/loyalty/dashboard', (_req, res) => {
  const members = db.prepare('SELECT * FROM loyalty_memberships').all();
  const tiers = db.prepare('SELECT * FROM loyalty_tiers ORDER BY min_lifetime_spend ASC').all();
  const rewards = db.prepare('SELECT * FROM loyalty_rewards').all();
  res.json({
    kpis: {
      totalMembers: members.length,
      activeMembers: members.filter((m) => m.status === 'Active').length,
      vipMembers: members.filter((m) => m.tier_id === 'tier_gld' || m.tier_id === 'tier_plt').length,
      totalPointsEarned: members.reduce((s, m) => s + Number(m.lifetime_earned || 0), 0),
      totalPointsRedeemed: members.reduce((s, m) => s + Number(m.lifetime_redeemed || 0), 0),
      outstandingPoints: members.reduce((s, m) => s + Number(m.points_balance || 0), 0),
      rewardsRedeemed: rewards.reduce((s, r) => s + Number(r.redeemed_count || 0), 0),
    },
    tiers,
    rewards,
  });
});

router.get('/loyalty/members', (_req, res) => {
  const members = db.prepare(`
    SELECT m.*, c.full_name, c.customer_code, c.phone, t.name AS tier_name, t.discount_pct, t.points_multiplier
    FROM loyalty_memberships m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
    ORDER BY m.points_balance DESC
  `).all();
  res.json({ members });
});

router.get('/loyalty/members/:customerId', (req, res) => {
  const cid = req.params.customerId;
  const member = db.prepare(`
    SELECT m.*, c.full_name, c.customer_code, c.phone, t.name AS tier_name, t.discount_pct, t.points_multiplier
    FROM loyalty_memberships m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
    WHERE m.customer_id = ?
  `).get(cid);
  if (!member) return res.status(404).json({ message: 'Loyalty membership not found for customer.' });
  const ledger = db.prepare('SELECT * FROM loyalty_points_ledger WHERE customer_id = ? ORDER BY created_at DESC').all(cid);
  res.json({ member, ledger });
});

// Immutable points ledger adjustment (blocks negative balance!)
router.post('/loyalty/points/adjust', (req, res) => {
  const { customerId, points, txType = 'Manual Adjustment', reason = '' } = req.body || {};
  const pts = Number(points || 0);
  if (!customerId || pts === 0 || !reason) return res.status(400).json({ message: 'Customer, non-zero points, and reason are required.' });
  const mem = db.prepare('SELECT * FROM loyalty_memberships WHERE customer_id = ?').get(customerId);
  if (!mem) return res.status(404).json({ message: 'Membership not found.' });
  const nextBal = Number(mem.points_balance || 0) + pts;
  if (nextBal < 0) return res.status(400).json({ message: `Cannot adjust below zero (current balance: ${mem.points_balance} pts).` });

  db.prepare('INSERT INTO loyalty_points_ledger (id, customer_id, tx_type, points, balance_after, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('lpt'), customerId, txType, pts, nextBal, reason, req.user.fullName || req.user.username);
  db.prepare('UPDATE loyalty_memberships SET points_balance=?, lifetime_earned=lifetime_earned+?, lifetime_redeemed=lifetime_redeemed+? WHERE customer_id=?')
    .run(nextBal, pts > 0 ? pts : 0, pts < 0 ? Math.abs(pts) : 0, customerId);
  db.prepare('UPDATE customers SET loyalty_points=? WHERE id=?').run(nextBal, customerId);
  res.status(201).json({ balance: nextBal });
});

router.get('/loyalty/tiers', (_req, res) => {
  res.json({ tiers: db.prepare('SELECT * FROM loyalty_tiers ORDER BY min_lifetime_spend ASC').all() });
});

router.put('/loyalty/tiers/:id', (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE loyalty_tiers SET min_lifetime_spend=?, discount_pct=?, points_multiplier=?, benefits=? WHERE id=?')
    .run(Number(b.minLifetimeSpend || 0), Number(b.discountPct || 0), Number(b.pointsMultiplier || 1), b.benefits || '', req.params.id);
  res.json({ ok: true });
});

router.get('/loyalty/rewards', (_req, res) => {
  res.json({ rewards: db.prepare('SELECT * FROM loyalty_rewards ORDER BY points_required ASC').all() });
});

router.post('/loyalty/rewards', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Reward code and name are required.' });
  const id = uid('rwd');
  db.prepare('INSERT INTO loyalty_rewards (id, code, name, reward_type, points_required, value_lkr, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.rewardType || 'Fixed Discount Voucher', Number(b.pointsRequired || 100), Number(b.valueLkr || 0), b.description || '');
  res.status(201).json({ reward: db.prepare('SELECT * FROM loyalty_rewards WHERE id = ?').get(id) });
});

router.get('/loyalty/transactions', (_req, res) => {
  const ledger = db.prepare(`
    SELECT l.*, c.full_name, c.customer_code
    FROM loyalty_points_ledger l JOIN customers c ON c.id = l.customer_id
    ORDER BY l.created_at DESC LIMIT 150
  `).all();
  res.json({ ledger });
});

// =========================================================================
// 3. CUSTOMER SUPPORT CENTRE
// =========================================================================
router.get('/support/dashboard', (_req, res) => {
  const tickets = db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC').all();
  res.json({
    kpis: {
      total: tickets.length,
      open: tickets.filter((t) => ['New', 'Open', 'Assigned', 'In Progress'].includes(t.status)).length,
      newCount: tickets.filter((t) => t.status === 'New').length,
      inProgress: tickets.filter((t) => t.status === 'In Progress').length,
      waiting: tickets.filter((t) => t.status === 'Waiting for Customer').length,
      resolved: tickets.filter((t) => t.status === 'Resolved').length,
      closed: tickets.filter((t) => t.status === 'Closed').length,
      highPriority: tickets.filter((t) => ['High', 'Urgent'].includes(t.priority) && t.status !== 'Closed').length,
    },
    recentTickets: tickets.slice(0, 8),
  });
});

router.get('/support/tickets', (req, res) => {
  const { category = '', status = '' } = req.query;
  const rows = db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC').all();
  res.json({ tickets: rows.filter((t) => (!category || t.category.toLowerCase().includes(category.toLowerCase())) && (!status || t.status === status)) });
});

router.get('/support/tickets/:id', (req, res) => {
  const ticket = db.prepare('SELECT * FROM support_tickets WHERE id = ? OR ticket_no = ?').get(req.params.id, req.params.id);
  if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
  const messages = db.prepare('SELECT * FROM support_messages WHERE ticket_id = ? ORDER BY created_at ASC').all(ticket.id);
  res.json({ ticket, messages });
});

router.post('/support/tickets', (req, res) => {
  const b = req.body || {};
  if (!b.subject || !b.description) return res.status(400).json({ message: 'Subject and description are required.' });
  const id = uid('tkt');
  const ticketNo = getNextNo('SUP-TKT-', 'support_tickets', 'ticket_no', 102);
  let cusName = b.customerName || '';
  if (b.customerId && !cusName) {
    const c = db.prepare('SELECT full_name FROM customers WHERE id = ?').get(b.customerId);
    cusName = c?.full_name || '';
  }
  db.prepare(`
    INSERT INTO support_tickets (id, ticket_no, customer_id, customer_name, contact_number, email, category, subject, description, priority, order_id, invoice_id, assigned_staff, due_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')
  `).run(id, ticketNo, b.customerId || null, cusName, b.contactNumber || '', b.email || '', b.category || 'General Enquiry', b.subject, b.description, b.priority || 'Medium', b.orderId || null, b.invoiceId || null, b.assignedStaff || 'Sinethyaa K.', b.dueDate || null);
  res.status(201).json({ ticket: db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(id) });
});

router.put('/support/tickets/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Ticket not found.' });
  const b = req.body || {};
  db.prepare("UPDATE support_tickets SET status=?, priority=?, assigned_staff=?, resolution_note=?, updated_at=datetime('now') WHERE id=?")
    .run(b.status ?? ex.status, b.priority ?? ex.priority, b.assignedStaff ?? ex.assigned_staff, b.resolutionNote ?? ex.resolution_note, ex.id);
  res.json({ ticket: db.prepare('SELECT * FROM support_tickets WHERE id = ?').get(ex.id) });
});

router.post('/support/tickets/:id/messages', (req, res) => {
  const { message, isInternal = false } = req.body || {};
  if (!message) return res.status(400).json({ message: 'Message cannot be empty.' });
  const id = uid('smsg');
  db.prepare('INSERT INTO support_messages (id, ticket_id, sender_name, sender_type, is_internal, message) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, req.params.id, req.user.fullName || req.user.username, 'Staff', isInternal ? 1 : 0, message);
  res.status(201).json({ message: db.prepare('SELECT * FROM support_messages WHERE id = ?').get(id) });
});

router.get('/support/knowledge-base', (_req, res) => {
  res.json({ articles: db.prepare('SELECT * FROM support_knowledge_articles ORDER BY code ASC').all() });
});

// =========================================================================
// 4. POS LIVE CONTEXT (Promotions + Loyalty + Open Support Tickets)
// =========================================================================
router.get('/pos-context/:customerId', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const activePromos = db.prepare("SELECT * FROM promotion_campaigns WHERE status = 'Active' AND start_date <= ? AND end_date >= ?").all(today, today);
  const member = db.prepare(`
    SELECT m.*, t.name AS tier_name, t.discount_pct, t.points_multiplier
    FROM loyalty_memberships m LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
    WHERE m.customer_id = ?
  `).get(req.params.customerId) || null;
  const openTickets = db.prepare("SELECT id, ticket_no, subject, priority, status FROM support_tickets WHERE customer_id = ? AND status NOT IN ('Closed','Resolved')").all(req.params.customerId);
  const rewards = db.prepare("SELECT * FROM loyalty_rewards WHERE status = 'Active' ORDER BY points_required ASC").all();
  res.json({ activePromos, member, openTickets, rewards });
});

export default router;
