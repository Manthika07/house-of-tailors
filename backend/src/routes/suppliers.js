import crypto from 'node:crypto';
import express from 'express';
import db, { logAudit } from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function canViewBank(user) {
  const role = String(user?.role || '').toLowerCase();
  return ['admin', 'administrator', 'accountant', 'finance officer', 'manager'].includes(role);
}

function sanitizeSupplier(s, user) {
  if (!s) return s;
  if (canViewBank(user)) return s;
  return { ...s, bank_name: 'Restricted', bank_branch: 'Restricted', bank_account_holder: 'Restricted', bank_account_masked: '•••• (Restricted)' };
}

function logSupAct(supplierId, action, details, actor = 'Sinethyaa K.') {
  try {
    db.prepare('INSERT INTO supplier_activity_logs (id, supplier_id, action, details, actor) VALUES (?, ?, ?, ?, ?)')
      .run(uid('sact'), supplierId, action, details || '', actor);
  } catch { /* non-blocking */ }
}

function getNextNo(prefix, table, col, start = 100) {
  const rows = db.prepare(`SELECT ${col} AS val FROM ${table} ORDER BY rowid DESC LIMIT 30`).all();
  let max = start;
  for (const r of rows) {
    const m = String(r.val || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function seedSuppliersModule() {
  try {
    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_categories').get().cnt === 0) {
      const ins = db.prepare('INSERT INTO supplier_categories (id, code, name, associated_material_types, description) VALUES (?, ?, ?, ?, ?)');
      const cats = [
        ['scat_fab', 'CAT-FAB', 'Fabric Mills & Vendors', 'Wool, Linen, Cotton, Silk, Denim', 'Primary suiting & shirting fabric suppliers'],
        ['scat_thr', 'CAT-THR', 'Thread Suppliers', 'Cotton, Polyester, Embroidery Thread', 'Sewing & specialty threads'],
        ['scat_btn', 'CAT-BTN', 'Button Suppliers', 'Horn, Shell, Suit, Decorative Buttons', 'Formal & bespoke buttons'],
        ['scat_zip', 'CAT-ZIP', 'Zipper Suppliers', 'Metal, Nylon, Concealed Zippers', 'Trouser & dress fasteners'],
        ['scat_lin', 'CAT-LIN', 'Lining Suppliers', 'Bemberg Cupro, Satin, Dress Lining', 'Jacket, suit & gown linings'],
        ['scat_trm', 'CAT-TRM', 'Trim & Accessory Vendors', 'Hooks, Buckles, Elastic, Needles', 'Tailoring trims & accessories'],
        ['scat_pkg', 'CAT-PKG', 'Packaging Suppliers', 'Garment Bags, Suit Boxes, Tissue', 'Luxury packaging & presentation'],
        ['scat_lbl', 'CAT-LBL', 'Garment Labels & Branding', 'Woven Labels, Care Tags, Monograms', 'House of Tailors brand labels'],
        ['scat_eqp', 'CAT-EQP', 'Equipment & Machinery Suppliers', 'Sewing, Overlock, Steam Press', 'Workshop machinery & spare parts'],
        ['scat_mnt', 'CAT-MNT', 'Maintenance & Repair Services', 'Machine Servicing, Calibration', 'Preventive workshop maintenance'],
        ['scat_oth', 'CAT-OTH', 'Other Service Providers', 'Logistics, Dry Cleaning, Misc', 'Supporting business vendors'],
      ];
      for (const [id, code, name, types, desc] of cats) ins.run(id, code, name, types, desc);
    }

    // Backfill bank/address info for seeded suppliers if empty
    db.prepare(`UPDATE suppliers SET approval_status = COALESCE(approval_status, 'Approved'), payment_terms = COALESCE(payment_terms, 'Net 30'), credit_limit = COALESCE(credit_limit, 300000), district = COALESCE(district, 'Colombo'), city = COALESCE(city, 'Colombo')`).run();
    db.prepare(`UPDATE suppliers SET bank_name = 'Commercial Bank PLC', bank_branch = 'Pettah', bank_account_holder = 'Lanka Looms Ltd', bank_account_masked = '•••• 7102', bank_verified = 1, is_preferred = 1 WHERE id = 'sup_1' AND bank_name IS NULL`).run();
    db.prepare(`UPDATE suppliers SET bank_name = 'Sampath Bank PLC', bank_branch = 'Kadawatha', bank_account_holder = 'Heritage Silks', bank_account_masked = '•••• 2294', bank_verified = 1 WHERE id = 'sup_2' AND bank_name IS NULL`).run();

    // Link existing Materials master records to Supplier Materials (no duplicate inventory items!)
    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_materials').get().cnt === 0) {
      const mats = db.prepare('SELECT * FROM materials WHERE supplier_id IS NOT NULL').all();
      const ins = db.prepare(`
        INSERT INTO supplier_materials (id, supplier_id, material_id, supplier_product_code, product_name, category, unit, unit_price, min_order_qty, lead_time_days, availability)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available')
      `);
      for (const m of mats) {
        ins.run(uid('smat'), m.supplier_id, m.id, `V-${m.material_code || m.id}`, m.name, m.category, m.unit, m.unit_cost, 10, m.category === 'Fabrics' ? 7 : 3);
      }
    }

    // Seed 1 sample GRN (draft/confirmed) & 1 supplier invoice linked to PO-2026-0101
    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_goods_receipts').get().cnt === 0) {
      db.prepare(`
        INSERT INTO supplier_goods_receipts (id, grn_no, supplier_id, purchase_order_id, delivery_note_no, received_date, received_by, location, inspection_status, status, notes, confirmed_at)
        VALUES ('grn_1', 'GRN-2026-101', 'sup_1', 'po_1', 'DN-LL-448', '2026-12-26', 'Sinethyaa K.', 'Main Store - Rack A1', 'Passed', 'Confirmed', 'Verified wool colour & GSM width', '2026-12-26 14:20:00')
      `).run();
      db.prepare(`
        INSERT INTO supplier_goods_receipt_items (id, grn_id, material_id, material_name, unit, ordered_qty, delivered_qty, accepted_qty, rejected_qty, unit_cost, batch_no, condition, quality_result)
        VALUES (?, 'grn_1', 'mat_1', 'Midnight Navy Super 120s Wool', 'meters', 10, 10, 10, 0, 5550, 'LOT-LL-2612', 'Good', 'Passed')
      `).run(uid('grni'));
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_invoices').get().cnt === 0) {
      db.prepare(`
        INSERT INTO supplier_invoices (id, internal_inv_no, supplier_invoice_no, supplier_id, purchase_order_id, grn_id, invoice_date, due_date, items_json, subtotal, total_amount, paid_amount, status, payment_status, notes, approved_by, approved_at)
        VALUES ('sinv_1', 'SINV-2026-101', 'LL-INV-9081', 'sup_1', 'po_1', 'grn_1', '2026-12-26', '2027-01-25', '[{"name":"Midnight Navy Super 120s Wool","qty":10,"price":5550}]', 55500, 55500, 0, 'Approved', 'Unpaid', 'Matched with PO-2026-0101 & GRN-2026-101', 'Sinethyaa K.', '2026-12-26 15:00:00')
      `).run();
      db.prepare(`
        INSERT INTO supplier_invoices (id, internal_inv_no, supplier_invoice_no, supplier_id, invoice_date, due_date, items_json, subtotal, total_amount, paid_amount, status, payment_status, notes)
        VALUES ('sinv_2', 'SINV-2026-102', 'HS-INV-4412', 'sup_2', '2026-11-20', '2026-12-20', '[{"name":"Ivory Raw Silk","qty":15,"price":4133.33}]', 62000, 62000, 0, 'Approved', 'Unpaid', 'Previous silk batch — past due')
      `).run();
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_evaluations').get().cnt === 0) {
      db.prepare(`
        INSERT INTO supplier_evaluations (id, supplier_id, quality_score, delivery_score, pricing_score, communication_score, support_score, overall_score, notes, evaluated_by, evaluated_date)
        VALUES (?, 'sup_1', 4.8, 4.6, 4.4, 4.7, 4.5, 4.6, 'Consistent Super 120s wool quality and reliable Colombo delivery', 'Sinethyaa K.', '2026-12-26')
      `).run(uid('seval'));
    }

    if (db.prepare('SELECT COUNT(*) AS cnt FROM supplier_activity_logs').get().cnt === 0) {
      logSupAct('sup_1', 'Supplier Approved', 'Preferred fabric mill verified & approved', 'Sinethyaa K.');
      logSupAct('sup_1', 'GRN Confirmed', 'GRN-2026-101 confirmed (10m accepted)', 'Sinethyaa K.');
      logSupAct('sup_2', 'Invoice Registered', 'HS-INV-4412 (LKR 62,000) awaiting payment', 'Sinethyaa K.');
    }
  } catch (err) {
    console.warn('Suppliers seed warning:', err.message);
  }
}

