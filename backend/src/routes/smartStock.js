import express from 'express';
import db from '../db.js';
import { authenticateToken } from './auth.js';

const router = express.Router();
router.use(authenticateToken);

const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

// Configurable tailoring BOM consumption standards (per 1 garment, before wastage)
const TAILORING_BOM = {
  'Formal Suit (2-Piece)': [
    { match: 'Wool', fallbackName: 'Suiting Fabric', qtyPerUnit: 3.2, unit: 'meters', wastePct: 8 },
    { match: 'Lining', fallbackName: 'Bemberg Lining', qtyPerUnit: 2.0, unit: 'meters', wastePct: 5 },
    { match: 'Button', fallbackName: 'Suit Buttons', qtyPerUnit: 9, unit: 'pcs', wastePct: 5 },
    { match: 'Thread', fallbackName: 'Matching Thread', qtyPerUnit: 1, unit: 'spools', wastePct: 10 },
  ],
  'Formal Shirt': [
    { match: 'Cotton', fallbackName: 'Shirt Fabric', qtyPerUnit: 2.2, unit: 'meters', wastePct: 7 },
    { match: 'Button', fallbackName: 'Shirt Buttons', qtyPerUnit: 12, unit: 'pcs', wastePct: 5 },
    { match: 'Thread', fallbackName: 'Cotton Thread', qtyPerUnit: 0.5, unit: 'spools', wastePct: 10 },
    { match: 'Lining', fallbackName: 'Interlining', qtyPerUnit: 0.6, unit: 'meters', wastePct: 5 },
  ],
  'Formal Trousers': [
    { match: 'Wool', fallbackName: 'Trouser Fabric', qtyPerUnit: 1.5, unit: 'meters', wastePct: 7 },
    { match: 'Lining', fallbackName: 'Pocket Lining', qtyPerUnit: 0.4, unit: 'meters', wastePct: 5 },
    { match: 'Button', fallbackName: 'Trouser Button', qtyPerUnit: 2, unit: 'pcs', wastePct: 5 },
  ],
  'Designer Dress': [
    { match: 'Silk', fallbackName: 'Designer Fabric', qtyPerUnit: 3.5, unit: 'meters', wastePct: 10 },
    { match: 'Lining', fallbackName: 'Dress Lining', qtyPerUnit: 2.2, unit: 'meters', wastePct: 6 },
    { match: 'Thread', fallbackName: 'Silk Thread', qtyPerUnit: 1, unit: 'spools', wastePct: 10 },
  ],
};

function enrichMaterials() {
  const mats = db.prepare('SELECT * FROM materials ORDER BY name ASC').all();
  const ws = db.prepare(`
    SELECT ws.*, w.code AS warehouse_code, w.name AS warehouse_name
    FROM warehouse_stock ws JOIN warehouses w ON w.id = ws.warehouse_id
  `).all();
  const outMovs = db.prepare("SELECT material_id, COUNT(*) AS cnt, COALESCE(SUM(quantity),0) AS total_out, MAX(created_at) AS last_out FROM stock_movements WHERE movement_type='OUT' GROUP BY material_id").all();
  const movMap = Object.fromEntries(outMovs.map((m) => [m.material_id, m]));

  return mats.map((m) => {
    const physical = r2(m.quantity || 0);
    const reserved = r2(m.reserved_qty || 0);
    const quarantined = r2(m.quarantined_qty || 0);
    const damaged = r2(m.damaged_qty || 0);
    const inTransit = r2(m.in_transit_qty || 0);
    const available = r2(physical - reserved - quarantined - damaged);
    const reorder = r2(m.reorder_level || 10);
    const mov = movMap[m.id] || { cnt: 0, total_out: 0, last_out: null };
    const warehouseBreakdown = ws.filter((w) => w.material_id === m.id).map((w) => ({
      warehouseId: w.warehouse_id,
      code: w.warehouse_code,
      name: w.warehouse_name,
      locationCode: w.location_code,
      physical: r2(w.physical_qty),
      reserved: r2(w.reserved_qty),
      quarantined: r2(w.quarantined_qty),
      damaged: r2(w.damaged_qty),
      inTransit: r2(w.in_transit_qty),
      available: r2(w.physical_qty - w.reserved_qty - w.quarantined_qty - w.damaged_qty),
    }));

    return {
      ...m,
      physical,
      reserved,
      quarantined,
      damaged,
      inTransit,
      available,
      reorder,
      outCount: Number(mov.cnt || 0),
      totalOut90d: r2(mov.total_out || 0),
      lastOutAt: mov.last_out,
      isOutOfStock: available <= 0,
      isLowStock: available > 0 && available <= reorder,
      isExcess: available > reorder * 5 && reorder > 0,
      isSlowMoving: Number(mov.cnt || 0) === 0 && available > 0,
      warehouseBreakdown,
    };
  });
}

