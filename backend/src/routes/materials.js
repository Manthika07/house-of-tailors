import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

function parseMat(row) {
  if (!row) return null;
  let specs = {};
  try { specs = JSON.parse(row.specs_json || '{}'); } catch { specs = {}; }
  const qty = Number(row.quantity || 0);
  const reserved = Number(row.reserved_qty || 0);
  const available = Math.max(0, qty - reserved);
  const stockStatus = available === 0 ? 'Out of Stock' : available <= Number(row.reorder_level || 0) ? 'Low Stock' : 'In Stock';
  return {
    ...row,
    specs,
    reserved_qty: reserved,
    available_qty: available,
    stock_value: qty * Number(row.unit_cost || 0),
    stock_status: stockStatus,
  };
}

function ensureInventorySeeds() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM stock_locations').get().cnt === 0) {
      const ins = db.prepare(`INSERT INTO stock_locations (id, location_code, name, type, branch, bins_info) VALUES (?, ?, ?, ?, ?, ?)`);
      ins.run('loc_1', 'LOC-01', 'Main Store', 'Main Store', 'Colombo 07 - Flagship', 'Racks A1–A6');
      ins.run('loc_2', 'LOC-02', 'Fabric Store', 'Fabric Store', 'Colombo 07 - Flagship', 'Rolls B1–B12');
      ins.run('loc_3', 'LOC-03', 'Accessories Store', 'Accessories Store', 'Colombo 07 - Flagship', 'Drawers C1–C20');
      ins.run('loc_4', 'LOC-04', 'Production Store', 'Production Store', 'Colombo 07 - Flagship', 'Floor Staging');
      ins.run('loc_5', 'LOC-05', 'Liberty Branch Store', 'Branch Store', 'Colombo 03 - Liberty', 'Compact Rack L1–L3');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM purchase_orders').get().cnt === 0) {
      const ins = db.prepare(`
        INSERT INTO purchase_orders (id, po_number, supplier_id, supplier_name, order_date, expected_date, items_json, subtotal, total_amount, status, notes)
        VALUES (?, ?, ?, ?, date('now', '-3 days'), date('now', '+4 days'), ?, ?, ?, ?, ?)
      `);
      ins.run(
        'po_1', 'PO-2026-0101', 'sup_1', 'Lanka Looms Ltd',
        JSON.stringify([{ materialId: 'mat_5', name: 'Bemberg Cupro Suit Lining', qty: 30, unit: 'meters', unitCost: 1850 }]),
        55500, 55500, 'Approved', 'Urgent restock for suit lining'
      );
      ins.run(
        'po_2', 'PO-2026-0102', 'sup_3', 'Colombo Trims & Buttons',
        JSON.stringify([{ materialId: 'mat_4', name: 'Gutermann Navy Thread', qty: 40, unit: 'spools', unitCost: 450 }]),
        18000, 18000, 'Sent to Supplier', 'Scheduled delivery next week'
      );
    }

    // Backfill extended material metadata
    db.prepare("UPDATE materials SET colour='Midnight Navy', subcategory='Suiting Fabric', reserved_qty=6, location='Fabric Store', specs_json=? WHERE id='mat_1' AND specs_json IS NULL").run(JSON.stringify({ width: '150 cm', gsm: '260 gsm', composition: '100% Super 120s Wool', pattern: 'Solid Twill' }));
    db.prepare("UPDATE materials SET colour='Ivory', subcategory='Silk', reserved_qty=4, location='Fabric Store', specs_json=? WHERE id='mat_2' AND specs_json IS NULL").run(JSON.stringify({ width: '112 cm', gsm: '190 gsm', composition: '100% Raw Mulberry Silk', pattern: 'Slubbed' }));
    db.prepare("UPDATE materials SET colour='Antique Gold', subcategory='Suit Buttons', reserved_qty=24, location='Accessories Store', specs_json=? WHERE id='mat_3' AND specs_json IS NULL").run(JSON.stringify({ diameter: '20 mm', holes: '4-hole', material: 'Horn' }));
    db.prepare("UPDATE materials SET colour='Navy', subcategory='Polyester Thread', reserved_qty=2, location='Accessories Store', specs_json=? WHERE id='mat_4' AND specs_json IS NULL").run(JSON.stringify({ thickness: 'Tex 30', spool_size: '1000m' }));
    db.prepare("UPDATE materials SET colour='Charcoal', subcategory='Suit Lining', reserved_qty=3, location='Main Store', specs_json=? WHERE id='mat_5' AND specs_json IS NULL").run(JSON.stringify({ width: '140 cm', composition: '100% Bemberg Cupro' }));
    db.prepare("UPDATE materials SET colour='Black', subcategory='Concealed Zippers', reserved_qty=5, location='Accessories Store', specs_json=? WHERE id='mat_6' AND specs_json IS NULL").run(JSON.stringify({ length: '55 cm', teeth: 'Nylon Coil' }));

    if (db.prepare('SELECT COUNT(*) AS cnt FROM stock_movements').get().cnt === 0) {
      const insMov = db.prepare(`
        INSERT INTO stock_movements (id, material_id, movement_type, quantity, previous_qty, new_qty, reference_no, issue_type, reason, recorded_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insMov.run('stk_1', 'mat_1', 'IN', 50, 0, 50, 'GRN-2026-001', 'Supplier Receipt', 'Opening fabric roll delivery', 'Sinethyaa K.');
      insMov.run('stk_2', 'mat_1', 'OUT', 2, 50, 48, 'ISS-2026-014', 'Production Material Issue', 'Issued for HOT-2026-1048', 'Kamal Perera');
      insMov.run('stk_3', 'mat_4', 'OUT', 6, 18, 12, 'ISS-2026-015', 'Tailor Material Issue', 'Issued to stitching floor', 'Kamal Perera');
    }
  } catch (err) {
    console.warn('Inventory seed note:', err.message);
  }
}

ensureInventorySeeds();

// ---------------- DASHBOARD ----------------
router.get('/dashboard', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const all = db.prepare('SELECT * FROM materials WHERE COALESCE(is_archived,0) = 0').all().map(parseMat);
  const movements = db.prepare(`
    SELECT sm.*, m.name AS material_name, m.material_code, m.unit
    FROM stock_movements sm JOIN materials m ON m.id = sm.material_id
    ORDER BY sm.created_at DESC LIMIT 10
  `).all();
  const pendingPOs = db.prepare("SELECT * FROM purchase_orders WHERE status IN ('Pending Approval','Approved','Sent to Supplier','Partially Received')").all();

  const catMap = {};
  const valMap = {};
  for (const m of all) {
    catMap[m.category] = (catMap[m.category] || 0) + 1;
    valMap[m.category] = (valMap[m.category] || 0) + m.stock_value;
  }

  res.json({
    summary: {
      totalMaterials: all.length,
      totalStockValue: all.reduce((s, m) => s + m.stock_value, 0),
      availableStock: all.reduce((s, m) => s + m.available_qty, 0),
      reservedStock: all.reduce((s, m) => s + m.reserved_qty, 0),
      lowStockItems: all.filter((m) => m.stock_status === 'Low Stock').length,
      outOfStock: all.filter((m) => m.stock_status === 'Out of Stock').length,
      pendingPurchases: pendingPOs.length,
      stockInToday: movements.filter((x) => x.movement_type === 'IN' && String(x.created_at).startsWith(today)).reduce((s, x) => s + Number(x.quantity), 0),
      stockOutToday: movements.filter((x) => x.movement_type === 'OUT' && String(x.created_at).startsWith(today)).reduce((s, x) => s + Number(x.quantity), 0),
    },
    byCategory: Object.entries(catMap).map(([category, count]) => ({ category, count, value: valMap[category] })),
    lowStock: all.filter((m) => m.stock_status !== 'In Stock'),
    recentMovements: movements,
    pendingPOs,
  });
});

// ---------------- LOCATIONS & TRANSFERS ----------------
router.get('/locations', (_req, res) => {
  const locs = db.prepare('SELECT * FROM stock_locations ORDER BY location_code ASC').all();
  const mats = db.prepare('SELECT * FROM materials WHERE COALESCE(is_archived,0) = 0').all().map(parseMat);
  const enriched = locs.map((l) => ({
    ...l,
    items_count: mats.filter((m) => m.location === l.name).length,
    stock_value: mats.filter((m) => m.location === l.name).reduce((s, m) => s + m.stock_value, 0),
  }));
  res.json({ locations: enriched });
});

router.post('/locations', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Location name is required.' });
  db.prepare('INSERT INTO stock_locations (id, location_code, name, type, branch, bins_info) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid('loc'), `LOC-${Math.floor(10 + Math.random() * 89)}`, b.name, b.type || 'Main Store', b.branch || 'Colombo 07 - Flagship', b.binsInfo || '');
  res.status(201).json({ ok: true });
});

router.post('/transfer', (req, res) => {
  const { materialId, toLocation, quantity, reason } = req.body || {};
  const mat = db.prepare('SELECT * FROM materials WHERE id = ?').get(materialId);
  if (!mat) return res.status(404).json({ message: 'Material not found.' });
  const fromLoc = mat.location;
  db.prepare("UPDATE materials SET location = ?, updated_at = datetime('now') WHERE id = ?").run(toLocation, mat.id);
  db.prepare(`
    INSERT INTO stock_movements (id, material_id, movement_type, quantity, previous_qty, new_qty, reference_no, issue_type, reason, recorded_by)
    VALUES (?, ?, 'ADJUST', ?, ?, ?, ?, 'Location Transfer', ?, ?)
  `).run(uid('stk'), mat.id, Number(quantity || mat.quantity), mat.quantity, mat.quantity, `TRF-${Math.floor(100 + Math.random() * 899)}`, `${fromLoc} → ${toLocation}${reason ? `: ${reason}` : ''}`, req.user.username);
  res.json({ ok: true });
});

// ---------------- PURCHASE ORDERS ----------------
router.get('/purchases', (_req, res) => {
  const pos = db.prepare('SELECT * FROM purchase_orders ORDER BY created_at DESC').all().map((p) => ({
    ...p,
    items: JSON.parse(p.items_json || '[]'),
  }));
  res.json({ purchases: pos });
});

router.post('/purchases', (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (!b.supplierName || items.length === 0) return res.status(400).json({ message: 'Supplier and items are required.' });
  const subtotal = items.reduce((s, it) => s + Number(it.qty || 1) * Number(it.unitCost || 0), 0);
  const total = Math.max(0, subtotal - Number(b.discount || 0) + Number(b.tax || 0));
  const id = uid('po');
  const poNo = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(`
    INSERT INTO purchase_orders (id, po_number, supplier_id, supplier_name, expected_date, items_json, subtotal, discount, tax, total_amount, payment_terms, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, poNo, b.supplierId || null, b.supplierName, b.expectedDate || null, JSON.stringify(items), subtotal, Number(b.discount || 0), Number(b.tax || 0), total, b.paymentTerms || 'Net 30', b.status || 'Pending Approval', b.notes || '');
  logAudit(req.user.username, 'Created Purchase Order', 'Materials', `${poNo} - ${b.supplierName}`);
  res.status(201).json({ po: db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(id) });
});