seedSuppliersModule();

// =========================================================================
// 1. SUPPLIER DASHBOARD
// =========================================================================
router.get('/dashboard', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const suppliers = db.prepare('SELECT * FROM suppliers WHERE COALESCE(is_archived,0) = 0').all();
  const pos = db.prepare('SELECT * FROM purchase_orders').all();
  const grns = db.prepare('SELECT * FROM supplier_goods_receipts').all();
  const invoices = db.prepare('SELECT * FROM supplier_invoices').all();
  const activities = db.prepare(`
    SELECT a.*, s.name AS supplier_name FROM supplier_activity_logs a
    LEFT JOIN suppliers s ON s.id = a.supplier_id
    ORDER BY a.created_at DESC LIMIT 12
  `).all();

  const totalPurchaseValue = r2(pos.reduce((s, p) => s + Number(p.total_amount || 0), 0));
  const outstandingPayables = r2(suppliers.reduce((s, x) => s + Math.max(0, Number(x.balance_due || 0)), 0));
  const overdueInvoices = invoices.filter((i) => i.status !== 'Rejected' && Number(i.total_amount) - Number(i.paid_amount) > 0 && i.due_date && i.due_date < today);

  const byCategoryMap = {};
  for (const s of suppliers) {
    byCategoryMap[s.category || 'Other'] = (byCategoryMap[s.category || 'Other'] || 0) + 1;
  }

  const purchaseBySupplier = suppliers.map((s) => {
    const supPos = pos.filter((p) => p.supplier_id === s.id);
    const total = r2(supPos.reduce((acc, p) => acc + Number(p.total_amount || 0), 0));
    const matCount = db.prepare('SELECT COUNT(*) AS cnt FROM supplier_materials WHERE supplier_id = ?').get(s.id).cnt;
    return { id: s.id, supplier_code: s.supplier_code, name: s.name, category: s.category, materials_count: matCount, total_purchases: total, balance_due: s.balance_due, status: s.status };
  }).sort((a, b) => b.total_purchases - a.total_purchases);

  res.json({
    kpis: {
      totalSuppliers: suppliers.length,
      activeSuppliers: suppliers.filter((s) => s.status === 'Active').length,
      fabricSuppliers: suppliers.filter((s) => String(s.category).toLowerCase().includes('fabric')).length,
      accessoriesSuppliers: suppliers.filter((s) => /access|button|trim|zip|thread/i.test(s.category)).length,
      pendingApprovals: suppliers.filter((s) => s.approval_status === 'Pending Approval').length,
      activePOs: pos.filter((p) => !['Completed', 'Cancelled'].includes(p.status)).length,
      pendingDeliveries: pos.filter((p) => ['Approved', 'Sent to Supplier'].includes(p.status)).length,
      totalPurchaseValue,
      outstandingPayables,
      overduePayments: r2(overdueInvoices.reduce((s, i) => s + Math.max(0, Number(i.total_amount) - Number(i.paid_amount)), 0)),
    },
    charts: {
      byCategory: Object.entries(byCategoryMap).map(([category, count]) => ({ category, count })),
      purchaseBySupplier,
    },
    alerts: {
      pendingApprovals: suppliers.filter((s) => s.approval_status === 'Pending Approval').length,
      overdueInvoices: overdueInvoices.length,
      pendingGrns: grns.filter((g) => g.status === 'Draft').length,
      expiredDocs: db.prepare("SELECT COUNT(*) AS cnt FROM supplier_documents WHERE expiry_date IS NOT NULL AND expiry_date < ?").get(today).cnt,
    },
    topSuppliers: purchaseBySupplier.slice(0, 6),
    recentActivities: activities,
  });
});

