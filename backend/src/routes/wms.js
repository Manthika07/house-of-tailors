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

function seedWmsData() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM wms_settings').get().cnt === 0) {
      db.prepare('INSERT INTO wms_settings (id) VALUES (?)').run('default');
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM warehouses').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO warehouses (id, code, name, branch_name, address, manager_name, capacity_units) VALUES (?, ?, ?, ?, ?, ?, ?)');
      ins.run('wh_1', 'WH-001', 'Nugegoda Main Warehouse', 'Nugegoda Main', 'No. 195, High-Level Road, Nugegoda', 'Sinethyaa K.', 15000);
      ins.run('wh_2', 'WH-002', 'Colombo 07 Atelier Store', 'Colombo 07 - Flagship', '77 Rosmead Place, Colombo 07', 'Kamal Perera', 5000);
      ins.run('wh_3', 'WH-003', 'Colombo 03 Liberty Store', 'Colombo 03 - Liberty', '24 Galle Road, Colombo 03', 'Nadeesha Kumari', 4000);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM warehouse_zones').get().cnt === 0) {
      const insZ = db.prepare('INSERT INTO warehouse_zones (id, warehouse_id, code, name, zone_type, capacity_units) VALUES (?, ?, ?, ?, ?, ?)');
      insZ.run('zn_a', 'wh_1', 'ZONE-A', 'Zone A – Fabrics', 'Fabrics', 6000);
      insZ.run('zn_b', 'wh_1', 'ZONE-B', 'Zone B – Accessories', 'Accessories', 4000);
      insZ.run('zn_c', 'wh_1', 'ZONE-C', 'Zone C – Finished Goods', 'Finished Goods', 5000);
      insZ.run('zn_d', 'wh_2', 'ZONE-AT1', 'Atelier Cutting Fabrics', 'Fabrics', 3000);

      const insL = db.prepare('INSERT INTO warehouse_locations (id, warehouse_id, zone_id, location_code, rack, shelf, bin, capacity_units) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      insL.run('loc_1', 'wh_1', 'zn_a', 'WH001-A01-01-001', 'A01', '01', '001', 250);
      insL.run('loc_2', 'wh_1', 'zn_a', 'WH001-A02-01-001', 'A02', '01', '001', 250);
      insL.run('loc_3', 'wh_1', 'zn_b', 'WH001-B01-02-004', 'B01', '02', '004', 500);
      insL.run('loc_4', 'wh_2', 'zn_d', 'WH002-AT1-01-001', 'AT1', '01', '001', 150);
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM warehouse_stock').get().cnt === 0) {
      const mats = db.prepare('SELECT * FROM materials').all();
      const insWS = db.prepare('INSERT OR IGNORE INTO warehouse_stock (id, warehouse_id, material_id, location_code, physical_qty, reserved_qty) VALUES (?, ?, ?, ?, ?, ?)');
      mats.forEach((m, idx) => {
        insWS.run(uid('wst'), 'wh_1', m.id, idx % 2 === 0 ? 'WH001-A01-01-001' : 'WH001-B01-02-004', Number(m.quantity || 0), 0);
        db.prepare("UPDATE materials SET warehouse_id=COALESCE(warehouse_id,'wh_1'), location_code=COALESCE(location_code,?) WHERE id=?")
          .run(idx % 2 === 0 ? 'WH001-A01-01-001' : 'WH001-B01-02-004', m.id);
      });
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM wms_purchase_orders').get().cnt === 0) {
      const mats = db.prepare('SELECT * FROM materials LIMIT 3').all();
      const sup = db.prepare('SELECT * FROM suppliers LIMIT 1').get();
      if (mats[0]) {
        const sub1 = r2(100 * Number(mats[0].unit_cost || 2500));
        db.prepare(`
          INSERT INTO wms_purchase_orders (id, po_no, supplier_id, supplier_name, warehouse_id, warehouse_name, order_date, expected_delivery, subtotal, grand_total, status, approved_by, notes)
          VALUES ('wpo_1', 'PO-2026-0101', ?, ?, 'wh_1', 'Nugegoda Main Warehouse', '2026-12-20', '2027-01-05', ?, ?, 'Approved', 'Sinethyaa K.', 'Restock approved — awaiting GRN delivery (does NOT add stock yet)')
        `).run(sup?.id || null, sup?.name || 'Lanka Fabrics Ltd', sub1, sub1);
        db.prepare('INSERT INTO wms_purchase_order_items (id, po_id, material_id, material_code, material_name, unit, ordered_qty, received_qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
          .run('wpoi_1', 'wpo_1', mats[0].id, mats[0].material_code, mats[0].name, mats[0].unit, 100, Number(mats[0].unit_cost || 2500), sub1);
      }
      if (mats[1]) {
        const sub2 = r2(50 * Number(mats[1].unit_cost || 1200));
        db.prepare(`
          INSERT INTO wms_purchase_orders (id, po_no, supplier_id, supplier_name, warehouse_id, warehouse_name, order_date, expected_delivery, subtotal, grand_total, status, notes)
          VALUES ('wpo_2', 'PO-2026-0102', ?, ?, 'wh_1', 'Nugegoda Main Warehouse', '2026-12-28', '2027-01-12', ?, ?, 'Pending Approval', 'Awaiting management approval')
        `).run(sup?.id || null, sup?.name || 'Lanka Fabrics Ltd', sub2, sub2);
        db.prepare('INSERT INTO wms_purchase_order_items (id, po_id, material_id, material_code, material_name, unit, ordered_qty, received_qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
          .run('wpoi_2', 'wpo_2', mats[1].id, mats[1].material_code, mats[1].name, mats[1].unit, 50, Number(mats[1].unit_cost || 1200), sub2);
      }
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM purchase_requisitions').get().cnt === 0) {
      const m = db.prepare('SELECT * FROM materials LIMIT 1').get();
      if (m) {
        db.prepare("INSERT INTO purchase_requisitions (id, req_no, warehouse_id, material_id, material_name, quantity, unit, estimated_cost, needed_by, reason) VALUES ('prq_1', 'PR-2026-0101', 'wh_1', ?, ?, 40, ?, ?, '2027-01-10', 'Upcoming wedding suit season demand')")
          .run(m.id, m.name, m.unit, r2(40 * Number(m.unit_cost || 2000)));
      }
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_quotations').get().cnt === 0) {
      const m = db.prepare('SELECT * FROM materials LIMIT 1').get();
      if (m) {
        db.prepare("INSERT INTO supplier_quotations (id, quote_no, supplier_name, material_id, material_name, unit_price, lead_time_days, valid_until) VALUES ('qt_1', 'RFQ-2026-101', 'Lanka Fabrics Ltd', ?, ?, ?, 5, '2027-01-31')").run(m.id, m.name, Number(m.unit_cost || 2500));
        db.prepare("INSERT INTO supplier_quotations (id, quote_no, supplier_name, material_id, material_name, unit_price, lead_time_days, valid_until) VALUES ('qt_2', 'RFQ-2026-102', 'Kandy Textile Mills', ?, ?, ?, 9, '2027-01-31')").run(m.id, m.name, r2(Number(m.unit_cost || 2500) * 0.94));
      }
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM stock_batches').get().cnt === 0) {
      const m = db.prepare('SELECT * FROM materials LIMIT 2').all();
      m.forEach((mat, i) => {
        db.prepare('INSERT INTO stock_batches (id, batch_no, material_id, warehouse_id, shade_lot, initial_qty, remaining_qty, unit, received_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(uid('btc'), `LOT-2026-${101 + i}`, mat.id, 'wh_1', i === 0 ? 'Navy-Shade-A' : 'Ivory-Lot-B', Number(mat.quantity || 20), Number(mat.quantity || 20), mat.unit, '2026-12-15');
      });
    }
  } catch (err) {
    console.warn('WMS seed warning:', err.message);
  }
}

seedWmsData();

// =========================================================================
// 1. WMS DASHBOARD (Physical / Reserved / Available / In-Transit / Alerts)
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const mats = db.prepare('SELECT * FROM materials').all();
  const warehouses = db.prepare('SELECT * FROM warehouses').all();
  const pos = db.prepare('SELECT * FROM wms_purchase_orders').all();
  const grns = db.prepare('SELECT * FROM goods_received_notes').all();
  const transfers = db.prepare('SELECT * FROM stock_transfers').all();

  const physicalValue = r2(mats.reduce((s, m) => s + Number(m.quantity || 0) * Number(m.unit_cost || 0), 0));
  const reservedValue = r2(mats.reduce((s, m) => s + Number(m.reserved_qty || 0) * Number(m.unit_cost || 0), 0));
  const inTransitQty = r2(mats.reduce((s, m) => s + Number(m.in_transit_qty || 0), 0));

  res.json({
    kpis: {
      totalSkus: mats.length,
      totalWarehouses: warehouses.length,
      physicalValue,
      reservedValue,
      availableValue: r2(Math.max(0, physicalValue - reservedValue)),
      inTransitQty,
      lowStockCount: mats.filter((m) => Number(m.quantity || 0) <= Number(m.reorder_level || 10) && Number(m.quantity || 0) > 0).length,
      outOfStockCount: mats.filter((m) => Number(m.quantity || 0) <= 0).length,
      pendingPOs: pos.filter((p) => ['Pending Approval', 'Approved', 'Sent to Supplier', 'Partially Received'].includes(p.status)).length,
      totalGrns: grns.length,
      pendingTransfers: transfers.filter((t) => ['Requested', 'Approved', 'Dispatched', 'In Transit'].includes(t.status)).length,
      damagedQty: r2(mats.reduce((s, m) => s + Number(m.damaged_qty || 0), 0)),
    },
    recentPOs: pos.slice(0, 5),
    recentTransfers: transfers.slice(0, 5),
  });
});

