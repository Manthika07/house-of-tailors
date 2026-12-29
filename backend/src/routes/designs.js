import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function parseDesign(row) {
  if (!row) return null;
  let specs = {};
  let materials = {};
  try { specs = JSON.parse(row.specs_json || '{}'); } catch { specs = {}; }
  try { materials = JSON.parse(row.materials_json || '{}'); } catch { materials = {}; }
  return { ...row, specs, materials };
}

function logDesignHistory(designId, action, summary, prevPrice, newPrice, user = 'Sinethyaa K.') {
  try {
    db.prepare(`
      INSERT INTO design_history (id, design_id, action, change_summary, prev_price, new_price, modified_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uid('dhst'), designId, action, summary, prevPrice ?? null, newPrice ?? null, user);
  } catch {
    // Non-blocking
  }
}

function ensureCatalogueSeeds() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM design_collections').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO design_collections (id, collection_code, name, type, description, start_date, is_featured, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'Published')
      `);
      ins.run('col_1', 'COL-001', 'For Him – Savile Bespoke', 'For Him', 'Signature menswear tailored suits, shirts, trousers and linens.', '2026-01-01', 1);
      ins.run('col_2', 'COL-002', 'For Her – Atelier Elegance', 'For Her', 'Luxury bespoke dresses, blouses, trousers and skirts.', '2026-01-01', 1);
      ins.run('col_3', 'COL-003', 'Wedding & Ceremonial 2027', 'Wedding Collection', 'Hand-finished wedding suits and evening silhouettes.', '2026-11-01', 1);
      ins.run('col_4', 'COL-004', 'Executive Business Edit', 'Business Collection', 'Sharp officewear engineered for daily elegance.', '2026-06-01', 0);
      ins.run('col_5', 'COL-005', 'Colombo Tropical Linen', 'Seasonal Collection', 'Breathable Belgian linen pieces tailored for Sri Lankan summers.', '2026-10-01', 1);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM design_categories').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO design_categories (id, audience, name, subcategories_json, description, sort_order, is_active)
        VALUES (?, ?, ?, ?, ?, ?, 1)
      `);
      // For Him
      ins.run('cat_h1', 'For Him', 'Formal Suits', JSON.stringify(['Two-Piece Suits', 'Three-Piece Suits', 'Business Suits', 'Wedding Suits', 'Slim-Fit Suits', 'Classic-Fit Suits', 'Custom Bespoke Suits']), 'Structured bespoke suiting', 1);
      ins.run('cat_h2', 'For Him', 'Casual Shirts', JSON.stringify(['Regular Casual Shirts', 'Slim-Fit Shirts', 'Short-Sleeve Shirts', 'Long-Sleeve Shirts', 'Printed Shirts', 'Custom Shirts']), 'Everyday luxury shirting', 2);
      ins.run('cat_h3', 'For Him', 'Denims', JSON.stringify(['Slim-Fit Denim', 'Regular-Fit Denim', 'Straight-Leg Denim', 'Tapered Denim', 'Custom Denim']), 'Custom selvedge and tailored denim', 3);
      ins.run('cat_h4', 'For Him', 'Formal Trousers', JSON.stringify(['Classic Formal', 'Slim-Fit Formal', 'Tailored Trousers', 'Pleated Trousers', 'Flat-Front Trousers']), 'Precision-cut formal trousers', 4);
      ins.run('cat_h5', 'For Him', 'Linen Shirts', JSON.stringify(['Classic Linen', 'Casual Linen', 'Long-Sleeve Linen', 'Short-Sleeve Linen', 'Custom Linen']), 'Breathable tropical linen', 5);
      // For Her
      ins.run('cat_w1', 'For Her', "Women's Designer Wear", JSON.stringify(['Formal Designer Wear', 'Casual Designer Wear', 'Office Wear', 'Evening Wear', 'Occasion Wear', 'Custom Designer Outfits']), 'Signature couture pieces', 6);
      ins.run('cat_w2', 'For Her', "Women's Pants", JSON.stringify(['Formal Pants', 'Slim-Fit Pants', 'Straight-Leg Pants', 'Wide-Leg Pants', 'High-Waisted Pants', 'Custom Pants']), 'Tailored women trousers', 7);
      ins.run('cat_w3', 'For Her', "Women's Shirts", JSON.stringify(['Formal Shirts', 'Casual Shirts', 'Office Shirts', 'Long-Sleeve Shirts', 'Short-Sleeve Shirts', 'Custom Shirts']), 'Crisp tailored women shirts', 8);
      ins.run('cat_w4', 'For Her', 'Blouses', JSON.stringify(['Formal Blouses', 'Casual Blouses', 'Designer Blouses', 'Office Blouses', 'Custom Blouses']), 'Saree and formal custom blouses', 9);
      ins.run('cat_w5', 'For Her', 'Skirts', JSON.stringify(['Pencil Skirts', 'A-Line Skirts', 'Pleated Skirts', 'Straight Skirts', 'Flared Skirts', 'Custom Skirts']), 'Structured bespoke skirts', 10);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM design_fabrics').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO design_fabrics (id, fabric_code, name, fabric_type, composition, weight, texture, supplier_name, available_colors, material_id, cost_per_unit)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      ins.run('fab_1', 'FAB-001', 'Super 120s Italian Wool', 'Wool', '100% Merino Wool', '260 gsm', 'Smooth Twill', 'Lanka Looms Ltd', 'Midnight Navy, Charcoal, Black', 'mat_1', 6500);
      ins.run('fab_2', 'FAB-002', 'Ivory Raw Silk', 'Silk', '100% Mulberry Silk', '190 gsm', 'Slubbed Matte', 'Heritage Silks', 'Ivory, Champagne Gold, Crimson', 'mat_2', 4200);
      ins.run('fab_3', 'FAB-003', 'Belgian Linen', 'Linen', '100% European Flax', '185 gsm', 'Crisp Weave', 'Lanka Looms Ltd', 'Sandstone, Ivory, Olive', null, 3400);
      ins.run('fab_4', 'FAB-004', 'Japanese Selvedge Denim', 'Denim', '98% Cotton, 2% Elastane', '13.5 oz', 'Raw Indigo Twill', 'Colombo Trims & Buttons', 'Indigo, Raw Black', null, 3900);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM design_colours').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO design_colours (id, colour_code, name, family, swatch_hex, availability)
        VALUES (?, ?, ?, ?, ?, 'Available')
      `);
      const cols = [
        ['clr_1', 'CLR-001', 'Jet Black', 'Neutrals', '#171717'],
        ['clr_2', 'CLR-002', 'Midnight Navy', 'Blues', '#1B2A4A'],
        ['clr_3', 'CLR-003', 'Charcoal Grey', 'Neutrals', '#3E4147'],
        ['clr_4', 'CLR-004', 'Ivory White', 'Neutrals', '#F8F6EE'],
        ['clr_5', 'CLR-005', 'Warm Cream', 'Earth', '#EAE1CE'],
        ['clr_6', 'CLR-006', 'Luxury Gold', 'Metallics', '#C49A3A'],
        ['clr_7', 'CLR-007', 'Deep Burgundy', 'Reds', '#6D1D2B'],
        ['clr_8', 'CLR-008', 'Sandstone Beige', 'Earth', '#C9B79C'],
        ['clr_9', 'CLR-009', 'Espresso Brown', 'Earth', '#4A3222'],
      ];
      for (const c of cols) ins.run(...c);
    }

    // Backfill extended fields on seeded designs
    db.prepare("UPDATE designs SET is_featured = 1, subcategory = 'Two-Piece Suits', collection_id = 'col_1', fit_type = 'Slim Fit', measurement_template_id = 'tpl_m_suit_jkt', estimated_material_cost = 19500, estimated_labour_cost = 14000, tags = 'Bespoke,Executive,Wedding' WHERE id = 'des_1' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET is_featured = 1, subcategory = 'Long-Sleeve Linen', collection_id = 'col_5', fit_type = 'Relaxed Fit', measurement_template_id = 'tpl_m_shirt' WHERE id = 'des_2' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET subcategory = 'Slim-Fit Formal', collection_id = 'col_4', fit_type = 'Slim Fit', measurement_template_id = 'tpl_m_trouser' WHERE id = 'des_3' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET subcategory = 'Slim-Fit Denim', collection_id = 'col_1', fit_type = 'Slim Fit', measurement_template_id = 'tpl_m_trouser' WHERE id = 'des_4' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET is_featured = 1, subcategory = 'Evening Wear', collection_id = 'col_2', fit_type = 'Tailored Fit', measurement_template_id = 'tpl_w_designer' WHERE id = 'des_5' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET is_featured = 1, subcategory = 'Designer Blouses', collection_id = 'col_3', fit_type = 'Tailored Fit', measurement_template_id = 'tpl_w_blouse' WHERE id = 'des_6' AND collection_id IS NULL").run();
    db.prepare("UPDATE designs SET subcategory = 'Pleated Skirts', collection_id = 'col_2', fit_type = 'Classic Fit', measurement_template_id = 'tpl_w_skirt' WHERE id = 'des_7' AND collection_id IS NULL").run();

    if (db.prepare('SELECT COUNT(*) AS cnt FROM design_history').get().cnt === 0) {
      logDesignHistory('des_1', 'Published', 'Initial Savile Two-Piece Formal Suit approved in catalogue', 42000, 45000, 'Sinethyaa K.');
      logDesignHistory('des_5', 'Featured', 'Added Emerald Silk Evening Dress to Featured Atelier Collection', 32000, 32000, 'Sinethyaa K.');
    }
  } catch (err) {
    console.warn('Catalogue seed note:', err.message);
  }
}

