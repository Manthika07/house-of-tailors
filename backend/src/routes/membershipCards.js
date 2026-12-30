import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const makeToken = () => `hot_${crypto.randomBytes(14).toString('hex')}`;
const tokenPrefix = (t) => (t ? `${String(t).slice(0, 10)}…` : '—');

const CARD_STATUSES = [
  'Draft',
  'Pending Approval',
  'Active',
  'Expiring Soon',
  'Expired',
  'Suspended',
  'Lost',
  'Stolen',
  'Replaced',
  'Revoked',
];

function nextCardNo() {
  const rows = db.prepare('SELECT card_no FROM membership_cards ORDER BY rowid DESC LIMIT 40').all();
  let max = 1004;
  for (const r of rows) {
    const m = String(r.card_no || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `CRD-${max + 1}`;
}

function seedCardsSuite() {
  try {
    // 1. Seed 8 Card Types (separate from Tier!)
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_types').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO membership_card_types (id, code, name, format, material, replacement_fee_lkr, default_theme, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('ctype_phys', 'PHYSICAL-PREM', 'Premium Physical Card', 'Physical', 'Embossed PVC / Foil', 1500, 'gold', 'Luxury printed physical membership card with gold foil finish');
      ins.run('ctype_dig', 'DIGITAL', 'Digital Membership Card', 'Digital', 'Mobile Pass', 0, 'gold', 'Mobile-friendly digital membership card with secure verification token');
      ins.run('ctype_std', 'STANDARD', 'Standard Membership Card', 'Physical', 'Standard PVC', 750, 'silver', 'Classic entry membership card for showroom use');
      ins.run('ctype_corp', 'CORPORATE', 'Corporate Membership Card', 'Hybrid', 'Brushed PVC', 1200, 'platinum', 'Company-sponsored executive tailoring card');
      ins.run('ctype_fam', 'FAMILY', 'Family Membership Card', 'Hybrid', 'PVC Matte', 1000, 'gold', 'Shared household tailoring privileges card');
      ins.run('ctype_life', 'LIFETIME', 'Lifetime Membership Card', 'Physical', 'Brushed Metal', 3500, 'vip', 'Permanent bespoke founders & heritage metal card');
      ins.run('ctype_temp', 'TEMPORARY', 'Temporary Membership Card', 'Digital', 'Temporary Pass', 0, 'silver', 'Short-term event or trial membership card');
      ins.run('ctype_rep', 'REPLACEMENT', 'Replacement Membership Card', 'Physical', 'PVC Matte', 1000, 'gold', 'Reissued card replacing a lost, stolen, or damaged card');
    }

    // 2. Seed Card Templates
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_templates').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO membership_card_templates (id, code, name, card_type_id, tier_id, theme, bg_primary, bg_secondary, accent_color, text_color, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Published')
      `);
      ins.run('tmpl_sil', 'TPL-SILVER', 'Silver Heritage Classic', 'ctype_std', 'mtier_sil', 'silver', '#2B3036', '#565D66', '#E5E7EB', '#FFFFFF');
      ins.run('tmpl_gld', 'TPL-GOLD', 'Gold Signature Atelier', 'ctype_phys', 'mtier_gld', 'gold', '#171717', '#3D2F15', '#C49A3A', '#FFFFFF');
      ins.run('tmpl_plt', 'TPL-PLAT', 'Platinum Executive Edition', 'ctype_corp', 'mtier_plt', 'platinum', '#161B22', '#3B4652', '#E2E8F0', '#FFFFFF');
      ins.run('tmpl_vip', 'TPL-VIP', '1977 Founders VIP Black', 'ctype_life', 'mtier_vip', 'vip', '#0A0A0A', '#4A3512', '#F0C95A', '#FFFFFF');
      ins.run('tmpl_dig', 'TPL-DIGITAL', 'Digital Mobile Gold Pass', 'ctype_dig', 'mtier_gld', 'gold', '#1A1916', '#2D2414', '#C49A3A', '#FFFFFF');
    }

    // 3. Seed Global Settings
    if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_settings').get().cnt === 0) {
      db.prepare('INSERT INTO membership_card_settings (id) VALUES (?)').run('default');
    }

    // 4. Backfill existing membership_cards with card_type_id, template_id, opaque verification_token, barcode_value
    const existing = db.prepare('SELECT * FROM membership_cards').all();
    for (const c of existing) {
      const needsUpdate = !c.verification_token || !c.card_type_id || !c.barcode_value;
      if (!needsUpdate) continue;
      const tLow = String(c.tier_name || '').toLowerCase();
      const tpl = tLow.includes('vip') ? 'tmpl_vip' : tLow.includes('plat') ? 'tmpl_plt' : tLow.includes('gold') ? 'tmpl_gld' : 'tmpl_sil';
      const cType = tLow.includes('gold') ? 'ctype_phys' : tLow.includes('plat') ? 'ctype_corp' : 'ctype_dig';
      const tok = c.verification_token || makeToken();
      const bc = c.barcode_value || `HOT${String(c.card_no).replace(/\D/g, '').padStart(8, '0')}`;
      db.prepare('UPDATE membership_cards SET card_type_id=COALESCE(card_type_id,?), template_id=COALESCE(template_id,?), verification_token=?, barcode_value=?, version_no=COALESCE(version_no,1) WHERE id=?')
        .run(cType, tpl, tok, bc, c.id);
      if (db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_versions WHERE card_id=?').get(c.id).cnt === 0) {
        db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(uid('mcv'), c.id, 'Issued', 'None', c.status, tokenPrefix(tok), 'Initial card issuance', 'System');
      }
    }
  } catch (err) {
    console.warn('Membership cards seed warning:', err.message);
  }
}

seedCardsSuite();

// =========================================================================
// DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const cards = db.prepare(`
    SELECT c.*, m.member_no, ct.name AS card_type_name, ct.format AS card_format
    FROM membership_cards c
    LEFT JOIN membership_accounts m ON m.id = c.member_id
    LEFT JOIN membership_card_types ct ON ct.id = c.card_type_id
  `).all();
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const byType = db.prepare(`
    SELECT ct.name, ct.format, COUNT(c.id) AS count
    FROM membership_card_types ct
    LEFT JOIN membership_cards c ON c.card_type_id = ct.id
    GROUP BY ct.id
    ORDER BY count DESC, ct.name ASC
  `).all();

  const byStatus = CARD_STATUSES.map((st) => ({
    status: st,
    count: cards.filter((c) => c.status === st).length,
  })).filter((x) => x.count > 0);

  res.json({
    kpis: {
      totalCards: cards.length,
      activeCards: cards.filter((c) => c.status === 'Active').length,
      physicalCards: cards.filter((c) => c.card_format === 'Physical' || c.card_format === 'Hybrid').length,
      digitalCards: cards.filter((c) => c.card_format === 'Digital').length,
      expiringSoon: cards.filter((c) => c.status === 'Active' && c.valid_until >= today && c.valid_until <= in30).length,
      flagged: cards.filter((c) => ['Lost', 'Stolen', 'Suspended', 'Revoked'].includes(c.status)).length,
      pendingPrints: cards.filter((c) => (c.card_format === 'Physical' || c.card_format === 'Hybrid') && Number(c.printed_count || 0) === 0).length,
      cardTypes: db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_types').get().cnt,
      templates: db.prepare('SELECT COUNT(*) AS cnt FROM membership_card_templates').get().cnt,
    },
    byType,
    byStatus,
    recentCards: cards.slice(0, 6),
  });
});

// =========================================================================
// CARDS LIST, DETAIL, ISSUE, STATUS, REGENERATE, REPLACE, PRINT
// =========================================================================
router.get('/cards', (req, res) => {
  const { status = '', typeId = '', search = '', tier = '' } = req.query;
  let rows = db.prepare(`
    SELECT c.*, m.member_no, m.status AS member_status, m.customer_id,
           cu.phone, cu.email, cu.customer_code,
           ct.name AS card_type_name, ct.format AS card_format, ct.material,
           t.name AS template_name, t.bg_primary, t.bg_secondary, t.accent_color, t.text_color,
           t.show_photo, t.show_qr, t.show_barcode, t.show_expiry, t.show_benefits,
           t.front_tagline, t.back_terms, t.orientation, t.font_family
    FROM membership_cards c
    JOIN membership_accounts m ON m.id = c.member_id
    LEFT JOIN customers cu ON cu.id = m.customer_id
    LEFT JOIN membership_card_types ct ON ct.id = c.card_type_id
    LEFT JOIN membership_card_templates t ON t.id = c.template_id
    ORDER BY c.issued_date DESC, c.rowid DESC
  `).all();

  if (status) rows = rows.filter((r) => r.status === status);
  if (typeId) rows = rows.filter((r) => r.card_type_id === typeId);
  if (tier) rows = rows.filter((r) => String(r.tier_name).toLowerCase() === String(tier).toLowerCase());
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((r) => `${r.card_no} ${r.member_no} ${r.holder_name} ${r.phone || ''} ${r.card_type_name || ''}`.toLowerCase().includes(q));
  }
  res.json({ cards: rows, statuses: CARD_STATUSES });
});

router.get('/cards/:id', (req, res) => {
  const card = db.prepare(`
    SELECT c.*, m.member_no, m.status AS member_status, m.start_date, m.end_date, m.alterations_used,
           cu.phone, cu.email, cu.customer_code, cu.loyalty_points,
           mt.discount_pct, mt.points_multiplier, mt.free_alterations_per_year, mt.doorstep_delivery_perk, mt.benefits_summary,
           ct.name AS card_type_name, ct.format AS card_format, ct.material, ct.replacement_fee_lkr,
           t.name AS template_name, t.bg_primary, t.bg_secondary, t.accent_color, t.text_color,
           t.show_photo, t.show_qr, t.show_barcode, t.show_expiry, t.show_benefits,
           t.front_tagline, t.back_terms, t.orientation, t.font_family, t.width_mm, t.height_mm,
           t.logo_data_url, t.bg_image_url
    FROM membership_cards c
    JOIN membership_accounts m ON m.id = c.member_id
    LEFT JOIN customers cu ON cu.id = m.customer_id
    LEFT JOIN membership_tiers mt ON mt.id = m.tier_id
    LEFT JOIN membership_card_types ct ON ct.id = c.card_type_id
    LEFT JOIN membership_card_templates t ON t.id = c.template_id
    WHERE c.id = ? OR c.card_no = ?
  `).get(req.params.id, req.params.id);
  if (!card) return res.status(404).json({ message: 'Membership card not found.' });
  const versions = db.prepare('SELECT * FROM membership_card_versions WHERE card_id = ? ORDER BY created_at DESC').all(card.id);
  res.json({ card, versions, statuses: CARD_STATUSES });
});

router.post('/cards/issue', (req, res) => {
  const { memberId, cardTypeId = 'ctype_phys', templateId = null, notes = '', initialStatus = 'Active' } = req.body || {};
  if (!memberId) return res.status(400).json({ message: 'Member is required.' });
  const m = db.prepare(`
    SELECT ma.*, cu.full_name, mt.name AS tier_name, mt.card_theme
    FROM membership_accounts ma
    JOIN customers cu ON cu.id = ma.customer_id
    LEFT JOIN membership_tiers mt ON mt.id = ma.tier_id
    WHERE ma.id = ?
  `).get(memberId);
  if (!m) return res.status(404).json({ message: 'Membership account not found.' });
  const status = CARD_STATUSES.includes(initialStatus) ? initialStatus : 'Active';
  const id = uid('mcd');
  const cardNo = nextCardNo();
  const tok = makeToken();
  const bc = `HOT${cardNo.replace(/\D/g, '').padStart(8, '0')}`;
  const issuedDate = new Date().toISOString().slice(0, 10);
  const actor = req.user.fullName || req.user.username;

  db.prepare(`
    INSERT INTO membership_cards (id, card_no, member_id, customer_id, tier_name, holder_name, issued_date, valid_until, card_theme, status, card_type_id, template_id, verification_token, barcode_value, version_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, cardNo, m.id, m.customer_id, m.tier_name || 'Silver', m.full_name, issuedDate, m.end_date, m.card_theme || 'gold', status, cardTypeId, templateId, tok, bc, notes);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), id, 'Issued', 'None', status, tokenPrefix(tok), notes || 'Issued new card', actor);
  logAudit(actor, 'Issued Membership Card', 'Membership', `${cardNo} (${m.full_name})`);
  res.status(201).json({ card: db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(id) });
});

