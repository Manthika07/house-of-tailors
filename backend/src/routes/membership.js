import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function nextNo(prefix, table, col, start = 100, pad = 4) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 40`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(pad, '0')}`;
}

function addMonths(dateStr, months) {
  const d = new Date(dateStr || Date.now());
  d.setMonth(d.getMonth() + Number(months || 12));
  return d.toISOString().slice(0, 10);
}

function seedMembershipData() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_tiers').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO membership_tiers (id, code, name, rank_order, min_qualifying_spend, discount_pct, points_multiplier, free_alterations_per_year, priority_appointments, doorstep_delivery_perk, card_theme, benefits_summary)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('mtier_sil', 'SILVER', 'Silver', 1, 0, 3, 1.0, 1, 0, 'Standard Fee', 'silver', 'Standard privileges, member-only offers, 1 complimentary alteration/year');
      ins.run('mtier_gld', 'GOLD', 'Gold', 2, 50000, 5, 1.25, 3, 1, '50% Off Colombo Delivery', 'gold', 'Enhanced privileges, priority appointments, exclusive offers, 3 alterations/year');
      ins.run('mtier_plt', 'PLATINUM', 'Platinum', 3, 150000, 8, 1.5, 6, 1, 'Complimentary Colombo Delivery', 'platinum', 'Elite privileges, priority production queue, special rewards, 6 alterations/year');
      ins.run('mtier_vip', 'VIP', 'VIP', 4, 300000, 12, 2.0, 12, 1, 'Free Islandwide Delivery', 'vip', 'Personalised master tailor consultation, VIP lounge fittings, exclusive VIP offers');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_plans').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO membership_plans (id, code, name, tier_id, billing_cycle, fee_lkr, validity_months, auto_renew, min_qualifying_spend, discount_pct, priority_appointments, free_alterations, exclusive_collections, doorstep_delivery_benefit, reward_multiplier, requires_approval)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('mplan_sil', 'PLN-SILVER', 'Heritage Silver Annual', 'mtier_sil', 'Annual', 5000, 12, 0, 0, 3, 0, 1, 0, 'Standard', 1.0, 0);
      ins.run('mplan_gld', 'PLN-GOLD', 'Bespoke Gold Annual', 'mtier_gld', 'Annual', 15000, 12, 1, 50000, 5, 1, 3, 1, '50% Off Colombo', 1.25, 0);
      ins.run('mplan_plt', 'PLN-PLAT', 'Atelier Platinum Annual', 'mtier_plt', 'Annual', 35000, 12, 1, 150000, 8, 1, 6, 1, 'Free Colombo', 1.5, 1);
      ins.run('mplan_vip', 'PLN-VIP', '1977 Founders VIP', 'mtier_vip', 'Annual', 75000, 12, 1, 300000, 12, 1, 12, 1, 'Free Islandwide', 2.0, 1);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_benefits').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO membership_benefits (id, code, name, category, tier_scope, value_label, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('mben_1', 'BEN-DISC', 'Member Tailoring Discount', 'Discount', 'All Tiers', '3% – 12%', 'Tiered member discount applied through the Engagement Engine (non-stackable cap applies).');
      ins.run('mben_2', 'BEN-APT', 'Priority Fitting Appointments', 'Appointments', 'Gold / Platinum / VIP', 'Priority Slot', 'First access to weekend and master tailor fitting slots.');
      ins.run('mben_3', 'BEN-ALT', 'Complimentary Alterations', 'Service', 'All Tiers', '1 – 12 / yr', 'Annual allowance of minor alterations and seam adjustments.');
      ins.run('mben_4', 'BEN-DEL', 'Doorstep Delivery Privilege', 'Delivery', 'Gold / Platinum / VIP', '50% – Free', 'Reduced or complimentary garment courier delivery.');
      ins.run('mben_5', 'BEN-COL', 'Private Collection Previews', 'Exclusive', 'Platinum / VIP', 'Early Access', 'Preview seasonal fabrics and limited Italian suiting rolls before launch.');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_accounts').get().cnt === 0) {
      const cus = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0)=0 LIMIT 4').all();
      const presets = [
        { plan: 'mplan_gld', tier: 'mtier_gld', theme: 'gold', start: '2026-06-01', end: '2027-05-31', fee: 15000, status: 'Active' },
        { plan: 'mplan_plt', tier: 'mtier_plt', theme: 'platinum', start: '2026-02-01', end: '2027-01-31', fee: 35000, status: 'Active' },
        { plan: 'mplan_sil', tier: 'mtier_sil', theme: 'silver', start: '2026-09-01', end: '2027-08-31', fee: 5000, status: 'Active' },
        { plan: 'mplan_sil', tier: 'mtier_sil', theme: 'silver', start: '2025-11-01', end: '2026-10-31', fee: 5000, status: 'Expired' },
      ];
      cus.forEach((c, idx) => {
        const p = presets[idx % presets.length];
        const mId = `macc_${idx + 1}`;
        const mNo = `HOT-MB-${String(1001 + idx).padStart(6, '0')}`;
        db.prepare(`
          INSERT OR IGNORE INTO membership_accounts (id, member_no, customer_id, plan_id, tier_id, start_date, end_date, auto_renew, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        `).run(mId, mNo, c.id, p.plan, p.tier, p.start, p.end, p.status);
        const t = db.prepare('SELECT name FROM membership_tiers WHERE id=?').get(p.tier);
        db.prepare(`
          INSERT OR IGNORE INTO membership_cards (id, card_no, member_id, customer_id, tier_name, holder_name, issued_date, valid_until, card_theme, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(uid('mcd'), `CRD-${1001 + idx}`, mId, c.id, t?.name || 'Silver', c.full_name, p.start, p.end, p.theme, p.status === 'Active' ? 'Active' : 'Expired');
        db.prepare(`
          INSERT OR IGNORE INTO membership_payments (id, receipt_no, member_id, customer_id, payment_type, amount, method, recorded_by)
          VALUES (?, ?, ?, ?, 'Registration Fee', ?, 'Card', 'Sinethyaa K.')
        `).run(uid('mpay'), `MBP-2026-${101 + idx}`, mId, c.id, p.fee);
        db.prepare(`
          INSERT OR IGNORE INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor)
          VALUES (?, ?, 'Registered', 'None', ?, 'Initial membership enrollment', 'Sinethyaa K.')
        `).run(uid('mhis'), mId, `${t?.name || 'Silver'} (${mNo})`);
      });
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_applications').get().cnt === 0) {
      const c = db.prepare('SELECT * FROM customers WHERE COALESCE(is_archived,0)=0 LIMIT 1').get();
      db.prepare(`
        INSERT INTO membership_applications (id, app_no, customer_id, applicant_name, phone, email, plan_id, status)
        VALUES ('mapp_1', 'MB-APP-101', ?, ?, ?, ?, 'mplan_vip', 'Pending')
      `).run(c?.id || null, c?.full_name || 'Prospective VIP Client', c?.phone || '+94 77 000 1977', c?.email || 'vip@houseoftailors.lk');
    }
  } catch (err) {
    console.warn('Membership seed warning:', err.message);
  }
}

seedMembershipData();

// =========================================================================
// DASHBOARD & ANALYTICS
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const members = db.prepare(`
    SELECT m.*, c.full_name, c.phone, t.name AS tier_name, t.discount_pct, p.name AS plan_name, p.fee_lkr
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    ORDER BY m.created_at DESC
  `).all();
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const payments = db.prepare('SELECT * FROM membership_payments').all();
  const pendingApps = db.prepare("SELECT COUNT(*) AS cnt FROM membership_applications WHERE status='Pending'").get().cnt;
  const tiers = db.prepare('SELECT * FROM membership_tiers ORDER BY rank_order ASC').all();

  const plans = db.prepare('SELECT * FROM membership_plans ORDER BY fee_lkr ASC').all();
  const cards = db.prepare(`
    SELECT c.*, m.member_no, ct.name AS card_type_name,
           mt.benefits_summary, t.bg_primary, t.bg_secondary, t.accent_color, t.text_color,
           t.show_photo, t.show_qr, t.show_barcode, t.show_expiry, t.show_benefits, t.front_tagline, t.back_terms
    FROM membership_cards c
    JOIN membership_accounts m ON m.id = c.member_id
    LEFT JOIN membership_tiers mt ON mt.id = m.tier_id
    LEFT JOIN membership_card_types ct ON ct.id = c.card_type_id
    LEFT JOIN membership_card_templates t ON t.id = c.template_id
    ORDER BY c.issued_date DESC LIMIT 8
  `).all();

  const tierBreakdown = tiers.map((t) => {
    const plan = plans.find((p) => p.tier_id === t.id);
    return {
      id: t.id,
      tier: t.name,
      code: t.code,
      theme: t.card_theme || t.code.toLowerCase(),
      discountPct: t.discount_pct,
      pointsMultiplier: t.points_multiplier,
      freeAlterations: t.free_alterations_per_year,
      priorityAppointments: Boolean(t.priority_appointments),
      doorstepPerk: t.doorstep_delivery_perk,
      benefitsSummary: t.benefits_summary,
      annualFee: plan ? Number(plan.fee_lkr || 0) : 0,
      count: members.filter((m) => m.tier_id === t.id).length,
      activeCount: members.filter((m) => m.tier_id === t.id && m.status === 'Active').length,
    };
  });

  // Real 12-month cumulative enrollment series derived from membership start_date
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const growthSeries = months.map((label, idx) => {
    const monthEnd = `2026-${String(idx + 1).padStart(2, '0')}-31`;
    const total = members.filter((m) => String(m.start_date || '2026-01-01') <= monthEnd).length;
    const active = members.filter((m) => String(m.start_date || '2026-01-01') <= monthEnd && m.status === 'Active').length;
    return { label, total, active };
  });

  res.json({
    kpis: {
      totalMembers: members.length,
      activeMembers: members.filter((m) => m.status === 'Active').length,
      expiringSoon: members.filter((m) => m.status === 'Active' && m.end_date >= today && m.end_date <= in30).length,
      expired: members.filter((m) => m.status === 'Expired' || (m.status === 'Active' && m.end_date < today)).length,
      suspendedOrCancelled: members.filter((m) => ['Suspended', 'Cancelled'].includes(m.status)).length,
      pendingApprovals: pendingApps,
      membershipRevenue: r2(payments.reduce((s, p) => s + Number(p.amount || 0), 0)),
      activePlans: db.prepare("SELECT COUNT(*) AS cnt FROM membership_plans WHERE status='Active'").get().cnt,
    },
    tierBreakdown,
    growthSeries,
    previewCards: cards,
    recentMembers: members.slice(0, 6),
  });
});

router.get('/analytics', (_req, res) => {
  const byPlan = db.prepare(`
    SELECT p.name AS plan_name, t.name AS tier_name, COUNT(m.id) AS members,
           COALESCE(SUM(mp.amount), 0) AS revenue
    FROM membership_plans p
    LEFT JOIN membership_tiers t ON t.id = p.tier_id
    LEFT JOIN membership_accounts m ON m.plan_id = p.id
    LEFT JOIN membership_payments mp ON mp.member_id = m.id
    GROUP BY p.id
    ORDER BY revenue DESC
  `).all();
  const byStatus = db.prepare('SELECT status, COUNT(*) AS count FROM membership_accounts GROUP BY status').all();
  const totalRevenue = r2(db.prepare('SELECT COALESCE(SUM(amount),0) AS s FROM membership_payments').get().s);
  res.json({ byPlan, byStatus, totalRevenue });
});

// =========================================================================
// MEMBERS CRUD, LIFECYCLE, UPGRADES, DOWNGRADES, RENEWALS
// =========================================================================
router.get('/members', (req, res) => {
  const {
    status = '',
    tierId = '',
    planId = '',
    cardStatus = '',
    startDate = '',
    endDate = '',
    branchName = '',
    autoRenew = '',
    search = '',
  } = req.query;

  const allRows = db.prepare(`
    SELECT m.*, c.full_name, c.customer_code, c.phone, c.email,
           t.name AS tier_name, t.discount_pct, t.card_theme, t.points_multiplier,
           p.name AS plan_name, p.fee_lkr, p.free_alterations,
           (SELECT mc.id FROM membership_cards mc WHERE mc.member_id = m.id ORDER BY mc.issued_date DESC, mc.rowid DESC LIMIT 1) AS card_id,
           (SELECT mc.card_no FROM membership_cards mc WHERE mc.member_id = m.id ORDER BY mc.issued_date DESC, mc.rowid DESC LIMIT 1) AS card_no,
           (SELECT mc.status FROM membership_cards mc WHERE mc.member_id = m.id ORDER BY mc.issued_date DESC, mc.rowid DESC LIMIT 1) AS card_status,
           (SELECT COUNT(*) FROM orders o WHERE o.customer_id = m.customer_id) AS orders_count,
           COALESCE((SELECT SUM(o.total_amount) FROM orders o WHERE o.customer_id = m.customer_id), 0) AS total_spending
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    ORDER BY m.created_at DESC
  `).all();

  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);
  const pendingApprovals = db.prepare("SELECT COUNT(*) AS cnt FROM membership_applications WHERE status='Pending'").get().cnt;
  const membershipRevenue = r2(db.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM membership_payments').get().s);

  const summary = {
    totalMembers: allRows.length,
    activeMembers: allRows.filter((r) => r.status === 'Active').length,
    newThisMonth: allRows.filter((r) => String(r.start_date || '').startsWith(monthPrefix) || String(r.created_at || '').startsWith(monthPrefix)).length,
    expiringNext30: allRows.filter((r) => r.status === 'Active' && r.end_date >= today && r.end_date <= in30).length,
    expiredMembers: allRows.filter((r) => r.status === 'Expired' || (r.status === 'Active' && r.end_date < today)).length,
    suspendedMembers: allRows.filter((r) => r.status === 'Suspended').length,
    pendingApprovals,
    membershipRevenue,
  };

  let rows = allRows;
  if (status === 'inactive') rows = rows.filter((r) => ['Suspended', 'Cancelled', 'Expired'].includes(r.status));
  else if (status === 'Expiring') rows = rows.filter((r) => r.status === 'Active' && r.end_date >= today && r.end_date <= in30);
  else if (status) rows = rows.filter((r) => r.status === status);

  if (tierId) rows = rows.filter((r) => r.tier_id === tierId);
  if (planId) rows = rows.filter((r) => r.plan_id === planId);
  if (cardStatus === 'None') rows = rows.filter((r) => !r.card_status);
  else if (cardStatus) rows = rows.filter((r) => r.card_status === cardStatus);
  if (startDate) rows = rows.filter((r) => String(r.start_date || '') >= startDate);
  if (endDate) rows = rows.filter((r) => String(r.end_date || '') <= endDate);
  if (branchName) rows = rows.filter((r) => String(r.branch_name || '') === branchName);
  if (autoRenew === '1' || autoRenew === '0') rows = rows.filter((r) => String(r.auto_renew ? 1 : 0) === autoRenew);

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((r) =>
      `${r.member_no} ${r.full_name} ${r.phone || ''} ${r.email || ''} ${r.plan_name || ''} ${r.card_no || ''}`
        .toLowerCase()
        .includes(q)
    );
  }

  const tiers = db.prepare('SELECT id, name, code FROM membership_tiers ORDER BY rank_order ASC').all();
  const plans = db.prepare('SELECT id, name, code FROM membership_plans ORDER BY fee_lkr ASC').all();
  const branches = [...new Set(allRows.map((r) => r.branch_name).filter(Boolean))];

  res.json({ members: rows, summary, filterOptions: { tiers, plans, branches } });
});

router.post('/members/bulk-status', (req, res) => {
  const { memberIds = [], status, reason = 'Bulk status update from directory' } = req.body || {};
  const allowed = ['Active', 'Suspended', 'Cancelled', 'Expired'];
  if (!Array.isArray(memberIds) || memberIds.length === 0) return res.status(400).json({ message: 'Select at least one member.' });
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status.' });
  const actor = req.user.fullName || req.user.username;
  let updated = 0;
  for (const id of memberIds) {
    const m = db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(id);
    if (!m) continue;
    db.prepare('UPDATE membership_accounts SET status = ? WHERE id = ?').run(status, m.id);
    db.prepare('UPDATE membership_cards SET status = ? WHERE member_id = ?').run(status === 'Active' ? 'Active' : status, m.id);
    db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mhis'), m.id, 'Bulk Status', m.status, status, reason, actor);
    updated += 1;
  }
  logAudit(actor, `Bulk Membership ${status}`, 'Membership', `${updated} member(s): ${reason}`);
  res.json({ updated, status });
});

router.post('/members/bulk-renew', (req, res) => {
  const { memberIds = [], months = 12, paymentMethod = 'Cash' } = req.body || {};
  if (!Array.isArray(memberIds) || memberIds.length === 0) return res.status(400).json({ message: 'Select at least one member.' });
  const actor = req.user.fullName || req.user.username;
  const today = new Date().toISOString().slice(0, 10);
  let renewed = 0;
  for (const id of memberIds) {
    const m = db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(id);
    if (!m) continue;
    const baseDate = m.end_date > today ? m.end_date : today;
    const newEnd = addMonths(baseDate, months);
    const rNo = nextNo('REN-', 'membership_renewals', 'renewal_no', 100, 4);
    db.prepare('INSERT INTO membership_renewals (id, renewal_no, member_id, old_end_date, new_end_date, fee_lkr, payment_method, processed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mren'), rNo, m.id, m.end_date, newEnd, 0, paymentMethod, actor);
    db.prepare("UPDATE membership_accounts SET end_date=?, status='Active', alterations_used=0 WHERE id=?").run(newEnd, m.id);
    db.prepare("UPDATE membership_cards SET valid_until=?, status='Active' WHERE member_id=?").run(newEnd, m.id);
    db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mhis'), m.id, 'Bulk Renewed', m.end_date, newEnd, `Bulk renewed ${months}m (${rNo})`, actor);
    renewed += 1;
  }
  logAudit(actor, 'Bulk Membership Renew', 'Membership', `${renewed} member(s) renewed by ${months}m`);
  res.json({ renewed, months });
});

router.post('/members/bulk-generate-cards', (req, res) => {
  const { memberIds = [] } = req.body || {};
  if (!Array.isArray(memberIds) || memberIds.length === 0) return res.status(400).json({ message: 'Select at least one member.' });
  const actor = req.user.fullName || req.user.username;
  let created = 0;
  let skipped = 0;
  for (const id of memberIds) {
    const m = db.prepare(`
      SELECT m.*, c.full_name, t.name AS tier_name, t.card_theme
      FROM membership_accounts m
      JOIN customers c ON c.id = m.customer_id
      LEFT JOIN membership_tiers t ON t.id = m.tier_id
      WHERE m.id = ?
    `).get(id);
    if (!m) continue;
    const existing = db.prepare("SELECT id FROM membership_cards WHERE member_id = ? AND status = 'Active'").get(m.id);
    if (existing) { skipped += 1; continue; }
    const cardNo = nextNo('CRD-', 'membership_cards', 'card_no', 1004, 4);
    db.prepare(`
      INSERT INTO membership_cards (id, card_no, member_id, customer_id, tier_name, holder_name, issued_date, valid_until, card_theme, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uid('mcd'), cardNo, m.id, m.customer_id, m.tier_name || 'Silver', m.full_name, new Date().toISOString().slice(0, 10), m.end_date, m.card_theme || 'silver', 'Active');
    db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mhis'), m.id, 'Card Generated', 'None', cardNo, 'Generated via bulk action', actor);
    created += 1;
  }
  logAudit(actor, 'Bulk Generate Cards', 'Membership', `Created ${created}, skipped ${skipped}`);
  res.json({ created, skipped });
});

