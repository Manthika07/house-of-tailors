import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ShoppingCart, SlidersHorizontal } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import MaterialNav from './MaterialNav';

export function StockInScreen() {
  const { navigate } = useRouter();
  const [materials, setMaterials] = useState([]);
  const [pos, setPos] = useState([]);
  const [form, setForm] = useState({ materialId: '', quantity: 10, supplierName: '', poId: '', poNumber: '', reason: '' });
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setForm((f) => ({ ...f, materialId: d.materials[0].id, supplierName: d.materials[0].supplier_name || '' }));
    });
    api.get('/api/materials/purchases').then((d) => setPos((d.purchases || []).filter((p) => p.status !== 'Fully Received' && p.status !== 'Cancelled')));
  }, []);

  async function submit(e) {
    e.preventDefault();
    const res = await api.post(`/api/materials/${form.materialId}/move`, { ...form, movementType: 'IN', issueType: 'Supplier Receipt' });
    setFeedback(`GRN recorded (${res.referenceNo}). Inventory updated!`);
  }

  return (
    <div>
      <PageHeader title="Stock In – Material Receiving (GRN)" subtitle="Receive materials from suppliers or Purchase Orders; stock updates only upon confirmation" />
      <MaterialNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Material *</label>
            <select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} · {m.name} ({m.quantity} {m.unit})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Received Quantity *</label><input type="number" step="0.1" min="0.1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="hot-field"><label>Supplier</label><input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
          <div className="hot-field">
            <label>Linked Purchase Order (Optional)</label>
            <select value={form.poId} onChange={(e) => {
              const po = pos.find((x) => x.id === e.target.value);
              setForm({ ...form, poId: e.target.value, poNumber: po?.po_number || '', supplierName: po?.supplier_name || form.supplierName });
            }}>
              <option value="">-- Direct Receipt --</option>
              {pos.map((p) => <option key={p.id} value={p.id}>{p.po_number} · {p.supplier_name}</option>)}
            </select>
          </div>
          <div className="hot-field full"><label>Remarks / Invoice Reference</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Invoice #, batch number..." /></div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <button type="submit" className="btn-gold"><ArrowDownLeft size={15} /> Confirm Stock In (GRN)</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/materials/history')}>View History</button>
        </div>
      </form>
    </div>
  );
}