function buildDiscrepancies() {
  const alerts = [];
  const mats = enrichMaterials();

  for (const m of mats) {
    if (m.available < 0) {
      alerts.push({ id: `neg-${m.id}`, severity: 'Critical', category: 'Negative / Over-Reserved', material: m.name, ref: m.material_code || m.id, detail: `Available stock is ${m.available} ${m.unit} (Physical: ${m.physical}, Reserved: ${m.reserved}, Quarantined: ${m.quarantined}, Damaged: ${m.damaged}).`, status: 'Open' });
    }
  }

  // Repeated adjustments
  const adjRows = db.prepare("SELECT material_id, COUNT(*) AS cnt FROM stock_movements WHERE movement_type='ADJUST' GROUP BY material_id HAVING cnt >= 2").all();
  for (const a of adjRows) {
    const m = mats.find((x) => x.id === a.material_id);
    alerts.push({ id: `adj-${a.material_id}`, severity: 'Medium', category: 'Repeated Adjustments', material: m?.name || a.material_id, ref: `${a.cnt} ADJUST entries`, detail: 'Multiple manual stock adjustments detected; verify physical count.', status: 'Needs Review' });
  }

  // Duplicate same-day identical movements
  const dups = db.prepare(`
    SELECT material_id, movement_type, quantity, substr(created_at,1,10) AS day, COUNT(*) AS cnt
    FROM stock_movements
    GROUP BY material_id, movement_type, quantity, day
    HAVING cnt > 1
  `).all();
  for (const d of dups) {
    const m = mats.find((x) => x.id === d.material_id);
    alerts.push({ id: `dup-${d.material_id}-${d.day}`, severity: 'High', category: 'Duplicate Movement Check', material: m?.name || d.material_id, ref: `${d.day} (${d.cnt}×)`, detail: `${d.cnt} identical ${d.movement_type} movements of ${d.quantity} recorded on ${d.day}.`, status: 'Investigate' });
  }

  // Transfer discrepancies
  const trfD = db.prepare("SELECT * FROM stock_transfers WHERE status='Discrepancy Reported'").all();
  for (const t of trfD) {
    alerts.push({ id: `trf-${t.id}`, severity: 'High', category: 'Transfer Discrepancy', material: `${t.source_name} → ${t.dest_name}`, ref: t.transfer_no, detail: 'Received quantity did not match dispatched quantity.', status: 'Open' });
  }

  // Stock count variances
  const vars = db.prepare('SELECT sci.*, sc.count_no FROM stock_count_items sci JOIN stock_counts sc ON sc.id = sci.count_id WHERE ABS(sci.variance_qty) > 0').all();
  for (const v of vars) {
    alerts.push({ id: `var-${v.id}`, severity: Math.abs(v.variance_qty) >= 5 ? 'High' : 'Medium', category: 'Physical Count Variance', material: v.material_name, ref: v.count_no, detail: `System: ${v.system_qty}, Counted: ${v.counted_qty} (Variance: ${v.variance_qty > 0 ? '+' : ''}${v.variance_qty}).`, status: 'Pending Approval' });
  }

  // GRN rejections
  const rejs = db.prepare('SELECT * FROM supplier_returns').all();
  for (const r of rejs) {
    alerts.push({ id: `rej-${r.id}`, severity: 'Medium', category: 'GRN Quality Rejection', material: r.material_name, ref: r.grn_no || r.return_no, detail: `${r.qty} rejected during GRN inspection (${r.supplier_name}).`, status: r.status });
  }

  return alerts;
}

