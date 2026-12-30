import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (p) => `${p}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

// Generates a guaranteed-unique 12-digit pure numeric digital code (e.g. 852058526594)
function generateDigitalCode(table) {
  for (let i = 0; i < 20; i += 1) {
    const code = String(crypto.randomInt(100000000000, 999999999999));
    const exists = db.prepare(`SELECT 1 FROM ${table} WHERE digital_code = ?`).get(code);
    if (!exists) return code;
  }
  return `${Date.now()}`.slice(-12).padStart(12, '8');
}

function backfillDigitalCodes() {
  try {
    const cats = db.prepare("SELECT id FROM tailoring_categories WHERE digital_code IS NULL OR digital_code = ''").all();
    for (const c of cats) {
      db.prepare('UPDATE tailoring_categories SET digital_code = ? WHERE id = ?').run(generateDigitalCode('tailoring_categories'), c.id);
    }
    const types = db.prepare("SELECT id FROM tailoring_types WHERE digital_code IS NULL OR digital_code = ''").all();
    for (const t of types) {
      db.prepare('UPDATE tailoring_types SET digital_code = ? WHERE id = ?').run(generateDigitalCode('tailoring_types'), t.id);
    }
  } catch (err) {
    console.warn('Digital code backfill warning:', err.message);
  }
}

// Category numbers are NEVER reused, even when archived!
function nextCategoryNo() {
  const rows = db.prepare('SELECT category_no FROM tailoring_categories').all();
  let max = 0;
  for (const r of rows) {
    const m = String(r.category_no || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `CAT-${String(max + 1).padStart(3, '0')}`;
}

function nextTypeNo(catId, catCode) {
  const rows = db.prepare('SELECT type_no FROM tailoring_types WHERE category_id=?').all(catId);
  let max = 0;
  for (const r of rows) {
    const m = String(r.type_no || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${catCode}-${String(max + 1).padStart(3, '0')}`;
}

