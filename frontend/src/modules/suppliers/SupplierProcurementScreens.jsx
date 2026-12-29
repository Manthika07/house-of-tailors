import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SupplierNav from './SupplierNav';

// ---------------- PURCHASE ORDERS ----------------
export function SupplierPOsScreen() {
  const { navigate } = useRouter();
  const [pos, setPos] = useState([]);
  useEffect(() => { api.get('/api/suppliers-mgmt/purchase-orders').then((d) => setPos(d.purchaseOrders || [])).catch(() => {}); }, []);

  return (
    <div>
      <SupplierNav />
      <PageHeader
        title="Supplier Purchase Orders"
        subtitle="Connected directly to Purchase Management — POs alone NEVER increase inventory until Goods Receipt confirmation"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/materials/purchases/new')}><Plus size={14} /> Create Purchase Order</button>}
      />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>PO #</th><th>Supplier</th><th>Order Date</th><th>Expected</th><th>Terms</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {pos.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.po_number}</strong></td>
                <td>{p.supplier_name}</td>
                <td>{p.order_date}</td>
                <td>{p.expected_date || '—'}</td>
                <td>{p.payment_terms}</td>
                <td style={{ fontWeight: 700 }}>{formatLKR(p.total_amount)}</td>
                <td><StatusBadge status={p.status} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate('/suppliers/goods-received')}>Receive Goods</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- GOODS RECEIVED (GRN) ----------------
export function GoodsReceivedScreen() {
  const [grns, setGrns] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [pos, setPos] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: '', purchaseOrderId: '', deliveryNoteNo: '', materialId: '', materialName: '', deliveredQty: 10, acceptedQty: 10, unitCost: 0, batchNo: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([
      api.get('/api/suppliers-mgmt/goods-received'),
      api.get('/api/suppliers-mgmt/suppliers'),
      api.get('/api/materials'),
      api.get('/api/suppliers-mgmt/purchase-orders'),
    ]).then(([g, s, m, p]) => {
      setGrns(g.grns || []);
      setSuppliers(s.suppliers || []);
      setMaterials(m.materials || []);
      setPos(p.purchaseOrders || []);
      if (!form.supplierId && s.suppliers?.[0]?.id) setForm((f) => ({ ...f, supplierId: s.suppliers[0].id }));
    }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  async function saveDraft(e) {
    e.preventDefault();
    setErr('');
    try {
      const mat = materials.find((m) => m.id === form.materialId);
      await api.post('/api/suppliers-mgmt/goods-received', {
        supplierId: form.supplierId,
        purchaseOrderId: form.purchaseOrderId || null,
        deliveryNoteNo: form.deliveryNoteNo,
        items: [{
          materialId: form.materialId || null,
          materialName: mat?.name || form.materialName || 'Material',
          unit: mat?.unit || 'meters',
          orderedQty: Number(form.deliveredQty),
          deliveredQty: Number(form.deliveredQty),
          acceptedQty: Number(form.acceptedQty),
          unitCost: Number(form.unitCost || mat?.unit_cost || 0),
          batchNo: form.batchNo,
        }],
      });
      setModalOpen(false);
      setMsg('Draft GRN saved. Stock is NOT increased until you confirm inspection.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function confirmGrn(id) {
    setErr('');
    try {
      await api.post(`/api/suppliers-mgmt/goods-received/${id}/confirm`, {});
      setMsg('GRN confirmed! Only accepted quantities were added to Materials & Stock.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Goods Received Notes (GRN)" subtitle="Only ACCEPTED & CONFIRMED quantities increase Materials & Stock inventory" actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Record GRN</button>} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>GRN #</th><th>PO #</th><th>Supplier</th><th>Received Date</th><th>Accepted</th><th>Rejected</th><th>Inspection</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {grns.map((g) => (
              <tr key={g.id}>
                <td><strong>{g.grn_no}</strong></td>
                <td>{g.po_number || '—'}</td>
                <td>{g.supplier_name}</td>
                <td>{g.received_date}</td>
                <td style={{ color: '#1F7A2B', fontWeight: 700 }}>{g.total_accepted}</td>
                <td style={{ color: g.total_rejected > 0 ? '#B42318' : '#6B6A65', fontWeight: 700 }}>{g.total_rejected}</td>
                <td>{g.inspection_status}</td>
                <td><StatusBadge status={g.status === 'Confirmed' ? 'Completed' : 'Pending'} /> {g.status}</td>
                <td>{g.status === 'Draft' ? <button type="button" className="btn-gold btn-sm" onClick={() => confirmGrn(g.id)}><Check size={12} /> Confirm & Add Stock</button> : 'Locked'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 500 }} onSubmit={saveDraft}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Goods Receipt (Draft)</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Supplier *</label><select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="hot-field"><label>PO Reference</label><select value={form.purchaseOrderId} onChange={(e) => setForm({ ...form, purchaseOrderId: e.target.value })}><option value="">None</option>{pos.map((p) => <option key={p.id} value={p.id}>{p.po_number}</option>)}</select></div>
              <div className="hot-field"><label>Delivery Note #</label><input value={form.deliveryNoteNo} onChange={(e) => setForm({ ...form, deliveryNoteNo: e.target.value })} /></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Master Material *</label><select required value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}><option value="">Select material...</option>{materials.map((m) => <option key={m.id} value={m.id}>{m.material_code} — {m.name} ({m.quantity} {m.unit})</option>)}</select></div>
              <div className="hot-field"><label>Delivered Qty *</label><input type="number" required min={1} value={form.deliveredQty} onChange={(e) => setForm({ ...form, deliveredQty: e.target.value, acceptedQty: e.target.value })} /></div>
              <div className="hot-field"><label>Accepted Qty *</label><input type="number" required min={0} max={form.deliveredQty} value={form.acceptedQty} onChange={(e) => setForm({ ...form, acceptedQty: e.target.value })} /></div>
              <div className="hot-field"><label>Batch / Lot #</label><input value={form.batchNo} onChange={(e) => setForm({ ...form, batchNo: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save Draft GRN</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- SUPPLIER INVOICES ----------------
export function SupplierInvoicesScreen() {
  const { navigate } = useRouter();
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: '', supplierInvoiceNo: '', invoiceDate: new Date().toISOString().slice(0, 10), dueDate: '', totalAmount: '', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/suppliers-mgmt/invoices'), api.get('/api/suppliers-mgmt/suppliers')])
      .then(([i, s]) => {
        setInvoices(i.invoices || []);
        setSuppliers(s.suppliers || []);
        if (!form.supplierId && s.suppliers?.[0]?.id) setForm((f) => ({ ...f, supplierId: s.suppliers[0].id }));
      }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/suppliers-mgmt/invoices', { ...form, totalAmount: Number(form.totalAmount) });
      setModalOpen(false);
      setMsg('Supplier invoice registered for approval.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function approve(id) {
    await api.post(`/api/suppliers-mgmt/invoices/${id}/approve`, {});
    setMsg('Invoice approved & supplier payable balance updated.');
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Supplier Invoices" subtitle="Duplicate invoice numbers per supplier are automatically blocked (HTTP 409)" actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Register Invoice</button>} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Internal #</th><th>Supplier Inv #</th><th>Supplier</th><th>PO / GRN</th><th>Date</th><th>Due Date</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/suppliers/invoices/${i.id}`)}>{i.internal_inv_no}</button></td>
                <td><strong>{i.supplier_invoice_no}</strong></td>
                <td>{i.supplier_name}</td>
                <td>{i.po_number || '—'}{i.grn_no ? ` / ${i.grn_no}` : ''}</td>
                <td>{i.invoice_date}</td>
                <td>{i.due_date || '—'}</td>
                <td style={{ fontWeight: 700 }}>{formatLKR(i.total_amount)}</td>
                <td><StatusBadge status={i.status === 'Approved' ? 'Completed' : 'Pending'} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  {i.status !== 'Approved' && <button type="button" className="btn-gold btn-sm" onClick={() => approve(i.id)}>Approve</button>}
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/suppliers/invoices/${i.id}`)}>View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 460 }} onSubmit={submit}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Register Supplier Invoice</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Supplier *</label><select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="hot-field"><label>Supplier Invoice # *</label><input required value={form.supplierInvoiceNo} onChange={(e) => setForm({ ...form, supplierInvoiceNo: e.target.value })} placeholder="LL-INV-9082" /></div>
              <div className="hot-field"><label>Total Amount (LKR) *</label><input type="number" required min={1} value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} /></div>
              <div className="hot-field"><label>Invoice Date</label><input type="date" value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} /></div>
              <div className="hot-field"><label>Due Date</label><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Register</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function SupplierInvoiceDetailScreen({ invoiceId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/api/suppliers-mgmt/invoices/${invoiceId}`).then(setData).catch(() => {}); }, [invoiceId]);
  if (!data) return <div className="hot-card">Loading invoice...</div>;
  const { invoice: i, payments } = data;
  return (
    <div>
      <SupplierNav />
      <PageHeader title={`${i.internal_inv_no} (${i.supplier_invoice_no})`} subtitle={i.supplier_name} actions={<><button type="button" className="btn-outline" onClick={() => navigate('/suppliers/invoices')}>Back</button><button type="button" className="btn-gold" onClick={() => navigate('/suppliers/payments')}>Pay via Central Ledger</button></>} />
      <div className="hot-card" style={{ maxWidth: 680, lineHeight: 1.9, fontSize: '0.9rem' }}>
        <div><strong>Status:</strong> <StatusBadge status={i.status} /> • <strong>Payment:</strong> <StatusBadge status={i.payment_status} /></div>
        <div><strong>Total Amount:</strong> {formatLKR(i.total_amount)}</div>
        <div><strong>Invoice Date:</strong> {i.invoice_date} • <strong>Due Date:</strong> {i.due_date || '—'}</div>
        <div><strong>PO / GRN:</strong> {i.po_number || '—'} / {i.grn_no || '—'}</div>
        <div><strong>Approved By:</strong> {i.approved_by || 'Pending'}</div>
        <div><strong>Notes:</strong> {i.notes || '—'}</div>
        {payments.length > 0 && <div style={{ marginTop: '0.8rem', borderTop: '1px solid #ECEAE3', paddingTop: '0.6rem' }}><strong>Linked Payments:</strong> {payments.map((p) => <div key={p.id}>{p.receipt_no} — {formatLKR(p.amount)} ({p.method})</div>)}</div>}
      </div>
    </div>
  );
}