// =========================================================================
// 2. SUPPLIERS CRUD, ARCHIVE & PROFILE
// =========================================================================
router.get('/suppliers', (req, res) => {
  const archived = req.query.archived === '1';
  const rows = db.prepare(`
    SELECT s.*,
           (SELECT COUNT(*) FROM supplier_materials sm WHERE sm.supplier_id = s.id) AS materials_count,
           (SELECT COALESCE(SUM(po.total_amount),0) FROM purchase_orders po WHERE po.supplier_id = s.id) AS total_purchases
    FROM suppliers s
    WHERE COALESCE(s.is_archived, 0) = ?
    ORDER BY s.name ASC
  `).all(archived ? 1 : 0);
  res.json({ suppliers: rows.map((s) => sanitizeSupplier(s, req.user)) });
});

router.get('/suppliers/:id', (req, res) => {
  const sup = db.prepare('SELECT * FROM suppliers WHERE id = ? OR supplier_code = ?').get(req.params.id, req.params.id);
  if (!sup) return res.status(404).json({ message: 'Supplier not found.' });

  const materials = db.prepare(`
    SELECT sm.*, m.material_code AS master_code, m.quantity AS stock_qty
    FROM supplier_materials sm LEFT JOIN materials m ON m.id = sm.material_id
    WHERE sm.supplier_id = ? ORDER BY sm.product_name ASC
  `).all(sup.id);
  const purchaseOrders = db.prepare('SELECT * FROM purchase_orders WHERE supplier_id = ? ORDER BY order_date DESC').all(sup.id);
  const goodsReceipts = db.prepare('SELECT * FROM supplier_goods_receipts WHERE supplier_id = ? ORDER BY received_date DESC').all(sup.id);
  const invoices = db.prepare('SELECT * FROM supplier_invoices WHERE supplier_id = ? ORDER BY invoice_date DESC').all(sup.id);
  const payments = db.prepare("SELECT * FROM payments WHERE supplier_id = ? AND direction = 'Outgoing' ORDER BY paid_at DESC").all(sup.id);
  const returns = db.prepare('SELECT * FROM supplier_returns WHERE supplier_id = ? ORDER BY created_at DESC').all(sup.id);
  const evaluations = db.prepare('SELECT * FROM supplier_evaluations WHERE supplier_id = ? ORDER BY evaluated_date DESC').all(sup.id);
  const documents = db.prepare('SELECT * FROM supplier_documents WHERE supplier_id = ? ORDER BY created_at DESC').all(sup.id);
  const activities = db.prepare('SELECT * FROM supplier_activity_logs WHERE supplier_id = ? ORDER BY created_at DESC').all(sup.id);

  const summary = {
    totalPurchases: r2(purchaseOrders.reduce((s, p) => s + Number(p.total_amount || 0), 0)),
    totalInvoiced: r2(invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0)),
    totalPaid: r2(payments.filter((p) => p.status !== 'Reversed').reduce((s, p) => s + Number(p.amount || 0), 0)),
    outstandingBalance: r2(Math.max(0, Number(sup.balance_due || 0))),
    availableCredit: r2(Math.max(0, Number(sup.credit_limit || 0) - Number(sup.balance_due || 0))),
  };

  res.json({
    supplier: sanitizeSupplier(sup, req.user),
    canViewBank: canViewBank(req.user),
    summary,
    materials,
    purchaseOrders,
    goodsReceipts,
    invoices,
    payments,
    returns,
    evaluations,
    documents,
    activities,
  });
});