function seedServiceCatalogue() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM tailoring_categories').get().cnt === 0) {
      const insC = db.prepare(`
        INSERT INTO tailoring_categories (id, category_no, code, name, description, gender, garment_group, default_delivery_days, measurement_template)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const cats = [
        ['tcat_1', 'CAT-001', 'MFW', "Men's Formal Wear", 'Bespoke suits, blazers, waistcoats and formal trousers', 'Men', 'Bespoke', 14, 'Formal Suit'],
        ['tcat_2', 'CAT-002', 'MCW', "Men's Casual Wear", 'Casual shirts, linen shirts, chinos, denim & jackets', 'Men', 'Casual', 7, 'Shirt'],
        ['tcat_3', 'CAT-003', 'WDW', "Women's Designer Wear", 'Custom designer dresses, blouses, skirts & trousers', 'Women', 'Designer', 12, 'Dress'],
        ['tcat_4', 'CAT-004', 'WFW', "Women's Formal Wear", 'Executive tailored blazers, pencil skirts & formal suits', 'Women', 'Bespoke', 12, 'Formal Suit'],
        ['tcat_5', 'CAT-005', 'CHW', "Children's Wear", 'Ceremonial suits, party dresses & custom kids tailoring', 'Unisex', 'Kids', 7, 'Shirt'],
        ['tcat_6', 'CAT-006', 'ALT', 'Alteration Services', 'Resizing, hemming, tapering & garment restoration', 'Unisex', 'Services', 3, 'None'],
        ['tcat_7', 'CAT-007', 'UNI', 'Uniform Tailoring', 'Corporate, hospitality and school uniform batches', 'Unisex', 'Bulk', 14, 'Shirt'],
        ['tcat_8', 'CAT-008', 'CST', 'Custom Tailoring', 'One-off couture, ceremonial & bespoke requests', 'Unisex', 'Bespoke', 16, 'Custom'],
      ];
      for (const c of cats) insC.run(...c);

      const insT = db.prepare(`
        INSERT INTO tailoring_types (id, type_no, category_id, name, starting_price, standard_price, premium_price, express_surcharge, fabric_requirement, production_days)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const types = [
        // CAT-001 Men's Formal Wear
        ['tt_1', 'MFW-001', 'tcat_1', 'Two-Piece Suit', 35000, 42000, 58000, 5000, '3.2 m', 14],
        ['tt_2', 'MFW-002', 'tcat_1', 'Three-Piece Suit', 45000, 54000, 72000, 6500, '4.0 m', 16],
        ['tt_3', 'MFW-003', 'tcat_1', 'Formal Blazer', 20000, 26000, 38000, 4000, '2.2 m', 10],
        ['tt_4', 'MFW-004', 'tcat_1', 'Formal Waistcoat', 12000, 15000, 22000, 2500, '1.0 m', 7],
        ['tt_5', 'MFW-005', 'tcat_1', 'Formal Trousers', 10000, 13000, 18000, 2000, '1.5 m', 6],
        // CAT-002 Men's Casual Wear
        ['tt_6', 'MCW-001', 'tcat_2', 'Casual Shirt', 8000, 9500, 14000, 1500, '2.2 m', 5],
        ['tt_7', 'MCW-002', 'tcat_2', 'Linen Shirt', 9000, 11000, 16000, 1800, '2.2 m', 5],
        ['tt_8', 'MCW-003', 'tcat_2', 'Casual Trousers', 9000, 11500, 16000, 1800, '1.5 m', 6],
        ['tt_9', 'MCW-004', 'tcat_2', 'Denim Trousers', 12000, 14500, 19500, 2000, '1.6 m', 7],
        ['tt_10', 'MCW-005', 'tcat_2', 'Casual Jacket', 18000, 22000, 32000, 3500, '2.2 m', 10],
        // CAT-003 Women's Designer Wear
        ['tt_11', 'WDW-001', 'tcat_3', 'Designer Dress', 20000, 28000, 45000, 4500, '3.5 m', 12],
        ['tt_12', 'WDW-002', 'tcat_3', 'Designer Blouse', 12000, 15000, 24000, 2500, '1.5 m', 7],
        ['tt_13', 'WDW-003', 'tcat_3', "Women's Skirt", 10000, 12500, 19000, 2000, '1.8 m', 6],
        ['tt_14', 'WDW-004', 'tcat_3', "Women's Trousers", 12000, 14500, 21000, 2000, '1.5 m', 6],
        ['tt_15', 'WDW-005', 'tcat_3', "Women's Designer Shirt", 11000, 13500, 19500, 2000, '2.0 m', 6],
        // Additional Categories
        ['tt_16', 'WFW-001', 'tcat_4', "Women's Tailored Blazer", 24000, 30000, 44000, 4000, '2.4 m', 10],
        ['tt_17', 'ALT-001', 'tcat_6', 'Trouser Hem / Taper', 1200, 1500, 2500, 800, '0 m', 2],
        ['tt_18', 'ALT-002', 'tcat_6', 'Suit Jacket Alteration', 3500, 4500, 7500, 1500, '0 m', 3],
        ['tt_19', 'UNI-001', 'tcat_7', 'Corporate Shirt Set', 6500, 7500, 10500, 1200, '2.1 m', 10],
        ['tt_20', 'CST-001', 'tcat_8', 'Bespoke Ceremonial Garment', 40000, 55000, 85000, 7500, '4.5 m', 18],
      ];
      for (const t of types) insT.run(...t);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM tailoring_price_lists').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO tailoring_price_lists (id, code, name, list_type, adjustment_pct, effective_from, branch_name) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('tpl_std', 'PL-STD', 'Standard Showroom Tariff', 'Standard', 0, '2026-01-01', 'All Branches');
      ins.run('tpl_prm', 'PL-PREM', 'Italian Fabric Premium Tariff', 'Premium', 18, '2026-01-01', 'Colombo 07 - Flagship');
      ins.run('tpl_crp', 'PL-CORP', 'Corporate Uniform Discount', 'Corporate', -10, '2026-01-01', 'All Branches');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM tailoring_pricing_rules').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO tailoring_pricing_rules (id, code, name, component_type, charge_lkr, description) VALUES (?, ?, ?, ?, ?, ?)');
      ins.run('cpr_1', 'CHG-DESIGN', 'Premium Design / Pattern Charge', 'Design Charge', 3000, 'Complex lapels, pleating or couture detailing');
      ins.run('cpr_2', 'CHG-FABRIC', 'Special / Imported Fabric Upgrade', 'Fabric Upgrade', 5000, 'Super 120s wool, linen or silk handling');
      ins.run('cpr_3', 'CHG-CUSTOM', 'Bespoke Monogram / Lining Customisation', 'Customisation', 2000, 'Custom Bemberg lining, monogram embroidery or horn buttons');
      ins.run('cpr_4', 'CHG-EXPR', 'Express 48-72h Tailoring Service', 'Express Service', 3000, 'Priority production queue surcharge');
    }
  } catch (err) {
    console.warn('Service catalogue seed warning:', err.message);
  }
}

seedServiceCatalogue();
backfillDigitalCodes();

