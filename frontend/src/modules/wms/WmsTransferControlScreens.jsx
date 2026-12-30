import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Truck } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { WmsNav } from './WmsWarehouseScreens';

export function StockTransfersScreen({ statusFilter = '', title = 'Inter-Warehouse Stock Transfers' }) {
  const [transfers, setTransfers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({ sourceWarehouseId: 'wh_1', destWarehouseId: 'wh_2', materialId: '', qty: 5, transportRef: '', notes: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    api.get(`/api/wms/transfers${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`).then((d) => setTransfers(d.transfers || [])).catch(() => {});
    api.get('/api/wms/warehouses').then((d) => setWarehouses(d.warehouses || [])).catch(() => {});
    api.get('/api/materials').then((d) => { const list = d.materials || d || []; setMaterials(list); if (list[0] && !form.materialId) setForm((f) => ({ ...f, materialId: list[0].id })); }).catch(() => {});
  };
  useEffect(() => { load(); }, [statusFilter]);

  async function create(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/api/wms/transfers', { ...form, items: [{ materialId: form.materialId, qty: Number(form.qty) }] });
      setMsg(`Transfer ${r.transferNo} requested.`); load();
    } catch (ex) { setErr(ex.message); }
  }

  async function dispatch(id) {
    setErr(''); setMsg('');
    try { await api.post(`/api/wms/transfers/${id}/dispatch`); setMsg('Dispatched! Stock moved to IN TRANSIT (NOT yet added to destination).'); load(); } catch (ex) { setErr(ex.message); }
  }

  async function receive(id) {
    setErr(''); setMsg('');
    try { const r = await api.post(`/api/wms/transfers/${id}/receive`, {}); setMsg(`Transfer received! Status: ${r.status}.`); load(); } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <WmsNav />
      <PageHeader title={title} subtitle="Dispatch moves stock to In Transit; destination stock only increases upon confirmed receipt" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      {!statusFilter && (
        <form className="hot-card" style={{ marginBottom: '1rem' }} onSubmit={create}>
          <h3 style={{ marginTop: 0 }}>New Stock Transfer Request</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            <div className="hot-field"><label>Source WH</label><select value={form.sourceWarehouseId} onChange={(e) => setForm({ ...form, sourceWarehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}</select></div>
            <div className="hot-field"><label>Destination WH</label><select value={form.destWarehouseId} onChange={(e) => setForm({ ...form, destWarehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}</select></div>
            <div className="hot-field"><label>Material</label><select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}>{materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
            <div className="hot-field"><label>Quantity</label><input type="number" min={1} value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} /></div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}><button type="submit" className="btn-gold" style={{ width: '100%', justifyContent: 'center' }}><Plus size={14} /> Request</button></div>
          </div>
        </form>
      )}
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Transfer #</th><th>From → To</th><th>Items</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {transfers.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No transfers found.</td></tr> : transfers.map((t) => (
              <tr key={t.id}>
                <td><strong>{t.transfer_no}</strong></td>
                <td>{t.source_name} → {t.dest_name}</td>
                <td>{(t.items || []).map((i) => `${i.material_name} (${i.requested_qty})`).join(', ')}</td>
                <td><StatusBadge status={t.status} /></td>
                <td style={{ display: 'flex', gap: 5 }}>
                  {['Requested', 'Approved'].includes(t.status) && <button type="button" className="btn-dark btn-sm" onClick={() => dispatch(t.id)}><Truck size={12} /> Dispatch</button>}
                  {t.status === 'In Transit' && <button type="button" className="btn-gold btn-sm" onClick={() => receive(t.id)}><CheckCircle2 size={12} /> Confirm Receipt</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReservationsScreen() {
  const [rows, setRows] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({ materialId: '', orderNo: 'HOT-2026-1048', qty: 2 });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => {
    api.get('/api/wms/reservations').then((d) => setRows(d.reservations || [])).catch(() => {});
    api.get('/api/materials').then((d) => { const list = d.materials || d || []; setMaterials(list); if (list[0] && !form.materialId) setForm((f) => ({ ...f, materialId: list[0].id })); }).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try { const r = await api.post('/api/wms/reservations', form); setMsg(`Reserved (${r.reservationNo}).`); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <WmsNav />
      <PageHeader title="Material Reservations for Production" subtitle="Reserves fabric/trims so Available Stock excludes committed production requirements" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Res #</th><th>Order #</th><th>Material</th><th>Reserved</th><th>Status</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No reservations yet.</td></tr> : rows.map((r) => <tr key={r.id}><td><strong>{r.reservation_no}</strong></td><td>{r.order_no}</td><td>{r.material_name}</td><td>{r.reserved_qty} {r.unit}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={submit} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Reserve Material</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Material</label><select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}>{materials.map((m) => <option key={m.id} value={m.id}>{m.name} (Phys: {m.quantity} {m.unit})</option>)}</select></div>
            <div className="hot-field"><label>Order #</label><input value={form.orderNo} onChange={(e) => setForm({ ...form, orderNo: e.target.value })} /></div>
            <div className="hot-field"><label>Qty</label><input type="number" step="0.5" min={0.5} value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Reserve Stock</button>
        </form>
      </div>
    </div>
  );
}

export function BatchesScreen() {
  const [batches, setBatches] = useState([]);
  useEffect(() => { api.get('/api/wms/batches').then((d) => setBatches(d.batches || [])).catch(() => {}); }, []);
  return (
    <div>
      <WmsNav />
      <PageHeader title="Batch, Lot & Fabric Roll Tracking" subtitle="Colour/shade batch tracking and remaining fabric roll lengths" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Batch #</th><th>Material</th><th>Warehouse</th><th>Shade / Lot</th><th>Initial</th><th>Remaining</th><th>Grade</th><th>Status</th></tr></thead><tbody>{batches.map((b) => <tr key={b.id}><td><strong>{b.batch_no}</strong></td><td>{b.material_name}</td><td>{b.warehouse_name}</td><td>{b.shade_lot}</td><td>{b.initial_qty} {b.unit}</td><td><strong>{b.remaining_qty} {b.unit}</strong></td><td>{b.quality_grade}</td><td><StatusBadge status={b.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}

export function StockCountsScreen() {
  const [counts, setCounts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [matId, setMatId] = useState('');
  const [counted, setCounted] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => {
    api.get('/api/wms/stock-counts').then((d) => setCounts(d.counts || [])).catch(() => {});
    api.get('/api/materials').then((d) => { const list = d.materials || d || []; setMaterials(list); if (list[0] && !matId) setMatId(list[0].id); }).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  async function save(e) {
    e.preventDefault();
    const r = await api.post('/api/wms/stock-counts', { items: [{ materialId: matId, countedQty: Number(counted) }] });
    setMsg(`Physical count ${r.countNo} logged for variance review.`); setCounted(''); load();
  }
  return (
    <div>
      <WmsNav />
      <PageHeader title="Physical Stock Take & Cycle Counting" subtitle="Compare physical counts against system stock and review variances" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Count #</th><th>Warehouse</th><th>Type</th><th>Variance Items</th><th>Status</th></tr></thead><tbody>{counts.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No physical counts yet.</td></tr> : counts.map((c) => <tr key={c.id}><td><strong>{c.count_no}</strong></td><td>{c.warehouse_name}</td><td>{c.count_type}</td><td>{(c.items || []).map((i) => `${i.material_name}: ${i.variance_qty > 0 ? '+' : ''}${i.variance_qty}`).join(', ')}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Record Physical Count</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Material</label><select value={matId} onChange={(e) => setMatId(e.target.value)}>{materials.map((m) => <option key={m.id} value={m.id}>{m.name} (System: {m.quantity} {m.unit})</option>)}</select></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Actual Counted Qty *</label><input type="number" required step="0.5" value={counted} onChange={(e) => setCounted(e.target.value)} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Submit Count</button>
        </form>
      </div>
    </div>
  );
}