router.post('/suppliers', (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.phone) return res.status(400).json({ message: 'Supplier name and phone are required.' });
  const id = uid('sup');
  const code = getNextNo('SUP-', 'suppliers', 'supplier_code', 3);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const approvalStatus = b.saveDraft ? 'Draft' : (b.approvalStatus || 'Pending Approval');
  const bankMasked = b.bankAccountNumber ? `•••• ${String(b.bankAccountNumber).slice(-4)}` : null;

  db.prepare(`
    INSERT INTO suppliers (
      id, supplier_code, name, trading_name, supplier_type, br_number, tax_id, category, website,
      contact_person, designation, phone, landline, whatsapp, email,
      address, city, district, province, country,
      supply_categories, material_types, min_order_qty, lead_time_days,
      payment_terms, credit_period_days, credit_limit, currency,
      bank_name, bank_branch, bank_account_holder, bank_account_masked,
      approval_status, is_preferred, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, code, b.name, b.tradingName || null, b.supplierType || 'Company', b.brNumber || null, b.taxId || null,
    b.category || 'Fabrics', b.website || null,
    b.contactPerson || null, b.designation || null, b.phone, b.landline || null, b.whatsapp || null, b.email || null,
    b.address || '', b.city || 'Colombo', b.district || 'Colombo', b.province || 'Western', b.country || 'Sri Lanka',
    b.supplyCategories || b.category || 'Fabrics', b.materialTypes || '', Number(b.minOrderQty || 0), Number(b.leadTimeDays || 7),
    b.paymentTerms || 'Net 30', Number(b.creditPeriodDays || 30), Number(b.creditLimit || 250000), b.currency || 'LKR',
    b.bankName || null, b.bankBranch || null, b.bankAccountHolder || null, bankMasked,
    approvalStatus, b.isPreferred ? 1 : 0, b.status || 'Active', b.notes || ''
  );

  logSupAct(id, 'Supplier Registered', `${code} — ${b.name} (${approvalStatus})`, actor);
  logAudit(req.user.username, 'Registered Supplier', 'Suppliers', `${code} - ${b.name}`);
  res.status(201).json({ supplier: sanitizeSupplier(db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id), req.user) });
});

router.put('/suppliers/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Supplier not found.' });
  const b = req.body || {};
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const bankMasked = b.bankAccountNumber ? `•••• ${String(b.bankAccountNumber).slice(-4)}` : ex.bank_account_masked;

  db.prepare(`
    UPDATE suppliers SET
      name=?, trading_name=?, supplier_type=?, br_number=?, category=?, contact_person=?, phone=?, email=?,
      address=?, city=?, district=?, payment_terms=?, credit_limit=?, lead_time_days=?,
      bank_name=?, bank_branch=?, bank_account_holder=?, bank_account_masked=?,
      approval_status=?, status=?, is_preferred=?, notes=?
    WHERE id=?
  `).run(
    b.name ?? ex.name, b.tradingName ?? ex.trading_name, b.supplierType ?? ex.supplier_type, b.brNumber ?? ex.br_number,
    b.category ?? ex.category, b.contactPerson ?? ex.contact_person, b.phone ?? ex.phone, b.email ?? ex.email,
    b.address ?? ex.address, b.city ?? ex.city, b.district ?? ex.district, b.paymentTerms ?? ex.payment_terms,
    Number(b.creditLimit ?? ex.credit_limit), Number(b.leadTimeDays ?? ex.lead_time_days),
    b.bankName ?? ex.bank_name, b.bankBranch ?? ex.bank_branch, b.bankAccountHolder ?? ex.bank_account_holder, bankMasked,
    b.approvalStatus ?? ex.approval_status, b.status ?? ex.status, b.isPreferred !== undefined ? (b.isPreferred ? 1 : 0) : ex.is_preferred,
    b.notes ?? ex.notes, ex.id
  );
  logSupAct(ex.id, 'Supplier Updated', `Updated profile / approval: ${b.approvalStatus ?? ex.approval_status}`, actor);
  res.json({ supplier: sanitizeSupplier(db.prepare('SELECT * FROM suppliers WHERE id = ?').get(ex.id), req.user) });
});

router.post('/suppliers/:id/archive', (req, res) => {
  const ex = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Supplier not found.' });
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const reason = String(req.body?.reason || 'Deactivated by management').trim();
  db.prepare("UPDATE suppliers SET is_archived = 1, status = 'Inactive', archived_at = datetime('now'), archived_by = ?, archive_reason = ? WHERE id = ?")
    .run(actor, reason, ex.id);
  logSupAct(ex.id, 'Supplier Archived', reason, actor);
  res.json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(ex.id) });
});

router.post('/suppliers/:id/restore', (req, res) => {
  const ex = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Supplier not found.' });
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare("UPDATE suppliers SET is_archived = 0, status = 'Active', archived_at = NULL, archived_by = NULL, archive_reason = NULL WHERE id = ?").run(ex.id);
  logSupAct(ex.id, 'Supplier Restored', 'Reactivated from archive', actor);
  res.json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 3. SUPPLIER CATEGORIES
// =========================================================================
router.get('/categories', (_req, res) => {
  const categories = db.prepare('SELECT * FROM supplier_categories ORDER BY name ASC').all();
  res.json({ categories });
});

router.post('/categories', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ message: 'Category name is required.' });
  const id = uid('scat');
  const code = b.code || `CAT-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare('INSERT INTO supplier_categories (id, code, name, parent_category, associated_material_types, description, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, code.toUpperCase(), b.name, b.parentCategory || null, b.associatedMaterialTypes || '', b.description || '', b.status || 'Active');
  res.status(201).json({ category: db.prepare('SELECT * FROM supplier_categories WHERE id = ?').get(id) });
});

router.put('/categories/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM supplier_categories WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Category not found.' });
  const b = req.body || {};
  db.prepare('UPDATE supplier_categories SET name=?, associated_material_types=?, description=?, status=? WHERE id=?')
    .run(b.name ?? ex.name, b.associatedMaterialTypes ?? ex.associated_material_types, b.description ?? ex.description, b.status ?? ex.status, ex.id);
  res.json({ category: db.prepare('SELECT * FROM supplier_categories WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 4. SUPPLIER MATERIALS (linked to master Materials — no duplicate stock!)
// =========================================================================
router.get('/materials', (_req, res) => {
  const materials = db.prepare(`
    SELECT sm.*, s.name AS supplier_name, s.supplier_code, m.material_code AS master_code, m.quantity AS stock_qty
    FROM supplier_materials sm
    JOIN suppliers s ON s.id = sm.supplier_id
    LEFT JOIN materials m ON m.id = sm.material_id
    ORDER BY sm.product_name ASC
  `).all();
  res.json({ materials });
});

router.get('/materials/:id', (req, res) => {
  const material = db.prepare(`
    SELECT sm.*, s.name AS supplier_name, s.supplier_code, m.material_code AS master_code, m.quantity AS stock_qty
    FROM supplier_materials sm
    JOIN suppliers s ON s.id = sm.supplier_id
    LEFT JOIN materials m ON m.id = sm.material_id
    WHERE sm.id = ?
  `).get(req.params.id);
  if (!material) return res.status(404).json({ message: 'Supplier material not found.' });
  const priceHistory = db.prepare('SELECT * FROM supplier_price_history WHERE supplier_material_id = ? ORDER BY created_at DESC').all(material.id);
  res.json({ material, priceHistory });
});

router.post('/materials', (req, res) => {
  const b = req.body || {};
  if (!b.supplierId || !b.productName || !b.supplierProductCode) {
    return res.status(400).json({ message: 'Supplier, product code, and product name are required.' });
  }
  const id = uid('smat');
  db.prepare(`
    INSERT INTO supplier_materials (id, supplier_id, material_id, supplier_product_code, product_name, category, specifications, colour, unit, unit_price, min_order_qty, lead_time_days, price_validity, availability, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, b.supplierId, b.materialId || null, b.supplierProductCode, b.productName, b.category || 'Fabrics',
    b.specifications || '', b.colour || '', b.unit || 'meters', r2(b.unitPrice || 0),
    Number(b.minOrderQty || 1), Number(b.leadTimeDays || 7), b.priceValidity || null, b.availability || 'Available', b.notes || ''
  );
  logSupAct(b.supplierId, 'Material Added', `${b.supplierProductCode} — ${b.productName} (${b.unitPrice})`, req.user.fullName || req.user.username);
  res.status(201).json({ material: db.prepare('SELECT * FROM supplier_materials WHERE id = ?').get(id) });
});

router.put('/materials/:id', (req, res) => {
  const ex = db.prepare('SELECT * FROM supplier_materials WHERE id = ?').get(req.params.id);
  if (!ex) return res.status(404).json({ message: 'Supplier material not found.' });
  const b = req.body || {};
  const newPrice = b.unitPrice !== undefined ? r2(b.unitPrice) : ex.unit_price;
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  if (newPrice !== ex.unit_price) {
    db.prepare('INSERT INTO supplier_price_history (id, supplier_material_id, supplier_id, old_price, new_price, reason, changed_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('sph'), ex.id, ex.supplier_id, ex.unit_price, newPrice, b.priceChangeReason || 'Supplier quote update', actor);
    logSupAct(ex.supplier_id, 'Price Updated', `${ex.product_name}: LKR ${ex.unit_price} → LKR ${newPrice}`, actor);
  }

  db.prepare(`
    UPDATE supplier_materials SET unit_price=?, min_order_qty=?, lead_time_days=?, availability=?, specifications=?, updated_at=datetime('now')
    WHERE id=?
  `).run(newPrice, Number(b.minOrderQty ?? ex.min_order_qty), Number(b.leadTimeDays ?? ex.lead_time_days), b.availability ?? ex.availability, b.specifications ?? ex.specifications, ex.id);
  res.json({ material: db.prepare('SELECT * FROM supplier_materials WHERE id = ?').get(ex.id) });
});

// =========================================================================
// 5. GOODS RECEIVED (ONLY accepted & confirmed quantities increase stock!)
// =========================================================================
router.get('/goods-received', (_req, res) => {
  const grns = db.prepare(`
    SELECT g.*, s.name AS supplier_name, po.po_number,
           (SELECT COUNT(*) FROM supplier_goods_receipt_items gi WHERE gi.grn_id = g.id) AS item_count,
           (SELECT COALESCE(SUM(accepted_qty),0) FROM supplier_goods_receipt_items gi WHERE gi.grn_id = g.id) AS total_accepted,
           (SELECT COALESCE(SUM(rejected_qty),0) FROM supplier_goods_receipt_items gi WHERE gi.grn_id = g.id) AS total_rejected
    FROM supplier_goods_receipts g
    JOIN suppliers s ON s.id = g.supplier_id
    LEFT JOIN purchase_orders po ON po.id = g.purchase_order_id
    ORDER BY g.received_date DESC, g.created_at DESC
  `).all();
  res.json({ grns });
});

router.post('/goods-received', (req, res) => {
  const b = req.body || {};
  if (!b.supplierId || !Array.isArray(b.items) || b.items.length === 0) {
    return res.status(400).json({ message: 'Supplier and at least one received material line are required.' });
  }
  const id = uid('grn');
  const grnNo = getNextNo(`GRN-${new Date().getFullYear()}-`, 'supplier_goods_receipts', 'grn_no', 101);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  db.prepare(`
    INSERT INTO supplier_goods_receipts (id, grn_no, supplier_id, purchase_order_id, delivery_note_no, supplier_invoice_ref, received_date, received_by, location, inspection_status, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, date('now')), ?, ?, 'Pending', 'Draft', ?)
  `).run(id, grnNo, b.supplierId, b.purchaseOrderId || null, b.deliveryNoteNo || '', b.supplierInvoiceRef || '', b.receivedDate || null, actor, b.location || 'Main Store - Rack A', b.notes || '');

  const insItem = db.prepare(`
    INSERT INTO supplier_goods_receipt_items (id, grn_id, material_id, material_name, unit, ordered_qty, delivered_qty, accepted_qty, rejected_qty, unit_cost, batch_no, condition, quality_result, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const it of b.items) {
    const delivered = Number(it.deliveredQty || 0);
    const accepted = Math.min(delivered, Math.max(0, Number(it.acceptedQty ?? delivered)));
    const rejected = Math.max(0, delivered - accepted);
    insItem.run(uid('grni'), id, it.materialId || null, it.materialName || 'Material', it.unit || 'meters', Number(it.orderedQty || delivered), delivered, accepted, rejected, r2(it.unitCost || 0), it.batchNo || '', it.condition || 'Good', rejected > 0 ? 'Partial Reject' : 'Passed', it.notes || '');
  }

  logSupAct(b.supplierId, 'GRN Drafted', `${grnNo} awaiting quality inspection & confirmation (stock NOT yet increased)`, actor);
  res.status(201).json({ grn: db.prepare('SELECT * FROM supplier_goods_receipts WHERE id = ?').get(id) });
});

router.post('/goods-received/:id/confirm', (req, res) => {
  const grn = db.prepare('SELECT * FROM supplier_goods_receipts WHERE id = ?').get(req.params.id);
  if (!grn) return res.status(404).json({ message: 'GRN not found.' });
  if (grn.status === 'Confirmed') return res.status(400).json({ message: 'GRN is already confirmed — inventory was already updated.' });

  const items = db.prepare('SELECT * FROM supplier_goods_receipt_items WHERE grn_id = ?').all(grn.id);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';

  // Increase inventory strictly by ACCEPTED quantity only!
  for (const it of items) {
    const accQty = Number(it.accepted_qty || 0);
    if (it.material_id && accQty > 0) {
      const mat = db.prepare('SELECT * FROM materials WHERE id = ?').get(it.material_id);
      if (mat) {
        const nextQty = Number(mat.quantity || 0) + accQty;
        db.prepare("UPDATE materials SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(nextQty, mat.id);
        db.prepare(`
          INSERT INTO stock_movements (id, material_id, movement_type, quantity, previous_qty, new_qty, reason, reference_no, recorded_by)
          VALUES (?, ?, 'IN', ?, ?, ?, ?, ?, ?)
        `).run(uid('stk'), mat.id, accQty, mat.quantity, nextQty, `Confirmed GRN ${grn.grn_no}`, grn.grn_no, actor);
      }
    }
  }

  db.prepare("UPDATE supplier_goods_receipts SET status = 'Confirmed', inspection_status = 'Passed', confirmed_at = datetime('now') WHERE id = ?").run(grn.id);
  logSupAct(grn.supplier_id, 'GRN Confirmed', `${grn.grn_no} confirmed — accepted quantities added to Materials & Stock`, actor);
  res.json({ grn: db.prepare('SELECT * FROM supplier_goods_receipts WHERE id = ?').get(grn.id) });
});

// =========================================================================
// 6. SUPPLIER INVOICES (duplicate invoice guard per supplier -> 409!)
// =========================================================================
router.get('/invoices', (_req, res) => {
  const invoices = db.prepare(`
    SELECT si.*, s.name AS supplier_name, s.supplier_code, po.po_number, g.grn_no
    FROM supplier_invoices si
    JOIN suppliers s ON s.id = si.supplier_id
    LEFT JOIN purchase_orders po ON po.id = si.purchase_order_id
    LEFT JOIN supplier_goods_receipts g ON g.id = si.grn_id
    ORDER BY si.invoice_date DESC, si.created_at DESC
  `).all();
  res.json({ invoices });
});

router.get('/invoices/:id', (req, res) => {
  const invoice = db.prepare(`
    SELECT si.*, s.name AS supplier_name, s.supplier_code, po.po_number, g.grn_no
    FROM supplier_invoices si
    JOIN suppliers s ON s.id = si.supplier_id
    LEFT JOIN purchase_orders po ON po.id = si.purchase_order_id
    LEFT JOIN supplier_goods_receipts g ON g.id = si.grn_id
    WHERE si.id = ? OR si.internal_inv_no = ?
  `).get(req.params.id, req.params.id);
  if (!invoice) return res.status(404).json({ message: 'Supplier invoice not found.' });
  const payments = db.prepare(`
    SELECT p.* FROM supplier_payment_allocations spa
    JOIN payments p ON p.id = spa.payment_id
    WHERE spa.supplier_invoice_no = ? AND spa.supplier_id = ?
  `).all(invoice.supplier_invoice_no, invoice.supplier_id);
  res.json({ invoice, payments });
});

router.post('/invoices', (req, res) => {
  const b = req.body || {};
  if (!b.supplierId || !b.supplierInvoiceNo) {
    return res.status(400).json({ message: 'Supplier and supplier invoice number are required.' });
  }
  const dup = db.prepare('SELECT id, internal_inv_no FROM supplier_invoices WHERE supplier_id = ? AND LOWER(supplier_invoice_no) = LOWER(?)')
    .get(b.supplierId, String(b.supplierInvoiceNo).trim());
  if (dup) {
    return res.status(409).json({ message: `Duplicate supplier invoice "${b.supplierInvoiceNo}" already registered under ${dup.internal_inv_no}.` });
  }

  const total = r2(b.totalAmount || (Number(b.subtotal || 0) - Number(b.discount || 0) + Number(b.tax || 0) + Number(b.additionalCharges || 0)));
  if (total <= 0) return res.status(400).json({ message: 'Invoice total must be greater than zero.' });

  const id = uid('sinv');
  const intNo = getNextNo(`SINV-${new Date().getFullYear()}-`, 'supplier_invoices', 'internal_inv_no', 102);
  db.prepare(`
    INSERT INTO supplier_invoices (id, internal_inv_no, supplier_invoice_no, supplier_id, purchase_order_id, grn_id, invoice_date, due_date, subtotal, discount, tax, additional_charges, total_amount, paid_amount, status, payment_status, notes)
    VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, date('now')), ?, ?, ?, ?, ?, ?, 0, 'Pending Approval', 'Unpaid', ?)
  `).run(id, intNo, String(b.supplierInvoiceNo).trim(), b.supplierId, b.purchaseOrderId || null, b.grnId || null, b.invoiceDate || null, b.dueDate || null, r2(b.subtotal || total), r2(b.discount || 0), r2(b.tax || 0), r2(b.additionalCharges || 0), total, b.notes || '');

  logSupAct(b.supplierId, 'Supplier Invoice Registered', `${intNo} / ${b.supplierInvoiceNo} — LKR ${total.toLocaleString()}`, req.user.fullName || req.user.username);
  res.status(201).json({ invoice: db.prepare('SELECT * FROM supplier_invoices WHERE id = ?').get(id) });
});

router.post('/invoices/:id/approve', (req, res) => {
  const inv = db.prepare('SELECT * FROM supplier_invoices WHERE id = ?').get(req.params.id);
  if (!inv) return res.status(404).json({ message: 'Supplier invoice not found.' });
  if (inv.status === 'Approved') return res.status(400).json({ message: 'Invoice already approved.' });
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  db.prepare("UPDATE supplier_invoices SET status = 'Approved', approved_by = ?, approved_at = datetime('now') WHERE id = ?").run(actor, inv.id);
  db.prepare('UPDATE suppliers SET balance_due = balance_due + ? WHERE id = ?').run(inv.total_amount, inv.supplier_id);
  logSupAct(inv.supplier_id, 'Invoice Approved', `${inv.supplier_invoice_no} approved — LKR ${inv.total_amount.toLocaleString()}`, actor);
  res.json({ invoice: db.prepare('SELECT * FROM supplier_invoices WHERE id = ?').get(inv.id) });
});

// =========================================================================
// 7. SUPPLIER PERFORMANCE (evidence-based only — never invents scores!)
// =========================================================================
router.get('/performance', (_req, res) => {
  const suppliers = db.prepare('SELECT * FROM suppliers WHERE COALESCE(is_archived,0) = 0 ORDER BY name ASC').all();
  const rows = suppliers.map((s) => {
    const pos = db.prepare('SELECT * FROM purchase_orders WHERE supplier_id = ?').all(s.id);
    const grnItems = db.prepare(`
      SELECT gi.* FROM supplier_goods_receipt_items gi
      JOIN supplier_goods_receipts g ON g.id = gi.grn_id
      WHERE g.supplier_id = ? AND g.status = 'Confirmed'
    `).all(s.id);
    const evals = db.prepare('SELECT * FROM supplier_evaluations WHERE supplier_id = ? ORDER BY evaluated_date DESC').all(s.id);

    const accepted = grnItems.reduce((acc, x) => acc + Number(x.accepted_qty || 0), 0);
    const rejected = grnItems.reduce((acc, x) => acc + Number(x.rejected_qty || 0), 0);
    const totalReceived = accepted + rejected;
    const acceptanceRate = totalReceived > 0 ? r2((accepted / totalReceived) * 100) : null;
    const avgEvalScore = evals.length > 0 ? r2(evals.reduce((a, e) => a + Number(e.overall_score || 0), 0) / evals.length) : null;

    return {
      supplier_id: s.id,
      supplier_code: s.supplier_code,
      name: s.name,
      category: s.category,
      total_orders: pos.length,
      completed_orders: pos.filter((p) => p.status === 'Completed').length,
      accepted_qty: accepted,
      rejected_qty: rejected,
      acceptance_rate: acceptanceRate,
      eval_count: evals.length,
      avg_score: avgEvalScore,
      lead_time_days: s.lead_time_days,
    };
  });
  res.json({ performance: rows });
});

router.post('/evaluations', (req, res) => {
  const b = req.body || {};
  if (!b.supplierId) return res.status(400).json({ message: 'Supplier is required.' });
  const q = Number(b.qualityScore || 0), d = Number(b.deliveryScore || 0), p = Number(b.pricingScore || 0), c = Number(b.communicationScore || 0), sp = Number(b.supportScore || 0);
  const overall = r2((q + d + p + c + sp) / 5);
  const actor = req.user.fullName || req.user.username || 'Sinethyaa K.';
  const id = uid('seval');
  db.prepare(`
    INSERT INTO supplier_evaluations (id, supplier_id, quality_score, delivery_score, pricing_score, communication_score, support_score, overall_score, notes, evaluated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, b.supplierId, q, d, p, c, sp, overall, b.notes || '', actor);
  logSupAct(b.supplierId, 'Performance Evaluated', `Overall score ${overall}/5.0`, actor);
  res.status(201).json({ evaluation: db.prepare('SELECT * FROM supplier_evaluations WHERE id = ?').get(id) });
});

// =========================================================================
// 8. HISTORY & PURCHASE ORDERS LINK
// =========================================================================
router.get('/history', (_req, res) => {
  const activities = db.prepare(`
    SELECT a.*, s.name AS supplier_name, s.supplier_code
    FROM supplier_activity_logs a
    LEFT JOIN suppliers s ON s.id = a.supplier_id
    ORDER BY a.created_at DESC LIMIT 150
  `).all();
  res.json({ activities });
});

router.get('/purchase-orders', (_req, res) => {
  const purchaseOrders = db.prepare(`
    SELECT po.*, s.supplier_code
    FROM purchase_orders po
    LEFT JOIN suppliers s ON s.id = po.supplier_id
    ORDER BY po.order_date DESC
  `).all();
  res.json({ purchaseOrders });
});

export default router;