// Instant 12-digit digital code lookup (scan or type e.g. 852058526594)
router.get('/lookup/:digitalCode', (req, res) => {
  const dc = String(req.params.digitalCode || '').trim();
  const type = db.prepare(`
    SELECT t.*, c.category_no, c.code AS category_code, c.name AS category_name
    FROM tailoring_types t JOIN tailoring_categories c ON c.id = t.category_id
    WHERE t.digital_code = ?
  `).get(dc);
  if (type) return res.json({ matchType: 'Tailoring Type', item: type });
  const cat = db.prepare('SELECT * FROM tailoring_categories WHERE digital_code = ?').get(dc);
  if (cat) return res.json({ matchType: 'Category', item: cat });
  return res.status(404).json({ message: `No category or tailoring type found for digital code ${dc}.` });
});

// =========================================================================
// DASHBOARD & REPORTS
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const cats = db.prepare('SELECT * FROM tailoring_categories ORDER BY category_no ASC').all();
  const types = db.prepare('SELECT * FROM tailoring_types').all();
  const lists = db.prepare('SELECT * FROM tailoring_price_lists').all();
  const rules = db.prepare('SELECT * FROM tailoring_pricing_rules').all();
  const history = db.prepare('SELECT * FROM tailoring_price_history ORDER BY created_at DESC LIMIT 10').all();

  const catSummary = cats.map((c) => {
    const cTypes = types.filter((t) => t.category_id === c.id);
    const minPrice = cTypes.length ? Math.min(...cTypes.map((t) => Number(t.starting_price || 0))) : 0;
    const maxPrice = cTypes.length ? Math.max(...cTypes.map((t) => Number(t.premium_price || 0))) : 0;
    return { ...c, typeCount: cTypes.length, minPrice, maxPrice };
  });

  res.json({
    kpis: {
      totalCategories: cats.length,
      activeCategories: cats.filter((c) => c.status === 'Active').length,
      archivedCategories: cats.filter((c) => c.status === 'Archived').length,
      totalTypes: types.length,
      priceLists: lists.length,
      pricingRules: rules.length,
    },
    categories: catSummary,
    recentPriceChanges: history,
  });
});

// =========================================================================
// CATEGORIES CRUD (Unique CAT-### NEVER reused!)
// =========================================================================
router.get('/categories', (_req, res) => {
  const cats = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM tailoring_types t WHERE t.category_id = c.id) AS type_count
    FROM tailoring_categories c ORDER BY c.category_no ASC
  `).all();
  res.json({ categories: cats, nextCategoryNo: nextCategoryNo() });
});

router.get('/categories/:id', (req, res) => {
  const category = db.prepare('SELECT * FROM tailoring_categories WHERE id=? OR category_no=? OR code=?').get(req.params.id, req.params.id, req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found.' });
  const types = db.prepare('SELECT * FROM tailoring_types WHERE category_id=? ORDER BY type_no ASC').all(category.id);
  res.json({ category, types });
});

router.post('/categories', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.code) return res.status(400).json({ message: 'Category name and short code are required.' });
  const id = uid('tcat');
  const categoryNo = nextCategoryNo();
  const code = String(b.code).trim().toUpperCase();
  const digitalCode = /^\d{12}$/.test(String(b.digitalCode || '').trim())
    ? String(b.digitalCode).trim()
    : generateDigitalCode('tailoring_categories');
  try {
    db.prepare(`
      INSERT INTO tailoring_categories (id, category_no, code, digital_code, name, description, customer_group, garment_group, gender, default_delivery_days, measurement_template, branch_scope, manager_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, categoryNo, code, digitalCode, b.name, b.description || '', b.customerGroup || 'Adults', b.garmentGroup || 'Bespoke', b.gender || 'Unisex', Number(b.defaultDeliveryDays || 10), b.measurementTemplate || '', b.branchScope || 'All Branches', b.managerName || 'Kamal Perera');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Category code already exists.' });
    throw err;
  }
  logAudit(req.user.fullName || req.user.username, 'Created Category', 'Orders', `${categoryNo} (${code}) - ${b.name}`);
  res.status(201).json({ category: db.prepare('SELECT * FROM tailoring_categories WHERE id=?').get(id) });
});

router.put('/categories/:id/archive', (_req, res) => {
  const ex = db.prepare('SELECT * FROM tailoring_categories WHERE id=?').get(_req.params.id);
  if (!ex) return res.status(404).json({ message: 'Category not found.' });
  // Archive only — NEVER delete so CAT-### is never reused!
  db.prepare("UPDATE tailoring_categories SET status='Archived' WHERE id=?").run(ex.id);
  res.json({ ok: true, categoryNo: ex.category_no });
});