router.put('/cards/:id/status', (req, res) => {
  const { status, reason = '' } = req.body || {};
  if (!CARD_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid card status.' });
  if (!String(reason).trim()) return res.status(400).json({ message: 'A reason is required for card status changes.' });
  const c = db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ message: 'Card not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare('UPDATE membership_cards SET status=? WHERE id=?').run(status, c.id);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), c.id, 'Status Change', c.status, status, tokenPrefix(c.verification_token), reason, actor);
  logAudit(actor, `Card ${status}`, 'Membership', `${c.card_no}: ${reason}`);
  res.json({ ok: true });
});

router.post('/cards/:id/regenerate-token', (req, res) => {
  const { reason = 'Authorised QR token rotation' } = req.body || {};
  const c = db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ message: 'Card not found.' });
  const newTok = makeToken();
  const nextVer = Number(c.version_no || 1) + 1;
  const actor = req.user.fullName || req.user.username;
  db.prepare('UPDATE membership_cards SET verification_token=?, version_no=? WHERE id=?').run(newTok, nextVer, c.id);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, old_token_prefix, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), c.id, 'Token Regenerated', c.status, c.status, tokenPrefix(c.verification_token), tokenPrefix(newTok), reason, actor);
  res.json({ verificationToken: newTok, versionNo: nextVer });
});

