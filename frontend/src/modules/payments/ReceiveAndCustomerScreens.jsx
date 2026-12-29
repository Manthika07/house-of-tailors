import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav from './PaymentNav';

// ---------------- RECEIVE PAYMENTS ----------------
export function ReceivePaymentScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [methods, setMethods] = useState([]);
  const [form, setForm] = useState({ customerId: '', amount: '', method: 'Cash', transactionRef: '', bankName: '', cardLast4: '', paymentDate: new Date().toISOString().slice(0, 10), isAdvance: false, notes: '' });
  const [allocMap, setAllocMap] = useState({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/payments-ledger/customer-payments'),
      api.get('/api/pos/invoices'),
      api.get('/api/payments-ledger/methods'),
    ]).then(([c, i, m]) => {
      setCustomers(c.customers || []);
      setInvoices((i.invoices || []).filter((x) => !['Draft', 'Cancelled'].includes(x.invoice_status)));
      setMethods((m.methods || []).filter((x) => x.status === 'Active'));
      if (c.customers?.[0]?.id) setForm((f) => ({ ...f, customerId: c.customers[0].id }));
    }).catch((e) => setErr(e.message));
  }, []);

  const customerOpenInvoices = useMemo(() => {
    return invoices
      .filter((i) => i.customer_id === form.customerId)
      .map((i) => ({
        ...i,
        balance: Math.max(0, Number(i.grand_total || 0) - Number(i.credit_total || 0) - Number(i.paid_amount || 0)),
      }))
      .filter((i) => i.balance > 0);
  }, [invoices, form.customerId]);

  const totalAllocated = useMemo(
    () => Object.values(allocMap).reduce((s, v) => s + Number(v || 0), 0),
    [allocMap]
  );

  async function submit(saveAsDraft = false) {
    setErr('');
    setMsg('');
    const amt = Number(form.amount || 0);
    if (!form.customerId || amt <= 0) return setErr('Select a customer and enter a valid payment amount.');
    const allocations = Object.entries(allocMap)
      .filter(([, v]) => Number(v) > 0)
      .map(([invoiceId, v]) => ({ invoiceId, amount: Number(v) }));
    try {
      const res = await api.post('/api/payments-ledger/receive', {
        ...form,
        amount: amt,
        allocations,
        isAdvance: form.isAdvance || allocations.length === 0,
        saveAsDraft,
      });
      setMsg(`${saveAsDraft ? 'Draft saved' : 'Payment confirmed'}: ${res.transaction.tx_code} (${res.transaction.receipt_no})`);
      if (!saveAsDraft) navigate(`/payments/transactions/${res.transaction.id}`);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader title="Receive Payments" subtitle="Record full, partial, multi-invoice settlements or unallocated customer advances into the central ledger" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Payment Details</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Customer *</label>
              <select value={form.customerId} onChange={(e) => { setForm({ ...form, customerId: e.target.value }); setAllocMap({}); }}>
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} — {c.full_name} (Due: {formatLKR(c.outstanding_balance)})</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Amount Received (LKR) *</label><input type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="hot-field"><label>Payment Date</label><input type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} /></div>
            <div className="hot-field">
              <label>Payment Method</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                {methods.length > 0 ? methods.map((m) => <option key={m.id}>{m.name}</option>) : <><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Bank Transfer</option></>}
              </select>
            </div>
            <div className="hot-field"><label>Transaction Reference (Unique)</label><input value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} placeholder="Slip / Ref # prevents duplicates" /></div>
            {form.method.includes('Bank') && <div className="hot-field"><label>Bank Name</label><input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>}
            {form.method.includes('Card') && <div className="hot-field"><label>Card Last 4 Digits</label><input maxLength={4} value={form.cardLast4} onChange={(e) => setForm({ ...form, cardLast4: e.target.value })} /></div>}
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={form.isAdvance} onChange={(e) => setForm({ ...form, isAdvance: e.target.checked })} />
                Record remainder / full amount as Customer Advance (unallocated deposit)
              </label>
            </div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <button type="button" className="btn-outline" onClick={() => submit(true)}>Save Draft (Pending)</button>
            <button type="button" className="btn-gold" onClick={() => submit(false)}>Confirm & Generate Receipt</button>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Allocate to Open Invoices (Multi-Invoice Split)</h3>
          {customerOpenInvoices.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.85rem' }}>No unpaid invoices for this customer. Payment will be saved as an unallocated advance deposit.</p>
          ) : (
            <table className="hot-table">
              <thead><tr><th>Invoice #</th><th>Total</th><th>Paid</th><th>Due</th><th>Allocate</th></tr></thead>
              <tbody>
                {customerOpenInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.invoice_no}</strong></td>
                    <td>{formatLKR(inv.grand_total)}</td>
                    <td>{formatLKR(inv.paid_amount)}</td>
                    <td style={{ color: '#B42318', fontWeight: 700 }}>{formatLKR(inv.balance)}</td>
                    <td style={{ width: 120 }}>
                      <input
                        type="number"
                        min={0}
                        max={inv.balance}
                        value={allocMap[inv.id] ?? ''}
                        onChange={(e) => setAllocMap({ ...allocMap, [inv.id]: e.target.value })}
                        placeholder="0"
                        style={{ width: '100%', padding: '0.3rem', border: '1px solid #DDD8CE', borderRadius: 6 }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #ECEAE3', fontSize: '0.86rem' }}>
            <div className="pos-summary-line"><span>Payment Amount</span><strong>{formatLKR(form.amount || 0)}</strong></div>
            <div className="pos-summary-line"><span>Allocated to Invoices</span><span>{formatLKR(totalAllocated)}</span></div>
            <div className="pos-summary-line"><span>Unallocated / Advance</span><strong style={{ color: '#9B7520' }}>{formatLKR(Math.max(0, Number(form.amount || 0) - totalAllocated))}</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- CUSTOMER PAYMENTS LIST ----------------
export function CustomerPaymentsScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/api/payments-ledger/customer-payments').then((d) => setCustomers(d.customers || [])).catch(() => {});
  }, []);

  const filtered = customers.filter((c) => `${c.full_name} ${c.customer_code} ${c.phone}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PaymentNav />
      <PageHeader title="Customer Payments" subtitle="Financial overview per customer — invoiced totals, settled payments, available advances & balances" />
      <div className="hot-card" style={{ marginBottom: '1rem' }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer name, ID, phone..." style={{ width: '100%', maxWidth: 360, padding: '0.45rem 0.7rem', border: '1px solid #DDD8CE', borderRadius: 8 }} />
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Customer ID</th><th>Name</th><th>Orders</th><th>Total Invoiced</th><th>Total Paid</th><th>Advance Balance</th><th>Outstanding</th><th>Refunds</th><th>Action</th></tr></thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id}>
                <td>{c.customer_code}</td>
                <td><strong>{c.full_name}</strong><div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{c.phone}</div></td>
                <td>{c.total_orders}</td>
                <td>{formatLKR(c.total_invoiced)}</td>
                <td style={{ color: '#1F7A2B', fontWeight: 600 }}>{formatLKR(c.total_paid)}</td>
                <td style={{ color: '#9B7520', fontWeight: 600 }}>{formatLKR(c.advance_balance)}</td>
                <td style={{ color: c.outstanding_balance > 0 ? '#B42318' : '#1F7A2B', fontWeight: 700 }}>{formatLKR(c.outstanding_balance)}</td>
                <td>{formatLKR(c.total_refunds)}</td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/payments/customer-payments/${c.id}`)}>Profile</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- CUSTOMER PAYMENT PROFILE (7 Tabs) ----------------
