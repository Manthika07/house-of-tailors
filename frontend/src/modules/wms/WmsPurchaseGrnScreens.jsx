import { useEffect, useState } from 'react';
import { Check, PackageCheck, Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import { WmsNav } from './WmsWarehouseScreens';

export function PurchaseOrdersScreen({ statusFilter = '', title = 'Purchase Orders' }) {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get(`/api/wms/purchases/orders${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`).then((d) => setOrders(d.orders || [])).catch(() => {});
  useEffect(() => { load(); }, [statusFilter]);
  async function setStatus(id, status) {
    await api.put(`/api/wms/purchases/orders/${id}/status`, { status });
    setMsg(`PO marked ${status}. Reminder: Stock only increases when a GRN is posted.`);
    load();
  }
  return (
    <div>
      <WmsNav />
      <PageHeader title={title} subtitle="Creating or approving a PO NEVER increases available stock — stock increases only on accepted GRN receipt" actions={<button type="button" className="btn-gold" onClick={() => navigate('/inventory/purchases/orders/create')}><Plus size={14} /> Create Purchase Order</button>} />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>PO #</th><th>Supplier</th><th>Warehouse</th><th>Order Date</th><th>Expected</th><th>Lines</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {orders.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.po_no}</strong></td><td>{p.supplier_name}</td><td>{p.warehouse_name}</td><td>{p.order_date}</td><td>{p.expected_delivery || '—'}</td>
                <td>{p.items?.length || 0}</td><td><strong>{formatLKR(p.grand_total)}</strong></td><td><StatusBadge status={p.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  {p.status === 'Pending Approval' && <>
                    <button type="button" className="btn-gold btn-sm" onClick={() => setStatus(p.id, 'Approved')}><Check size={12} /> Approve</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setStatus(p.id, 'Rejected')}><X size={12} /></button>
                  </>}
                  {['Approved', 'Sent to Supplier', 'Partially Received'].includes(p.status) && (
                    <button type="button" className="btn-dark btn-sm" onClick={() => navigate('/inventory/grn')}><PackageCheck size={12} /> Receive GRN</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CreatePurchaseOrderScreen() {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [form, setForm] = useState({ supplierName: 'Lanka Fabrics Ltd', warehouseId: 'wh_1', expectedDelivery: '2027-01-15', paymentTerms: 'Net 30', notes: '' });
  const [lines, setLines] = useState([{ materialId: '', orderedQty: 50, unitPrice: 2000 }]);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/materials').then((d) => { const list = d.materials || d || []; setMaterials(list); if (list[0]) setLines([{ materialId: list[0].id, orderedQty: 50, unitPrice: Number(list[0].unit_cost || 2000) }]); }).catch(() => {});
    api.get('/api/wms/warehouses').then((d) => setWarehouses(d.warehouses || [])).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault(); setErr('');
    try {
      const items = lines.map((l) => {
        const m = materials.find((x) => x.id === l.materialId);
        return { materialId: m?.id, materialCode: m?.material_code, materialName: m?.name || 'Material', unit: m?.unit || 'meters', orderedQty: Number(l.orderedQty), unitPrice: Number(l.unitPrice) };
      });
      await api.post('/api/wms/purchases/orders', { ...form, items });
      navigate('/inventory/purchases/orders');
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <WmsNav />
      <PageHeader title="Create Purchase Order" subtitle="Submit PO for approval (stock will NOT increase until accepted GRN is posted)" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <form className="hot-card" style={{ maxWidth: 820 }} onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <div className="hot-field"><label>Supplier *</label><input required value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
          <div className="hot-field"><label>Destination Warehouse</label><select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}</select></div>
          <div className="hot-field"><label>Expected Delivery</label><input type="date" value={form.expectedDelivery} onChange={(e) => setForm({ ...form, expectedDelivery: e.target.value })} /></div>
        </div>
        <h4 style={{ margin: '1rem 0 0.5rem' }}>Material Lines</h4>
        {lines.map((l, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '0.5rem', marginBottom: '0.45rem' }}>
            <select value={l.materialId} onChange={(e) => { const m = materials.find((x) => x.id === e.target.value); setLines((p) => p.map((r, idx) => (idx === i ? { ...r, materialId: e.target.value, unitPrice: Number(m?.unit_cost || r.unitPrice) } : r))); }}>{materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}</select>
            <input type="number" min={1} value={l.orderedQty} onChange={(e) => setLines((p) => p.map((r, idx) => (idx === i ? { ...r, orderedQty: Number(e.target.value) } : r)))} placeholder="Qty" />
            <input type="number" min={0} value={l.unitPrice} onChange={(e) => setLines((p) => p.map((r, idx) => (idx === i ? { ...r, unitPrice: Number(e.target.value) } : r)))} placeholder="Unit Price" />
            {lines.length > 1 && <button type="button" className="btn-outline btn-sm" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))}>×</button>}
          </div>
        ))}
        <button type="button" className="btn-outline btn-sm" onClick={() => setLines((p) => [...p, { materialId: materials[0]?.id || '', orderedQty: 20, unitPrice: 1000 }])}>+ Add Line</button>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: '1rem' }}>
          <button type="submit" className="btn-gold">Submit PO for Approval</button>
        </div>
      </form>
    </div>
  );
}