export function StockOutScreen() {
  const [materials, setMaterials] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ materialId: '', quantity: 2, issueType: 'Production Material Issue', orderId: '', tailorName: 'Kamal Perera', reason: '' });
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setForm((f) => ({ ...f, materialId: d.materials[0].id }));
    });
    api.get('/api/orders').then((d) => setOrders(d.orders || []));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await api.post(`/api/materials/${form.materialId}/move`, { ...form, movementType: 'OUT' });
      setFeedback(`Issued successfully (${res.referenceNo}). Available stock updated.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title="Stock Out – Material Issue" subtitle="Issue fabrics and accessories to orders/production (prevents unauthorized negative stock)" />
      <MaterialNav />
      {error && <div className="hot-alert-error">{error}</div>}
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Material *</label>
            <select value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} · {m.name} (Phys: {m.quantity} {m.unit})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Issued Quantity *</label><input type="number" step="0.1" min="0.1" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="hot-field">
            <label>Issue Type</label>
            <select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })}>
              <option>Production Material Issue</option><option>Tailor Material Issue</option><option>Internal Use</option><option>Damaged Material</option><option>Sample / Testing</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Related Order</label>
            <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              <option value="">-- General / No Order --</option>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Assigned Tailor</label><input value={form.tailorName} onChange={(e) => setForm({ ...form, tailorName: e.target.value })} /></div>
          <div className="hot-field"><label>Reason / Notes</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 14 }}><ArrowUpRight size={15} /> Issue Material Voucher</button>
      </form>
    </div>
  );
}

export function StockAdjustmentScreen() {
  const [materials, setMaterials] = useState([]);
  const [form, setForm] = useState({ materialId: '', quantity: 0, issueType: 'Physical Count Correction', reason: '' });
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    api.get('/api/materials').then((d) => {
      setMaterials(d.materials || []);
      if (d.materials?.[0]) setForm((f) => ({ ...f, materialId: d.materials[0].id, quantity: d.materials[0].quantity }));
    });
  }, []);

  async function submit(e) {
    e.preventDefault();
    const res = await api.post(`/api/materials/${form.materialId}/move`, { ...form, movementType: 'ADJUST' });
    setFeedback(`Stock adjustment recorded (${res.referenceNo}).`);
  }

  return (
    <div>
      <PageHeader title="Stock Adjustments" subtitle="Authorized physical count, damage, loss, or unit corrections" />
      <MaterialNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Material</label>
            <select value={form.materialId} onChange={(e) => {
              const m = materials.find((x) => x.id === e.target.value);
              setForm({ ...form, materialId: e.target.value, quantity: m?.quantity || 0 });
            }}>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} · {m.name} (System: {m.quantity} {m.unit})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Physically Counted Quantity</label><input type="number" step="0.1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="hot-field">
            <label>Adjustment Type</label>
            <select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })}>
              <option>Physical Count Correction</option><option>Damaged Stock</option><option>Lost Stock</option><option>Expired / Unusable Stock</option><option>Unit Conversion Correction</option>
            </select>
          </div>
          <div className="hot-field"><label>Reason *</label><input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 14 }}><SlidersHorizontal size={15} /> Submit Adjustment</button>
      </form>
    </div>
  );
}

export function StockHistoryScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/materials/history').then((d) => setRows(d.movements || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Stock Movement History" subtitle="Immutable chronological inventory ledger" />
      <MaterialNav />
      <DataTable
        rows={rows}
        exportName="stock-movement-ledger.csv"
        columns={[
          { header: 'Ref', accessor: 'reference_no', render: (r) => <strong>{r.reference_no || r.id}</strong> },
          { header: 'Material', accessor: 'material_name' },
          { header: 'Type', accessor: 'movement_type', render: (r) => <StatusBadge status={r.movement_type} /> },
          { header: 'Qty', accessor: 'quantity', render: (r) => `${r.quantity} ${r.unit || ''}` },
          { header: 'Prev → New', render: (r) => `${r.previous_qty ?? '-'} → ${r.new_qty ?? '-'}` },
          { header: 'Issue/Reason', render: (r) => r.reason || r.issue_type },
          { header: 'By', accessor: 'recorded_by' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}

export function LowStockScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setRows((d.materials || []).filter((m) => m.stock_status !== 'In Stock')));
  }, []);
  return (
    <div>
      <PageHeader title="Low Stock & Reorder Management" subtitle="Materials below minimum reorder threshold with suggested reorder quantities" actions={<button type="button" className="btn-gold" onClick={() => navigate('/materials/purchases/new')}><ShoppingCart size={15} /> Create Purchase Order</button>} />
      <MaterialNav />
      <DataTable
        rows={rows}
        exportName="low-stock-reorder.csv"
        emptyText="All materials are adequately stocked."
        columns={[
          { header: 'Code', accessor: 'material_code', render: (r) => <strong>{r.material_code}</strong> },
          { header: 'Material', accessor: 'name' },
          { header: 'Category', accessor: 'category' },
          { header: 'Physical', accessor: 'quantity' },
          { header: 'Reserved', accessor: 'reserved_qty' },
          { header: 'Available', accessor: 'available_qty', render: (r) => <strong style={{ color: '#991B1B' }}>{r.available_qty} {r.unit}</strong> },
          { header: 'Reorder Level', accessor: 'reorder_level' },
          { header: 'Suggested Qty', accessor: 'reorder_qty', render: (r) => `${r.reorder_qty} ${r.unit}` },
          { header: 'Supplier', accessor: 'supplier_name' },
          { header: 'Est. Cost', render: (r) => formatLKR(Number(r.reorder_qty || 0) * Number(r.unit_cost || 0)) },
        ]}
      />
    </div>
  );
}