ensureCatalogueSeeds();

// ---------------- DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const all = db.prepare('SELECT * FROM designs ORDER BY created_at DESC').all().map(parseDesign);
  const active = all.filter((d) => !d.is_archived);
  const archived = all.filter((d) => d.is_archived);

  const summary = {
    totalDesigns: all.length,
    mensDesigns: active.filter((d) => d.audience === 'For Him').length,
    womensDesigns: active.filter((d) => d.audience === 'For Her').length,
    activeDesigns: active.filter((d) => d.status === 'Active').length,
    featuredDesigns: active.filter((d) => d.is_featured).length,
    newDesigns: active.filter((d) => d.is_new).length,
    customDesigns: active.filter((d) => d.design_type === 'Bespoke').length,
    archivedDesigns: archived.length,
  };

  const catMap = {};
  for (const d of active) catMap[d.category] = (catMap[d.category] || 0) + 1;
  const byCategory = Object.entries(catMap).map(([category, count]) => ({ category, count }));

  const collections = db.prepare('SELECT * FROM design_collections ORDER BY is_featured DESC').all();
  const orderUsage = db.prepare('SELECT design_id, COUNT(*) AS cnt FROM orders WHERE design_id IS NOT NULL GROUP BY design_id').all();
  const usageMap = Object.fromEntries(orderUsage.map((r) => [r.design_id, r.cnt]));

  const popular = [...active]
    .map((d) => ({ ...d, orders_count: usageMap[d.id] || 0 }))
    .sort((a, b) => b.orders_count - a.orders_count)
    .slice(0, 5);

  const lowStockMaterials = db.prepare('SELECT id, material_code, name, quantity, reorder_level, unit FROM materials WHERE quantity <= reorder_level').all();

  res.json({
    summary,
    byCategory,
    collections,
    featured: active.filter((d) => d.is_featured).slice(0, 4),
    recent: active.slice(0, 5),
    popular,
    lowStockMaterials,
  });
});

