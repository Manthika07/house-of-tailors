import { useEffect, useState } from 'react';
import { AlertTriangle, Building2, Layers, PackageCheck, Plus, Truck, Warehouse } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import MaterialNav from '../materials/MaterialNav';

const WMS_TABS = [
  { label: 'WMS Dashboard', path: '/inventory/dashboard' },
  { label: 'Warehouses', path: '/inventory/warehouses' },
  { label: 'Locations', path: '/inventory/warehouses/locations' },
  { label: 'WH Stock', path: '/inventory/warehouses/stock' },
  { label: 'Requisitions', path: '/inventory/purchases/requisitions' },
  { label: 'RFQ Quotes', path: '/inventory/purchases/quotations' },
  { label: 'Purchase Orders', path: '/inventory/purchases/orders' },
  { label: 'Create PO', path: '/inventory/purchases/orders/create' },
  { label: 'GRN Receiving', path: '/inventory/grn' },
  { label: 'Supplier Returns', path: '/inventory/supplier-returns' },
  { label: 'Transfers', path: '/inventory/transfers' },
  { label: 'In Transit', path: '/inventory/transfers/in-transit' },
  { label: 'Reservations', path: '/inventory/reservations' },
  { label: 'Batches / Rolls', path: '/inventory/batches' },
  { label: 'Stock Counts', path: '/inventory/stock-counts' },
  { label: '★ Smart Stock', path: '/inventory/smart-stock/dashboard' },
];