router.post('/cards/:id/replace', (req, res) => {
  const { reason = 'Lost / damaged replacement', newCardTypeId = 'ctype_rep' } = req.body || {};
  const old = db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(req.params.id);
  if (!old) return res.status(404).json({ message: 'Original card not found.' });
  const newId = uid('mcd');
  const cardNo = nextCardNo();
  const tok = makeToken();
  const bc = `HOT${cardNo.replace(/\D/g, '').padStart(8, '0')}`;
  const today = new Date().toISOString().slice(0, 10);
  const actor = req.user.fullName || req.user.username;

  db.prepare(`
    INSERT INTO membership_cards (id, card_no, member_id, customer_id, tier_name, holder_name, issued_date, valid_until, card_theme, status, card_type_id, template_id, verification_token, barcode_value, version_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, ?, ?)
  `).run(newId, cardNo, old.member_id, old.customer_id, old.tier_name, old.holder_name, today, old.valid_until, old.card_theme, newCardTypeId, old.template_id, tok, bc, Number(old.version_no || 1) + 1, `Replaces ${old.card_no}: ${reason}`);
  db.prepare("UPDATE membership_cards SET status='Replaced', replaced_by_card_id=? WHERE id=?").run(newId, old.id);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, old_token_prefix, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), old.id, 'Replaced', old.status, 'Replaced', tokenPrefix(old.verification_token), tokenPrefix(tok), `Replaced by ${cardNo}: ${reason}`, actor);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, new_token_prefix, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), newId, 'Replacement Issued', 'None', 'Active', tokenPrefix(tok), `Replaced ${old.card_no}: ${reason}`, actor);
  res.status(201).json({ newCard: db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(newId) });
});