// ---------------- COLLECTIONS ----------------
router.get('/collections', (_req, res) => {
  const cols = db.prepare('SELECT * FROM design_collections ORDER BY is_featured DESC, name ASC').all();
  const enriched = cols.map((c) => ({
    ...c,
    designs_count: db.prepare('SELECT COUNT(*) AS cnt FROM designs WHERE collection_id = ? AND COALESCE(is_archived,0) = 0').get(c.id).cnt,
  }));
  res.json({ collections: enriched });
});

router.post('/collections', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Collection name is required.' });
  const id = uid('col');
  const code = `COL-${Math.floor(100 + Math.random() * 899)}`;
  db.prepare(`
    INSERT INTO design_collections (id, collection_code, name, type, description, start_date, end_date, is_featured, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, code, b.name, b.type || 'Seasonal Collection', b.description || '', b.startDate || null, b.endDate || null, b.isFeatured ? 1 : 0, b.status || 'Published');
  res.status(201).json({ collection: db.prepare('SELECT * FROM design_collections WHERE id = ?').get(id) });
});

router.put('/collections/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM design_collections WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Collection not found.' });
  db.prepare(`
    UPDATE design_collections SET name=?, type=?, description=?, start_date=?, end_date=?, is_featured=?, status=? WHERE id=?
  `).run(b.name ?? ex.name, b.type ?? ex.type, b.description ?? ex.description, b.startDate ?? ex.start_date, b.endDate ?? ex.end_date, b.isFeatured === undefined ? ex.is_featured : (b.isFeatured ? 1 : 0), b.status ?? ex.status, req.params.id);
  res.json({ collection: db.prepare('SELECT * FROM design_collections WHERE id = ?').get(req.params.id) });
});

// ---------------- CATEGORIES ----------------
router.get('/categories', (_req, res) => {
  const rows = db.prepare('SELECT * FROM design_categories ORDER BY sort_order ASC, name ASC').all().map((r) => ({
    ...r,
    subcategories: JSON.parse(r.subcategories_json || '[]'),
  }));
  res.json({ categories: rows });
});

router.post('/categories', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.audience) return res.status(400).json({ message: 'Category name and audience are required.' });
  const id = uid('cat');
  const subs = Array.isArray(b.subcategories) ? b.subcategories : String(b.subcategories || '').split(',').map((s) => s.trim()).filter(Boolean);
  db.prepare(`
    INSERT INTO design_categories (id, audience, name, subcategories_json, description, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `).run(id, b.audience, b.name, JSON.stringify(subs), b.description || '', Number(b.sortOrder || 99));
  res.status(201).json({ ok: true });
});

// ---------------- FABRICS & COLOURS ----------------
router.get('/fabrics', (_req, res) => {
  const fabrics = db.prepare(`
    SELECT f.*, m.quantity AS stock_qty, m.unit AS stock_unit
    FROM design_fabrics f LEFT JOIN materials m ON m.id = f.material_id
    ORDER BY f.fabric_code ASC
  `).all();
  res.json({ fabrics });
});

router.post('/fabrics', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Fabric name is required.' });
  db.prepare(`
    INSERT INTO design_fabrics (id, fabric_code, name, fabric_type, composition, weight, texture, supplier_name, available_colors, cost_per_unit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('fab'), `FAB-${Math.floor(100 + Math.random() * 899)}`, b.name, b.fabricType || 'Wool', b.composition || '', b.weight || '', b.texture || '', b.supplierName || '', b.availableColors || '', Number(b.costPerUnit || 0));
  res.status(201).json({ ok: true });
});

router.get('/colours', (_req, res) => {
  res.json({ colours: db.prepare('SELECT * FROM design_colours ORDER BY colour_code ASC').all() });
});

router.post('/colours', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.swatchHex) return res.status(400).json({ message: 'Colour name and hex swatch are required.' });
  db.prepare(`
    INSERT INTO design_colours (id, colour_code, name, family, swatch_hex, availability)
    VALUES (?, ?, ?, ?, ?, 'Available')
  `).run(uid('clr'), `CLR-${Math.floor(100 + Math.random() * 899)}`, b.name, b.family || 'Neutrals', b.swatchHex);
  res.status(201).json({ ok: true });
});