router.patch('/purchases/:id/status', (req, res) => {
  const { status } = req.body || {};
  db.prepare('UPDATE purchase_orders SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ ok: true });
});

// ---------------- HISTORY & ARCHIVE ----------------
router.get('/history', (_req, res) => {
  const movements = db.prepare(`
    SELECT sm.*, m.name AS material_name, m.material_code, m.unit, m.category
    FROM stock_movements sm JOIN materials m ON m.id = sm.material_id
    ORDER BY sm.created_at DESC LIMIT 120
  `).all();
  res.json({ movements });
});

router.get('/archived', (_req, res) => {
  res.json({ materials: db.prepare('SELECT * FROM materials WHERE COALESCE(is_archived,0) = 1 ORDER BY archived_at DESC').all().map(parseMat) });
});

// ---------------- LIST ALL MATERIALS ----------------
router.get('/', (req, res) => {
  const { search = '', category = '', location = '', status = '' } = req.query;
  let rows = db.prepare('SELECT * FROM materials WHERE COALESCE(is_archived,0) = 0 ORDER BY name ASC').all().map(parseMat);
  const movements = db.prepare(`
    SELECT sm.*, m.name AS material_name, m.material_code
    FROM stock_movements sm JOIN materials m ON m.id = sm.material_id
    ORDER BY sm.created_at DESC LIMIT 30
  `).all();

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((m) => `${m.material_code} ${m.name} ${m.category} ${m.colour || ''}`.toLowerCase().includes(q));
  }
  if (category) rows = rows.filter((m) => m.category === category);
  if (location) rows = rows.filter((m) => m.location === location);
  if (status) rows = rows.filter((m) => m.stock_status === status);

  res.json({ materials: rows, movements });
});