export function RequisitionsScreen() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ materialName: '', quantity: 25, unit: 'meters', reason: '' });
  const load = () => api.get('/api/wms/purchases/requisitions').then((d) => setRows(d.requisitions || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/wms/purchases/requisitions', form); setForm({ materialName: '', quantity: 25, unit: 'meters', reason: '' }); load(); }
  return (
    <div>
      <WmsNav />
      <PageHeader title="Purchase Requisitions" subtitle="Internal tailoring floor material requests prior to RFQ/PO" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>PR #</th><th>Material</th><th>Qty</th><th>Needed By</th><th>Status</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><strong>{r.req_no}</strong></td><td>{r.material_name}</td><td>{r.quantity} {r.unit}</td><td>{r.needed_by || '—'}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>New Requisition</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Material Name *</label><input required value={form.materialName} onChange={(e) => setForm({ ...form, materialName: e.target.value })} /></div>
            <div className="hot-field"><label>Quantity</label><input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Unit</label><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Reason</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Submit Request</button>
        </form>
      </div>
    </div>
  );
}

export function QuotationsScreen() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ supplierName: '', materialName: '', unitPrice: 2400, leadTimeDays: 7 });
  const load = () => api.get('/api/wms/purchases/quotations').then((d) => setRows(d.quotations || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/wms/purchases/quotations', form); setForm({ ...form, supplierName: '', materialName: '' }); load(); }
  return (
    <div>
      <WmsNav />
      <PageHeader title="Supplier Quotations (RFQ Comparison)" subtitle="Sorted lowest-price-first per material to optimise procurement cost" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>RFQ #</th><th>Material</th><th>Supplier</th><th>Unit Price</th><th>Lead Time</th><th>Status</th></tr></thead><tbody>{rows.map((q) => <tr key={q.id}><td><strong>{q.quote_no}</strong></td><td>{q.material_name}</td><td>{q.supplier_name}</td><td><strong>{formatLKR(q.unit_price)}</strong></td><td>{q.lead_time_days}d</td><td><StatusBadge status={q.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Record Supplier Quote</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Supplier *</label><input required value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
            <div className="hot-field"><label>Material *</label><input required value={form.materialName} onChange={(e) => setForm({ ...form, materialName: e.target.value })} /></div>
            <div className="hot-field"><label>Unit Price (LKR)</label><input type="number" value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Lead Time (days)</label><input type="number" value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Add Quote</button>
        </form>
      </div>
    </div>
  );
}

export function GrnScreen() {
  const [grns, setGrns] = useState([]);
  const [pos, setPos] = useState([]);
  const [selectedPoId, setSelectedPoId] = useState('');
  const [lines, setLines] = useState([]);
  const [deliveryNoteRef, setDeliveryNoteRef] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    api.get('/api/wms/grn').then((d) => setGrns(d.grns || [])).catch(() => {});
    api.get('/api/wms/purchases/orders').then((d) => {
      const eligible = (d.orders || []).filter((p) => ['Approved', 'Sent to Supplier', 'Partially Received'].includes(p.status));
      setPos(eligible);
    }).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  function selectPo(poId) {
    setSelectedPoId(poId);
    const po = pos.find((p) => p.id === poId);
    setLines((po?.items || []).map((it) => ({
      poItemId: it.id, materialId: it.material_id, materialName: it.material_name,
      orderedQty: it.ordered_qty, receivedQty: Math.max(0, it.ordered_qty - it.received_qty),
      acceptedQty: Math.max(0, it.ordered_qty - it.received_qty), rejectedQty: 0, quarantinedQty: 0,
      unitCost: it.unit_price,
    })));
  }

  async function postGrn(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/api/wms/grn', { poId: selectedPoId, deliveryNoteRef, items: lines });
      setMsg(`Posted ${r.grnNo}! Accepted quantities added to warehouse stock. PO is now "${r.poStatus}".`);
      setSelectedPoId(''); setLines([]); setDeliveryNoteRef(''); load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <WmsNav />
      <PageHeader title="Goods Received Notes (GRN) & QC" subtitle="Inspect incoming PO deliveries — ONLY accepted quantities enter available stock" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ marginBottom: '1rem' }} onSubmit={postGrn}>
        <h3 style={{ marginTop: 0 }}>Post New GRN Against Approved PO</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: '0.7rem' }}>
          <div className="hot-field"><label>Approved Purchase Order</label><select required value={selectedPoId} onChange={(e) => selectPo(e.target.value)}><option value="">Select PO...</option>{pos.map((p) => <option key={p.id} value={p.id}>{p.po_no} — {p.supplier_name} ({p.status})</option>)}</select></div>
          <div className="hot-field"><label>Supplier Delivery Note #</label><input value={deliveryNoteRef} onChange={(e) => setDeliveryNoteRef(e.target.value)} placeholder="DN-8821" /></div>
        </div>
        {lines.length > 0 && (
          <table className="hot-table" style={{ marginBottom: '0.8rem' }}>
            <thead><tr><th>Material</th><th>Ordered</th><th>Accepted</th><th>Rejected</th><th>Quarantined</th></tr></thead>
            <tbody>{lines.map((l, i) => <tr key={i}><td>{l.materialName}</td><td>{l.orderedQty}</td><td><input type="number" min={0} style={{ width: 80 }} value={l.acceptedQty} onChange={(e) => setLines((p) => p.map((r, idx) => (idx === i ? { ...r, acceptedQty: Number(e.target.value) } : r)))} /></td><td><input type="number" min={0} style={{ width: 80 }} value={l.rejectedQty} onChange={(e) => setLines((p) => p.map((r, idx) => (idx === i ? { ...r, rejectedQty: Number(e.target.value) } : r)))} /></td><td><input type="number" min={0} style={{ width: 80 }} value={l.quarantinedQty} onChange={(e) => setLines((p) => p.map((r, idx) => (idx === i ? { ...r, quarantinedQty: Number(e.target.value) } : r)))} /></td></tr>)}</tbody>
          </table>
        )}
        <button type="submit" className="btn-gold" disabled={!selectedPoId}>Post GRN & Update Stock</button>
      </form>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>GRN Receiving History</h3>
        <table className="hot-table">
          <thead><tr><th>GRN #</th><th>PO #</th><th>Supplier</th><th>Date</th><th>QC Status</th><th>Lines</th></tr></thead>
          <tbody>{grns.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No GRNs posted yet.</td></tr> : grns.map((g) => <tr key={g.id}><td><strong>{g.grn_no}</strong></td><td>{g.po_no}</td><td>{g.supplier_name}</td><td>{g.received_date}</td><td><StatusBadge status={g.qc_status === 'Passed' ? 'Active' : 'Pending'} /> {g.qc_status}</td><td>{g.items?.length || 0}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function SupplierReturnsScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/api/wms/supplier-returns').then((d) => setRows(d.returns || [])).catch(() => {}); }, []);
  return (
    <div>
      <WmsNav />
      <PageHeader title="Supplier Returns (Rejected Materials)" subtitle="Auto-logged whenever GRN inspection rejects delivered quantities" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Return #</th><th>GRN #</th><th>Supplier</th><th>Material</th><th>Qty</th><th>Reason</th><th>Status</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No rejected material returns.</td></tr> : rows.map((r) => <tr key={r.id}><td><strong>{r.return_no}</strong></td><td>{r.grn_no}</td><td>{r.supplier_name}</td><td>{r.material_name}</td><td>{r.qty}</td><td>{r.reason}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}