// =========================================================================
// 1. SMART STOCK DASHBOARD
// =========================================================================
router.get('/dashboard', (_req, res) => {
  const mats = enrichMaterials();
  const discrepancies = buildDiscrepancies();
  const warehouses = db.prepare('SELECT * FROM warehouses').all();
  const reorderItems = mats.filter((m) => m.isLowStock || m.isOutOfStock);

  res.json({
    kpis: {
      totalMaterials: mats.length,
      availableUnits: r2(mats.reduce((s, m) => s + Math.max(0, m.available), 0)),
      reservedUnits: r2(mats.reduce((s, m) => s + m.reserved, 0)),
      inTransitUnits: r2(mats.reduce((s, m) => s + m.inTransit, 0)),
      lowStock: mats.filter((m) => m.isLowStock).length,
      outOfStock: mats.filter((m) => m.isOutOfStock).length,
      excessStock: mats.filter((m) => m.isExcess).length,
      slowMoving: mats.filter((m) => m.isSlowMoving).length,
      reorderRecommendations: reorderItems.length,
      discrepancies: discrepancies.length,
    },
    forecastAccuracyNote: 'Not enough historical closed-period data yet to score forecast accuracy.',
    warehouseCount: warehouses.length,
    priorityAlerts: [
      ...mats.filter((m) => m.isOutOfStock).map((m) => ({ type: 'Out of Stock', severity: 'Critical', material: m.name, detail: `0 ${m.unit} available` })),
      ...mats.filter((m) => m.isLowStock).map((m) => ({ type: 'Low Stock', severity: 'Warning', material: m.name, detail: `${m.available} ${m.unit} available (reorder: ${m.reorder})` })),
      ...discrepancies.slice(0, 5).map((d) => ({ type: d.category, severity: d.severity, material: d.material, detail: d.detail })),
    ],
  });
});

// =========================================================================
// 2. REAL-TIME SMART STOCK CHECKING
// =========================================================================
router.get('/check', (req, res) => {
  const { q = '', category = '', warehouseId = '' } = req.query;
  let mats = enrichMaterials();
  if (category) mats = mats.filter((m) => String(m.category).toLowerCase() === String(category).toLowerCase());
  if (warehouseId) mats = mats.filter((m) => m.warehouseBreakdown.some((w) => w.warehouseId === warehouseId));
  if (q.trim()) {
    const query = q.trim().toLowerCase();
    mats = mats.filter((m) => `${m.name} ${m.material_code || ''} ${m.category || ''} ${m.supplier_name || ''} ${m.location_code || ''}`.toLowerCase().includes(query));
  }
  const batches = db.prepare('SELECT * FROM stock_batches').all();
  const enriched = mats.map((m) => ({
    ...m,
    batches: batches.filter((b) => b.material_id === m.id),
  }));
  res.json({ materials: enriched });
});

// =========================================================================
// 3. SMART MATERIAL REQUIREMENT CHECKING (Tailoring BOM + Wastage %)
// =========================================================================
router.get('/requirements/presets', (_req, res) => {
  res.json({ garments: Object.keys(TAILORING_BOM), bom: TAILORING_BOM });
});

