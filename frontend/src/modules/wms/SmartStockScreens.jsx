import { useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Layers, RefreshCw, Search, ShieldAlert, TrendingUp, Truck, Warehouse } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import { WmsNav } from './WmsWarehouseScreens';

const SMART_TABS = [
  { label: 'Smart Dashboard', path: '/inventory/smart-stock/dashboard' },
  { label: 'Smart Stock Check', path: '/inventory/smart-stock/check' },
  { label: 'Material Requirements', path: '/inventory/smart-stock/requirements' },
  { label: 'Reorder Recs', path: '/inventory/smart-stock/reorder' },
  { label: 'Forecasting', path: '/inventory/smart-stock/forecasting' },
  { label: 'Discrepancies', path: '/inventory/smart-stock/discrepancies' },
  { label: 'WH Availability', path: '/inventory/smart-stock/warehouse-availability' },
  { label: 'Ageing / Slow', path: '/inventory/smart-stock/ageing' },
  { label: 'Alerts', path: '/inventory/smart-stock/alerts' },
  { label: 'Config', path: '/inventory/smart-stock/config' },
];

export function SmartStockNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <WmsNav />
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#171717', borderRadius: 10, border: '1px solid #C49A3A' }}>
        {SMART_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#C49A3A' : 'transparent', color: path === t.path ? '#171717' : '#EAE6DC', padding: '0.28rem 0.58rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 1. SMART STOCK DASHBOARD ----------------
export function SmartStockDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/smart-stock/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Smart Inventory Intelligence...</div>;
  const k = data.kpis;
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Smart Inventory Intelligence Dashboard" subtitle="Real-time availability, shortage detection, reorder guidance & anomaly monitoring" actions={<button type="button" className="btn-gold" onClick={() => navigate('/inventory/smart-stock/check')}><Search size={14} /> Smart Stock Check</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Layers size={13} /> Active SKUs</div><div className="om-kpi-val">{k.totalMaterials}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Available Units</div><div className="om-kpi-val">{k.availableUnits}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label">Reserved Units</div><div className="om-kpi-val">{k.reservedUnits}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><Truck size={13} /> In-Transit</div><div className="om-kpi-val">{k.inTransitUnits}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/inventory/smart-stock/reorder')}><div className="om-kpi-label"><AlertTriangle size={13} /> Low Stock</div><div className="om-kpi-val">{k.lowStock}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/inventory/smart-stock/reorder')}><div className="om-kpi-label">Out of Stock</div><div className="om-kpi-val">{k.outOfStock}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/inventory/smart-stock/ageing')}><div className="om-kpi-label">Slow-Moving</div><div className="om-kpi-val">{k.slowMoving}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/inventory/smart-stock/discrepancies')}><div className="om-kpi-label"><ShieldAlert size={13} /> Discrepancies</div><div className="om-kpi-val">{k.discrepancies}</div></div>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Priority Intelligence Alerts</h3>
        <table className="hot-table">
          <thead><tr><th>Severity</th><th>Type</th><th>Material / Item</th><th>Details</th></tr></thead>
          <tbody>{data.priorityAlerts.length === 0 ? <tr><td colSpan={4} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1rem' }}><CheckCircle2 size={15} /> All stock metrics healthy.</td></tr> : data.priorityAlerts.map((a, i) => <tr key={i}><td><StatusBadge status={a.severity === 'Critical' ? 'Cancelled' : a.severity === 'Warning' || a.severity === 'High' ? 'Pending' : 'Active'} /> {a.severity}</td><td><strong>{a.type}</strong></td><td>{a.material}</td><td>{a.detail}</td></tr>)}</tbody>
        </table>
        <div style={{ marginTop: '0.7rem', fontSize: '0.74rem', color: '#6B6A65' }}><strong>Forecast Accuracy Note:</strong> {data.forecastAccuracyNote}</div>
      </div>
    </div>
  );
}

