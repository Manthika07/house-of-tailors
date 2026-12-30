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

    // 4. Advanced Promotions seeds
    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_coupons').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO promotion_coupons (id, code, campaign_id, discount_type, discount_value, min_purchase, max_discount, usage_limit, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('cpn_1', 'HOTNY10', 'prm_ny27', 'Percentage', 10, 10000, 10000, 200, '2027-01-31');
      ins.run('cpn_2', 'TAILOR1500', 'prm_loyal', 'Fixed', 1500, 20000, 1500, 100, '2027-03-31');
      ins.run('cpn_3', 'AVURUDU27', null, 'Percentage', 12, 12000, 8000, 300, '2027-04-30');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO promotion_rules (id, code, name, rule_type, condition_text, discount_type, discount_value, min_purchase, max_discount, priority, is_stackable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('prul_1', 'DR-SUIT2', 'Two-Suit Bundle Savings', 'Bundle Discount', 'Order 2+ formal suits', 'Percentage', 10, 60000, 15000, 1, 0);
      ins.run('prul_2', 'DR-FIRST', 'First-Purchase Welcome', 'First Purchase', 'New customer first bespoke order', 'Fixed', 2000, 15000, 2000, 2, 0);
      ins.run('prul_3', 'DR-SHIRT3', 'Buy 2 Shirts Get 1 50% Off', 'Buy X Get Y', '3+ linen/casual shirts in cart', 'Percentage', 15, 18000, 6000, 3, 1);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_audiences').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO promotion_audiences (id, code, name, description, criteria_summary, min_orders, min_spend, target_tier) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('aud_1', 'AUD-VIP', 'High-Value Bespoke Clients', 'Clients spending over LKR 50,000 lifetime', 'Spend ≥ LKR 50,000 or Gold/Platinum/VIP tier', 2, 50000, 'Gold+');
      ins.run('aud_2', 'AUD-NEW', 'First-Time Customers', 'Newly registered customers without completed order', 'Orders = 0', 0, 0, 'Any');
      ins.run('aud_3', 'AUD-WIN', 'Dormant Customers (90d)', 'Clients with no recent order in 90 days', 'Last order > 90 days', 1, 0, 'Any');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_experiments').get().cnt === 0) {
      db.prepare(`
        INSERT INTO promotion_experiments (id, code, name, campaign_a_id, campaign_b_id, metric, split_pct, variant_a_views, variant_a_conversions, variant_b_views, variant_b_conversions, winner)
        VALUES ('exp_1', 'AB-NY27', '10% Off vs LKR 1,000 Fixed', 'prm_ny27', 'prm_loyal', 'Conversion Rate', 50, 140, 24, 138, 19, 'Variant A (Leading)')
      `).run();
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM promotion_approvals').get().cnt === 0) {
      db.prepare(`
        INSERT INTO promotion_approvals (id, campaign_id, requested_by, decision, comments)
        VALUES ('papp_1', 'prm_wed', 'Sinethyaa K.', 'Pending', 'Awaiting management sign-off for wedding season bundle budget')
      `).run();
    }

    // 5. Advanced Loyalty seeds
    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_earn_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO loyalty_earn_rules (id, code, name, rule_type, points_per_unit, spend_unit_lkr, tier_scope, garment_category, multiplier) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('lern_1', 'ERN-BASE', 'Standard Spend Earning', 'Spend Ratio', 1, 100, 'All Tiers', 'All Products', 1.0);
      ins.run('lern_2', 'ERN-SUIT', 'Formal Suit Bonus Multiplier', 'Category Bonus', 1, 100, 'All Tiers', 'Formal Suits', 1.5);
      ins.run('lern_3', 'ERN-BDAY', 'Birthday Month Double Points', 'Birthday Bonus', 2, 100, 'All Tiers', 'All Products', 2.0);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_redeem_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO loyalty_redeem_rules (id, code, name, redemption_type, points_value_lkr, min_points, max_points_per_invoice, max_pct_of_invoice) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('lrdm_1', 'RDM-INV', 'Invoice Discount Redemption', 'Invoice Discount', 5, 50, 1000, 20);
      ins.run('lrdm_2', 'RDM-ALT', 'Alteration Service Credit', 'Free Alteration', 8, 150, 500, 100);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_campaigns').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO loyalty_campaigns (id, code, name, campaign_kind, multiplier, bonus_points, target_audience, start_date, end_date, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      ins.run('lcmp_1', 'LCP-DBL', 'January Double Points Event', 'Bonus Points', 2.0, 0, 'All Members', '2027-01-01', '2027-01-31', 'Earn 2× points on every bespoke suit order.');
      ins.run('lcmp_2', 'LCP-RWD', 'New Year Suit Reward Drop', 'Reward Campaign', 1.0, 100, 'Gold & Platinum', '2026-12-20', '2027-01-31', 'Instant 100 bonus points for qualifying suits.');
      ins.run('lcmp_3', 'LCP-BDY', 'Member Birthday Celebration', 'Birthday Reward', 2.0, 150, 'All Members', '2026-01-01', '2027-12-31', '150 bonus points on customer birthday month.');
      ins.run('lcmp_4', 'LCP-ANN', 'Tailoring Anniversary Thank You', 'Anniversary Reward', 1.5, 200, 'Returning Members', '2026-01-01', '2027-12-31', '200 bonus points on 1st year membership anniversary.');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM loyalty_expiry_records').get().cnt === 0) {
      const mem = db.prepare('SELECT * FROM loyalty_memberships WHERE points_balance > 0 LIMIT 2').all();
      const ins = db.prepare('INSERT INTO loyalty_expiry_records (id, customer_id, points, expiry_date, status) VALUES (?, ?, ?, ?, ?)');
      mem.forEach((m, idx) => ins.run(uid('lexp'), m.customer_id, Math.min(50, m.points_balance), idx === 0 ? '2027-01-31' : '2027-06-30', 'Upcoming'));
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
  const couponsCount = db.prepare("SELECT COUNT(*) AS cnt FROM promotion_coupons WHERE status = 'Active'").get().cnt;
  const rules = db.prepare('SELECT * FROM promotion_rules ORDER BY priority ASC LIMIT 5').all();
  const audiencesCount = db.prepare('SELECT COUNT(*) AS cnt FROM promotion_audiences').get().cnt;
  const pendingApprovals = db.prepare(`
    SELECT a.*, c.name AS campaign_name, c.code AS campaign_code
    FROM promotion_approvals a
    LEFT JOIN promotion_campaigns c ON c.id = a.campaign_id
    WHERE a.decision = 'Pending'
    ORDER BY a.created_at DESC
    LIMIT 4
  `).all();
  const experiments = db.prepare('SELECT * FROM promotion_experiments ORDER BY created_at DESC LIMIT 3').all();

  const statusBreakdown = [
    { label: 'Active', count: all.filter((c) => c.status === 'Active').length, color: '#1F7A2B' },
    { label: 'Scheduled', count: all.filter((c) => c.status === 'Scheduled').length, color: '#C49A3A' },
    { label: 'Draft', count: all.filter((c) => c.status === 'Draft').length, color: '#9AA3AE' },
    { label: 'Expired', count: all.filter((c) => c.status === 'Expired').length, color: '#B42318' },
  ];

  const typeMap = {};
  for (const c of all) {
    const k = c.campaign_type || 'Other';
    typeMap[k] = (typeMap[k] || 0) + 1;
  }
  const byType = Object.entries(typeMap).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);

  res.json({
    kpis: {
      total: all.length,
      active: all.filter((c) => c.status === 'Active').length,
      scheduled: all.filter((c) => c.status === 'Scheduled').length,
      draft: all.filter((c) => c.status === 'Draft').length,
      expired: all.filter((c) => c.status === 'Expired').length,
      totalDiscountValue: r2(all.reduce((s, c) => s + Number(c.total_discount_given || 0), 0)),
      campaignSales: r2(all.reduce((s, c) => s + Number(c.campaign_sales || 0), 0)),
      redemptions: all.reduce((s, c) => s + Number(c.redemption_count || 0), 0),
      activeCoupons: couponsCount,
      discountRulesCount: rules.length,
      audiencesCount,
      pendingApprovalsCount: pendingApprovals.length,
      experimentsCount: experiments.length,
    },
    campaigns: all,
    statusBreakdown,
    byType,
    rules,
    pendingApprovals,
    experiments,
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

// Extended Promotion Endpoints
router.get('/promotions-ext/coupons', (_req, res) => {
  res.json({ coupons: db.prepare('SELECT pc.*, c.name AS campaign_name FROM promotion_coupons pc LEFT JOIN promotion_campaigns c ON c.id = pc.campaign_id ORDER BY pc.created_at DESC').all() });
});

router.post('/promotions-ext/coupons', (req, res) => {
  const b = req.body || {};
  if (!b.code) return res.status(400).json({ message: 'Coupon code is required.' });
  const id = uid('cpn');
  try {
    db.prepare('INSERT INTO promotion_coupons (id, code, campaign_id, discount_type, discount_value, min_purchase, max_discount, usage_limit, per_customer_limit, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, String(b.code).trim().toUpperCase(), b.campaignId || null, b.discountType || 'Percentage', Number(b.discountValue || 0), Number(b.minPurchase || 0), Number(b.maxDiscount || 0), Number(b.usageLimit || 0), Number(b.perCustomerLimit || 1), b.expiresAt || null, b.status || 'Active');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Coupon code already exists.' });
    throw err;
  }
  res.status(201).json({ coupon: db.prepare('SELECT * FROM promotion_coupons WHERE id = ?').get(id) });
});

router.get('/promotions-ext/discount-rules', (_req, res) => {
  res.json({ rules: db.prepare('SELECT * FROM promotion_rules ORDER BY priority ASC').all() });
});

router.post('/promotions-ext/discount-rules', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Rule code and name required.' });
  const id = uid('prul');
  db.prepare('INSERT INTO promotion_rules (id, code, name, rule_type, condition_text, discount_type, discount_value, min_purchase, max_discount, priority, is_stackable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.ruleType || 'Cart Threshold', b.conditionText || '', b.discountType || 'Percentage', Number(b.discountValue || 0), Number(b.minPurchase || 0), Number(b.maxDiscount || 0), Number(b.priority || 10), b.isStackable ? 1 : 0);
  res.status(201).json({ rule: db.prepare('SELECT * FROM promotion_rules WHERE id = ?').get(id) });
});

router.get('/promotions-ext/audiences', (_req, res) => {
  res.json({ audiences: db.prepare('SELECT * FROM promotion_audiences ORDER BY created_at DESC').all() });
});

router.post('/promotions-ext/audiences', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Audience code and name required.' });
  const id = uid('aud');
  db.prepare('INSERT INTO promotion_audiences (id, code, name, description, criteria_summary, min_orders, min_spend, target_tier) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.description || '', b.criteriaSummary || '', Number(b.minOrders || 0), Number(b.minSpend || 0), b.targetTier || 'Any');
  res.status(201).json({ audience: db.prepare('SELECT * FROM promotion_audiences WHERE id = ?').get(id) });
});

router.get('/promotions-ext/approvals', (_req, res) => {
  const approvals = db.prepare(`
    SELECT a.*, c.name AS campaign_name, c.code AS campaign_code, c.discount_value, c.campaign_type, c.status AS campaign_status
    FROM promotion_approvals a JOIN promotion_campaigns c ON c.id = a.campaign_id
    ORDER BY a.created_at DESC
  `).all();
  res.json({ approvals });
});

router.put('/promotions-ext/approvals/:id', (req, res) => {
  const { decision, comments = '' } = req.body || {};
  if (!['Approved', 'Rejected'].includes(decision)) return res.status(400).json({ message: 'Decision must be Approved or Rejected.' });
  const ap = db.prepare('SELECT * FROM promotion_approvals WHERE id = ?').get(req.params.id);
  if (!ap) return res.status(404).json({ message: 'Approval request not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare("UPDATE promotion_approvals SET decision=?, approver=?, comments=?, decided_at=datetime('now') WHERE id=?").run(decision, actor, comments, ap.id);
  db.prepare('UPDATE promotion_campaigns SET approval_status=?, status=? WHERE id=?').run(decision, decision === 'Approved' ? 'Scheduled' : 'Draft', ap.campaign_id);
  logAudit(actor, `Promotion ${decision}`, 'Promotions', `${ap.campaign_id}: ${comments}`);
  res.json({ ok: true });
});

router.get('/promotions-ext/experiments', (_req, res) => {
  const experiments = db.prepare(`
    SELECT e.*, a.name AS variant_a_name, b.name AS variant_b_name
    FROM promotion_experiments e
    LEFT JOIN promotion_campaigns a ON a.id = e.campaign_a_id
    LEFT JOIN promotion_campaigns b ON b.id = e.campaign_b_id
    ORDER BY e.created_at DESC
  `).all();
  res.json({ experiments });
});

router.post('/promotions-ext/experiments', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Experiment code and name required.' });
  const id = uid('exp');
  db.prepare('INSERT INTO promotion_experiments (id, code, name, campaign_a_id, campaign_b_id, metric, split_pct) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.campaignAId || null, b.campaignBId || null, b.metric || 'Conversion Rate', Number(b.splitPct || 50));
  res.status(201).json({ experiment: db.prepare('SELECT * FROM promotion_experiments WHERE id = ?').get(id) });
});

router.get('/promotions-ext/history', (_req, res) => {
  const logs = db.prepare("SELECT * FROM audit_logs WHERE module = 'Promotions' ORDER BY id DESC LIMIT 100").all();
  const redemptions = db.prepare('SELECT r.*, c.code, c.name FROM promotion_redemptions r LEFT JOIN promotion_campaigns c ON c.id = r.campaign_id ORDER BY r.redeemed_at DESC LIMIT 50').all();
  res.json({ logs, redemptions });
});

router.get('/promotions-ext/analytics', (_req, res) => {
  const campaigns = db.prepare('SELECT * FROM promotion_campaigns ORDER BY campaign_sales DESC').all();
  const byStatus = db.prepare('SELECT status, COUNT(*) AS count, COALESCE(SUM(campaign_sales),0) AS sales, COALESCE(SUM(total_discount_given),0) AS discount FROM promotion_campaigns GROUP BY status').all();
  const byType = db.prepare('SELECT campaign_type, COUNT(*) AS count, COALESCE(SUM(redemption_count),0) AS redemptions FROM promotion_campaigns GROUP BY campaign_type').all();
  res.json({ campaigns, byStatus, byType });
});

// =========================================================================
// 2. CUSTOMER LOYALTY & POINTS LEDGER
// =========================================================================
router.get('/loyalty/dashboard', (_req, res) => {
  const members = db.prepare(`
    SELECT m.*, c.full_name, c.phone, c.customer_code, t.name AS tier_name, t.discount_pct, t.points_multiplier
    FROM loyalty_memberships m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
    ORDER BY m.points_balance DESC
  `).all();
  const tiers = db.prepare('SELECT * FROM loyalty_tiers ORDER BY min_lifetime_spend ASC').all();
  const rewards = db.prepare('SELECT * FROM loyalty_rewards ORDER BY points_required ASC').all();
  const recentTransactions = db.prepare(`
    SELECT l.*, c.full_name, c.customer_code
    FROM loyalty_points_ledger l
    JOIN customers c ON c.id = l.customer_id
    ORDER BY l.created_at DESC
    LIMIT 6
  `).all();
  const ledgerByType = db.prepare(`
    SELECT tx_type, COUNT(*) AS tx_count,
           COALESCE(SUM(CASE WHEN points > 0 THEN points ELSE 0 END), 0) AS earned_pts,
           COALESCE(SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END), 0) AS redeemed_pts
    FROM loyalty_points_ledger
    GROUP BY tx_type
    ORDER BY (earned_pts + redeemed_pts) DESC
  `).all();
  const activeCampaigns = db.prepare("SELECT * FROM loyalty_campaigns WHERE status = 'Active' ORDER BY end_date ASC LIMIT 4").all();
  const earnRulesCount = db.prepare("SELECT COUNT(*) AS cnt FROM loyalty_earn_rules WHERE status = 'Active'").get().cnt;
  const redeemRulesCount = db.prepare("SELECT COUNT(*) AS cnt FROM loyalty_redeem_rules WHERE status = 'Active'").get().cnt;
  const expiringRows = db.prepare(`
    SELECT e.*, c.full_name
    FROM loyalty_expiry_records e
    JOIN customers c ON c.id = e.customer_id
    ORDER BY e.expiry_date ASC
    LIMIT 4
  `).all();

  const tierBreakdown = tiers.map((t) => {
    const tMembers = members.filter((m) => m.tier_id === t.id);
    return {
      id: t.id,
      name: t.name,
      minSpend: Number(t.min_lifetime_spend || 0),
      discountPct: Number(t.discount_pct || 0),
      pointsMultiplier: Number(t.points_multiplier || 1),
      benefits: t.benefits,
      count: tMembers.length,
      pointsBalance: tMembers.reduce((s, m) => s + Number(m.points_balance || 0), 0),
    };
  });

  const segments = [
    { label: 'Champions (200+ pts)', count: members.filter((m) => Number(m.points_balance) >= 200).length, color: '#C49A3A' },
    { label: 'Growing (50–199 pts)', count: members.filter((m) => Number(m.points_balance) >= 50 && Number(m.points_balance) < 200).length, color: '#5B4616' },
    { label: 'Starter (<50 pts)', count: members.filter((m) => Number(m.points_balance) < 50).length, color: '#9AA3AE' },
  ];

  res.json({
    kpis: {
      totalMembers: members.length,
      activeMembers: members.filter((m) => m.status === 'Active').length,
      vipMembers: members.filter((m) => m.tier_id === 'tier_gld' || m.tier_id === 'tier_plt').length,
      totalPointsEarned: members.reduce((s, m) => s + Number(m.lifetime_earned || 0), 0),
      totalPointsRedeemed: members.reduce((s, m) => s + Number(m.lifetime_redeemed || 0), 0),
      outstandingPoints: members.reduce((s, m) => s + Number(m.points_balance || 0), 0),
      rewardsRedeemed: rewards.reduce((s, r) => s + Number(r.redeemed_count || 0), 0),
      activeCampaignsCount: activeCampaigns.length,
      earnRulesCount,
      redeemRulesCount,
      expiringPointsTotal: expiringRows.reduce((s, r) => s + Number(r.points_expiring || r.points || 0), 0),
    },
    tiers,
    tierBreakdown,
    rewards,
    topMembers: members.slice(0, 5),
    recentTransactions,
    ledgerByType,
    activeCampaigns,
    expiringRows,
    segments,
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

// Extended Loyalty Endpoints
router.get('/loyalty/earn-rules', (_req, res) => {
  res.json({ rules: db.prepare('SELECT * FROM loyalty_earn_rules ORDER BY created_at DESC').all() });
});

router.post('/loyalty/earn-rules', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Code and name required.' });
  const id = uid('lern');
  db.prepare('INSERT INTO loyalty_earn_rules (id, code, name, rule_type, points_per_unit, spend_unit_lkr, tier_scope, garment_category, multiplier) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.ruleType || 'Spend Ratio', Number(b.pointsPerUnit || 1), Number(b.spendUnitLkr || 100), b.tierScope || 'All Tiers', b.garmentCategory || 'All Products', Number(b.multiplier || 1));
  res.status(201).json({ rule: db.prepare('SELECT * FROM loyalty_earn_rules WHERE id = ?').get(id) });
});

router.get('/loyalty/redeem-rules', (_req, res) => {
  res.json({ rules: db.prepare('SELECT * FROM loyalty_redeem_rules ORDER BY min_points ASC').all() });
});

router.post('/loyalty/redeem-rules', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Code and name required.' });
  const id = uid('lrdm');
  db.prepare('INSERT INTO loyalty_redeem_rules (id, code, name, redemption_type, points_value_lkr, min_points, max_points_per_invoice, max_pct_of_invoice) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.redemptionType || 'Invoice Discount', Number(b.pointsValueLkr || 5), Number(b.minPoints || 50), Number(b.maxPointsPerInvoice || 1000), Number(b.maxPctOfInvoice || 20));
  res.status(201).json({ rule: db.prepare('SELECT * FROM loyalty_redeem_rules WHERE id = ?').get(id) });
});

router.get('/loyalty/campaigns', (req, res) => {
  const { kind = '' } = req.query;
  const rows = db.prepare('SELECT * FROM loyalty_campaigns ORDER BY created_at DESC').all();
  res.json({ campaigns: kind ? rows.filter((r) => r.campaign_kind.toLowerCase().includes(kind.toLowerCase())) : rows });
});

router.post('/loyalty/campaigns', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name || !b.startDate || !b.endDate) return res.status(400).json({ message: 'Code, name, start and end dates required.' });
  const id = uid('lcmp');
  db.prepare('INSERT INTO loyalty_campaigns (id, code, name, campaign_kind, multiplier, bonus_points, target_audience, start_date, end_date, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.campaignKind || 'Bonus Points', Number(b.multiplier || 1), Number(b.bonusPoints || 0), b.targetAudience || 'All Members', b.startDate, b.endDate, b.description || '');
  res.status(201).json({ campaign: db.prepare('SELECT * FROM loyalty_campaigns WHERE id = ?').get(id) });
});

router.post('/loyalty/redeem', (req, res) => {
  const { customerId, rewardId, invoiceId = null } = req.body || {};
  if (!customerId || !rewardId) return res.status(400).json({ message: 'Customer and reward are required.' });
  const mem = db.prepare('SELECT * FROM loyalty_memberships WHERE customer_id = ?').get(customerId);
  const rwd = db.prepare('SELECT * FROM loyalty_rewards WHERE id = ?').get(rewardId);
  if (!mem || !rwd) return res.status(404).json({ message: 'Member or reward not found.' });
  if (Number(mem.points_balance) < Number(rwd.points_required)) {
    return res.status(400).json({ message: `Insufficient points. Need ${rwd.points_required}, available ${mem.points_balance}.` });
  }
  const nextBal = Number(mem.points_balance) - Number(rwd.points_required);
  const rNo = getNextNo('LY-RDM-', 'loyalty_redemptions', 'redemption_no', 100);
  const actor = req.user.fullName || req.user.username;
  db.prepare('INSERT INTO loyalty_redemptions (id, redemption_no, customer_id, reward_id, invoice_id, points_spent, value_lkr, processed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('lred'), rNo, customerId, rewardId, invoiceId, rwd.points_required, rwd.value_lkr, actor);
  db.prepare('INSERT INTO loyalty_points_ledger (id, customer_id, tx_type, points, balance_after, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('lpt'), customerId, 'Reward Redemption', -rwd.points_required, nextBal, `${rwd.name} (${rNo})`, actor);
  db.prepare('UPDATE loyalty_memberships SET points_balance=?, lifetime_redeemed=lifetime_redeemed+? WHERE customer_id=?').run(nextBal, rwd.points_required, customerId);
  db.prepare('UPDATE loyalty_rewards SET redeemed_count=redeemed_count+1 WHERE id=?').run(rewardId);
  db.prepare('UPDATE customers SET loyalty_points=? WHERE id=?').run(nextBal, customerId);
  res.status(201).json({ redemptionNo: rNo, balance: nextBal });
});

router.get('/loyalty/expiry', (_req, res) => {
  const records = db.prepare(`
    SELECT e.*, c.full_name, c.customer_code, c.phone
    FROM loyalty_expiry_records e JOIN customers c ON c.id = e.customer_id
    ORDER BY e.expiry_date ASC
  `).all();
  res.json({ records });
});

router.get('/loyalty/segments', (_req, res) => {
  const members = db.prepare(`
    SELECT m.*, c.full_name, t.name AS tier_name
    FROM loyalty_memberships m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
  `).all();
  const segments = [
    { name: 'Champions (200+ pts)', count: members.filter((m) => m.points_balance >= 200).length, action: 'Offer VIP invitations & early access' },
    { name: 'Growing Regulars (50–199 pts)', count: members.filter((m) => m.points_balance >= 50 && m.points_balance < 200).length, action: 'Trigger double-points upgrade nudge' },
    { name: 'New / Low Balance (<50 pts)', count: members.filter((m) => m.points_balance < 50).length, action: 'Send first-redemption reminder' },
  ];
  res.json({ segments, totalMembers: members.length });
});

router.get('/loyalty/analytics', (_req, res) => {
  const byTier = db.prepare(`
    SELECT COALESCE(t.name,'Unassigned') AS tier_name, COUNT(m.id) AS members,
           COALESCE(SUM(m.points_balance),0) AS balance, COALESCE(SUM(m.lifetime_earned),0) AS earned,
           COALESCE(SUM(m.lifetime_redeemed),0) AS redeemed
    FROM loyalty_memberships m LEFT JOIN loyalty_tiers t ON t.id = m.tier_id
    GROUP BY t.id
  `).all();
  const redemptions = db.prepare('SELECT * FROM loyalty_redemptions ORDER BY redeemed_at DESC LIMIT 30').all();
  res.json({ byTier, redemptions });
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
  const membership = db.prepare(`
    SELECT m.*, t.name AS tier_name, t.discount_pct, t.points_multiplier, t.free_alterations_per_year,
           t.doorstep_delivery_perk, t.card_theme, p.name AS plan_name
    FROM membership_accounts m
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.customer_id = ? AND m.status = 'Active' AND m.end_date >= ?
    LIMIT 1
  `).get(req.params.customerId, today) || null;
  res.json({ activePromos, member, membership, openTickets, rewards });
});

export default router;