router.post('/requirements', (req, res) => {
  const { garmentType = 'Formal Suit (2-Piece)', quantity = 10, wastageMultiplier = 1 } = req.body || {};
  const qty = Math.max(1, Number(quantity || 1));
  const specs = TAILORING_BOM[garmentType] || TAILORING_BOM['Formal Suit (2-Piece)'];
  const mats = enrichMaterials();

  const lines = specs.map((sp) => {
    const found = mats.find((m) => `${m.name} ${m.category}`.toLowerCase().includes(sp.match.toLowerCase()));
    const rawRequired = sp.qtyPerUnit * qty;
    const wasteFactor = 1 + (sp.wastePct * Number(wastageMultiplier || 1)) / 100;
    const required = r2(rawRequired * wasteFactor);
    const available = found ? found.available : 0;
    const shortage = Math.max(0, r2(required - available));
    const altWarehouse = found?.warehouseBreakdown.find((w) => w.available >= shortage) || null;
    const recommendedAction = shortage <= 0
      ? 'Ready to allocate'
      : altWarehouse
        ? `Transfer ${shortage} ${sp.unit} from ${altWarehouse.name}`
        : `Create Purchase Requisition for ${shortage} ${sp.unit}`;

    return {
      materialId: found?.id || null,
      materialName: found?.name || sp.fallbackName,
      unit: found?.unit || sp.unit,
      qtyPerGarment: sp.qtyPerUnit,
      wastePct: r2(sp.wastePct * Number(wastageMultiplier || 1)),
      required,
      available,
      shortage,
      status: shortage <= 0 ? 'Available' : 'Shortage',
      recommendedAction,
    };
  });

  const hasShortage = lines.some((l) => l.shortage > 0);
  res.json({
    garmentType,
    quantity: qty,
    productionReadiness: hasShortage ? 'Material Shortage' : 'Ready for Production',
    lines,
  });
});

// =========================================================================
// 4. SMART REORDER RECOMMENDATIONS
// =========================================================================
router.get('/reorder', (_req, res) => {
  const mats = enrichMaterials();
  const recommendations = mats
    .filter((m) => m.isOutOfStock || m.isLowStock || m.available <= m.reorder * 1.25)
    .map((m) => {
      const target = r2(Math.max(m.reorder * 3, 20));
      const suggestedQty = Math.max(0, r2(target - Math.max(0, m.available)));
      const avgDaily = m.totalOut90d > 0 ? r2(m.totalOut90d / 90) : 0;
      const daysLeft = avgDaily > 0 ? Math.floor(Math.max(0, m.available) / avgDaily) : null;
      const spareWh = m.warehouseBreakdown.find((w) => w.available > m.reorder);
      return {
        materialId: m.id,
        code: m.material_code,
        name: m.name,
        unit: m.unit,
        available: m.available,
        reorderLevel: m.reorder,
        suggestedQty,
        preferredSupplier: m.supplier_name || 'Unassigned Supplier',
        estimatedCost: r2(suggestedQty * Number(m.unit_cost || 0)),
        daysToStockout: daysLeft,
        urgency: m.isOutOfStock ? 'Critical' : m.isLowStock ? 'High' : 'Monitor',
        transferAlternative: spareWh ? `Check ${spareWh.name} (${spareWh.available} ${m.unit})` : null,
        basis: avgDaily > 0 ? `Based on 90d OUT consumption (${avgDaily}/${m.unit} per day)` : 'Based on configured reorder threshold (target = 3× reorder level)',
      };
    });
  res.json({ recommendations });
});

// =========================================================================
// 5. TRANSPARENT DEMAND FORECASTING (No fabricated ML predictions!)
// =========================================================================
router.get('/forecasting', (_req, res) => {
  const mats = enrichMaterials();
  const forecasts = mats.map((m) => {
    const sufficient = m.outCount >= 2;
    const avgDaily = sufficient ? r2(m.totalOut90d / 90) : null;
    const forecast30d = sufficient ? r2(avgDaily * 30) : null;
    const estDaysLeft = sufficient && avgDaily > 0 ? Math.floor(Math.max(0, m.available) / avgDaily) : null;
    return {
      materialId: m.id,
      name: m.name,
      unit: m.unit,
      available: m.available,
      historicalMovements: m.outCount,
      totalOut90d: m.totalOut90d,
      dataStatus: sufficient ? 'Sufficient (Basic Run-Rate)' : 'Insufficient History',
      confidence: !sufficient ? 'None' : m.outCount >= 10 ? 'Medium' : 'Low',
      forecast30d,
      estDaysLeft,
      assumption: sufficient
        ? 'Linear 90-day average OUT rate; does not yet adjust for seasonal peaks.'
        : 'Requires ≥2 historical stock-out records before projecting demand.',
    };
  });
  res.json({
    period: 'Next 30 Days (Rolling Run-Rate Estimate)',
    disclaimer: 'Forecasts are statistical estimates based on recorded stock movements, not guaranteed future demand.',
    forecasts,
  });
});