// =========================================================================
// 2. WAREHOUSE MANAGEMENT (Warehouses, Zones, Locations, Warehouse Stock)
// =========================================================================
router.get('/warehouses', (_req, res) => {
  const warehouses = db.prepare(`
    SELECT w.*,
           (SELECT COUNT(*) FROM warehouse_zones z WHERE z.warehouse_id = w.id) AS zone_count,
           (SELECT COUNT(*) FROM warehouse_locations l WHERE l.warehouse_id = w.id) AS location_count,
           (SELECT COALESCE(SUM(ws.physical_qty), 0) FROM warehouse_stock ws WHERE ws.warehouse_id = w.id) AS total_units
    FROM warehouses w ORDER BY w.code ASC
  `).all();
  res.json({ warehouses });
});

router.post('/warehouses', (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.name) return res.status(400).json({ message: 'Warehouse code and name required.' });
  const id = uid('wh');
  try {
    db.prepare('INSERT INTO warehouses (id, code, name, branch_name, address, manager_name, capacity_units) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, String(b.code).trim().toUpperCase(), b.name, b.branchName || '', b.address || '', b.managerName || 'Sinethyaa K.', Number(b.capacityUnits || 5000));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Warehouse code already exists.' });
    throw err;
  }
  res.status(201).json({ warehouse: db.prepare('SELECT * FROM warehouses WHERE id=?').get(id) });
});

