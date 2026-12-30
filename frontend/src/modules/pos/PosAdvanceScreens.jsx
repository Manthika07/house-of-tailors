import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Layers, Plus, RefreshCw, Wallet } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

const ADV_TABS = [
  { label: 'Dashboard', path: '/pos/advance-payments/dashboard' },
  { label: 'All Advances', path: '/pos/advance-payments' },
  { label: 'Receive Advance', path: '/pos/advance-payments/create' },
  { label: 'Customer Advances', path: '/pos/advance-payments/customers' },
  { label: 'Order Advances', path: '/pos/advance-payments/orders' },
  { label: 'Unallocated', path: '/pos/advance-payments/unallocated' },
  { label: 'Allocations', path: '/pos/advance-payments/allocations' },
  { label: 'Refunds', path: '/pos/advance-payments/refunds' },
  { label: 'History', path: '/pos/advance-payments/history' },
  { label: 'Reports', path: '/pos/advance-payments/reports' },
];

export function AdvanceSubNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <PosNav />
      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {ADV_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#171717' : 'transparent', color: path === t.path ? '#C49A3A' : '#4E4B43', padding: '0.28rem 0.6rem', borderRadius: 7, fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AdvanceDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/pos-payments/advances/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Advance Payments Dashboard...</div>;
  const k = data.kpis;
  return (
    <div>
      <AdvanceSubNav />
      <PageHeader title="Advance Payment Dashboard" subtitle="Customer deposits & booking advances linked to the central payments ledger" actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/advance-payments/create')}><Plus size={14} /> Receive Advance</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Wallet size={13} /> Total Received</div><div className="om-kpi-val" style={{ fontSize: '1.15rem' }}>{formatLKR(k.totalReceived)}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label"><CheckCircle2 size={13} /> Allocated</div><div className="om-kpi-val" style={{ fontSize: '1.15rem' }}>{formatLKR(k.totalAllocated)}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label"><Layers size={13} /> Unallocated Avail.</div><div className="om-kpi-val" style={{ fontSize: '1.15rem' }}>{formatLKR(k.totalAvailable)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><RefreshCw size={13} /> Refunded</div><div className="om-kpi-val" style={{ fontSize: '1.15rem' }}>{formatLKR(k.totalRefunded)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Banknote size={13} /> Active Advances</div><div className="om-kpi-val">{k.unallocatedCount}</div></div>
      </div>
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Advance #</th><th>Customer</th><th>Order #</th><th>Original</th><th>Allocated</th><th>Available</th><th>Status</th></tr></thead>
          <tbody>
            {data.advances.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No advances recorded yet.</td></tr> : data.advances.slice(0, 10).map((a) => (
              <tr key={a.id}><td><strong>{a.advance_no}</strong></td><td>{a.full_name}</td><td>{a.order_no || 'Account'}</td><td>{formatLKR(a.original_amount)}</td><td>{formatLKR(a.allocated_amount)}</td><td><strong>{formatLKR(a.available_amount)}</strong></td><td><StatusBadge status={a.status} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdvanceListScreen({ scope = '', title = 'All Advance Payments', subtitle = 'Every customer deposit tracked in the central ledger' }) {
  const { navigate } = useRouter();
  const [advances, setAdvances] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(null); // { type: 'alloc'|'refund', adv }
  const [amount, setAmount] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [reason, setReason] = useState('');

  const load = () => {
    api.get(`/api/pos-payments/advances${scope ? `?scope=${scope}` : ''}`).then((d) => setAdvances(d.advances || [])).catch(() => {});
    api.get('/api/pos/invoices').then((d) => setInvoices(d.invoices || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [scope]);

  async function submitModal(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      if (modal.type === 'alloc') {
        await api.post(`/api/pos-payments/advances/${modal.adv.id}/allocate`, { invoiceId, amount: Number(amount) });
        setMsg(`Allocated ${formatLKR(amount)} from ${modal.adv.advance_no}.`);
      } else {
        await api.post(`/api/pos-payments/advances/${modal.adv.id}/refund`, { amount: Number(amount), reason });
        setMsg(`Refunded ${formatLKR(amount)} from ${modal.adv.advance_no}.`);
      }
      setModal(null); setAmount(''); setReason(''); load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <AdvanceSubNav />
      <PageHeader title={title} subtitle={subtitle} actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/advance-payments/create')}><Plus size={14} /> Receive Advance</button>} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Advance #</th><th>Receipt #</th><th>Customer</th><th>Order</th><th>Category</th><th>Method</th><th>Original</th><th>Allocated</th><th>Refunded</th><th>Available</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {advances.length === 0 ? <tr><td colSpan={12} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.2rem' }}>No advances found.</td></tr> : advances.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.advance_no}</strong></td><td>{a.receipt_no || '—'}</td><td>{a.full_name}</td><td>{a.order_no || 'Account'}</td>
                <td>{a.advance_category || 'Booking'}</td><td>{a.method}</td>
                <td>{formatLKR(a.original_amount)}</td><td>{formatLKR(a.allocated_amount)}</td><td>{formatLKR(a.refunded_amount)}</td>
                <td><strong style={{ color: '#9B7520' }}>{formatLKR(a.available_amount)}</strong></td>
                <td><StatusBadge status={a.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  {Number(a.available_amount) > 0 && <>
                    <button type="button" className="btn-gold btn-sm" onClick={() => { setModal({ type: 'alloc', adv: a }); setAmount(String(a.available_amount)); }}>Allocate</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => { setModal({ type: 'refund', adv: a }); setAmount(String(a.available_amount)); }}>Refund</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 440 }} onSubmit={submitModal}>
            <h3 style={{ marginTop: 0 }}>{modal.type === 'alloc' ? 'Allocate Advance to Invoice' : 'Refund Advance Balance'}</h3>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', marginBottom: '0.8rem' }}>{modal.adv.advance_no} — Available: <strong>{formatLKR(modal.adv.available_amount)}</strong></div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              {modal.type === 'alloc' && (
                <div className="hot-field"><label>Target Invoice *</label><select required value={invoiceId} onChange={(e) => setInvoiceId(e.target.value)}><option value="">Select invoice...</option>{invoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_no} — {i.customer_name} ({formatLKR(i.grand_total)})</option>)}</select></div>
              )}
              <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} max={modal.adv.available_amount} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
              {modal.type === 'refund' && (
                <div className="hot-field"><label>Refund Reason *</label><input required value={reason} onChange={(e) => setReason(e.target.value)} /></div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn-gold">Confirm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function ReceiveAdvanceScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ customerId: '', orderId: '', category: 'Order Booking Advance', method: 'Cash', amount: '', referenceNo: '', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/api/customers').then((d) => setCustomers(d.customers || d || [])).catch(() => {});
    api.get('/api/orders').then((d) => setOrders(d.orders || d || [])).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/api/pos-payments/advances', { ...form, amount: Number(form.amount) });
      setMsg(`Recorded ${r.advance.advance_no} (Receipt ${r.receiptNo}) in central payments ledger.`);
      setTimeout(() => navigate('/pos/advance-payments'), 800);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <AdvanceSubNav />
      <PageHeader title="Receive Advance Payment" subtitle="Creates a linked entry in the central payments ledger and customer advance balance" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Customer *</label><select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}><option value="">Select customer...</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}</select></div>
          <div className="hot-field"><label>Linked Order (optional)</label><select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}><option value="">Customer Account Advance</option>{orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} — {o.garment_type}</option>)}</select></div>
          <div className="hot-field"><label>Advance Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Order Booking Advance</option><option>Bespoke Garment Advance</option><option>Production Advance</option><option>Additional Advance</option><option>Delivery Advance</option><option>Customer Account Advance</option></select></div>
          <div className="hot-field"><label>Payment Method</label><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>Cash</option><option>Debit Card</option><option>Credit Card</option><option>Bank Transfer</option><option>Online Payment</option><option>Digital Wallet</option></select></div>
          <div className="hot-field"><label>Advance Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="hot-field"><label>Reference # (Bank/Card)</label><input value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Record Advance & Issue Receipt</button>
      </form>
    </div>
  );
}