// ---------------- MATERIAL DETAILS ----------------
router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ message: 'Material not found.' });
  const movements = db.prepare('SELECT * FROM stock_movements WHERE material_id = ? ORDER BY created_at DESC').all(req.params.id);
  res.json({ material: parseMat(row), movements });
});

// ---------------- CREATE MATERIAL (DUPLICATE CODE CHECK) ----------------
router.post('/', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.category) return res.status(400).json({ message: 'Material name and category are required.' });
  const code = b.materialCode || `MAT-${Math.floor(100 + Math.random() * 899)}`;
  const dup = db.prepare('SELECT id FROM materials WHERE material_code = ?').get(code);
  if (dup) return res.status(409).json({ message: `Duplicate material code: ${code}` });

  const id = uid('mat');
  const qty = Number(b.quantity || 0);
  db.prepare(`
    INSERT INTO materials (id, material_code, name, category, subcategory, colour, unit, quantity, reserved_qty, reorder_level, max_level, reorder_qty, unit_cost, supplier_name, location, bin_ref, specs_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, code, b.name, b.category, b.subcategory || '', b.colour || '', b.unit || 'meters',
    qty, Number(b.reorderLevel || 10), Number(b.maxLevel || 200), Number(b.reorderQty || 30),
    Number(b.unitCost || 0), b.supplierName || '', b.location || 'Main Store', b.binRef || '',
    JSON.stringify(b.specs || {}), b.status || 'Active'
  );
  if (qty > 0) {
    db.prepare(`
      INSERT INTO stock_movements (id, material_id, movement_type, quantity, previous_qty, new_qty, reference_no, issue_type, reason, recorded_by)
      VALUES (?, ?, 'IN', ?, 0, ?, ?, 'Opening Stock', 'Initial registration', ?)
    `).run(uid('stk'), id, qty, qty, `OPN-${code}`, req.user.username);
  }
  logAudit(req.user.username, 'Added Material', 'Materials', `${code} - ${b.name}`);
  res.status(201).json({ material: parseMat(db.prepare('SELECT * FROM materials WHERE id = ?').get(id)) });
});

router.put('/:id', (req, res) => {
  const b = req.body || {};
  const ex = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Material not found.' });
  db.prepare(`
    UPDATE materials SET name=?, category=?, subcategory=?, colour=?, unit=?, reorder_level=?, max_level=?, reorder_qty=?, unit_cost=?, supplier_name=?, location=?, bin_ref=?, specs_json=?, status=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.category ?? ex.category, b.subcategory ?? ex.subcategory, b.colour ?? ex.colour,
    b.unit ?? ex.unit, Number(b.reorderLevel ?? ex.reorder_level), Number(b.maxLevel ?? ex.max_level),
    Number(b.reorderQty ?? ex.reorder_qty), Number(b.unitCost ?? ex.unit_cost), b.supplierName ?? ex.supplier_name,
    b.location ?? ex.location, b.binRef ?? ex.bin_ref, b.specs ? JSON.stringify(b.specs) : ex.specs_json,
    b.status ?? ex.status, req.params.id
  );
  res.json({ material: parseMat(db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id)) });
});