router.post('/cards/:id/print', (req, res) => {
  const c = db.prepare('SELECT * FROM membership_cards WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ message: 'Card not found.' });
  const actor = req.user.fullName || req.user.username;
  db.prepare("UPDATE membership_cards SET printed_count=COALESCE(printed_count,0)+1, last_printed_at=datetime('now') WHERE id=?").run(c.id);
  db.prepare('INSERT INTO membership_card_versions (id, card_id, event_type, old_status, new_status, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('mcv'), c.id, 'Printed', c.status, c.status, 'Sent to card print queue', actor);
  res.json({ ok: true });
});

// Secure opaque-token QR verification (never exposes email/phone/address!)
router.get('/verify/:token', (req, res) => {
  const tok = String(req.params.token || '').trim();
  const c = db.prepare(`
    SELECT c.card_no, c.holder_name, c.tier_name, c.issued_date, c.valid_until, c.status, c.version_no,
           m.member_no, ct.name AS card_type_name
    FROM membership_cards c
    JOIN membership_accounts m ON m.id = c.member_id
    LEFT JOIN membership_card_types ct ON ct.id = c.card_type_id
    WHERE c.verification_token = ?
  `).get(tok);
  if (!c) {
    return res.status(404).json({ valid: false, status: 'Invalid', message: 'Verification token not recognized or has been rotated.' });
  }
  const today = new Date().toISOString().slice(0, 10);
  const expired = c.valid_until < today;
  const isValid = c.status === 'Active' && !expired;
  res.json({
    valid: isValid,
    cardNo: c.card_no,
    memberNo: c.member_no,
    holderName: c.holder_name,
    tierName: c.tier_name,
    cardType: c.card_type_name || 'Membership Card',
    issuedDate: c.issued_date,
    validUntil: c.valid_until,
    versionNo: c.version_no,
    status: expired && c.status === 'Active' ? 'Expired' : c.status,
    message: isValid ? 'Valid active House of Tailors membership card.' : `Card is currently ${expired ? 'Expired' : c.status}.`,
  });
});

// =========================================================================
// CARD TYPES CRUD (Separate from Tiers!)
// =========================================================================
router.get('/types', (_req, res) => {
  const types = db.prepare(`
    SELECT ct.*, (SELECT COUNT(*) FROM membership_cards c WHERE c.card_type_id = ct.id) AS card_count
    FROM membership_card_types ct
    ORDER BY ct.created_at ASC
  `).all();
  res.json({ types });
});

router.post('/types', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Code and name are required.' });
  const id = uid('ctype');
  try {
    db.prepare('INSERT INTO membership_card_types (id, code, name, format, material, replacement_fee_lkr, default_theme, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, String(b.code).trim().toUpperCase(), b.name, b.format || 'Physical', b.material || 'PVC Matte', Number(b.replacementFeeLkr || 0), b.defaultTheme || 'gold', b.description || '');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Card type code already exists.' });
    throw err;
  }
  res.status(201).json({ type: db.prepare('SELECT * FROM membership_card_types WHERE id = ?').get(id) });
});

