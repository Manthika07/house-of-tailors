import { useEffect, useMemo, useState } from 'react';
import { Copy, CreditCard, Edit3, FileText, Plus, Printer, RotateCcw, X, XCircle } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav, { POS_ADDRESS } from './PosNav';

export function AllInvoicesScreen({ refundsOnly = false }) {
  const { navigate } = useRouter();
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState(refundsOnly ? 'Refunded' : '');
  const [invoiceType, setInvoiceType] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    api.get('/api/pos/invoices').then((d) => setInvoices(d.invoices || [])).catch((e) => setError(e.message));
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    return invoices.filter((r) => {
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${r.invoice_no} ${r.customer_name || ''} ${r.customer_phone || ''} ${r.order_no || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (invoiceStatus && r.invoice_status !== invoiceStatus) return false;
      if (paymentStatus && (r.payment_status || r.status) !== paymentStatus) return false;
      if (invoiceType && r.invoice_type !== invoiceType) return false;
      return true;
    });
  }, [invoices, search, invoiceStatus, paymentStatus, invoiceType]);

  return (
    <div>
      <PosNav />
      <PageHeader
        title={refundsOnly ? 'Refunded & Credited Invoices' : 'All Invoices'}
        subtitle="Manage draft, issued, credited and cancelled invoices — invoice status and payment status are tracked independently"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-invoices.csv', filtered)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/pos/terminal')}><Plus size={15} /> New Invoice</button>
          </>
        }
      />
      {error && <div className="hot-alert-error">{error}</div>}

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 220px' }}>
          <label>Search</label>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice #, customer, phone, order #..." />
        </div>
        <div className="hot-field" style={{ width: 150 }}>
          <label>Invoice Status</label>
          <select value={invoiceStatus} onChange={(e) => setInvoiceStatus(e.target.value)}>
            <option value="">All</option>
            <option>Draft</option><option>Issued</option><option>Credited</option><option>Cancelled</option>
          </select>
        </div>
        <div className="hot-field" style={{ width: 150 }}>
          <label>Payment Status</label>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
            <option value="">All</option>
            <option>Unpaid</option><option>Partial</option><option>Paid</option><option>Overpaid</option><option>Refunded</option>
          </select>
        </div>
        <div className="hot-field" style={{ width: 150 }}>
          <label>Invoice Type</label>
          <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)}>
            <option value="">All</option>
            <option>POS Sale</option><option>Bespoke Order</option><option>Ready-Made</option><option>Alteration</option><option>Delivery</option>
          </select>
        </div>
        <button type="button" className="btn-outline" onClick={() => { setSearch(''); setInvoiceStatus(''); setPaymentStatus(''); setInvoiceType(''); }}>Clear</button>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Customer</th>
              <th>Order</th>
              <th>Type</th>
              <th>Date</th>
              <th>Subtotal</th>
              <th>Discount</th>
              <th>Tax</th>
              <th>Grand Total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Invoice Status</th>
              <th>Payment</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={14} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.5rem' }}>No invoices match these filters.</td></tr>
            ) : filtered.map((inv) => {
              const bal = Math.max(0, Number(inv.grand_total || 0) - Number(inv.credit_total || 0) - Number(inv.paid_amount || 0));
              return (
                <tr key={inv.id}>
                  <td>
                    <button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/pos/invoices/${inv.id}`)}>
                      {inv.invoice_no}
                    </button>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{inv.customer_name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{inv.customer_phone}</div>
                  </td>
                  <td>{inv.order_no || '—'}</td>
                  <td>{inv.invoice_type || 'POS Sale'}</td>
                  <td>{String(inv.issued_at || '').slice(0, 10)}</td>
                  <td>{formatLKR(inv.subtotal)}</td>
                  <td>{formatLKR(inv.discount)}</td>
                  <td>{formatLKR(inv.tax)}</td>
                  <td style={{ fontWeight: 700 }}>{formatLKR(inv.grand_total)}</td>
                  <td>{formatLKR(inv.paid_amount)}</td>
                  <td style={{ fontWeight: 700, color: bal > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(bal)}</td>
                  <td><StatusBadge status={inv.invoice_status || 'Issued'} /></td>
                  <td><StatusBadge status={inv.payment_status || inv.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.3rem' }}>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/pos/invoices/${inv.id}`)}>View</button>
                      {inv.invoice_status === 'Draft' && (
                        <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/pos/invoices/${inv.id}/edit`)}>Edit</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const INV_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'items', label: 'Invoice Items' },
  { id: 'payments', label: 'Payments' },
  { id: 'discounts', label: 'Discounts' },
  { id: 'tax', label: 'Tax Details' },
  { id: 'refunds', label: 'Refunds & Credits' },
  { id: 'order', label: 'Related Order' },
  { id: 'activity', label: 'Activity History' },
];

export function InvoiceDetailScreen({ invoiceId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Modals
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', paymentType: 'Partial', transactionRef: '', cardLast4: '', bankName: '', notes: '' });
  const [cnOpen, setCnOpen] = useState(false);
  const [cnForm, setCnForm] = useState({ amount: '', reason: '' });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const load = () => {
    api.get(`/api/pos/invoices/${invoiceId}`).then(setData).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, [invoiceId]);

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading invoice...</div>;

  const { invoice, payments, refunds, creditNotes, activity } = data;
  const balance = Math.max(0, Number(invoice.grand_total || 0) - Number(invoice.credit_total || 0) - Number(invoice.paid_amount || 0));

  async function submitPayment(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/payments', {
        invoiceId: invoice.id,
        customerId: invoice.customer_id,
        orderId: invoice.order_id,
        amount: Number(payForm.amount),
        method: payForm.method,
        paymentType: payForm.paymentType,
        transactionRef: payForm.transactionRef,
        cardLast4: payForm.cardLast4,
        bankName: payForm.bankName,
        notes: payForm.notes,
      });
      setPayOpen(false);
      setMsg('Payment recorded and invoice balances updated.');
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  async function submitCreditNote(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post(`/api/pos/invoices/${invoice.id}/credit-note`, {
        amount: Number(cnForm.amount),
        reason: cnForm.reason,
      });
      setCnOpen(false);
      setCnForm({ amount: '', reason: '' });
      setMsg('Credit note issued without altering original invoice totals.');
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  async function submitCancel(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post(`/api/pos/invoices/${invoice.id}/cancel`, { reason: cancelReason });
      setCancelOpen(false);
      setCancelReason('');
      setMsg('Invoice cancelled with audit record.');
      load();
    } catch (ex) {
      setErr(ex.message);
    }
  }

  async function duplicateDraft() {
    try {
      const res = await api.post(`/api/pos/invoices/${invoice.id}/duplicate`, {});
      navigate(`/pos/invoices/${res.invoice.id}/edit`);
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <div>
      <PosNav />
      <div className="no-print">
        <PageHeader
          title={`${invoice.invoice_no}`}
          subtitle={`${invoice.customer_name} • ${invoice.invoice_type || 'POS Sale'} • Issued ${String(invoice.issued_at || '').slice(0, 10)}`}
          actions={
            <>
              <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print A4</button>
              <button type="button" className="btn-outline" onClick={duplicateDraft}><Copy size={14} /> Duplicate Draft</button>
              {invoice.invoice_status === 'Draft' ? (
                <button type="button" className="btn-gold" onClick={() => navigate(`/pos/invoices/${invoice.id}/edit`)}><Edit3 size={14} /> Edit Draft</button>
              ) : (
                <>
                  {invoice.invoice_status !== 'Cancelled' && (
                    <button type="button" className="btn-gold" onClick={() => { setPayForm({ ...payForm, amount: String(balance || '') }); setPayOpen(true); }}>
                      <CreditCard size={14} /> Record Payment
                    </button>
                  )}
                  <button type="button" className="btn-outline" onClick={() => setCnOpen(true)}><RotateCcw size={14} /> Credit Note</button>
                  {invoice.invoice_status !== 'Cancelled' && (
                    <button type="button" className="btn-outline" style={{ color: '#B42318' }} onClick={() => setCancelOpen(true)}><XCircle size={14} /> Cancel</button>
                  )}
                </>
              )}
            </>
          }
        />

        {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
        {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

        <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
          <div className="hot-card"><div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>Invoice Status</div><div style={{ marginTop: 4 }}><StatusBadge status={invoice.invoice_status || 'Issued'} /></div></div>
          <div className="hot-card"><div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>Payment Status</div><div style={{ marginTop: 4 }}><StatusBadge status={invoice.payment_status || invoice.status} /></div></div>
          <div className="hot-card"><div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>Grand Total</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(invoice.grand_total)}</div></div>
          <div className="hot-card"><div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>Outstanding Balance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: balance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(balance)}</div></div>
        </div>

        <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
          {INV_TABS.map((t) => (
            <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="hot-grid-2">
            <div className="hot-card">
              <h3 style={{ marginTop: 0 }}>Customer Details</h3>
              <div style={{ fontSize: '0.88rem', lineHeight: 1.7 }}>
                <div><strong>Name:</strong> {invoice.customer_name} ({invoice.customer_code})</div>
                <div><strong>Phone:</strong> {invoice.customer_phone || '—'}</div>
                <div><strong>Email:</strong> {invoice.customer_email || '—'}</div>
                <div><strong>Address:</strong> {invoice.customer_address || '—'}</div>
                <div><strong>Cashier:</strong> {invoice.cashier || 'Sinethyaa K.'}</div>
                <div><strong>Branch:</strong> {invoice.branch || POS_ADDRESS}</div>
              </div>
            </div>
            <div className="hot-card">
              <h3 style={{ marginTop: 0 }}>Financial Summary</h3>
              <div className="pos-summary-line"><span>Subtotal</span><span>{formatLKR(invoice.subtotal)}</span></div>
              <div className="pos-summary-line"><span>Discounts</span><span>− {formatLKR(invoice.discount)}</span></div>
              <div className="pos-summary-line"><span>Taxable Amount</span><span>{formatLKR(invoice.taxable_amount)}</span></div>
              <div className="pos-summary-line"><span>Tax ({invoice.tax_name_snapshot || 'No Tax'} — {invoice.tax_rate_snapshot || 0}%)</span><span>{formatLKR(invoice.tax)}</span></div>
              <div className="pos-summary-line"><span>Delivery Charge</span><span>{formatLKR(invoice.delivery_charge || 0)}</span></div>
              <div className="pos-summary-total"><span>Grand Total</span><span>{formatLKR(invoice.grand_total)}</span></div>
              <div className="pos-summary-line"><span>Credit Notes</span><span>− {formatLKR(invoice.credit_total || 0)}</span></div>
              <div className="pos-summary-line"><span>Paid Amount</span><strong style={{ color: '#1F7A2B' }}>{formatLKR(invoice.paid_amount)}</strong></div>
              <div className="pos-summary-line"><span>Balance Due</span><strong style={{ color: balance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(balance)}</strong></div>
            </div>
          </div>
        )}

        {tab === 'items' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Invoice Line Items</h3>
            <table className="hot-table">
              <thead><tr><th>Code</th><th>Garment / Service</th><th>Category</th><th>Qty</th><th>Unit Price</th><th>Discount</th><th>Line Total</th></tr></thead>
              <tbody>
                {(invoice.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td>{it.code || '—'}</td>
                    <td><strong>{it.name}</strong>{it.notes ? <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{it.notes}</div> : null}</td>
                    <td>{it.category || 'Tailoring'}</td>
                    <td>{it.qty || 1}</td>
                    <td>{formatLKR(it.price)}</td>
                    <td>{formatLKR(it.discount || 0)}</td>
                    <td style={{ fontWeight: 700 }}>{formatLKR(it.total ?? Number(it.qty || 1) * Number(it.price || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'payments' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Payment History ({payments.length})</h3>
            <table className="hot-table">
              <thead><tr><th>Receipt #</th><th>Date</th><th>Type</th><th>Method</th><th>Ref</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {payments.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No payments recorded yet.</td></tr> : payments.map((p) => (
                  <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/payments/${p.id}`)}>
                    <td><span className="om-link">{p.receipt_no}</span></td>
                    <td>{String(p.paid_at || '').slice(0, 16)}</td>
                    <td>{p.payment_type}</td>
                    <td>{p.method}{p.card_last4 ? ` (••${p.card_last4})` : ''}</td>
                    <td>{p.transaction_ref || '—'}</td>
                    <td style={{ fontWeight: 700, color: p.payment_type === 'Refund' ? '#B42318' : '#1F7A2B' }}>{p.payment_type === 'Refund' ? '− ' : ''}{formatLKR(p.amount)}</td>
                    <td><StatusBadge status={p.status || 'Completed'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'discounts' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Discounts Applied</h3>
            <p><strong>Item-level discounts:</strong> {formatLKR(invoice.item_discount || 0)}</p>
            <p><strong>Invoice-level discount:</strong> {formatLKR(invoice.invoice_discount || 0)}</p>
            <p><strong>Total discount:</strong> {formatLKR(invoice.discount || 0)}</p>
            <p><strong>Reason / Rule:</strong> {invoice.discount_reason || 'None recorded'}</p>
          </div>
        )}

        {tab === 'tax' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Historical Tax Snapshot</h3>
            <p style={{ fontSize: '0.84rem', color: '#6B6A65' }}>Tax values are snapshotted at invoice issue time so future rate changes never rewrite historical invoices.</p>
            <p><strong>Tax Rule Name:</strong> {invoice.tax_name_snapshot || 'Tax-Exempt (0%)'}</p>
            <p><strong>Applied Rate:</strong> {invoice.tax_rate_snapshot || 0}% ({invoice.tax_inclusive ? 'Inclusive' : 'Exclusive'})</p>
            <p><strong>Taxable Amount:</strong> {formatLKR(invoice.taxable_amount || 0)}</p>
            <p><strong>Tax Amount:</strong> {formatLKR(invoice.tax || 0)}</p>
          </div>
        )}

        {tab === 'refunds' && (
          <div className="hot-grid-2">
            <div className="hot-card">
              <h3 style={{ marginTop: 0 }}>Refund Requests ({refunds.length})</h3>
              {refunds.length === 0 ? <p style={{ color: '#6B6A65' }}>No refund requests.</p> : refunds.map((r) => (
                <div key={r.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0' }}>
                  <strong>{r.refund_no}</strong> — {formatLKR(r.amount)} ({r.method}) <StatusBadge status={r.status} />
                  <div style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{r.reason}</div>
                </div>
              ))}
            </div>
            <div className="hot-card">
              <h3 style={{ marginTop: 0 }}>Credit Notes ({creditNotes.length})</h3>
              {creditNotes.length === 0 ? <p style={{ color: '#6B6A65' }}>No credit notes issued.</p> : creditNotes.map((cn) => (
                <div key={cn.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0' }}>
                  <strong>{cn.credit_note_no}</strong> — {formatLKR(cn.amount)} <StatusBadge status={cn.status} />
                  <div style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{cn.reason}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'order' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Linked Customer Order</h3>
            {invoice.order_id ? (
              <div>
                <p><strong>Order #:</strong> <button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => navigate(`/orders/${invoice.order_id}`)}>{invoice.order_no}</button></p>
                <p><strong>Garment:</strong> {invoice.order_garment}</p>
                <p><strong>Order Status:</strong> <StatusBadge status={invoice.order_status} /></p>
                <p><strong>Expected Delivery:</strong> {invoice.order_due_date}</p>
              </div>
            ) : (
              <p style={{ color: '#6B6A65' }}>Standalone POS sale (no linked bespoke order).</p>
            )}
          </div>
        )}

        {tab === 'activity' && (
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Audit & Activity Timeline</h3>
            {activity.length === 0 ? <p style={{ color: '#6B6A65' }}>No activity logs recorded.</p> : activity.map((a) => (
              <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.55rem 0', display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div>
                  <strong>{a.action}</strong> — <span style={{ fontSize: '0.84rem' }}>{a.details}</span>
                  <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>by {a.actor}</div>
                </div>
                <span style={{ fontSize: '0.74rem', color: '#6B6A65' }}>{String(a.created_at || '').slice(0, 16)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Printable A4 Invoice */}
      <div className="print-only pos-a4-receipt">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #171717', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <div>
            <BrandLogo variant="full" size={44} />
            <div style={{ fontSize: '0.78rem', marginTop: 6 }}>{POS_ADDRESS}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h2 style={{ margin: 0, letterSpacing: '0.06em' }}>INVOICE</h2>
            <div><strong>{invoice.invoice_no}</strong></div>
            <div style={{ fontSize: '0.8rem' }}>Date: {String(invoice.issued_at || '').slice(0, 10)}</div>
          </div>
        </div>
        <div style={{ marginBottom: '1rem', fontSize: '0.86rem' }}>
          <strong>Billed To:</strong> {invoice.customer_name} | {invoice.customer_phone} | {invoice.customer_address || ''}
        </div>
        <table className="hot-table" style={{ marginBottom: '1rem' }}>
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>
            {(invoice.items || []).map((it, idx) => (
              <tr key={idx}><td>{it.name}</td><td>{it.qty || 1}</td><td>{formatLKR(it.price)}</td><td>{formatLKR(it.total ?? (it.qty || 1) * it.price)}</td></tr>
            ))}
          </tbody>
        </table>
        <div style={{ maxWidth: 280, marginLeft: 'auto', fontSize: '0.86rem' }}>
          <div className="pos-summary-line"><span>Subtotal</span><span>{formatLKR(invoice.subtotal)}</span></div>
          <div className="pos-summary-line"><span>Discount</span><span>− {formatLKR(invoice.discount)}</span></div>
          <div className="pos-summary-line"><span>Tax ({invoice.tax_rate_snapshot || 0}%)</span><span>{formatLKR(invoice.tax)}</span></div>
          <div className="pos-summary-total"><span>Total</span><span>{formatLKR(invoice.grand_total)}</span></div>
          <div className="pos-summary-line"><span>Paid</span><span>{formatLKR(invoice.paid_amount)}</span></div>
          <div className="pos-summary-line"><span>Balance</span><strong>{formatLKR(balance)}</strong></div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payOpen && (
        <div className="hot-modal-backdrop no-print">
          <form className="hot-modal" style={{ maxWidth: 440 }} onSubmit={submitPayment}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Payment — {invoice.invoice_no}</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setPayOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Method</label><select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Bank Transfer</option><option>Digital Payment</option><option>Other</option></select></div>
              <div className="hot-field"><label>Type</label><select value={payForm.paymentType} onChange={(e) => setPayForm({ ...payForm, paymentType: e.target.value })}><option>Advance</option><option>Partial</option><option>Final</option></select></div>
              <div className="hot-field"><label>Reference #</label><input value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} placeholder="Unique ref" /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setPayOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save Payment</button>
            </div>
          </form>
        </div>
      )}

      {/* Credit Note Modal */}
      {cnOpen && (
        <div className="hot-modal-backdrop no-print">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={submitCreditNote}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Issue Credit Note</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setCnOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Amount (LKR, max {formatLKR(invoice.grand_total)}) *</label><input type="number" required min={1} max={invoice.grand_total} value={cnForm.amount} onChange={(e) => setCnForm({ ...cnForm, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Reason *</label><textarea required rows={3} value={cnForm.reason} onChange={(e) => setCnForm({ ...cnForm, reason: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setCnOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Issue Credit Note</button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Invoice Modal */}
      {cancelOpen && (
        <div className="hot-modal-backdrop no-print">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={submitCancel}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Cancel Invoice {invoice.invoice_no}</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setCancelOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-field"><label>Audit Cancellation Reason *</label><textarea required rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} /></div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setCancelOpen(false)}>Back</button>
              <button type="submit" className="btn-dark" style={{ background: '#B42318' }}>Confirm Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function EditDraftInvoiceScreen({ invoiceId }) {
  const { navigate } = useRouter();
  const [invoice, setInvoice] = useState(null);
  const [items, setItems] = useState([]);
  const [notes, setNotes] = useState('');
  const [invDiscount, setInvDiscount] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get(`/api/pos/invoices/${invoiceId}`).then((d) => {
      setInvoice(d.invoice);
      setItems(d.invoice.items || []);
      setNotes(d.invoice.notes || '');
      setInvDiscount(d.invoice.invoice_discount || 0);
    }).catch((e) => setErr(e.message));
  }, [invoiceId]);

  if (err && !invoice) return <div className="hot-alert-error">{err}</div>;
  if (!invoice) return <div className="hot-card">Loading draft...</div>;

  if (invoice.invoice_status !== 'Draft') {
    return (
      <div>
        <PosNav />
        <div className="hot-alert-error" style={{ marginTop: '1rem' }}>
          <strong>Immutable Invoice:</strong> {invoice.invoice_no} has already been issued ({invoice.invoice_status}) and cannot be silently edited.
          <div style={{ marginTop: '0.7rem' }}>
            <button type="button" className="btn-dark" onClick={() => navigate(`/pos/invoices/${invoice.id}`)}>Back to Invoice Details</button>
          </div>
        </div>
      </div>
    );
  }

  async function save(issueNow = false) {
    setErr('');
    try {
      await api.put(`/api/pos/invoices/${invoice.id}`, { items, invoiceDiscount: Number(invDiscount || 0), notes, issueNow });
      navigate(`/pos/invoices/${invoice.id}`);
    } catch (ex) {
      setErr(ex.message);
    }
  }

  return (
    <div>
      <PosNav />
      <PageHeader title={`Edit Draft — ${invoice.invoice_no}`} subtitle="Drafts can be freely edited until issued" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-card">
        <table className="hot-table" style={{ marginBottom: '1rem' }}>
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Discount</th><th /></tr></thead>
          <tbody>
            {items.map((it, idx) => (
              <tr key={idx}>
                <td><input value={it.name} onChange={(e) => setItems((p) => p.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))} /></td>
                <td style={{ width: 80 }}><input type="number" min={1} value={it.qty} onChange={(e) => setItems((p) => p.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) } : r)))} /></td>
                <td style={{ width: 130 }}><input type="number" min={0} value={it.price} onChange={(e) => setItems((p) => p.map((r, i) => (i === idx ? { ...r, price: Number(e.target.value) } : r)))} /></td>
                <td style={{ width: 130 }}><input type="number" min={0} value={it.discount || 0} onChange={(e) => setItems((p) => p.map((r, i) => (i === idx ? { ...r, discount: Number(e.target.value) } : r)))} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="hot-form-grid" style={{ maxWidth: 500 }}>
          <div className="hot-field"><label>Invoice Discount (LKR)</label><input type="number" min={0} value={invDiscount} onChange={(e) => setInvDiscount(e.target.value)} /></div>
          <div className="hot-field"><label>Notes</label><input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
          <button type="button" className="btn-outline" onClick={() => save(false)}>Save Draft</button>
          <button type="button" className="btn-gold" onClick={() => save(true)}><FileText size={14} /> Save & Issue Invoice</button>
        </div>
      </div>
    </div>
  );
}