// ---------------- 2. REAL-TIME SMART STOCK CHECKING ----------------
export function SmartStockCheckScreen() {
  const { navigate } = useRouter();
  const [q, setQ] = useState('');
  const [materials, setMaterials] = useState([]);
  const load = () => api.get(`/api/smart-stock/check${q ? `?q=${encodeURIComponent(q)}` : ''}`).then((d) => setMaterials(d.materials || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Real-Time Smart Stock Checking" subtitle="Multi-warehouse physical, reserved, quarantined, damaged, in-transit & usable available balances" />
      <div className="hot-card" style={{ marginBottom: '0.9rem', display: 'flex', gap: '0.5rem' }}>
        <input className="hot-input" style={{ maxWidth: 420 }} placeholder="Search material name, SKU, category, supplier, location..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
        <button type="button" className="btn-gold" onClick={load}><Search size={14} /> Check Stock</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {materials.map((m) => (
          <div key={m.id} className="hot-card" style={{ borderLeft: `4px solid ${m.isOutOfStock ? '#B42318' : m.isLowStock ? '#D97706' : '#1F7A2B'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: '0.6rem' }}>
              <div>
                <strong style={{ fontSize: '0.98rem' }}>{m.name}</strong>
                <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{m.material_code || m.id} • {m.category} • Supplier: {m.supplier_name || '—'}</div>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/inventory/reservations')}>Reserve</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/inventory/transfers')}>Transfer</button>
                <button type="button" className="btn-dark btn-sm" onClick={() => navigate('/inventory/purchases/requisitions')}>Requisition</button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.5rem', fontSize: '0.78rem', background: '#FAF8F2', padding: '0.55rem 0.7rem', borderRadius: 8 }}>
              <div><span style={{ color: '#6B6A65' }}>Physical</span><div><strong>{m.physical} {m.unit}</strong></div></div>
              <div><span style={{ color: '#6B6A65' }}>Reserved</span><div><strong>{m.reserved} {m.unit}</strong></div></div>
              <div><span style={{ color: '#6B6A65' }}>Quarantined</span><div><strong>{m.quarantined} {m.unit}</strong></div></div>
              <div><span style={{ color: '#6B6A65' }}>Damaged</span><div><strong>{m.damaged} {m.unit}</strong></div></div>
              <div><span style={{ color: '#6B6A65' }}>In Transit</span><div><strong style={{ color: '#9B7520' }}>{m.inTransit} {m.unit}</strong></div></div>
              <div><span style={{ color: '#6B6A65' }}>Available (Usable)</span><div><strong style={{ color: m.available <= 0 ? '#B42318' : '#1F7A2B', fontSize: '0.95rem' }}>{m.available} {m.unit}</strong></div></div>
            </div>
            {m.warehouseBreakdown?.length > 0 && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem', fontSize: '0.73rem' }}>
                {m.warehouseBreakdown.map((w) => (
                  <span key={w.warehouseId} style={{ background: '#F2EFE8', padding: '0.22rem 0.55rem', borderRadius: 6 }}>
                    <Warehouse size={11} /> <strong>{w.code}:</strong> {w.available} {m.unit} avail {w.locationCode ? `(${w.locationCode})` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- 3. SMART MATERIAL REQUIREMENT CHECKING ----------------
export function SmartRequirementsScreen() {
  const [garments, setGarments] = useState([]);
  const [garmentType, setGarmentType] = useState('Formal Suit (2-Piece)');
  const [quantity, setQuantity] = useState(10);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/api/smart-stock/requirements/presets').then((d) => setGarments(d.garments || [])).catch(() => {});
    runCheck('Formal Suit (2-Piece)', 10);
  }, []);

  async function runCheck(g = garmentType, q = quantity) {
    const res = await api.post('/api/smart-stock/requirements', { garmentType: g, quantity: Number(q) });
    setResult(res);
  }

  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Smart Material Requirement Analysis" subtitle="Calculates tailoring BOM needs + cutting wastage allowances and checks production readiness" />
      <div className="hot-card" style={{ marginBottom: '0.9rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="hot-field" style={{ minWidth: 220 }}><label>Garment Type</label><select value={garmentType} onChange={(e) => setGarmentType(e.target.value)}>{garments.map((g) => <option key={g}>{g}</option>)}</select></div>
        <div className="hot-field" style={{ width: 140 }}><label>Order Quantity</label><input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} /></div>
        <button type="button" className="btn-gold" onClick={() => runCheck()}>Check Production Readiness</button>
      </div>
      {result && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <h3 style={{ margin: 0 }}>{result.quantity} × {result.garmentType}</h3>
            <StatusBadge status={result.productionReadiness === 'Ready for Production' ? 'Active' : 'Pending'} />
          </div>
          <table className="hot-table">
            <thead><tr><th>Material</th><th>Per Unit</th><th>Wastage</th><th>Required</th><th>Available</th><th>Shortage</th><th>Status</th><th>Recommended Action</th></tr></thead>
            <tbody>{result.lines.map((l, i) => <tr key={i}><td><strong>{l.materialName}</strong></td><td>{l.qtyPerGarment} {l.unit}</td><td>+{l.wastePct}%</td><td><strong>{l.required} {l.unit}</strong></td><td>{l.available} {l.unit}</td><td style={{ color: l.shortage > 0 ? '#B42318' : '#1F7A2B', fontWeight: 700 }}>{l.shortage > 0 ? l.shortage : '0'}</td><td><StatusBadge status={l.status === 'Available' ? 'Active' : 'Cancelled'} /> {l.status}</td><td>{l.recommendedAction}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- 4. SMART REORDER RECOMMENDATIONS ----------------
export function SmartReorderScreen() {
  const { navigate } = useRouter();
  const [recs, setRecs] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/smart-stock/reorder').then((d) => setRecs(d.recommendations || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function createPr(r) {
    const res = await api.post('/api/wms/purchases/requisitions', { materialId: r.materialId, materialName: r.name, quantity: r.suggestedQty, unit: r.unit, estimatedCost: r.estimatedCost, reason: `Smart reorder: ${r.basis}` });
    setMsg(`Created Purchase Requisition ${res.reqNo} for ${r.name}.`);
  }

  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Smart Reorder Recommendations" subtitle="Automatic replenishment suggestions with transfer alternatives & cost estimates" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Urgency</th><th>Material</th><th>Available</th><th>Reorder Lvl</th><th>Suggested Qty</th><th>Est. Cost</th><th>Basis</th><th>Action</th></tr></thead>
          <tbody>{recs.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1.2rem' }}>All materials are comfortably above reorder thresholds.</td></tr> : recs.map((r) => <tr key={r.materialId}><td><StatusBadge status={r.urgency === 'Critical' ? 'Cancelled' : 'Pending'} /> {r.urgency}</td><td><strong>{r.name}</strong><div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{r.preferredSupplier}</div></td><td>{r.available} {r.unit}</td><td>{r.reorderLevel}</td><td><strong>{r.suggestedQty} {r.unit}</strong></td><td>{formatLKR(r.estimatedCost)}</td><td style={{ fontSize: '0.72rem', color: '#5D5A52' }}>{r.basis}{r.transferAlternative && <div style={{ color: '#9B7520', fontWeight: 700 }}>{r.transferAlternative}</div>}</td><td style={{ display: 'flex', gap: 5 }}><button type="button" className="btn-gold btn-sm" onClick={() => createPr(r)}>Raise PR</button><button type="button" className="btn-outline btn-sm" onClick={() => navigate('/inventory/transfers')}>Transfer</button></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 5. HONEST DEMAND FORECASTING ----------------
export function SmartForecastingScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/smart-stock/forecasting').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading forecasting engine...</div>;
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Demand Forecasting (Transparent Run-Rate)" subtitle={data.period} />
      <div className="hot-card" style={{ marginBottom: '0.85rem', borderLeft: '4px solid #C49A3A', background: '#FDF8EC', fontSize: '0.82rem' }}>
        <TrendingUp size={15} /> <strong>Transparency Notice:</strong> {data.disclaimer}
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Material</th><th>Available</th><th>90d OUT Moves</th><th>Data Status</th><th>Confidence</th><th>Est. 30d Demand</th><th>Est. Days Left</th><th>Assumptions</th></tr></thead>
          <tbody>{data.forecasts.map((f) => <tr key={f.materialId}><td><strong>{f.name}</strong></td><td>{f.available} {f.unit}</td><td>{f.historicalMovements} ({f.totalOut90d} {f.unit})</td><td><StatusBadge status={f.dataStatus.startsWith('Sufficient') ? 'Active' : 'Pending'} /> {f.dataStatus}</td><td>{f.confidence}</td><td><strong>{f.forecast30d !== null ? `${f.forecast30d} ${f.unit}` : '—'}</strong></td><td>{f.estDaysLeft !== null ? `${f.estDaysLeft}d` : '—'}</td><td style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{f.assumption}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 6. DISCREPANCIES, WH AVAILABILITY, AGEING, ALERTS, CONFIG ----------------
export function SmartDiscrepanciesScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/api/smart-stock/discrepancies').then((d) => setRows(d.discrepancies || [])).catch(() => {}); }, []);
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Smart Stock Discrepancy & Anomaly Detection" subtitle="Detects negative/over-reserved stock, duplicates, repeated adjustments, count variances & transfer differences" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Severity</th><th>Category</th><th>Material / Route</th><th>Ref</th><th>Details</th><th>Status</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1.2rem' }}><CheckCircle2 size={15} /> Zero discrepancies detected in stock ledger.</td></tr> : rows.map((r) => <tr key={r.id}><td><StatusBadge status={r.severity === 'Critical' || r.severity === 'High' ? 'Cancelled' : 'Pending'} /> {r.severity}</td><td><strong>{r.category}</strong></td><td>{r.material}</td><td><code>{r.ref}</code></td><td>{r.detail}</td><td>{r.status}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function SmartWarehouseAvailabilityScreen() {
  const [data, setData] = useState(null);
  const [materialId, setMaterialId] = useState('');
  const [neededQty, setNeededQty] = useState(20);
  const load = (mId = materialId, nq = neededQty) => api.get(`/api/smart-stock/warehouse-availability?materialId=${encodeURIComponent(mId)}&neededQty=${nq}`).then((d) => { setData(d); if (!mId && d.material?.id) setMaterialId(d.material.id); }).catch(() => {});
  useEffect(() => { load('', 20); }, []);
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Inter-Warehouse Availability Checker" subtitle="Check spare stock at other warehouses before raising a new Purchase Order" />
      {data && (
        <>
          <div className="hot-card" style={{ marginBottom: '0.9rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="hot-field" style={{ minWidth: 240 }}><label>Material</label><select value={materialId} onChange={(e) => { setMaterialId(e.target.value); load(e.target.value, neededQty); }}>{(data.materialsList || []).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}</select></div>
            <div className="hot-field" style={{ width: 140 }}><label>Quantity Needed</label><input type="number" min={1} value={neededQty} onChange={(e) => setNeededQty(Number(e.target.value))} /></div>
            <button type="button" className="btn-gold" onClick={() => load()}>Evaluate Transfer vs PO</button>
          </div>
          <div className="hot-card" style={{ marginBottom: '0.85rem', borderLeft: '4px solid #C49A3A', background: '#FDF8EC', fontWeight: 700 }}>{data.recommendation}</div>
          <div className="hot-card"><table className="hot-table"><thead><tr><th>Warehouse</th><th>Location</th><th>Physical</th><th>Reserved</th><th>In Transit</th><th>Available</th></tr></thead><tbody>{(data.warehouses || []).map((w) => <tr key={w.warehouseId}><td><strong>{w.code}</strong> — {w.name}</td><td>{w.locationCode || '—'}</td><td>{w.physical}</td><td>{w.reserved}</td><td>{w.inTransit}</td><td><strong style={{ color: w.available >= neededQty ? '#1F7A2B' : '#B42318' }}>{w.available}</strong></td></tr>)}</tbody></table></div>
        </>
      )}
    </div>
  );
}

export function SmartAgeingScreen() {
  const [items, setItems] = useState([]);
  useEffect(() => { api.get('/api/smart-stock/ageing').then((d) => setItems(d.items || [])).catch(() => {}); }, []);
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Dead, Slow-Moving & Stock Ageing Analysis" subtitle="Ageing buckets based on latest recorded OUT movement or update timestamp" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Material</th><th>Available</th><th>Stock Value</th><th>Days Idle</th><th>Ageing Bucket</th><th>Last Activity</th></tr></thead><tbody>{items.map((i) => <tr key={i.id}><td><strong>{i.name}</strong></td><td>{i.available} {i.unit}</td><td>{formatLKR(i.value)}</td><td>{i.daysIdle}d</td><td><StatusBadge status={i.daysIdle >= 60 ? 'Pending' : 'Active'} /> {i.bucket}</td><td>{String(i.lastActivity).slice(0, 10)}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function SmartAlertsScreen() {
  const [data, setData] = useState({ alerts: [], channelNotice: '' });
  useEffect(() => { api.get('/api/smart-stock/alerts').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Smart Stock Alerts & Notifications" subtitle={data.channelNotice} />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Severity</th><th>Type</th><th>Ref</th><th>Message</th></tr></thead><tbody>{data.alerts.length === 0 ? <tr><td colSpan={4} style={{ textAlign: 'center', padding: '1rem', color: '#1F7A2B' }}><Bell size={14} /> No active alerts.</td></tr> : data.alerts.map((a, i) => <tr key={i}><td><StatusBadge status={a.severity === 'Critical' ? 'Cancelled' : 'Pending'} /> {a.severity}</td><td><strong>{a.type}</strong></td><td><code>{a.ref}</code></td><td>{a.message}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function SmartConfigScreen() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => { api.get('/api/smart-stock/config').then(setCfg).catch(() => {}); }, []);
  if (!cfg) return <div className="hot-card">Loading config...</div>;
  return (
    <div>
      <SmartStockNav />
      <PageHeader title="Forecast & Smart Stock Configuration" subtitle="Transparent assumptions powering BOM wastage, reorder targets & notifications" />
      <div className="hot-card" style={{ maxWidth: 640 }}>
        <div className="pos-summary-line"><span>Rolling Demand Window</span><strong>{cfg.rollingWindowDays} days</strong></div>
        <div className="pos-summary-line"><span>Minimum History Points for Forecast</span><strong>{cfg.minHistoryPointsForForecast} OUT movements</strong></div>
        <div className="pos-summary-line"><span>Reorder Target Multiplier</span><strong>{cfg.reorderTargetMultiplier}× reorder level</strong></div>
        <div className="pos-summary-line"><span>Excess Stock Threshold</span><strong>{cfg.excessThresholdMultiplier}× reorder level</strong></div>
        <div className="pos-summary-line"><span>Cutting Wastage (Suit / Shirt / Trousers / Dress)</span><strong>{cfg.defaultWastagePct.suit}% / {cfg.defaultWastagePct.shirt}% / {cfg.defaultWastagePct.trousers}% / {cfg.defaultWastagePct.dress}%</strong></div>
        <div className="pos-summary-line"><span>Notification Channels</span><strong>In-App: Active • Email: {cfg.notificationChannels.email} • SMS: {cfg.notificationChannels.sms}</strong></div>
      </div>
    </div>
  );
}