router.put('/types/:id', (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE membership_card_types SET name=?, format=?, material=?, replacement_fee_lkr=?, default_theme=?, description=?, status=? WHERE id=?')
    .run(b.name, b.format, b.material, Number(b.replacementFeeLkr || 0), b.defaultTheme, b.description, b.status || 'Active', req.params.id);
  res.json({ ok: true });
});

// =========================================================================
// DESIGN STUDIO TEMPLATES CRUD
// =========================================================================
router.get('/templates', (_req, res) => {
  const templates = db.prepare(`
    SELECT t.*, ct.name AS card_type_name, mt.name AS tier_name
    FROM membership_card_templates t
    LEFT JOIN membership_card_types ct ON ct.id = t.card_type_id
    LEFT JOIN membership_tiers mt ON mt.id = t.tier_id
    ORDER BY t.updated_at DESC
  `).all();
  res.json({ templates });
});

router.post('/templates', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Template name is required.' });
  const id = uid('tmpl');
  const code = String(b.code || `TPL-${Date.now().toString().slice(-4)}`).toUpperCase();
  try {
    db.prepare(`
      INSERT INTO membership_card_templates (id, code, name, card_type_id, tier_id, theme, bg_primary, bg_secondary, accent_color, text_color, font_family, font_size_scale, orientation, width_mm, height_mm, show_photo, show_qr, show_barcode, show_expiry, show_benefits, logo_data_url, bg_image_url, front_tagline, back_terms, number_format, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, code, b.name, b.cardTypeId || null, b.tierId || null, b.theme || 'gold',
      b.bgPrimary || '#171717', b.bgSecondary || '#3A2E17', b.accentColor || '#C49A3A', b.textColor || '#FFFFFF',
      b.fontFamily || 'Montserrat, sans-serif', Number(b.fontSizeScale || 1), b.orientation || 'landscape',
      Number(b.widthMm || 85.6), Number(b.heightMm || 53.98),
      b.showPhoto ? 1 : 0, b.showQr === false ? 0 : 1, b.showBarcode === false ? 0 : 1, b.showExpiry === false ? 0 : 1, b.showBenefits === false ? 0 : 1,
      b.logoDataUrl || null, b.bgImageUrl || null,
      b.frontTagline || 'ESTABLISHED SINCE 1977',
      b.backTerms || 'Property of House of Tailors (Pvt) Ltd, Sri Lanka.',
      b.numberFormat || 'HOT-MB-XXXXXX', b.status || 'Draft'
    );
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Template code already exists.' });
    throw err;
  }
  res.status(201).json({ template: db.prepare('SELECT * FROM membership_card_templates WHERE id = ?').get(id) });
});

router.put('/templates/:id', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE membership_card_templates
    SET name=?, card_type_id=?, tier_id=?, theme=?, bg_primary=?, bg_secondary=?, accent_color=?, text_color=?,
        font_family=?, font_size_scale=?, orientation=?, width_mm=?, height_mm=?,
        show_photo=?, show_qr=?, show_barcode=?, show_expiry=?, show_benefits=?,
        logo_data_url=?, bg_image_url=?, front_tagline=?, back_terms=?, number_format=?, status=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.name, b.cardTypeId || null, b.tierId || null, b.theme || 'gold',
    b.bgPrimary || '#171717', b.bgSecondary || '#3A2E17', b.accentColor || '#C49A3A', b.textColor || '#FFFFFF',
    b.fontFamily || 'Montserrat, sans-serif', Number(b.fontSizeScale || 1), b.orientation || 'landscape',
    Number(b.widthMm || 85.6), Number(b.heightMm || 53.98),
    b.showPhoto ? 1 : 0, b.showQr ? 1 : 0, b.showBarcode ? 1 : 0, b.showExpiry ? 1 : 0, b.showBenefits ? 1 : 0,
    b.logoDataUrl || null, b.bgImageUrl || null,
    b.frontTagline || 'ESTABLISHED SINCE 1977', b.backTerms || '', b.numberFormat || 'HOT-MB-XXXXXX',
    b.status || 'Published', req.params.id
  );
  res.json({ template: db.prepare('SELECT * FROM membership_card_templates WHERE id = ?').get(req.params.id) });
});

// =========================================================================
// HISTORY & CONFIGURATION SETTINGS
// =========================================================================
router.get('/history', (_req, res) => {
  const history = db.prepare(`
    SELECT v.*, c.card_no, c.holder_name
    FROM membership_card_versions v
    JOIN membership_cards c ON c.id = v.card_id
    ORDER BY v.created_at DESC LIMIT 200
  `).all();
  res.json({ history });
});

router.get('/settings', (_req, res) => {
  res.json({ settings: db.prepare("SELECT * FROM membership_card_settings WHERE id='default'").get() });
});

router.put('/settings', (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE membership_card_settings
    SET number_prefix=?, member_format=?, qr_expiry_days=?, barcode_format=?, default_width_mm=?, default_height_mm=?,
        default_orientation=?, default_terms=?, allow_photo=?, require_approval_for_issue=?, updated_at=datetime('now')
    WHERE id='default'
  `).run(
    b.number_prefix || 'CRD-', b.member_format || 'HOT-MB-XXXXXX', Number(b.qr_expiry_days || 365),
    b.barcode_format || 'CODE128', Number(b.default_width_mm || 85.6), Number(b.default_height_mm || 53.98),
    b.default_orientation || 'landscape', b.default_terms || '',
    b.allow_photo ? 1 : 0, b.require_approval_for_issue ? 1 : 0
  );
  res.json({ settings: db.prepare("SELECT * FROM membership_card_settings WHERE id='default'").get() });
});

export default router;