// ---------------- HISTORY & ARCHIVE ----------------
router.get('/history', (_req, res) => {
  const history = db.prepare(`
    SELECT h.*, d.design_code, d.name AS design_name
    FROM design_history h JOIN designs d ON d.id = h.design_id
    ORDER BY h.created_at DESC LIMIT 100
  `).all();
  res.json({ history });
});

router.get('/archived', (_req, res) => {
  res.json({ designs: db.prepare('SELECT * FROM designs WHERE COALESCE(is_archived,0) = 1 ORDER BY archived_at DESC').all().map(parseDesign) });
});

// ---------------- LIST DESIGNS ----------------
router.get('/', (req, res) => {
  const { search = '', audience = '', category = '', status = '', featured = '', minPrice = '', maxPrice = '' } = req.query;
  let rows = db.prepare('SELECT * FROM designs WHERE COALESCE(is_archived,0) = 0 ORDER BY is_featured DESC, created_at DESC').all().map(parseDesign);

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((d) => `${d.design_code || ''} ${d.name} ${d.category} ${d.description || ''}`.toLowerCase().includes(q));
  }
  if (audience) rows = rows.filter((d) => d.audience === audience);
  if (category) rows = rows.filter((d) => d.category === category);
  if (status) rows = rows.filter((d) => d.status === status);
  if (featured === 'true') rows = rows.filter((d) => Boolean(d.is_featured));
  if (minPrice) rows = rows.filter((d) => Number(d.base_price) >= Number(minPrice));
  if (maxPrice) rows = rows.filter((d) => Number(d.base_price) <= Number(maxPrice));

  res.json({ designs: rows });
});