router.get('/members/:id', (req, res) => {
  const member = db.prepare(`
    SELECT m.*, c.full_name, c.customer_code, c.phone, c.email, c.loyalty_points,
           t.name AS tier_name, t.discount_pct, t.card_theme, t.points_multiplier, t.free_alterations_per_year, t.doorstep_delivery_perk,
           p.name AS plan_name, p.fee_lkr, p.validity_months, p.cancellation_policy
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.id = ? OR m.member_no = ? OR m.customer_id = ?
  `).get(req.params.id, req.params.id, req.params.id);
  if (!member) return res.status(404).json({ message: 'Member not found.' });
  const cards = db.prepare('SELECT * FROM membership_cards WHERE member_id = ? ORDER BY issued_date DESC').all(member.id);
  const renewals = db.prepare('SELECT * FROM membership_renewals WHERE member_id = ? ORDER BY renewed_at DESC').all(member.id);
  const payments = db.prepare('SELECT * FROM membership_payments WHERE member_id = ? ORDER BY paid_at DESC').all(member.id);
  const history = db.prepare('SELECT * FROM membership_history WHERE member_id = ? ORDER BY created_at DESC').all(member.id);
  res.json({ member, cards, renewals, payments, history });
});

// 12-Tab Full Enterprise Member Profile (linked to Customer, Orders, Appointments, Loyalty, Benefits)
router.get('/members/:id/full', (req, res) => {
  const member = db.prepare(`
    SELECT m.*, c.full_name, c.customer_code, c.phone, c.email, c.gender, c.address, c.loyalty_points,
           t.name AS tier_name, t.discount_pct, t.card_theme, t.points_multiplier, t.free_alterations_per_year,
           t.doorstep_delivery_perk, t.priority_appointments, t.benefits_summary,
           p.name AS plan_name, p.fee_lkr, p.validity_months, p.cancellation_policy
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.id = ? OR m.member_no = ? OR m.customer_id = ?
  `).get(req.params.id, req.params.id, req.params.id);
  if (!member) return res.status(404).json({ message: 'Member not found.' });

  const cards = db.prepare('SELECT * FROM membership_cards WHERE member_id=? ORDER BY issued_date DESC').all(member.id);
  const benefits = db.prepare('SELECT * FROM membership_benefits WHERE status=\'Active\'').all();
  const payments = db.prepare('SELECT * FROM membership_payments WHERE member_id=? ORDER BY paid_at DESC').all(member.id);
  const renewals = db.prepare('SELECT * FROM membership_renewals WHERE member_id=? ORDER BY renewed_at DESC').all(member.id);
  const history = db.prepare('SELECT * FROM membership_history WHERE member_id=? ORDER BY created_at DESC').all(member.id);
  const upgrades = history.filter((h) => ['Upgrade', 'Downgrade'].includes(h.event_type));
  const loyaltyLedger = db.prepare('SELECT * FROM loyalty_points_ledger WHERE customer_id=? ORDER BY created_at DESC LIMIT 30').all(member.customer_id);
  const orders = db.prepare('SELECT id, order_no, garment_type, status, total_amount, due_date FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 20').all(member.customer_id);
  const appointments = db.prepare('SELECT id, appointment_type, appointment_date, appointment_time, assigned_staff, status FROM appointments WHERE customer_id=? ORDER BY appointment_date DESC LIMIT 20').all(member.customer_id);

  res.json({ member, cards, benefits, payments, renewals, upgrades, history, loyaltyLedger, orders, appointments });
});

