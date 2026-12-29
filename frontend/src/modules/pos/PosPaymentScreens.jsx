import { useEffect, useState } from 'react';
import { Plus, Printer, X } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav, { POS_ADDRESS } from './PosNav';

export function PaymentsScreen() {
  const { navigate } = useRouter();
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ invoiceId: '', amount: '', method: 'Cash', paymentType: 'Partial', transactionRef: '', cardLast4: '', bankName: '', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/pos/payments'), api.get('/api/pos/invoices')])
      .then(([p, i]) => {
        setPayments(p.payments || []);
        setInvoices((i.invoices || []).filter((inv) => inv.invoice_status !== 'Draft' && inv.invoice_status !== 'Cancelled'));
      })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  const filtered = payments.filter((p) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!`${p.receipt_no || ''} ${p.customer_name || ''} ${p.invoice_no || ''} ${p.transaction_ref || ''}`.toLowerCase().includes(q)) return false;
    }
    if (method && p.method !== method) return false;
    return true;
  });

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.post('/api/pos/payments', { ...form, amount: Number(form.amount) });
      setModalOpen(false);
      setForm({ invoiceId: '', amount: '', method: 'Cash', paymentType: 'Partial', transactionRef: '', cardLast4: '', bankName: '', notes: '' });
      setMsg(`Recorded ${res.payment.receipt_no} — ${formatLKR(res.payment.amount)}`);
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title="Payments Ledger"
        subtitle="Central payment register supporting advance, partial, and final settlements across invoices without duplicate entries"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-payments.csv', filtered)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={15} /> Record Payment</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <div className="hot-field" style={{ flex: '1 1 240px' }}><label>Search</label><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Receipt #, customer, invoice #, reference..." /></div>
        <div className="hot-field" style={{ width: 170 }}><label>Method</label><select value={method} onChange={(e) => setMethod(e.target.value)}><option value="">All</option><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Card</option><option>Bank Transfer</option><option>Digital Payment</option><option>Other</option></select></div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Receipt #</th><th>Customer</th><th>Invoice #</th><th>Type</th><th>Method</th><th>Ref #</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/payments/${p.id}`)}>
                <td><span className="om-link">{p.receipt_no}</span></td>
                <td>{p.customer_name || '—'}</td>
                <td>{p.invoice_no || '—'}</td>
                <td>{p.payment_type}</td>
                <td>{p.method}{p.card_last4 ? ` (••${p.card_last4})` : ''}</td>
                <td>{p.transaction_ref || '—'}</td>
                <td>{String(p.paid_at || '').slice(0, 16)}</td>
                <td style={{ fontWeight: 700, color: p.payment_type === 'Refund' ? '#B42318' : '#1F7A2B' }}>{p.payment_type === 'Refund' ? '− ' : ''}{formatLKR(p.amount)}</td>
                <td><StatusBadge status={p.status || 'Completed'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 480 }} onSubmit={submit}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Payment</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
                <label>Linked Invoice</label>
                <select value={form.invoiceId} onChange={(e) => setForm({ ...form, invoiceId: e.target.value })}>
                  <option value="">Select invoice (optional)</option>
                  {invoices.map((inv) => {
                    const bal = Math.max(0, Number(inv.grand_total || 0) - Number(inv.credit_total || 0) - Number(inv.paid_amount || 0));
                    return <option key={inv.id} value={inv.id}>{inv.invoice_no} — {inv.customer_name} (Bal: {formatLKR(bal)})</option>;
                  })}
                </select>
              </div>
              <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Payment Method</label><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Bank Transfer</option><option>Digital Payment</option><option>Other</option></select></div>
              <div className="hot-field"><label>Payment Type</label><select value={form.paymentType} onChange={(e) => setForm({ ...form, paymentType: e.target.value })}><option>Advance</option><option>Partial</option><option>Final</option></select></div>
              <div className="hot-field"><label>Unique Reference #</label><input value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} placeholder="Prevents duplicate entry" /></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function PaymentDetailScreen({ paymentId }) {
  const { navigate } = useRouter();
  const [payment, setPayment] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get(`/api/pos/payments/${paymentId}`).then((d) => setPayment(d.payment)).catch((e) => setErr(e.message));
  }, [paymentId]);

  if (err) return <div className="hot-alert-error">{err}</div>;
  if (!payment) return <div className="hot-card">Loading receipt...</div>;

  return (
    <div>
      <PosNav />
      <PageHeader
        title={`Receipt ${payment.receipt_no}`}
        subtitle={`${payment.payment_type} • ${payment.method} • ${String(payment.paid_at || '').slice(0, 16)}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/payments')}>Back</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={14} /> Print Receipt</button>
          </>
        }
      />
      <div className="pos-a4-receipt">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #171717', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <div>
            <BrandLogo variant="full" size={40} />
            <div style={{ fontSize: '0.78rem', marginTop: 6 }}>{POS_ADDRESS}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h2 style={{ margin: 0 }}>PAYMENT RECEIPT</h2>
            <strong>{payment.receipt_no}</strong>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.88rem', lineHeight: 1.8 }}>
          <div>
            <div><strong>Customer:</strong> {payment.customer_name || '—'}</div>
            <div><strong>Phone:</strong> {payment.customer_phone || '—'}</div>
            <div><strong>Invoice:</strong> {payment.invoice_no || '—'}</div>
            <div><strong>Order:</strong> {payment.order_no || '—'}</div>
          </div>
          <div>
            <div><strong>Method:</strong> {payment.method}{payment.card_last4 ? ` (••${payment.card_last4})` : ''}</div>
            <div><strong>Reference #:</strong> {payment.transaction_ref || '—'}</div>
            <div><strong>Recorded By:</strong> {payment.recorded_by || 'Sinethyaa K.'}</div>
            <div><strong>Status:</strong> <StatusBadge status={payment.status || 'Completed'} /></div>
          </div>
        </div>
        <div style={{ marginTop: '1.2rem', padding: '1rem', background: '#FAF8F2', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 700 }}>Amount {payment.payment_type === 'Refund' ? 'Refunded' : 'Received'}</span>
          <span style={{ fontSize: '1.35rem', fontWeight: 800, color: payment.payment_type === 'Refund' ? '#B42318' : '#1F7A2B' }}>{formatLKR(payment.amount)}</span>
        </div>
        {payment.notes && <p style={{ fontSize: '0.84rem', color: '#6B6A65', marginTop: '1rem' }}>Notes: {payment.notes}</p>}
      </div>
    </div>
  );
}