router.get('/warehouses/locations', (_req, res) => {
  const zones = db.prepare('SELECT z.*, w.code AS warehouse_code, w.name AS warehouse_name FROM warehouse_zones z JOIN warehouses w ON w.id = z.warehouse_id').all();
  const locations = db.prepare('SELECT l.*, w.code AS warehouse_code, z.name AS zone_name FROM warehouse_locations l JOIN warehouses w ON w.id = l.warehouse_id LEFT JOIN warehouse_zones z ON z.id = l.zone_id').all();
  res.json({ zones, locations });
});

router.post('/warehouses/locations', (req, res) => {
  const b = req.body || {};
  if (!b.warehouseId || !b.locationCode) return res.status(400).json({ message: 'Warehouse and location code required.' });
  const id = uid('loc');
  try {
    db.prepare('INSERT INTO warehouse_locations (id, warehouse_id, zone_id, location_code, rack, shelf, bin, capacity_units) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, b.warehouseId, b.zoneId || null, String(b.locationCode).toUpperCase(), b.rack || '', b.shelf || '', b.bin || '', Number(b.capacityUnits || 200));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return res.status(409).json({ message: 'Location code already exists.' });
    throw err;
  }
  res.status(201).json({ ok: true });
});

router.get('/warehouses/stock', (req, res) => {
  const { warehouseId = '' } = req.query;
  let rows = db.prepare(`
    SELECT ws.*, w.code AS warehouse_code, w.name AS warehouse_name,
           m.material_code, m.name AS material_name, m.category, m.unit, m.unit_cost, m.reorder_level,
           (ws.physical_qty - ws.reserved_qty - ws.quarantined_qty - ws.damaged_qty) AS available_qty
    FROM warehouse_stock ws
    JOIN warehouses w ON w.id = ws.warehouse_id
    JOIN materials m ON m.id = ws.material_id
    ORDER BY w.code ASC, m.name ASC
  `).all();
  if (warehouseId) rows = rows.filter((r) => r.warehouse_id === warehouseId);
  res.json({ stock: rows });
});

// =========================================================================
// 3. PURCHASE REQUISITIONS, QUOTATIONS & PURCHASE ORDERS
// INVARIANT: Creating/approving a PO NEVER increases stock!
// =========================================================================
router.get('/purchases/requisitions', (_req, res) => {
  res.json({ requisitions: db.prepare('SELECT * FROM purchase_requisitions ORDER BY created_at DESC').all() });
});

router.post('/purchases/requisitions', (req, res) => {
  const b = req.body || {};
  if (!b.materialName || Number(b.quantity) <= 0) return res.status(400).json({ message: 'Material and positive quantity required.' });
  const reqNo = nextNo('PR-2026-', 'purchase_requisitions', 'req_no', 101, 4);
  db.prepare('INSERT INTO purchase_requisitions (id, req_no, warehouse_id, material_id, material_name, quantity, unit, estimated_cost, needed_by, reason, requested_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('prq'), reqNo, b.warehouseId || 'wh_1', b.materialId || null, b.materialName, Number(b.quantity), b.unit || 'meters', Number(b.estimatedCost || 0), b.neededBy || null, b.reason || '', req.user.fullName || req.user.username);
  res.status(201).json({ reqNo });
});

router.get('/purchases/quotations', (_req, res) => {
  res.json({ quotations: db.prepare('SELECT * FROM supplier_quotations ORDER BY material_name ASC, unit_price ASC').all() });
});

router.post('/purchases/quotations', (req, res) => {
  const b = req.body || {};
  if (!b.supplierName || !b.materialName || Number(b.unitPrice) <= 0) return res.status(400).json({ message: 'Supplier, material and unit price required.' });
  const qNo = nextNo('RFQ-2026-', 'supplier_quotations', 'quote_no', 102, 3);
  db.prepare('INSERT INTO supplier_quotations (id, quote_no, supplier_id, supplier_name, material_id, material_name, unit_price, lead_time_days, valid_until, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(uid('qt'), qNo, b.supplierId || null, b.supplierName, b.materialId || null, b.materialName, Number(b.unitPrice), Number(b.leadTimeDays || 7), b.validUntil || null, b.notes || '');
  res.status(201).json({ quoteNo: qNo });
});

router.get('/purchases/orders', (req, res) => {
  const { status = '' } = req.query;
  let rows = db.prepare('SELECT * FROM wms_purchase_orders ORDER BY created_at DESC').all();
  if (status) rows = rows.filter((p) => p.status === status);
  const withItems = rows.map((po) => ({
    ...po,
    items: db.prepare('SELECT * FROM wms_purchase_order_items WHERE po_id=?').all(po.id),
  }));
  res.json({ orders: withItems });
});

router.get('/purchases/orders/:id', (req, res) => {
  const po = db.prepare('SELECT * FROM wms_purchase_orders WHERE id=? OR po_no=?').get(req.params.id, req.params.id);
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });
  const items = db.prepare('SELECT * FROM wms_purchase_order_items WHERE po_id=?').all(po.id);
  const grns = db.prepare('SELECT * FROM goods_received_notes WHERE po_id=?').all(po.id);
  res.json({ order: po, items, grns });
});

router.post('/purchases/orders', (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (!b.supplierName || items.length === 0) return res.status(400).json({ message: 'Supplier and at least one material line required.' });
  const poId = uid('wpo');
  const poNo = nextNo('PO-2026-', 'wms_purchase_orders', 'po_no', 102, 4);
  const wh = b.warehouseId ? db.prepare('SELECT * FROM warehouses WHERE id=?').get(b.warehouseId) : null;
  const subtotal = r2(items.reduce((s, it) => s + Number(it.orderedQty || 0) * Number(it.unitPrice || 0), 0));
  const grandTotal = r2(subtotal - Number(b.discount || 0) + Number(b.tax || 0) + Number(b.transportCharge || 0));

  // NOTE: Intentionally does NOT touch `materials.quantity`! Stock increases ONLY on GRN.
  db.prepare(`
    INSERT INTO wms_purchase_orders (id, po_no, supplier_id, supplier_name, warehouse_id, warehouse_name, order_date, expected_delivery, payment_terms, subtotal, discount, tax, transport_charge, grand_total, status, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(poId, poNo, b.supplierId || null, b.supplierName, wh?.id || 'wh_1', wh?.name || 'Nugegoda Main Warehouse', b.orderDate || new Date().toISOString().slice(0, 10), b.expectedDelivery || null, b.paymentTerms || 'Net 30', subtotal, Number(b.discount || 0), Number(b.tax || 0), Number(b.transportCharge || 0), grandTotal, b.status || 'Pending Approval', b.notes || '', req.user.fullName || req.user.username);

  const insI = db.prepare('INSERT INTO wms_purchase_order_items (id, po_id, material_id, material_code, material_name, unit, ordered_qty, received_qty, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)');
  for (const it of items) {
    const qty = Number(it.orderedQty || 0);
    const price = Number(it.unitPrice || 0);
    insI.run(uid('wpoi'), poId, it.materialId || null, it.materialCode || '', it.materialName || 'Material', it.unit || 'meters', qty, price, r2(qty * price));
  }
  logAudit(req.user.fullName || req.user.username, 'Created PO', 'Inventory', `${poNo} (stock NOT increased until GRN)`);
  res.status(201).json({ order: db.prepare('SELECT * FROM wms_purchase_orders WHERE id=?').get(poId) });
});

router.put('/purchases/orders/:id/status', (req, res) => {
  const { status } = req.body || {};
  const allowed = ['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Sent to Supplier', 'Closed', 'Cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ message: 'Invalid PO status.' });
  const po = db.prepare('SELECT * FROM wms_purchase_orders WHERE id=?').get(req.params.id);
  if (!po) return res.status(404).json({ message: 'PO not found.' });
  db.prepare('UPDATE wms_purchase_orders SET status=?, approved_by=? WHERE id=?').run(status, status === 'Approved' ? (req.user.fullName || req.user.username) : po.approved_by, po.id);
  logAudit(req.user.fullName || req.user.username, `PO ${status}`, 'Inventory', po.po_no);
  res.json({ ok: true });
});

// =========================================================================
// 4. GOODS RECEIVING (GRN) — ONLY place PO stock enters usable inventory!
// =========================================================================
router.get('/grn', (_req, res) => {
  const grns = db.prepare('SELECT * FROM goods_received_notes ORDER BY created_at DESC').all();
  res.json({ grns: grns.map((g) => ({ ...g, items: db.prepare('SELECT * FROM goods_received_items WHERE grn_id=?').all(g.id) })) });
});

router.post('/grn', (req, res) => {
  const b = req.body || {};
  const lines = Array.isArray(b.items) ? b.items : [];
  if (!b.poId || lines.length === 0) return res.status(400).json({ message: 'Approved PO and at least one received line required.' });
  const po = db.prepare('SELECT * FROM wms_purchase_orders WHERE id=?').get(b.poId);
  if (!po) return res.status(404).json({ message: 'PO not found.' });
  if (!['Approved', 'Sent to Supplier', 'Partially Received'].includes(po.status)) {
    return res.status(400).json({ message: `Cannot receive goods against PO in "${po.status}" status. Approve PO first.` });
  }

  const grnId = uid('grn');
  const grnNo = nextNo('GRN-2026-', 'goods_received_notes', 'grn_no', 100, 4);
  const whId = b.warehouseId || po.warehouse_id || 'wh_1';
  const actor = req.user.fullName || req.user.username;
  const hasReject = lines.some((l) => Number(l.rejectedQty || 0) > 0);

  db.prepare('INSERT INTO goods_received_notes (id, grn_no, po_id, po_no, supplier_name, warehouse_id, received_date, delivery_note_ref, qc_status, notes, received_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(grnId, grnNo, po.id, po.po_no, po.supplier_name, whId, b.receivedDate || new Date().toISOString().slice(0, 10), b.deliveryNoteRef || '', hasReject ? 'Partial Reject' : 'Passed', b.notes || '', actor);

  for (const l of lines) {
    const acc = r2(l.acceptedQty || 0);
    const rej = r2(l.rejectedQty || 0);
    const qua = r2(l.quarantinedQty || 0);
    const rec = r2(l.receivedQty || (acc + rej + qua));

    db.prepare('INSERT INTO goods_received_items (id, grn_id, po_item_id, material_id, material_name, ordered_qty, received_qty, accepted_qty, rejected_qty, quarantined_qty, batch_no, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid('grni'), grnId, l.poItemId || null, l.materialId || null, l.materialName, Number(l.orderedQty || 0), rec, acc, rej, qua, l.batchNo || `LOT-${grnNo}`, Number(l.unitCost || 0));

    if (l.poItemId) {
      db.prepare('UPDATE wms_purchase_order_items SET received_qty=received_qty+? WHERE id=?').run(acc, l.poItemId);
    }

    // Increase ONLY accepted stock (quarantined goes into quarantined_qty, rejected goes to supplier_returns!)
    if (l.materialId && (acc > 0 || qua > 0)) {
      db.prepare('UPDATE materials SET quantity=quantity+?, quarantined_qty=COALESCE(quarantined_qty,0)+?, updated_at=datetime(\'now\') WHERE id=?').run(acc, qua, l.materialId);
      const exWS = db.prepare('SELECT id FROM warehouse_stock WHERE warehouse_id=? AND material_id=?').get(whId, l.materialId);
      if (exWS) {
        db.prepare('UPDATE warehouse_stock SET physical_qty=physical_qty+?, quarantined_qty=quarantined_qty+? WHERE id=?').run(acc, qua, exWS.id);
      } else {
        db.prepare('INSERT INTO warehouse_stock (id, warehouse_id, material_id, physical_qty, quarantined_qty) VALUES (?, ?, ?, ?, ?)').run(uid('wst'), whId, l.materialId, acc, qua);
      }
      if (acc > 0) {
        db.prepare("INSERT INTO stock_movements (id, material_id, movement_type, quantity, reason, recorded_by) VALUES (?, ?, 'IN', ?, ?, ?)")
          .run(uid('mov'), l.materialId, acc, `${grnNo} (${po.po_no}) accepted receipt`, actor);
      }
    }

    if (rej > 0) {
      db.prepare('INSERT INTO supplier_returns (id, return_no, grn_no, supplier_name, material_id, material_name, qty, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(uid('sret'), nextNo('SRT-', 'supplier_returns', 'return_no', 100, 4), grnNo, po.supplier_name, l.materialId || null, l.materialName, rej, 'Rejected during GRN quality inspection');
    }
  }

  // Update PO status accurately
  const poItems = db.prepare('SELECT * FROM wms_purchase_order_items WHERE po_id=?').all(po.id);
  const allDone = poItems.every((i) => Number(i.received_qty) >= Number(i.ordered_qty));
  const anyRec = poItems.some((i) => Number(i.received_qty) > 0);
  const nextPoStatus = allDone ? 'Fully Received' : anyRec ? 'Partially Received' : po.status;
  db.prepare('UPDATE wms_purchase_orders SET status=? WHERE id=?').run(nextPoStatus, po.id);
  res.status(201).json({ grnNo, poStatus: nextPoStatus });
});

router.get('/supplier-returns', (_req, res) => {
  res.json({ returns: db.prepare('SELECT * FROM supplier_returns ORDER BY created_at DESC').all() });
});

// =========================================================================
// 5. INTER-WAREHOUSE STOCK TRANSFERS (In-Transit Inventory Enforced!)
// =========================================================================
router.get('/transfers', (req, res) => {
  const { status = '' } = req.query;
  let rows = db.prepare('SELECT * FROM stock_transfers ORDER BY created_at DESC').all();
  if (status) rows = rows.filter((t) => t.status === status);
  res.json({ transfers: rows.map((t) => ({ ...t, items: db.prepare('SELECT * FROM stock_transfer_items WHERE transfer_id=?').all(t.id) })) });
});

router.post('/transfers', (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (!b.sourceWarehouseId || !b.destWarehouseId || b.sourceWarehouseId === b.destWarehouseId) {
    return res.status(400).json({ message: 'Select two distinct warehouses (source ≠ destination).' });
  }
  if (items.length === 0) return res.status(400).json({ message: 'Add at least one material to transfer.' });
  const src = db.prepare('SELECT * FROM warehouses WHERE id=?').get(b.sourceWarehouseId);
  const dst = db.prepare('SELECT * FROM warehouses WHERE id=?').get(b.destWarehouseId);
  const trfId = uid('trf');
  const trfNo = nextNo('TRF-2026-', 'stock_transfers', 'transfer_no', 100, 4);

  db.prepare('INSERT INTO stock_transfers (id, transfer_no, source_warehouse_id, dest_warehouse_id, source_name, dest_name, requested_by, transport_ref, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(trfId, trfNo, src.id, dst.id, src.name, dst.name, req.user.fullName || req.user.username, b.transportRef || '', b.notes || '');

  for (const it of items) {
    const mat = db.prepare('SELECT * FROM materials WHERE id=?').get(it.materialId);
    if (mat) {
      db.prepare('INSERT INTO stock_transfer_items (id, transfer_id, material_id, material_name, unit, requested_qty) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uid('trfi'), trfId, mat.id, mat.name, mat.unit, Number(it.qty || 0));
    }
  }
  res.status(201).json({ transferNo: trfNo, id: trfId });
});

router.post('/transfers/:id/dispatch', (req, res) => {
  const t = db.prepare('SELECT * FROM stock_transfers WHERE id=?').get(req.params.id);
  if (!t) return res.status(404).json({ message: 'Transfer not found.' });
  if (!['Requested', 'Approved'].includes(t.status)) return res.status(400).json({ message: `Cannot dispatch transfer in "${t.status}" status.` });
  const items = db.prepare('SELECT * FROM stock_transfer_items WHERE transfer_id=?').all(t.id);

  // Move from Source Available → IN TRANSIT (do NOT add to Destination yet!)
  for (const it of items) {
    const ws = db.prepare('SELECT * FROM warehouse_stock WHERE warehouse_id=? AND material_id=?').get(t.source_warehouse_id, it.material_id);
    const avail = ws ? r2(ws.physical_qty - ws.reserved_qty - ws.quarantined_qty - ws.damaged_qty) : 0;
    if (avail < Number(it.requested_qty)) {
      return res.status(400).json({ message: `Insufficient stock of ${it.material_name} in ${t.source_name} (avail: ${avail}).` });
    }
  }
  for (const it of items) {
    db.prepare('UPDATE warehouse_stock SET physical_qty=physical_qty-?, in_transit_qty=in_transit_qty+? WHERE warehouse_id=? AND material_id=?')
      .run(it.requested_qty, it.requested_qty, t.source_warehouse_id, it.material_id);
    db.prepare('UPDATE materials SET in_transit_qty=COALESCE(in_transit_qty,0)+? WHERE id=?').run(it.requested_qty, it.material_id);
    db.prepare('UPDATE stock_transfer_items SET dispatched_qty=requested_qty WHERE id=?').run(it.id);
  }
  db.prepare("UPDATE stock_transfers SET status='In Transit', dispatched_at=datetime('now'), approved_by=? WHERE id=?").run(req.user.fullName || req.user.username, t.id);
  res.json({ ok: true, status: 'In Transit' });
});

router.post('/transfers/:id/receive', (req, res) => {
  const t = db.prepare('SELECT * FROM stock_transfers WHERE id=?').get(req.params.id);
  if (!t) return res.status(404).json({ message: 'Transfer not found.' });
  if (t.status !== 'In Transit') return res.status(400).json({ message: 'Transfer must be In Transit to receive.' });
  const items = db.prepare('SELECT * FROM stock_transfer_items WHERE transfer_id=?').all(t.id);
  const overrides = req.body?.items || [];
  let hasDiscrepancy = false;

  for (const it of items) {
    const ov = overrides.find((o) => o.id === it.id);
    const rec = r2(ov?.receivedQty ?? it.dispatched_qty);
    const dmg = r2(ov?.damagedQty ?? 0);
    if (rec + dmg !== Number(it.dispatched_qty)) hasDiscrepancy = true;

    // Release from in-transit & credit destination warehouse!
    db.prepare('UPDATE warehouse_stock SET in_transit_qty=MAX(0, in_transit_qty-?) WHERE warehouse_id=? AND material_id=?').run(it.dispatched_qty, t.source_warehouse_id, it.material_id);
    db.prepare('UPDATE materials SET in_transit_qty=MAX(0, COALESCE(in_transit_qty,0)-?), damaged_qty=COALESCE(damaged_qty,0)+? WHERE id=?').run(it.dispatched_qty, dmg, it.material_id);

    const exDst = db.prepare('SELECT id FROM warehouse_stock WHERE warehouse_id=? AND material_id=?').get(t.dest_warehouse_id, it.material_id);
    if (exDst) {
      db.prepare('UPDATE warehouse_stock SET physical_qty=physical_qty+?, damaged_qty=damaged_qty+? WHERE id=?').run(rec, dmg, exDst.id);
    } else {
      db.prepare('INSERT INTO warehouse_stock (id, warehouse_id, material_id, physical_qty, damaged_qty) VALUES (?, ?, ?, ?, ?)').run(uid('wst'), t.dest_warehouse_id, it.material_id, rec, dmg);
    }
    db.prepare('UPDATE stock_transfer_items SET received_qty=?, damaged_qty=? WHERE id=?').run(rec, dmg, it.id);
  }
  const nextStatus = hasDiscrepancy ? 'Discrepancy Reported' : 'Completed';
  db.prepare("UPDATE stock_transfers SET status=?, received_at=datetime('now') WHERE id=?").run(nextStatus, t.id);
  res.json({ ok: true, status: nextStatus });
});

// =========================================================================
// 6. RESERVATIONS, BATCHES, CONSUMPTION & PHYSICAL STOCK COUNTS
// =========================================================================
router.get('/reservations', (_req, res) => {
  res.json({ reservations: db.prepare('SELECT r.*, m.name AS material_name, m.unit FROM stock_reservations r JOIN materials m ON m.id=r.material_id ORDER BY r.created_at DESC').all() });
});

router.post('/reservations', (req, res) => {
  const { materialId, warehouseId = 'wh_1', orderNo = '', qty } = req.body || {};
  const q = r2(qty);
  const mat = db.prepare('SELECT * FROM materials WHERE id=?').get(materialId);
  if (!mat || q <= 0) return res.status(400).json({ message: 'Valid material and positive quantity required.' });
  const avail = r2(Number(mat.quantity || 0) - Number(mat.reserved_qty || 0) - Number(mat.quarantined_qty || 0) - Number(mat.damaged_qty || 0));
  if (q > avail) return res.status(400).json({ message: `Insufficient available stock to reserve (avail: ${avail} ${mat.unit}).` });
  const rNo = nextNo('RSV-', 'stock_reservations', 'reservation_no', 100, 4);
  db.prepare('INSERT INTO stock_reservations (id, reservation_no, material_id, warehouse_id, order_no, reserved_qty, reserved_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(uid('rsv'), rNo, mat.id, warehouseId, orderNo, q, req.user.fullName || req.user.username);
  db.prepare('UPDATE materials SET reserved_qty=COALESCE(reserved_qty,0)+? WHERE id=?').run(q, mat.id);
  res.status(201).json({ reservationNo: rNo });
});

router.get('/batches', (_req, res) => {
  res.json({ batches: db.prepare('SELECT b.*, m.name AS material_name, w.name AS warehouse_name FROM stock_batches b JOIN materials m ON m.id=b.material_id LEFT JOIN warehouses w ON w.id=b.warehouse_id ORDER BY b.batch_no DESC').all() });
});

router.get('/consumption', (_req, res) => {
  res.json({ records: db.prepare('SELECT c.*, m.name AS material_name, m.unit FROM material_consumption c JOIN materials m ON m.id=c.material_id ORDER BY c.created_at DESC').all() });
});

router.get('/stock-counts', (_req, res) => {
  const counts = db.prepare('SELECT c.*, w.name AS warehouse_name FROM stock_counts c LEFT JOIN warehouses w ON w.id=c.warehouse_id ORDER BY c.created_at DESC').all();
  res.json({ counts: counts.map((c) => ({ ...c, items: db.prepare('SELECT * FROM stock_count_items WHERE count_id=?').all(c.id) })) });
});

router.post('/stock-counts', (req, res) => {
  const b = req.body || {};
  const lines = Array.isArray(b.items) ? b.items : [];
  if (lines.length === 0) return res.status(400).json({ message: 'Provide at least one counted material.' });
  const cId = uid('stk');
  const cNo = nextNo('STK-', 'stock_counts', 'count_no', 100, 4);
  db.prepare('INSERT INTO stock_counts (id, count_no, warehouse_id, count_type, status, counted_by, notes) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(cId, cNo, b.warehouseId || 'wh_1', b.countType || 'Physical Count', 'Draft', req.user.fullName || req.user.username, b.notes || '');
  for (const l of lines) {
    const m = db.prepare('SELECT * FROM materials WHERE id=?').get(l.materialId);
    if (!m) continue;
    const sys = Number(m.quantity || 0);
    const cnt = Number(l.countedQty || 0);
    db.prepare('INSERT INTO stock_count_items (id, count_id, material_id, material_name, system_qty, counted_qty, variance_qty) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('stki'), cId, m.id, m.name, sys, cnt, r2(cnt - sys));
  }
  res.status(201).json({ countNo: cNo, id: cId });
});

router.get('/settings', (_req, res) => res.json({ settings: db.prepare("SELECT * FROM wms_settings WHERE id='default'").get() }));

export default router;