export function CustomerPaymentProfileScreen({ customerId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('summary');

  useEffect(() => {
    api.get(`/api/payments-ledger/customer-payments/${customerId}`).then(setData).catch(() => {});
  }, [customerId]);

  if (!data) return <div className="hot-card">Loading customer financial profile...</div>;
  const { customer, summary, payments, invoices, advances, refunds, receipts } = data;

  const tabs = [
    { id: 'summary', label: 'Summary' },
    { id: 'payments', label: `All Payments (${payments.length})` },
    { id: 'advances', label: `Advances (${advances.length})` },
    { id: 'invoices', label: `Invoices (${invoices.length})` },
    { id: 'refunds', label: `Refunds (${refunds.length})` },
    { id: 'receipts', label: `Receipts (${receipts.length})` },
    { id: 'history', label: 'Payment History' },
  ];

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title={`${customer.full_name} — Financial Profile`}
        subtitle={`${customer.customer_code} • ${customer.phone}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => window.print()}>Print Statement</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}>+ Receive Payment</button>
          </>
        }
      />

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Invoiced</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(summary.totalInvoiced)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Paid</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1F7A2B' }}>{formatLKR(summary.totalPaid)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Available Advance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#9B7520' }}>{formatLKR(summary.advanceBalance)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding Balance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: summary.outstandingBalance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(summary.outstandingBalance)}</div></div>
      </div>

      <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
        {tabs.map((t) => <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {tab === 'summary' && (
          <div style={{ fontSize: '0.9rem', lineHeight: 1.9 }}>
            <div><strong>Customer:</strong> {customer.full_name} ({customer.customer_code})</div>
            <div><strong>Email:</strong> {customer.email || '—'}</div>
            <div><strong>Address:</strong> {customer.address || '—'}</div>
            <div><strong>Total Refunds Issued:</strong> {formatLKR(summary.totalRefunds)}</div>
            <div><strong>Formula Check:</strong> Outstanding = Invoiced ({formatLKR(summary.totalInvoiced)}) − Settled Payments − Credits</div>
          </div>
        )}
        {(tab === 'payments' || tab === 'history') && (
          <table className="hot-table">
            <thead><tr><th>TXN ID</th><th>Receipt #</th><th>Invoice</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${p.id}`)}>
                  <td><span className="om-link">{p.tx_code || p.id}</span></td><td>{p.receipt_no}</td><td>{p.invoice_no || '—'}</td><td>{p.payment_type}</td><td>{p.method}</td><td><strong>{formatLKR(p.amount)}</strong></td><td>{String(p.paid_at).slice(0, 10)}</td><td><StatusBadge status={p.status || 'Confirmed'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'advances' && (
          <table className="hot-table">
            <thead><tr><th>Advance #</th><th>Order</th><th>Original</th><th>Allocated</th><th>Available</th><th>Status</th></tr></thead>
            <tbody>{advances.map((a) => <tr key={a.id}><td><strong>{a.advance_no}</strong></td><td>{a.order_no || '—'}</td><td>{formatLKR(a.original_amount)}</td><td>{formatLKR(a.allocated_amount)}</td><td style={{ color: '#9B7520', fontWeight: 700 }}>{formatLKR(a.available_amount)}</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'invoices' && (
          <table className="hot-table">
            <thead><tr><th>Invoice #</th><th>Order</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
            <tbody>
              {invoices.map((i) => {
                const bal = Math.max(0, Number(i.grand_total) - Number(i.credit_total || 0) - Number(i.paid_amount));
                return <tr key={i.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/invoices/${i.id}`)}><td><span className="om-link">{i.invoice_no}</span></td><td>{i.order_no || '—'}</td><td>{formatLKR(i.grand_total)}</td><td>{formatLKR(i.paid_amount)}</td><td style={{ fontWeight: 700, color: bal > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(bal)}</td><td><StatusBadge status={i.payment_status || i.status} /></td></tr>;
              })}
            </tbody>
          </table>
        )}
        {tab === 'refunds' && (
          <table className="hot-table">
            <thead><tr><th>Refund #</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Reason</th><th>Status</th></tr></thead>
            <tbody>{refunds.map((r) => <tr key={r.id}><td><strong>{r.refund_no}</strong></td><td>{r.invoice_no}</td><td>{formatLKR(r.amount)}</td><td>{r.method}</td><td>{r.reason}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'receipts' && (
          <table className="hot-table">
            <thead><tr><th>Receipt #</th><th>Type</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>{receipts.map((r) => <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/receipts/${r.id}`)}><td><span className="om-link">{r.receipt_no}</span></td><td>{r.receipt_type}</td><td>{formatLKR(r.amount)}</td><td>{String(r.created_at).slice(0, 10)}</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------- ADVANCE PAYMENTS ----------------
export function AdvancePaymentsScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ advances: [], summary: {} });
  const [invoices, setInvoices] = useState([]);
  const [allocModal, setAllocModal] = useState(null);
  const [allocForm, setAllocForm] = useState({ invoiceId: '', amount: '', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/payments-ledger/advances'), api.get('/api/pos/invoices')])
      .then(([a, i]) => { setData(a); setInvoices((i.invoices || []).filter((x) => !['Draft', 'Cancelled'].includes(x.invoice_status))); })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  async function submitAlloc(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post(`/api/payments-ledger/advances/${allocModal.id}/allocate`, { ...allocForm, amount: Number(allocForm.amount) });
      setAllocModal(null);
      setMsg('Advance allocated and invoice balance updated.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Advance Payments"
        subtitle="Formula: Available Advance = Total Advance Received − Advance Allocations − Advance Refunds"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}><Plus size={14} /> Record Advance</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Advances</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.totalAdvances)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Allocated</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1F7A2B' }}>{formatLKR(data.summary.allocatedAdvances)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Available Balance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#9B7520' }}>{formatLKR(data.summary.availableBalance)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Unallocated Deposits</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{data.summary.unallocatedCount || 0}</div></div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Advance #</th><th>Customer</th><th>Order</th><th>Original</th><th>Allocated</th><th>Available</th><th>Method</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.advances.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.advance_no}</strong></td>
                <td>{a.customer_name}</td>
                <td>{a.order_no || '—'}</td>
                <td>{formatLKR(a.original_amount)}</td>
                <td>{formatLKR(a.allocated_amount)}</td>
                <td style={{ color: '#9B7520', fontWeight: 700 }}>{formatLKR(a.available_amount)}</td>
                <td>{a.method}</td>
                <td><StatusBadge status={a.status} /></td>
                <td>
                  {Number(a.available_amount) > 0 && (
                    <button type="button" className="btn-gold btn-sm" onClick={() => { setAllocModal(a); setAllocForm({ invoiceId: '', amount: String(a.available_amount), notes: '' }); }}>Allocate</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {allocModal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 440 }} onSubmit={submitAlloc}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Allocate {allocModal.advance_no}</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setAllocModal(null)}><X size={14} /></button>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#6B6A65' }}>Available: <strong>{formatLKR(allocModal.available_amount)}</strong></p>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field">
                <label>Target Invoice *</label>
                <select required value={allocForm.invoiceId} onChange={(e) => setAllocForm({ ...allocForm, invoiceId: e.target.value })}>
                  <option value="">Select invoice...</option>
                  {invoices.filter((i) => i.customer_id === allocModal.customer_id).map((i) => <option key={i.id} value={i.id}>{i.invoice_no} — Total {formatLKR(i.grand_total)}</option>)}
                </select>
              </div>
              <div className="hot-field"><label>Amount to Allocate (LKR) *</label><input type="number" required min={1} max={allocModal.available_amount} value={allocForm.amount} onChange={(e) => setAllocForm({ ...allocForm, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Notes</label><input value={allocForm.notes} onChange={(e) => setAllocForm({ ...allocForm, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setAllocModal(null)}>Cancel</button>
              <button type="submit" className="btn-gold">Allocate Advance</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
