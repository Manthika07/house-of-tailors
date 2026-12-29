import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav from './PaymentNav';

// ---------------- OUTSTANDING PAYMENTS & AGING ----------------
export function OutstandingPaymentsScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ outstanding: [], aging: {}, summary: {} });

  useEffect(() => {
    api.get('/api/payments-ledger/outstanding').then(setData).catch(() => {});
  }, []);

  const buckets = [
    { label: 'Current', value: data.aging.current },
    { label: '1–30 Days Overdue', value: data.aging.d1_30 },
    { label: '31–60 Days Overdue', value: data.aging.d31_60 },
    { label: '61–90 Days Overdue', value: data.aging.d61_90 },
    { label: '90+ Days Overdue', value: data.aging.d90_plus },
  ];

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Outstanding Payments & Aging Analysis"
        subtitle="Aging buckets calculated strictly from configured invoice / order due dates"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-outstanding-aging.csv', data.outstanding)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}>+ Receive Payment</button>
          </>
        }
      />

      <div className="hot-grid-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Outstanding</div><div style={{ fontWeight: 800, color: '#B42318', fontSize: '1.1rem' }}>{formatLKR(data.summary.totalOutstanding)}</div></div>
        {buckets.map((b) => (
          <div key={b.label} className="hot-card">
            <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{b.label}</div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{formatLKR(b.value || 0)}</div>
          </div>
        ))}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Invoice #</th><th>Customer</th><th>Order</th><th>Due Date</th><th>Invoice Total</th><th>Paid</th><th>Outstanding</th><th>Days Overdue</th><th>Bucket</th><th>Action</th></tr></thead>
          <tbody>
            {data.outstanding.length === 0 ? <tr><td colSpan={10} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1.5rem' }}>No outstanding balances!</td></tr> : data.outstanding.map((r) => (
              <tr key={r.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/pos/invoices/${r.id}`)}>{r.invoice_no}</button></td>
                <td><strong>{r.customer_name}</strong><div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.customer_phone}</div></td>
                <td>{r.order_no || '—'}</td>
                <td>{r.effective_due_date || 'Not set'}</td>
                <td>{formatLKR(r.grand_total)}</td>
                <td>{formatLKR(r.paid_amount)}</td>
                <td style={{ fontWeight: 700, color: '#B42318' }}>{formatLKR(r.balance)}</td>
                <td>{r.days_overdue}</td>
                <td><StatusBadge status={r.days_overdue > 0 ? 'Urgent' : 'Scheduled'} /> {r.aging_bucket}</td>
                <td><button type="button" className="btn-gold btn-sm" onClick={() => navigate('/payments/receive')}>Collect</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- SUPPLIER PAYMENTS ----------------
export function SupplierPaymentsScreen() {
  const [data, setData] = useState({ suppliers: [], purchaseOrders: [], history: [], summary: {} });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: '', purchaseOrderId: '', supplierInvoiceNo: '', grnNo: '', amount: '', method: 'Bank Transfer', transactionRef: '', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get('/api/payments-ledger/supplier-payments').then((d) => {
      setData(d);
      if (!form.supplierId && d.suppliers?.[0]?.id) setForm((f) => ({ ...f, supplierId: d.suppliers[0].id }));
    }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/payments-ledger/supplier-payments', { ...form, amount: Number(form.amount) });
      setModalOpen(false);
      setMsg('Supplier payment voucher recorded in central ledger and payable balance updated.');
      setForm({ ...form, amount: '', transactionRef: '', supplierInvoiceNo: '', notes: '' });
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Supplier Payments"
        subtitle="Integrated with Supplier Management & Purchase Orders — Formula: Supplier Balance = Invoice Total − Supplier Payments"
        actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Pay Supplier</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Paid to Suppliers</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.totalSupplierPaid)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding Payables</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#B42318' }}>{formatLKR(data.summary.totalPayables)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Open Purchase Orders</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{data.summary.pendingPoCount || 0}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Supplier Payable Balances</h3>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Supplier</th><th>Category</th><th>Balance Due</th><th>Action</th></tr></thead>
            <tbody>
              {data.suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.supplier_code}</td>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.category}</td>
                  <td style={{ fontWeight: 700, color: s.balance_due > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(s.balance_due)}</td>
                  <td><button type="button" className="btn-outline btn-sm" onClick={() => { setForm({ ...form, supplierId: s.id, amount: String(s.balance_due || '') }); setModalOpen(true); }}>Pay</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Supplier Payment History</h3>
          <table className="hot-table">
            <thead><tr><th>Voucher #</th><th>Supplier</th><th>PO #</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>
              {data.history.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65' }}>No supplier payments recorded yet.</td></tr> : data.history.map((h) => (
                <tr key={h.id}>
                  <td><strong>{h.receipt_no}</strong></td>
                  <td>{h.supplier_name}</td>
                  <td>{h.po_number || h.supplier_invoice_no || '—'}</td>
                  <td>{h.method}</td>
                  <td style={{ fontWeight: 700, color: '#B42318' }}>{formatLKR(h.amount)}</td>
                  <td>{String(h.paid_at).slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 480 }} onSubmit={submit}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Supplier Payment</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
                <label>Supplier *</label>
                <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                  {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} (Due: {formatLKR(s.balance_due)})</option>)}
                </select>
              </div>
              <div className="hot-field">
                <label>Purchase Order</label>
                <select value={form.purchaseOrderId} onChange={(e) => setForm({ ...form, purchaseOrderId: e.target.value })}>
                  <option value="">None</option>
                  {data.purchaseOrders.map((po) => <option key={po.id} value={po.id}>{po.po_number} ({formatLKR(po.total_amount)})</option>)}
                </select>
              </div>
              <div className="hot-field"><label>Supplier Invoice #</label><input value={form.supplierInvoiceNo} onChange={(e) => setForm({ ...form, supplierInvoiceNo: e.target.value })} /></div>
              <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Method</label><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>Bank Transfer</option><option>Cash</option><option>Cheque</option><option>Card</option></select></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Transaction Reference (Unique)</label><input value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} /></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Record Voucher</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- REFUNDS ----------------
export function PaymentRefundsScreen() {
  const { navigate } = useRouter();
  const [refunds, setRefunds] = useState([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/api/payments-ledger/refunds').then((d) => setRefunds(d.refunds || [])).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function decide(id, decision) {
    setErr('');
    try {
      await api.post(`/api/pos/refunds/${id}/decision`, { decision });
      setMsg(`Refund ${decision === 'reject' ? 'rejected' : 'approved & processed as separate ledger entry'}.`);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Refunds"
        subtitle="Shared refund queue across POS & Payments — original payment records are never deleted"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/refunds/create')}>+ Request Refund</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Refund #</th><th>Customer</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {refunds.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6B6A65' }}>No refunds recorded.</td></tr> : refunds.map((r) => (
              <tr key={r.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/payments/refunds/${r.id}`)}>{r.refund_no}</button></td>
                <td>{r.customer_name}</td>
                <td>{r.invoice_no}</td>
                <td style={{ fontWeight: 700, color: '#B42318' }}>{formatLKR(r.amount)}</td>
                <td>{r.method}</td>
                <td>{r.reason}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>
                  {r.status === 'Pending Approval' ? (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button type="button" className="btn-gold btn-sm" onClick={() => decide(r.id, 'approve')}><Check size={12} /> Approve</button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => decide(r.id, 'reject')}><X size={12} /></button>
                    </div>
                  ) : <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/payments/refunds/${r.id}`)}>Details</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PaymentRefundDetailScreen({ refundId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/api/payments-ledger/refunds/${refundId}`).then(setData).catch(() => {});
  }, [refundId]);

  if (!data) return <div className="hot-card">Loading refund...</div>;
  const { refund, approvals } = data;

  return (
    <div>
      <PaymentNav />
      <PageHeader title={`Refund ${refund.refund_no}`} subtitle={`Invoice ${refund.invoice_no} • ${refund.customer_name}`} actions={<button type="button" className="btn-outline" onClick={() => navigate('/payments/refunds')}>Back</button>} />
      <div className="hot-card" style={{ maxWidth: 680, lineHeight: 1.85, fontSize: '0.9rem' }}>
        <div><strong>Status:</strong> <StatusBadge status={refund.status} /></div>
        <div><strong>Refund Amount:</strong> <strong style={{ color: '#B42318' }}>{formatLKR(refund.amount)}</strong></div>
        <div><strong>Refund Method:</strong> {refund.method}</div>
        <div><strong>Reason:</strong> {refund.reason}</div>
        <div><strong>Credit Note:</strong> {refund.credit_note_no || 'Pending'}</div>
        <div><strong>Requested By:</strong> {refund.requested_by}</div>
        <div><strong>Approved By:</strong> {refund.approved_by || 'Pending'}</div>
        {approvals.length > 0 && <div style={{ marginTop: '0.8rem', borderTop: '1px solid #ECEAE3', paddingTop: '0.6rem' }}><strong>Approval Log:</strong> {approvals.map((a) => <div key={a.id}>{a.decision} by {a.approved_by} ({String(a.created_at).slice(0, 16)})</div>)}</div>}
      </div>
    </div>
  );
}