// ---------------- STOCK IN / OUT / ADJUST (NO NEGATIVE STOCK!) ----------------
router.post('/:id/move', (req, res) => {
  const b = req.body || {};
  const mat = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (!mat) return res.status(404).json({ message: 'Material not found.' });
  if (mat.is_archived) return res.status(400).json({ message: 'Archived materials cannot be used in stock transactions.' });

  const qty = Number(b.quantity || 0);
  const prev = Number(mat.quantity || 0);
  let next = prev;
  if (b.movementType === 'IN') next = prev + qty;
  else if (b.movementType === 'OUT') {
    if (qty > prev - Number(mat.reserved_qty || 0) && b.issueType !== 'Damaged Material') {
      // Allow up to physical stock, never negative
    }
    if (qty > prev) return res.status(400).json({ message: `Insufficient stock: available physical stock is ${prev} ${mat.unit}.` });
    next = prev - qty;
  } else if (b.movementType === 'ADJUST') {
    if (qty < 0) return res.status(400).json({ message: 'Adjusted stock cannot be negative.' });
    next = qty;
  }

  const refNo = b.referenceNo || `${b.movementType === 'IN' ? 'GRN' : b.movementType === 'OUT' ? 'ISS' : 'ADJ'}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  db.prepare("UPDATE materials SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(next, mat.id);
  db.prepare(`
    INSERT INTO stock_movements (id, material_id, movement_type, quantity, previous_qty, new_qty, reference_no, issue_type, order_id, tailor_name, supplier_name, po_number, reason, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('stk'), mat.id, b.movementType, qty, prev, next, refNo, b.issueType || b.movementType, b.orderId || null, b.tailorName || null, b.supplierName || null, b.poNumber || null, b.reason || '', req.user.username);

  if (b.poId) {
    db.prepare("UPDATE purchase_orders SET status = 'Fully Received', received_amount = total_amount WHERE id = ?").run(b.poId);
  }
  logAudit(req.user.username, `Stock ${b.movementType}`, 'Materials', `${refNo}: ${mat.name} (${prev} -> ${next})`);
  res.json({ material: parseMat(db.prepare('SELECT * FROM materials WHERE id = ?').get(mat.id)), referenceNo: refNo });
});

// ---------------- ARCHIVE / RESTORE ----------------
router.patch('/:id/archive', (req, res) => {
  const { reason = 'Archived material' } = req.body || {};
  db.prepare("UPDATE materials SET is_archived = 1, status = 'Archived', archived_at = datetime('now'), archived_by = ?, archive_reason = ? WHERE id = ?")
    .run(req.user.username, reason, req.params.id);
  res.json({ ok: true });
});

router.patch('/:id/restore', (_req, res) => {
  db.prepare("UPDATE materials SET is_archived = 0, status = 'Active', archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = ?")
    .run(req.params.id);
  res.json({ ok: true });
});

export default router;