export function WmsNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <MaterialNav />
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {WMS_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#171717' : 'transparent', color: path === t.path ? '#C49A3A' : '#4E4B43', padding: '0.26rem 0.56rem', borderRadius: 7, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function WmsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/wms/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading WMS Dashboard...</div>;
  const k = data.kpis;
  return (
    <div>
      <WmsNav />
      <PageHeader
        title="Inventory & Warehouse Dashboard (WMS)"
        subtitle="Unified Physical, Reserved, Available & In-Transit stock across all House of Tailors warehouses"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/inventory/transfers')}>Transfers</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/inventory/grn')}>Post GRN</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/inventory/purchases/orders/create')}><Plus size={14} /> Create PO</button>
          </>
        }
      />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Layers size={13} /> Total SKUs</div><div className="om-kpi-val">{k.totalSkus}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/inventory/warehouses')}><div className="om-kpi-label"><Warehouse size={13} /> Warehouses</div><div className="om-kpi-val">{k.totalWarehouses}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Physical Value</div><div className="om-kpi-val" style={{ fontSize: '1.08rem' }}>{formatLKR(k.physicalValue)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Available Value</div><div className="om-kpi-val" style={{ fontSize: '1.08rem' }}>{formatLKR(k.availableValue)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><Truck size={13} /> In-Transit Qty</div><div className="om-kpi-val">{k.inTransitQty}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/inventory/purchases/orders')}><div className="om-kpi-label"><PackageCheck size={13} /> Open POs</div><div className="om-kpi-val">{k.pendingPOs}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><AlertTriangle size={13} /> Low Stock</div><div className="om-kpi-val">{k.lowStockCount}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Open Transfers</div><div className="om-kpi-val">{k.pendingTransfers}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recent Purchase Orders</h3>
          <table className="hot-table">
            <thead><tr><th>PO #</th><th>Supplier</th><th>Warehouse</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{data.recentPOs.map((p) => <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/inventory/purchases/orders')}><td><strong>{p.po_no}</strong></td><td>{p.supplier_name}</td><td>{p.warehouse_name}</td><td>{formatLKR(p.grand_total)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recent Inter-Warehouse Transfers</h3>
          <table className="hot-table">
            <thead><tr><th>Transfer #</th><th>From → To</th><th>Status</th></tr></thead>
            <tbody>{data.recentTransfers.length === 0 ? <tr><td colSpan={3} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No transfers yet.</td></tr> : data.recentTransfers.map((t) => <tr key={t.id}><td><strong>{t.transfer_no}</strong></td><td>{t.source_name} → {t.dest_name}</td><td><StatusBadge status={t.status} /></td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function WarehousesListScreen() {
  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', branchName: '', address: '', managerName: 'Sinethyaa K.', capacityUnits: 5000 });
  const [err, setErr] = useState('');
  const load = () => api.get('/api/wms/warehouses').then((d) => setWarehouses(d.warehouses || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/api/wms/warehouses', form); setForm({ ...form, code: '', name: '', address: '' }); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <WmsNav />
      <PageHeader title="All Warehouses" subtitle="Multi-warehouse hierarchy for fabrics, accessories & finished garments" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          {warehouses.map((w) => (
            <div key={w.id} className="hot-card" style={{ borderLeft: '4px solid #C49A3A' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.96rem' }}><Building2 size={14} /> {w.code} — {w.name}</strong>
                <StatusBadge status={w.status} />
              </div>
              <div style={{ fontSize: '0.78rem', color: '#6B6A65', margin: '0.35rem 0' }}>{w.address} • Manager: {w.manager_name}</div>
              <div style={{ display: 'flex', gap: '1.2rem', fontSize: '0.78rem' }}>
                <span>Zones: <strong>{w.zone_count}</strong></span>
                <span>Bins/Locations: <strong>{w.location_count}</strong></span>
                <span>Physical Units: <strong>{w.total_units}</strong> / {w.capacity_units}</span>
              </div>
            </div>
          ))}
        </div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Add New Warehouse</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="WH-004" /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Branch</label><input value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} /></div>
            <div className="hot-field"><label>Manager</label><input value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Add Warehouse</button>
        </form>
      </div>
    </div>
  );
}

export function WarehouseLocationsScreen() {
  const [data, setData] = useState({ zones: [], locations: [] });
  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState({ warehouseId: 'wh_1', zoneId: 'zn_a', locationCode: '', rack: 'A03', shelf: '01', bin: '001' });
  const [err, setErr] = useState('');
  const load = () => {
    api.get('/api/wms/warehouses/locations').then(setData).catch(() => {});
    api.get('/api/wms/warehouses').then((d) => setWarehouses(d.warehouses || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); setErr(''); try { await api.post('/api/wms/warehouses/locations', form); setForm({ ...form, locationCode: '' }); load(); } catch (ex) { setErr(ex.message); } }
  return (
    <div>
      <WmsNav />
      <PageHeader title="Storage Zones, Racks, Shelves & Bins" subtitle="Warehouse → Zone → Rack → Shelf → Bin hierarchy" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Storage Locations</h3>
          <table className="hot-table">
            <thead><tr><th>Location Code</th><th>Warehouse</th><th>Zone</th><th>Rack/Shelf/Bin</th></tr></thead>
            <tbody>{data.locations.map((l) => <tr key={l.id}><td><strong>{l.location_code}</strong></td><td>{l.warehouse_code}</td><td>{l.zone_name}</td><td>{l.rack} / {l.shelf} / {l.bin}</td></tr>)}</tbody>
          </table>
        </div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Add Storage Bin</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Warehouse</label><select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}</select></div>
            <div className="hot-field"><label>Location Code *</label><input required value={form.locationCode} onChange={(e) => setForm({ ...form, locationCode: e.target.value })} placeholder="WH001-A03-01-001" /></div>
            <div className="hot-field"><label>Rack</label><input value={form.rack} onChange={(e) => setForm({ ...form, rack: e.target.value })} /></div>
            <div className="hot-field"><label>Shelf / Bin</label><input value={`${form.shelf}`} onChange={(e) => setForm({ ...form, shelf: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Add Location</button>
        </form>
      </div>
    </div>
  );
}

export function WarehouseStockScreen() {
  const [stock, setStock] = useState([]);
  useEffect(() => { api.get('/api/wms/warehouses/stock').then((d) => setStock(d.stock || [])).catch(() => {}); }, []);
  return (
    <div>
      <WmsNav />
      <PageHeader title="Warehouse-Level Stock Balances" subtitle="Available = Physical − Reserved − Quarantined − Damaged (In-Transit tracked separately)" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Warehouse</th><th>Location</th><th>Material</th><th>Physical</th><th>Reserved</th><th>Quarantined</th><th>Damaged</th><th>In Transit</th><th>Available</th></tr></thead>
          <tbody>
            {stock.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.warehouse_code}</strong></td><td><code>{s.location_code || '—'}</code></td>
                <td>{s.material_name} <span style={{ fontSize: '0.7rem', color: '#6B6A65' }}>({s.unit})</span></td>
                <td>{s.physical_qty}</td><td>{s.reserved_qty}</td><td>{s.quarantined_qty}</td><td>{s.damaged_qty}</td>
                <td style={{ color: s.in_transit_qty > 0 ? '#9B7520' : undefined, fontWeight: s.in_transit_qty > 0 ? 700 : 400 }}>{s.in_transit_qty}</td>
                <td><strong style={{ color: '#1F7A2B' }}>{s.available_qty}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