router.post('/register', (req, res) => {
  const b = req.body || {};
  if (!b.customerId || !b.planId) return res.status(400).json({ message: 'Customer and membership plan are required.' });
  const cus = db.prepare('SELECT * FROM customers WHERE id = ?').get(b.customerId);
  const plan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(b.planId);
  if (!cus || !plan) return res.status(404).json({ message: 'Customer or plan not found.' });
  const existing = db.prepare("SELECT * FROM membership_accounts WHERE customer_id = ? AND status = 'Active'").get(b.customerId);
  if (existing) return res.status(409).json({ message: `Customer already has an active membership (${existing.member_no}). Use Upgrade/Renew instead.` });

  const tier = db.prepare('SELECT * FROM membership_tiers WHERE id = ?').get(plan.tier_id);
  const startDate = b.startDate || new Date().toISOString().slice(0, 10);
  const endDate = addMonths(startDate, plan.validity_months || 12);
  const memberId = uid('macc');
  const memberNo = nextNo('HOT-MB-', 'membership_accounts', 'member_no', 1004, 6);
  const initialStatus = plan.requires_approval ? 'Pending Approval' : 'Active';
  const actor = req.user.fullName || req.user.username;

  db.prepare(`
    INSERT INTO membership_accounts (id, member_no, customer_id, plan_id, tier_id, branch_name, start_date, end_date, auto_renew, status, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(memberId, memberNo, cus.id, plan.id, plan.tier_id, b.branchName || 'Colombo 07 - Flagship', startDate, endDate, b.autoRenew ? 1 : 0, initialStatus, b.notes || '', actor);

  const cardNo = nextNo('CRD-', 'membership_cards', 'card_no', 1004, 4);
  db.prepare(`
    INSERT INTO membership_cards (id, card_no, member_id, customer_id, tier_name, holder_name, issued_date, valid_until, card_theme, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('mcd'), cardNo, memberId, cus.id, tier?.name || 'Silver', cus.full_name, startDate, endDate, tier?.card_theme || 'silver', initialStatus === 'Active' ? 'Active' : 'Pending');

  const feePaid = Number(b.feePaid ?? plan.fee_lkr ?? 0);
  if (feePaid > 0) {
    const rcpNo = nextNo('MBP-2026-', 'membership_payments', 'receipt_no', 105, 3);
    db.prepare(`
      INSERT INTO membership_payments (id, receipt_no, member_id, customer_id, payment_type, amount, method, reference_no, recorded_by)
      VALUES (?, ?, ?, ?, 'Registration Fee', ?, ?, ?, ?)
    `).run(uid('mpay'), rcpNo, memberId, cus.id, feePaid, b.paymentMethod || 'Cash', b.referenceNo || '', actor);
  }

  db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mhis'), memberId, 'Registered', 'None', `${plan.name} (${memberNo})`, b.notes || 'New membership enrollment', actor);
  logAudit(actor, 'Registered Member', 'Membership', `${memberNo} - ${cus.full_name}`);
  res.status(201).json({ member: db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(memberId), cardNo });
});

router.put('/members/:id/status', (req, res) => {
  const { status, reason = '' } = req.body || {};
  const allowed = ['Active', 'Suspended', 'Cancelled', 'Expired'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid status.' });
  if (!reason.trim()) return res.status(400).json({ message: 'A reason is required for membership status changes.' });
  const m = db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(req.params.id);
  if (!m) return res.status(404).json({ message: 'Member not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare('UPDATE membership_accounts SET status = ? WHERE id = ?').run(status, m.id);
  db.prepare('UPDATE membership_cards SET status = ? WHERE member_id = ?').run(status === 'Active' ? 'Active' : status, m.id);
  db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mhis'), m.id, 'Status Change', m.status, status, reason, actor);
  logAudit(actor, `Membership ${status}`, 'Membership', `${m.member_no}: ${reason}`);
  res.json({ ok: true });
});

function changeMemberPlan(req, res, eventType) {
  const { memberId, newPlanId, feeLkr = 0, paymentMethod = 'Cash', reason = '' } = req.body || {};
  if (!memberId || !newPlanId) return res.status(400).json({ message: 'Member and target plan are required.' });
  const m = db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(memberId);
  const oldPlan = m ? db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(m.plan_id) : null;
  const newPlan = db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(newPlanId);
  if (!m || !newPlan) return res.status(404).json({ message: 'Member or target plan not found.' });
  if (m.plan_id === newPlan.id) return res.status(400).json({ message: 'Member is already on this plan.' });

  const oldTier = db.prepare('SELECT * FROM membership_tiers WHERE id = ?').get(m.tier_id);
  const newTier = db.prepare('SELECT * FROM membership_tiers WHERE id = ?').get(newPlan.tier_id);
  if (eventType === 'Upgrade' && Number(newTier?.rank_order || 0) < Number(oldTier?.rank_order || 0)) {
    return res.status(400).json({ message: 'Target plan is a lower tier. Use Downgrade instead.' });
  }
  if (eventType === 'Downgrade' && Number(newTier?.rank_order || 0) > Number(oldTier?.rank_order || 0)) {
    return res.status(400).json({ message: 'Target plan is a higher tier. Use Upgrade instead.' });
  }

  const actor = req.user.fullName || req.user.username;
  db.prepare('UPDATE membership_accounts SET plan_id=?, tier_id=? WHERE id=?').run(newPlan.id, newPlan.tier_id, m.id);
  db.prepare('UPDATE membership_cards SET tier_name=?, card_theme=? WHERE member_id=?').run(newTier?.name || 'Silver', newTier?.card_theme || 'silver', m.id);
  if (Number(feeLkr) > 0) {
    const rcpNo = nextNo('MBP-2026-', 'membership_payments', 'receipt_no', 105, 3);
    db.prepare('INSERT INTO membership_payments (id, receipt_no, member_id, customer_id, payment_type, amount, method, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mpay'), rcpNo, m.id, m.customer_id, `${eventType} Fee`, Number(feeLkr), paymentMethod, actor);
  }
  db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mhis'), m.id, eventType, oldPlan?.name || m.plan_id, newPlan.name, reason || `Plan ${eventType.toLowerCase()}`, actor);
  res.json({ ok: true });
}

router.post('/upgrades', (req, res) => changeMemberPlan(req, res, 'Upgrade'));
router.post('/downgrades', (req, res) => changeMemberPlan(req, res, 'Downgrade'));

router.get('/renewals', (_req, res) => {
  const renewals = db.prepare(`
    SELECT r.*, m.member_no, c.full_name
    FROM membership_renewals r
    JOIN membership_accounts m ON m.id = r.member_id
    JOIN customers c ON c.id = m.customer_id
    ORDER BY r.renewed_at DESC
  `).all();
  res.json({ renewals });
});

router.post('/renewals', (req, res) => {
  const { memberId, months = 12, feeLkr = 0, paymentMethod = 'Cash' } = req.body || {};
  const m = db.prepare('SELECT * FROM membership_accounts WHERE id = ?').get(memberId);
  if (!m) return res.status(404).json({ message: 'Member not found.' });
  const baseDate = m.end_date > new Date().toISOString().slice(0, 10) ? m.end_date : new Date().toISOString().slice(0, 10);
  const newEnd = addMonths(baseDate, months);
  const rNo = nextNo('REN-', 'membership_renewals', 'renewal_no', 100, 4);
  const actor = req.user.fullName || req.user.username;

  db.prepare('INSERT INTO membership_renewals (id, renewal_no, member_id, old_end_date, new_end_date, fee_lkr, payment_method, processed_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mren'), rNo, m.id, m.end_date, newEnd, Number(feeLkr || 0), paymentMethod, actor);
  db.prepare("UPDATE membership_accounts SET end_date=?, status='Active', alterations_used=0 WHERE id=?").run(newEnd, m.id);
  db.prepare("UPDATE membership_cards SET valid_until=?, status='Active' WHERE member_id=?").run(newEnd, m.id);
  if (Number(feeLkr) > 0) {
    const rcpNo = nextNo('MBP-2026-', 'membership_payments', 'receipt_no', 105, 3);
    db.prepare('INSERT INTO membership_payments (id, receipt_no, member_id, customer_id, payment_type, amount, method, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mpay'), rcpNo, m.id, m.customer_id, 'Renewal Fee', Number(feeLkr), paymentMethod, actor);
  }
  db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mhis'), m.id, 'Renewed', m.end_date, newEnd, `Renewed for ${months} months (${rNo})`, actor);
  res.status(201).json({ renewalNo: rNo, newEndDate: newEnd });
});

// =========================================================================
// PLANS, TIERS, BENEFITS, CARDS, APPLICATIONS, PAYMENTS, EXPIRY, HISTORY
// =========================================================================
router.get('/tiers', (_req, res) => {
  res.json({ tiers: db.prepare('SELECT * FROM membership_tiers ORDER BY rank_order ASC').all() });
});

router.put('/tiers/:id', (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE membership_tiers SET min_qualifying_spend=?, discount_pct=?, points_multiplier=?, free_alterations_per_year=?, priority_appointments=?, doorstep_delivery_perk=?, benefits_summary=? WHERE id=?')
    .run(Number(b.minQualifyingSpend || 0), Number(b.discountPct || 0), Number(b.pointsMultiplier || 1), Number(b.freeAlterations || 0), b.priorityAppointments ? 1 : 0, b.doorstepDeliveryPerk || 'Standard Fee', b.benefitsSummary || '', req.params.id);
  res.json({ ok: true });
});

router.get('/plans', (_req, res) => {
  const plans = db.prepare(`
    SELECT p.*, t.name AS tier_name, t.card_theme
    FROM membership_plans p LEFT JOIN membership_tiers t ON t.id = p.tier_id
    ORDER BY p.fee_lkr ASC
  `).all();
  res.json({ plans });
});

router.post('/plans', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Plan code and name are required.' });
  const id = uid('mplan');
  try {
    db.prepare(`
      INSERT INTO membership_plans (id, code, name, tier_id, billing_cycle, fee_lkr, validity_months, auto_renew, discount_pct, priority_appointments, free_alterations, reward_multiplier, requires_approval)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, String(b.code).toUpperCase(), b.name, b.tierId || 'mtier_sil', b.billingCycle || 'Annual', Number(b.feeLkr || 0), Number(b.validityMonths || 12), b.autoRenew ? 1 : 0, Number(b.discountPct || 0), b.priorityAppointments ? 1 : 0, Number(b.freeAlterations || 0), Number(b.rewardMultiplier || 1), b.requiresApproval ? 1 : 0);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Plan code already exists.' });
    throw err;
  }
  res.status(201).json({ plan: db.prepare('SELECT * FROM membership_plans WHERE id = ?').get(id) });
});

router.get('/benefits', (_req, res) => {
  res.json({ benefits: db.prepare('SELECT * FROM membership_benefits ORDER BY code ASC').all() });
});

router.post('/benefits', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Benefit code and name are required.' });
  const id = uid('mben');
  db.prepare('INSERT INTO membership_benefits (id, code, name, category, tier_scope, value_label, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, String(b.code).toUpperCase(), b.name, b.category || 'Discount', b.tierScope || 'All Tiers', b.valueLabel || '', b.description || '');
  res.status(201).json({ benefit: db.prepare('SELECT * FROM membership_benefits WHERE id = ?').get(id) });
});

router.get('/cards', (_req, res) => {
  const cards = db.prepare(`
    SELECT c.*, m.member_no, m.status AS member_status
    FROM membership_cards c JOIN membership_accounts m ON m.id = c.member_id
    ORDER BY c.issued_date DESC
  `).all();
  res.json({ cards });
});

router.get('/applications', (_req, res) => {
  const applications = db.prepare(`
    SELECT a.*, p.name AS plan_name, p.fee_lkr
    FROM membership_applications a LEFT JOIN membership_plans p ON p.id = a.plan_id
    ORDER BY a.submitted_at DESC
  `).all();
  res.json({ applications });
});

router.put('/applications/:id', (req, res) => {
  const { status, reviewNote = '' } = req.body || {};
  if (!['Approved', 'Rejected'].includes(status)) return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare("UPDATE membership_applications SET status=?, reviewed_by=?, review_note=?, decided_at=datetime('now') WHERE id=?")
    .run(status, actor, reviewNote, req.params.id);
  res.json({ ok: true });
});

router.get('/expiry', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const in60 = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const members = db.prepare(`
    SELECT m.*, c.full_name, c.phone, t.name AS tier_name, p.name AS plan_name, p.fee_lkr
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.status IN ('Expired','Active') AND m.end_date <= ?
    ORDER BY m.end_date ASC
  `).all(in60);
  res.json({ members, today });
});

router.get('/payments', (_req, res) => {
  const payments = db.prepare(`
    SELECT mp.*, m.member_no, c.full_name
    FROM membership_payments mp
    JOIN membership_accounts m ON m.id = mp.member_id
    JOIN customers c ON c.id = mp.customer_id
    ORDER BY mp.paid_at DESC
  `).all();
  res.json({ payments });
});

router.get('/history', (_req, res) => {
  const history = db.prepare(`
    SELECT h.*, m.member_no, c.full_name
    FROM membership_history h
    JOIN membership_accounts m ON m.id = h.member_id
    JOIN customers c ON c.id = m.customer_id
    ORDER BY h.created_at DESC LIMIT 150
  `).all();
  res.json({ history });
});

// =========================================================================
// SHARED CUSTOMER ENGAGEMENT ENGINE (Single Source of Validation Truth!)
// Prevents unauthorized stacking, validates max discount cap, coupons,
// loyalty point redemption limits, and active membership discounts.
// =========================================================================
router.post('/evaluate', (req, res) => {
  const { customerId, subtotal = 0, promoId = null, couponCode = '', applyMembership = false, redeemPoints = 0, maxCapPct = 30 } = req.body || {};
  const sub = Math.max(0, r2(subtotal));
  const today = new Date().toISOString().slice(0, 10);
  const breakdown = [];
  const warnings = [];
  let running = sub;
  let nonStackableApplied = false;

  // 1. Promotion Campaign check
  if (promoId) {
    const p = db.prepare("SELECT * FROM promotion_campaigns WHERE (id=? OR code=?) AND status='Active' AND start_date <= ? AND end_date >= ?").get(promoId, promoId, today, today);
    if (!p) warnings.push('Selected promotion is not active or outside valid dates.');
    else if (sub < Number(p.min_purchase || 0)) warnings.push(`Promotion ${p.code} requires minimum spend of LKR ${p.min_purchase}.`);
    else {
      let amt = String(p.campaign_type).toLowerCase().includes('percent') ? r2((sub * Number(p.discount_value || 0)) / 100) : r2(p.discount_value || 0);
      if (Number(p.max_discount || 0) > 0) amt = Math.min(amt, Number(p.max_discount));
      amt = Math.min(running, amt);
      breakdown.push({ source: 'Promotion', code: p.code, label: p.name, amount: amt, stackable: Boolean(p.is_stackable) });
      running = r2(running - amt);
      if (!p.is_stackable) nonStackableApplied = true;
    }
  }

  // 2. Coupon Code check
  if (couponCode && String(couponCode).trim()) {
    const c = db.prepare("SELECT * FROM promotion_coupons WHERE code=? AND status='Active'").get(String(couponCode).trim().toUpperCase());
    if (!c) warnings.push(`Coupon "${couponCode}" not found or inactive.`);
    else if (c.expires_at && c.expires_at < today) warnings.push(`Coupon ${c.code} has expired.`);
    else if (Number(c.usage_limit) > 0 && Number(c.used_count) >= Number(c.usage_limit)) warnings.push(`Coupon ${c.code} reached maximum redemptions.`);
    else if (sub < Number(c.min_purchase || 0)) warnings.push(`Coupon ${c.code} requires minimum spend of LKR ${c.min_purchase}.`);
    else if (nonStackableApplied) warnings.push(`Coupon ${c.code} cannot stack with the active non-stackable promotion.`);
    else {
      let amt = c.discount_type === 'Percentage' ? r2((running * Number(c.discount_value || 0)) / 100) : r2(c.discount_value || 0);
      if (Number(c.max_discount || 0) > 0) amt = Math.min(amt, Number(c.max_discount));
      amt = Math.min(running, amt);
      breakdown.push({ source: 'Coupon', code: c.code, label: `Coupon ${c.code}`, amount: amt, stackable: false });
      running = r2(running - amt);
      nonStackableApplied = true;
    }
  }

  // 3. Membership Tier Benefit check
  if (applyMembership && customerId) {
    const mem = db.prepare(`
      SELECT m.*, t.name AS tier_name, t.discount_pct
      FROM membership_accounts m JOIN membership_tiers t ON t.id = m.tier_id
      WHERE m.customer_id = ? AND m.status = 'Active' AND m.end_date >= ?
    `).get(customerId, today);
    if (!mem) warnings.push('Customer does not have an active, unexpired membership.');
    else if (nonStackableApplied) warnings.push(`${mem.tier_name} membership discount blocked: cannot stack with non-stackable offer.`);
    else {
      const amt = Math.min(running, r2((running * Number(mem.discount_pct || 0)) / 100));
      breakdown.push({ source: 'Membership', code: mem.member_no, label: `${mem.tier_name} Member (${mem.discount_pct}%)`, amount: amt, stackable: false });
      running = r2(running - amt);
    }
  }

  // 4. Loyalty Points Redemption check (enforces balance + min/max rules)
  const reqPts = Math.floor(Number(redeemPoints || 0));
  if (reqPts > 0 && customerId) {
    const lm = db.prepare('SELECT * FROM loyalty_memberships WHERE customer_id = ?').get(customerId);
    const rule = db.prepare("SELECT * FROM loyalty_redeem_rules WHERE status='Active' ORDER BY min_points ASC LIMIT 1").get();
    const minPts = rule ? Number(rule.min_points) : 50;
    const maxPts = rule ? Number(rule.max_points_per_invoice) : 1000;
    const valPerPt = rule ? Number(rule.points_value_lkr) : 5;
    if (!lm || reqPts > Number(lm.points_balance)) warnings.push(`Insufficient loyalty points (available: ${lm?.points_balance || 0} pts).`);
    else if (reqPts < minPts) warnings.push(`Minimum ${minPts} points required to redeem.`);
    else if (reqPts > maxPts) warnings.push(`Maximum ${maxPts} points allowed per invoice.`);
    else {
      const amt = Math.min(running, r2(reqPts * valPerPt));
      breakdown.push({ source: 'Loyalty', code: `${reqPts} PTS`, label: `Redeem ${reqPts} pts`, amount: amt, stackable: true });
      running = r2(running - amt);
    }
  }

  // 5. Enforce global maximum discount cap
  let totalDiscount = r2(breakdown.reduce((s, b) => s + b.amount, 0));
  const capAmount = r2((sub * Number(maxCapPct || 30)) / 100);
  if (totalDiscount > capAmount) {
    warnings.push(`Total discount capped at ${maxCapPct}% (${capAmount.toLocaleString()} LKR) per company policy.`);
    totalDiscount = capAmount;
  }

  res.json({
    subtotal: sub,
    breakdown,
    totalDiscount,
    finalSubtotal: r2(Math.max(0, sub - totalDiscount)),
    capAmount,
    warnings,
  });
});

// =========================================================================
// ENTERPRISE MEMBERSHIP INTELLIGENCE, AUTOMATION, FRAUD, GROUPS & REFERRALS
// =========================================================================
function seedEnterpriseMembership() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_settings').get().cnt === 0) {
      db.prepare('INSERT INTO membership_settings (id) VALUES (?)').run('default');
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_group_accounts').get().cnt === 0) {
      const m = db.prepare('SELECT id FROM membership_accounts LIMIT 1').get();
      db.prepare("INSERT INTO membership_group_accounts (id, group_code, group_type, group_name, primary_member_id, max_members, linked_count, company_reg_no) VALUES ('mgrp_1', 'GRP-CORP-01', 'Corporate', 'Ceylon Heritage Holdings', ?, 10, 3, 'PV-881977')").run(m?.id || null);
      db.prepare("INSERT INTO membership_group_accounts (id, group_code, group_type, group_name, primary_member_id, max_members, linked_count) VALUES ('mgrp_2', 'GRP-FAM-01', 'Family', 'Perera Family Account', ?, 5, 2)").run(m?.id || null);
    }
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_referrals').get().cnt === 0) {
      const c = db.prepare('SELECT id, full_name FROM customers WHERE COALESCE(is_archived,0)=0 LIMIT 1').get();
      if (c) {
        db.prepare("INSERT INTO membership_referrals (id, ref_code, referrer_customer_id, referrer_name, referred_name, referred_phone, reward_points, status) VALUES ('mref_1', 'REF-1001', ?, ?, 'Kasun Wickramasinghe', '+94 77 889 1977', 100, 'Pending')").run(c.id, c.full_name);
      }
    }
  } catch (err) {
    console.warn('Enterprise membership seed warning:', err.message);
  }
}
seedEnterpriseMembership();

// 1. Automated Expiry Check (real atomic update + audit log)
router.post('/enterprise/run-expiry-check', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const actor = req.user.fullName || req.user.username;
  const expiredRows = db.prepare("SELECT * FROM membership_accounts WHERE status='Active' AND end_date < ?").all(today);
  for (const m of expiredRows) {
    db.prepare("UPDATE membership_accounts SET status='Expired' WHERE id=?").run(m.id);
    db.prepare("UPDATE membership_cards SET status='Expired' WHERE member_id=? AND status='Active'").run(m.id);
    db.prepare('INSERT INTO membership_history (id, member_id, event_type, old_value, new_value, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('mhis'), m.id, 'Auto-Expired', 'Active', 'Expired', `End date ${m.end_date} passed`, actor);
  }
  const expiringSoon = db.prepare("SELECT * FROM membership_accounts WHERE status='Active' AND end_date >= ? AND end_date <= ?").all(today, in30);
  res.json({ expiredUpdated: expiredRows.length, expiringSoonCount: expiringSoon.length, checkedAt: new Date().toISOString() });
});

// 2. Plan / Tier Recommendations based on real customer spend
router.get('/enterprise/recommendations', (_req, res) => {
  const members = db.prepare(`
    SELECT m.id, m.member_no, m.customer_id, c.full_name, t.name AS current_tier, t.rank_order,
           COALESCE((SELECT SUM(total_amount) FROM orders o WHERE o.customer_id = m.customer_id), 0) AS lifetime_spend
    FROM membership_accounts m
    JOIN customers c ON c.id = m.customer_id
    LEFT JOIN membership_tiers t ON t.id = m.tier_id
  `).all();
  const tiers = db.prepare('SELECT * FROM membership_tiers ORDER BY min_qualifying_spend DESC').all();
  const recommendations = members.map((m) => {
    const suggested = tiers.find((t) => Number(m.lifetime_spend) >= Number(t.min_qualifying_spend));
    const shouldUpgrade = suggested && Number(suggested.rank_order) > Number(m.rank_order || 0);
    return {
      memberId: m.id, memberNo: m.member_no, customerName: m.full_name,
      currentTier: m.current_tier, lifetimeSpend: r2(m.lifetime_spend),
      recommendedTier: suggested?.name || m.current_tier,
      action: shouldUpgrade ? `Recommend Upgrade → ${suggested.name}` : 'Appropriate Tier',
      upgradeEligible: Boolean(shouldUpgrade),
    };
  });
  res.json({ recommendations });
});

// 3. Fraud & Anomaly Detection
router.get('/enterprise/fraud-checks', (_req, res) => {
  const flags = [];
  const multiCards = db.prepare("SELECT member_id, holder_name, COUNT(*) AS cnt FROM membership_cards WHERE status='Active' GROUP BY member_id HAVING cnt > 1").all();
  for (const mc of multiCards) flags.push({ severity: 'Medium', type: 'Multiple Active Cards', target: mc.holder_name, detail: `${mc.cnt} active cards linked to one member account.` });
  const overAlt = db.prepare(`
    SELECT m.member_no, c.full_name, m.alterations_used, t.free_alterations_per_year
    FROM membership_accounts m JOIN customers c ON c.id=m.customer_id LEFT JOIN membership_tiers t ON t.id=m.tier_id
    WHERE m.alterations_used > COALESCE(t.free_alterations_per_year, 0)
  `).all();
  for (const oa of overAlt) flags.push({ severity: 'High', type: 'Allowance Exceeded', target: `${oa.member_no} (${oa.full_name})`, detail: `Used ${oa.alterations_used} vs ${oa.free_alterations_per_year} allowed.` });
  const expActiveCard = db.prepare("SELECT c.card_no, c.holder_name, m.end_date FROM membership_cards c JOIN membership_accounts m ON m.id=c.member_id WHERE c.status='Active' AND m.status IN ('Expired','Suspended','Cancelled')").all();
  for (const ec of expActiveCard) flags.push({ severity: 'Critical', type: 'Active Card on Inactive Account', target: `${ec.card_no} (${ec.holder_name})`, detail: `Card still Active while membership is inactive/expired.` });
  res.json({ flags });
});

// 4. Family & Corporate Group Accounts
router.get('/enterprise/groups', (_req, res) => res.json({ groups: db.prepare('SELECT g.*, m.member_no FROM membership_group_accounts g LEFT JOIN membership_accounts m ON m.id=g.primary_member_id ORDER BY g.created_at DESC').all() }));
router.post('/enterprise/groups', (req, res) => {
  const b = req.body || {};
  if (!b.groupName) return res.status(400).json({ message: 'Group name required.' });
  const code = `GRP-${String(b.groupType || 'FAM').slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-3)}`;
  db.prepare('INSERT INTO membership_group_accounts (id, group_code, group_type, group_name, primary_member_id, max_members, company_reg_no) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mgrp'), code, b.groupType || 'Family', b.groupName, b.primaryMemberId || null, Number(b.maxMembers || 5), b.companyRegNo || null);
  res.status(201).json({ groupCode: code });
});

// 5. Referral Programme
router.get('/enterprise/referrals', (_req, res) => res.json({ referrals: db.prepare('SELECT * FROM membership_referrals ORDER BY created_at DESC').all() }));
router.post('/enterprise/referrals', (req, res) => {
  const b = req.body || {};
  if (!b.referrerName || !b.referredName) return res.status(400).json({ message: 'Referrer and referred names required.' });
  const code = `REF-${Date.now().toString().slice(-4)}`;
  db.prepare('INSERT INTO membership_referrals (id, ref_code, referrer_customer_id, referrer_name, referred_name, referred_phone, reward_points) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mref'), code, b.referrerCustomerId || null, b.referrerName, b.referredName, b.referredPhone || '', Number(b.rewardPoints || 100));
  res.status(201).json({ refCode: code });
});

// 6. Membership Settings
router.get('/enterprise/settings', (_req, res) => res.json({ settings: db.prepare("SELECT * FROM membership_settings WHERE id='default'").get() }));
router.put('/enterprise/settings', (req, res) => {
  const b = req.body || {};
  db.prepare("UPDATE membership_settings SET grace_period_days=?, reminder_days_before=?, auto_expire_enabled=?, cross_branch_enabled=?, allow_family_accounts=?, allow_corporate_accounts=?, referral_bonus_points=?, updated_at=datetime('now') WHERE id='default'")
    .run(Number(b.grace_period_days || 14), Number(b.reminder_days_before || 30), b.auto_expire_enabled ? 1 : 0, b.cross_branch_enabled ? 1 : 0, b.allow_family_accounts ? 1 : 0, b.allow_corporate_accounts ? 1 : 0, Number(b.referral_bonus_points || 100));
  res.json({ ok: true });
});

// 7. Also expose CSV export for members
router.get('/enterprise/members-csv', (_req, res) => {
  const rows = db.prepare(`
    SELECT m.member_no, c.full_name, c.phone, t.name AS tier, p.name AS plan, m.start_date, m.end_date, m.status
    FROM membership_accounts m JOIN customers c ON c.id=m.customer_id
    LEFT JOIN membership_tiers t ON t.id=m.tier_id LEFT JOIN membership_plans p ON p.id=m.plan_id
  `).all();
  const header = 'Member No,Customer,Phone,Tier,Plan,Start Date,End Date,Status';
  const lines = rows.map((r) => [r.member_no, r.full_name, r.phone, r.tier, r.plan, r.start_date, r.end_date, r.status].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="house-of-tailors-members.csv"');
  res.send([header, ...lines].join('\n'));
});

export default router;