// ---------------- DESIGN DETAILS ----------------
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ message: 'Design not found.' });
  const design = parseDesign(row);
  const relatedOrders = db.prepare(`
    SELECT o.id, o.order_no, o.status, o.due_date, o.total_amount, c.full_name AS customer_name
    FROM orders o JOIN customers c ON c.id = o.customer_id
    WHERE o.design_id = ? ORDER BY o.created_at DESC
  `).all(req.params.id);
  const history = db.prepare('SELECT * FROM design_history WHERE design_id = ? ORDER BY created_at DESC').all(req.params.id);
  const template = design.measurement_template_id
    ? db.prepare('SELECT * FROM measurement_templates WHERE id = ?').get(design.measurement_template_id)
    : null;
  res.json({ design, relatedOrders, history, template });
});

// ---------------- CREATE / UPDATE / DUPLICATE / FEATURE / ARCHIVE ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category) return res.status(400).json({ message: 'Design name and category are required.' });
  const id = uid('des');
  const code = b.designCode || `DES-${b.audience === 'For Her' ? 'W' : 'H'}${Math.floor(10 + Math.random() * 89)}`;
  db.prepare(`
    INSERT INTO designs (
      id, design_code, name, audience, category, subcategory, collection_id, design_type,
      base_price, default_fabric, available_colors, fit_type, specs_json, materials_json,
      estimated_material_cost, estimated_labour_cost, customization_charges,
      measurement_template_id, is_featured, is_new, tags, internal_notes, status, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
  `).run(
    id, code, b.name, b.audience || 'For Him', b.category, b.subcategory || '',
    b.collectionId || null, b.designType || 'Standard', Number(b.basePrice || 0),
    b.defaultFabric || '', b.availableColors || '', b.fitType || 'Tailored Fit',
    JSON.stringify(b.specs || {}), JSON.stringify(b.materials || {}),
    Number(b.estimatedMaterialCost || 0), Number(b.estimatedLabourCost || 0), Number(b.customizationCharges || 0),
    b.measurementTemplateId || null, b.isFeatured ? 1 : 0, b.tags || '', b.internalNotes || '',
    b.status || 'Active', b.description || ''
  );
  logDesignHistory(id, 'Created', `Created ${code} - ${b.name}`, null, Number(b.basePrice || 0), req.user.username);
  logAudit(req.user.username, 'Added Design', 'Designs', `${code} - ${b.name}`);
  res.status(201).json({ design: parseDesign(db.prepare('SELECT * FROM designs WHERE id = ?').get(id)) });
});