// =========================================================================
// TAILORING TYPES CRUD (Auto-numbered MFW-001, MCW-001...)
// =========================================================================
router.get('/types', (req, res) => {
  const { categoryId = '' } = req.query;
  let rows = db.prepare(`
    SELECT t.*, c.category_no, c.code AS category_code, c.name AS category_name
    FROM tailoring_types t JOIN tailoring_categories c ON c.id = t.category_id
    ORDER BY c.category_no ASC, t.type_no ASC
  `).all();
  if (categoryId) rows = rows.filter((r) => r.category_id === categoryId);
  res.json({ types: rows });
});

router.post('/types', (req, res) => {
  const b = req.body || {};
  if (!b.categoryId || !b.name) return res.status(400).json({ message: 'Category and tailoring type name required.' });
  const cat = db.prepare('SELECT * FROM tailoring_categories WHERE id=?').get(b.categoryId);
  if (!cat) return res.status(404).json({ message: 'Category not found.' });
  const id = uid('tt');
  const typeNo = nextTypeNo(cat.id, cat.code);
  const digitalCode = /^\d{12}$/.test(String(b.digitalCode || '').trim())
    ? String(b.digitalCode).trim()
    : generateDigitalCode('tailoring_types');
  db.prepare(`
    INSERT INTO tailoring_types (id, type_no, digital_code, category_id, name, description, starting_price, standard_price, premium_price, express_surcharge, fabric_requirement, production_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, typeNo, digitalCode, cat.id, b.name, b.description || '', Number(b.startingPrice || 0), Number(b.standardPrice || b.startingPrice || 0), Number(b.premiumPrice || b.standardPrice || 0), Number(b.expressSurcharge || 3000), b.fabricRequirement || '2.0 m', Number(b.productionDays || 10));
  res.status(201).json({ type: db.prepare('SELECT * FROM tailoring_types WHERE id=?').get(id) });
});

router.put('/types/:id/price', (req, res) => {
  const ex = db.prepare('SELECT * FROM tailoring_types WHERE id=?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Tailoring type not found.' });
  const b = req.body || {};
  const newStd = r2(b.standardPrice ?? ex.standard_price);
  db.prepare('UPDATE tailoring_types SET starting_price=?, standard_price=?, premium_price=?, express_surcharge=? WHERE id=?')
    .run(r2(b.startingPrice ?? ex.starting_price), newStd, r2(b.premiumPrice ?? ex.premium_price), r2(b.expressSurcharge ?? ex.express_surcharge), ex.id);
  if (newStd !== Number(ex.standard_price)) {
    db.prepare('INSERT INTO tailoring_price_history (id, type_id, type_no, old_standard, new_standard, reason, actor) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('tph'), ex.id, ex.type_no, ex.standard_price, newStd, b.reason || 'Updated standard price', req.user.fullName || req.user.username);
  }
  res.json({ ok: true });
});

// =========================================================================
// MULTI-COMPONENT PRICE CALCULATOR & ADMIN
// =========================================================================
router.post('/calculate-price', (req, res) => {
  const { typeId, tier = 'standard', designCharge = 0, fabricCharge = 0, customisationCharge = 0, express = false, discount = 0, quantity = 1 } = req.body || {};
  const t = db.prepare('SELECT t.*, c.category_no, c.name AS category_name FROM tailoring_types t JOIN tailoring_categories c ON c.id=t.category_id WHERE t.id=?').get(typeId);
  if (!t) return res.status(404).json({ message: 'Tailoring type not found.' });
  const base = tier === 'starting' ? Number(t.starting_price) : tier === 'premium' ? Number(t.premium_price) : Number(t.standard_price);
  const exprChg = express ? Number(t.express_surcharge || 3000) : 0;
  const unitTotal = r2(Math.max(0, base + Number(designCharge) + Number(fabricCharge) + Number(customisationCharge) + exprChg - Number(discount)));
  const qty = Math.max(1, Number(quantity || 1));
  res.json({
    categoryNo: t.category_no,
    categoryName: t.category_name,
    typeNo: t.type_no,
    typeName: t.name,
    breakdown: {
      basePrice: base,
      designCharge: r2(designCharge),
      fabricCharge: r2(fabricCharge),
      customisationCharge: r2(customisationCharge),
      expressCharge: exprChg,
      discount: r2(discount),
      unitTotal,
      quantity: qty,
      finalPrice: r2(unitTotal * qty),
    },
  });
});

router.get('/price-lists', (_req, res) => res.json({ priceLists: db.prepare('SELECT * FROM tailoring_price_lists').all() }));
router.get('/pricing-rules', (_req, res) => res.json({ rules: db.prepare('SELECT * FROM tailoring_pricing_rules').all() }));
router.get('/price-history', (_req, res) => res.json({ history: db.prepare('SELECT * FROM tailoring_price_history ORDER BY created_at DESC LIMIT 100').all() }));

export default router;