// =========================================================================
// 6. DISCREPANCIES, INTER-WAREHOUSE, AGEING & ALERTS
// =========================================================================
router.get('/discrepancies', (_req, res) => {
  res.json({ discrepancies: buildDiscrepancies() });
});

router.get('/warehouse-availability', (req, res) => {
  const { materialId = '', neededQty = 0 } = req.query;
  const need = Number(neededQty || 0);
  const mats = enrichMaterials();
  const target = materialId ? mats.find((m) => m.id === materialId) : mats[0];
  if (!target) return res.json({ material: null, warehouses: [], recommendation: null });

  const bestDonor = target.warehouseBreakdown.find((w) => w.available >= need && need > 0) || null;
  res.json({
    material: { id: target.id, name: target.name, unit: target.unit, totalAvailable: target.available },
    materialsList: mats.map((m) => ({ id: m.id, name: m.name, unit: m.unit })),
    warehouses: target.warehouseBreakdown,
    recommendation: need > 0
      ? bestDonor
        ? `Transfer ${need} ${target.unit} from ${bestDonor.name} instead of raising a new PO.`
        : `No single warehouse has ${need} ${target.unit} available. Raise a Purchase Requisition.`
      : 'Enter required quantity to evaluate transfer vs purchase.',
  });
});

router.get('/ageing', (_req, res) => {
  const mats = enrichMaterials();
  const now = Date.now();
  const rows = mats.map((m) => {
    const refDate = m.lastOutAt || m.updated_at;
    const daysIdle = Math.max(0, Math.floor((now - new Date(refDate).getTime()) / 86400000));
    const bucket = daysIdle >= 90 ? '90+ Days (Dead/Slow)' : daysIdle >= 60 ? '60–89 Days' : daysIdle >= 30 ? '30–59 Days' : '0–29 Days (Active)';
    return { id: m.id, name: m.name, available: m.available, unit: m.unit, value: r2(Math.max(0, m.available) * Number(m.unit_cost || 0)), daysIdle, bucket, lastActivity: refDate };
  });
  res.json({ items: rows });
});

router.get('/alerts', (_req, res) => {
  const mats = enrichMaterials();
  const discrepancies = buildDiscrepancies();
  const inTransit = db.prepare("SELECT * FROM stock_transfers WHERE status='In Transit'").all();
  const delayedPos = db.prepare("SELECT * FROM wms_purchase_orders WHERE status IN ('Approved','Sent to Supplier','Partially Received') AND expected_delivery < date('now')").all();
  const alerts = [
    ...mats.filter((m) => m.isOutOfStock).map((m) => ({ severity: 'Critical', type: 'Out of Stock', ref: m.material_code || m.id, message: `${m.name} has 0 ${m.unit} available.` })),
    ...mats.filter((m) => m.isLowStock).map((m) => ({ severity: 'Warning', type: 'Low Stock', ref: m.material_code || m.id, message: `${m.name}: ${m.available} ${m.unit} available (reorder level: ${m.reorder}).` })),
    ...inTransit.map((t) => ({ severity: 'Info', type: 'Transfer In Transit', ref: t.transfer_no, message: `${t.source_name} → ${t.dest_name} awaiting receipt confirmation.` })),
    ...delayedPos.map((p) => ({ severity: 'Warning', type: 'Delayed PO', ref: p.po_no, message: `${p.supplier_name} delivery overdue (expected ${p.expected_delivery}).` })),
    ...discrepancies.map((d) => ({ severity: d.severity, type: d.category, ref: d.ref, message: `${d.material}: ${d.detail}` })),
  ];
  res.json({ alerts, channelNotice: 'In-app notifications active. Email/SMS alerts require external provider configuration.' });
});

router.get('/config', (_req, res) => {
  res.json({
    defaultWastagePct: { suit: 8, shirt: 7, trousers: 7, dress: 10 },
    minHistoryPointsForForecast: 2,
    rollingWindowDays: 90,
    reorderTargetMultiplier: 3,
    excessThresholdMultiplier: 5,
    notificationChannels: { inApp: true, email: 'Not Configured', sms: 'Not Configured' },
  });
});

export default router;