router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Design not found.' });
  const nextPrice = Number(b.basePrice ?? ex.base_price);
  db.prepare(`
    UPDATE designs SET name=?, audience=?, category=?, subcategory=?, collection_id=?, design_type=?,
      base_price=?, default_fabric=?, available_colors=?, fit_type=?, specs_json=?, materials_json=?,
      estimated_material_cost=?, estimated_labour_cost=?, customization_charges=?,
      measurement_template_id=?, is_featured=?, tags=?, internal_notes=?, status=?, description=?
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.audience ?? ex.audience, b.category ?? ex.category, b.subcategory ?? ex.subcategory,
    b.collectionId ?? ex.collection_id, b.designType ?? ex.design_type, nextPrice,
    b.defaultFabric ?? ex.default_fabric, b.availableColors ?? ex.available_colors, b.fitType ?? ex.fit_type,
    b.specs ? JSON.stringify(b.specs) : ex.specs_json, b.materials ? JSON.stringify(b.materials) : ex.materials_json,
    Number(b.estimatedMaterialCost ?? ex.estimated_material_cost), Number(b.estimatedLabourCost ?? ex.estimated_labour_cost), Number(b.customizationCharges ?? ex.customization_charges),
    b.measurementTemplateId ?? ex.measurement_template_id, b.isFeatured === undefined ? ex.is_featured : (b.isFeatured ? 1 : 0),
    b.tags ?? ex.tags, b.internalNotes ?? ex.internal_notes, b.status ?? ex.status, b.description ?? ex.description,
    req.params.id
  );
  logDesignHistory(ex.id, 'Updated', b.changeSummary || `Updated specifications/pricing`, ex.base_price, nextPrice, req.user.username);
  res.json({ design: parseDesign(db.prepare('SELECT * FROM designs WHERE id = ?').get(ex.id)) });
});

router.patch('/:id/featured', (req, res) => {
  const ex = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Design not found.' });
  const next = ex.is_featured ? 0 : 1;
  db.prepare('UPDATE designs SET is_featured = ? WHERE id = ?').run(next, ex.id);
  logDesignHistory(ex.id, next ? 'Featured' : 'Unfeatured', `Toggled featured state`, ex.base_price, ex.base_price, req.user.username);
  res.json({ isFeatured: Boolean(next) });
});

router.post('/:id/duplicate', (req, res) => {
  const ex = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Design not found.' });
  const id = uid('des');
  const code = `DES-${ex.audience === 'For Her' ? 'W' : 'H'}${Math.floor(10 + Math.random() * 89)}`;
  db.prepare(`
    INSERT INTO designs (id, design_code, name, audience, category, subcategory, collection_id, design_type, base_price, default_fabric, available_colors, fit_type, specs_json, materials_json, estimated_material_cost, estimated_labour_cost, measurement_template_id, status, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Bespoke', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft', ?)
  `).run(id, code, `${ex.name} (Variant)`, ex.audience, ex.category, ex.subcategory, ex.collection_id, ex.base_price, ex.default_fabric, ex.available_colors, ex.fit_type, ex.specs_json, ex.materials_json, ex.estimated_material_cost, ex.estimated_labour_cost, ex.measurement_template_id, ex.description);
  logDesignHistory(id, 'Duplicated', `Created variant from ${ex.design_code}`, ex.base_price, ex.base_price, req.user.username);
  res.status(201).json({ design: parseDesign(db.prepare('SELECT * FROM designs WHERE id = ?').get(id)) });
});

router.patch('/:id/archive', (req, res) => {
  const { reason = 'Archived from catalogue' } = req.body || {};
  db.prepare("UPDATE designs SET is_archived = 1, status = 'Archived', archived_at = datetime('now'), archived_by = ?, archive_reason = ? WHERE id = ?")
    .run(req.user.username, reason, req.params.id);
  res.json({ ok: true });
});

router.patch('/:id/restore', (_req, res) => {
  db.prepare("UPDATE designs SET is_archived = 0, status = 'Active', archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = ?")
    .run(req.params.id);
  res.json({ ok: true });
});

export default router;
