import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Printer } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav, { PAY_ADDRESS } from './PaymentNav';

// ---------------- PAYMENT RECEIPTS ----------------
export function PaymentReceiptsScreen() {
  const { navigate } = useRouter();
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    api.get('/api/payments-ledger/receipts').then((d) => setReceipts(d.receipts || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PaymentNav />
      <PageHeader title="Payment Receipts" subtitle="Advance, partial, full payment receipts, supplier vouchers & refund receipts" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Receipt #</th><th>Type</th><th>TXN ID</th><th>Customer / Supplier</th><th>Invoice</th><th>Method</th><th>Amount</th><th>Date</th><th>Action</th></tr></thead>
          <tbody>
            {receipts.map((r) => (
              <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/receipts/${r.id}`)}>
                <td><span className="om-link">{r.receipt_no}</span></td>
                <td>{r.receipt_type}</td>
                <td>{r.tx_code || '—'}</td>
                <td>{r.customer_name || r.supplier_name || '—'}</td>
                <td>{r.invoice_no || '—'}</td>
                <td>{r.method || '—'}</td>
                <td><strong>{formatLKR(r.amount)}</strong></td>
                <td>{String(r.created_at).slice(0, 10)}</td>
                <td><button type="button" className="btn-outline btn-sm">Open</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PaymentReceiptDetailScreen({ receiptId }) {
  const { navigate } = useRouter();
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    api.get(`/api/payments-ledger/receipts/${receiptId}`).then((d) => setReceipt(d.receipt)).catch(() => {});
  }, [receiptId]);

  if (!receipt) return <div className="hot-card">Loading receipt...</div>;
  const bal = Math.max(0, Number(receipt.invoice_total || 0) - Number(receipt.invoice_credit || 0) - Number(receipt.invoice_paid || 0));

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title={`Receipt ${receipt.receipt_no}`}
        subtitle={receipt.receipt_type}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/payments/receipts')}>Back</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          </>
        }
      />
      <div className="pos-a4-receipt">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #171717', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <div>
            <BrandLogo variant="full" size={44} />
            <div style={{ fontSize: '0.78rem', marginTop: 6 }}>{PAY_ADDRESS}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h2 style={{ margin: 0 }}>{String(receipt.receipt_type || 'PAYMENT RECEIPT').toUpperCase()}</h2>
            <strong>{receipt.receipt_no}</strong>
            <div style={{ fontSize: '0.78rem' }}>TXN: {receipt.tx_code || '—'}</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.88rem', lineHeight: 1.8 }}>
          <div>
            <div><strong>Party:</strong> {receipt.customer_name || receipt.supplier_name || '—'}</div>
            <div><strong>Phone:</strong> {receipt.customer_phone || '—'}</div>
            <div><strong>Invoice #:</strong> {receipt.invoice_no || '—'}</div>
            <div><strong>Order #:</strong> {receipt.order_no || '—'}</div>
          </div>
          <div>
            <div><strong>Date:</strong> {String(receipt.paid_at || receipt.created_at).slice(0, 16)}</div>
            <div><strong>Method:</strong> {receipt.method || '—'}</div>
            <div><strong>Reference #:</strong> {receipt.transaction_ref || '—'}</div>
            <div><strong>Recorded By:</strong> {receipt.recorded_by || 'Sinethyaa K.'}</div>
          </div>
        </div>
        <div style={{ marginTop: '1.2rem', padding: '1rem', background: '#FAF8F2', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 700 }}>Amount</span>
          <span style={{ fontSize: '1.35rem', fontWeight: 800, color: '#171717' }}>{formatLKR(receipt.amount)}</span>
        </div>
        {receipt.invoice_total > 0 && (
          <div style={{ marginTop: '0.8rem', fontSize: '0.84rem', textAlign: 'right' }}>
            Invoice Total: {formatLKR(receipt.invoice_total)} • Settled: {formatLKR(receipt.invoice_paid)} • <strong>Outstanding: {formatLKR(bal)}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- PAYMENT RECONCILIATION ----------------
export function ReconciliationScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ sessions: [], accounts: [], stats: {} });
  const [form, setForm] = useState({ accountId: 'acc_bank', periodStart: '2026-12-01', periodEnd: '2026-12-31', openingStatementBalance: 0, closingStatementBalance: 0 });
  const [creating, setCreating] = useState(false);

  const load = () => api.get('/api/payments-ledger/reconciliation').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  async function createSession(e) {
    e.preventDefault();
    const res = await api.post('/api/payments-ledger/reconciliation', form);
    setCreating(false);
    navigate(`/payments/reconciliation/${res.session.id}`);
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Payment Reconciliation"
        subtitle="Compare internal payment records against cash drawers & bank statements — unmatched records are never auto-reconciled"
        actions={<button type="button" className="btn-gold" onClick={() => setCreating((c) => !c)}><Plus size={14} /> New Session</button>}
      />

      {creating && (
        <form className="hot-card" style={{ marginBottom: '1rem', maxWidth: 680 }} onSubmit={createSession}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <div className="hot-field"><label>Account</label><select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="hot-field"><label>Period Start</label><input type="date" value={form.periodStart} onChange={(e) => setForm({ ...form, periodStart: e.target.value })} /></div>
            <div className="hot-field"><label>Period End</label><input type="date" value={form.periodEnd} onChange={(e) => setForm({ ...form, periodEnd: e.target.value })} /></div>
            <div className="hot-field"><label>Closing Statement Bal</label><input type="number" value={form.closingStatementBalance} onChange={(e) => setForm({ ...form, closingStatementBalance: Number(e.target.value) })} /></div>
          </div>
          <div style={{ marginTop: '0.8rem' }}><button type="submit" className="btn-gold btn-sm">Start Reconciliation</button></div>
        </form>
      )}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Unmatched / Open Items</div><div style={{ fontWeight: 800, color: '#B42318', fontSize: '1.1rem' }}>{data.stats.unreconciledCount || 0}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Matched Items</div><div style={{ fontWeight: 800, color: '#1F7A2B', fontSize: '1.1rem' }}>{data.stats.matchedCount || 0}</div></div>
        {data.accounts.slice(0, 2).map((a) => (
          <div key={a.id} className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{a.name}</div><div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{formatLKR(a.current_balance)}</div></div>
        ))}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Session #</th><th>Account</th><th>Period</th><th>Statement Bal</th><th>Book Bal</th><th>Difference</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.sessions.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.session_no}</strong></td>
                <td>{s.account_name}</td>
                <td>{s.period_start} → {s.period_end}</td>
                <td>{formatLKR(s.closing_statement_balance)}</td>
                <td>{formatLKR(s.book_balance)}</td>
                <td style={{ fontWeight: 700, color: s.difference === 0 ? '#1F7A2B' : '#B42318' }}>{formatLKR(s.difference)}</td>
                <td><StatusBadge status={s.status === 'Reconciled' ? 'Completed' : 'Pending'} /> {s.status}</td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/payments/reconciliation/${s.id}`)}>Open Workbench</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReconciliationDetailScreen({ sessionId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [newLine, setNewLine] = useState({ statementTxId: '', txDate: '2026-12-28', description: '', statementAmount: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get(`/api/payments-ledger/reconciliation/${sessionId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [sessionId]);

  if (!data) return <div className="hot-card">Loading reconciliation workbench...</div>;
  const { session, items, candidatePayments } = data;

  async function addLine(e) {
    e.preventDefault();
    await api.post(`/api/payments-ledger/reconciliation/${session.id}/items`, { ...newLine, statementAmount: Number(newLine.statementAmount) });
    setNewLine({ statementTxId: '', txDate: '2026-12-28', description: '', statementAmount: '' });
    load();
  }

  async function updateLine(itemId, patch) {
    setErr('');
    try {
      await api.patch(`/api/payments-ledger/reconciliation/items/${itemId}`, patch);
      setMsg('Line status updated.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function approveSession() {
    setErr('');
    try {
      await api.post(`/api/payments-ledger/reconciliation/${session.id}/approve`, {});
      setMsg('Reconciliation session approved & closed.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title={`${session.session_no} — ${session.account_name}`}
        subtitle={`Period ${session.period_start} to ${session.period_end} • Status: ${session.status}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/payments/reconciliation')}>Back</button>
            {session.status !== 'Reconciled' && <button type="button" className="btn-gold" onClick={approveSession}><CheckCircle2 size={14} /> Approve Reconciliation</button>}
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <form className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'end' }} onSubmit={addLine}>
        <div className="hot-field" style={{ width: 140 }}><label>Bank Ref</label><input value={newLine.statementTxId} onChange={(e) => setNewLine({ ...newLine, statementTxId: e.target.value })} placeholder="CB-8842" /></div>
        <div className="hot-field" style={{ width: 135 }}><label>Date</label><input type="date" value={newLine.txDate} onChange={(e) => setNewLine({ ...newLine, txDate: e.target.value })} /></div>
        <div className="hot-field" style={{ flex: '1 1 200px' }}><label>Statement Description *</label><input required value={newLine.description} onChange={(e) => setNewLine({ ...newLine, description: e.target.value })} /></div>
        <div className="hot-field" style={{ width: 135 }}><label>Amount *</label><input type="number" required value={newLine.statementAmount} onChange={(e) => setNewLine({ ...newLine, statementAmount: e.target.value })} /></div>
        <button type="submit" className="btn-dark btn-sm">Import Line</button>
      </form>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Stmt Ref</th><th>Date</th><th>Description</th><th>Stmt Amount</th><th>Match Internal Payment</th><th>Diff</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id}>
                <td><strong>{it.statement_tx_id}</strong></td>
                <td>{it.tx_date}</td>
                <td>{it.description}</td>
                <td>{formatLKR(it.statement_amount)}</td>
                <td>
                  <select
                    value={it.internal_payment_id || ''}
                    onChange={(e) => updateLine(it.id, { internalPaymentId: e.target.value, matchingStatus: 'Matched' })}
                    style={{ maxWidth: 190, padding: '0.25rem', borderRadius: 6, border: '1px solid #DDD8CE' }}
                  >
                    <option value="">Unmatched</option>
                    {candidatePayments.map((p) => <option key={p.id} value={p.id}>{p.tx_code || p.receipt_no} — {formatLKR(p.amount)}</option>)}
                  </select>
                </td>
                <td style={{ fontWeight: 700, color: it.difference === 0 ? '#1F7A2B' : '#B42318' }}>{formatLKR(it.difference)}</td>
                <td><StatusBadge status={it.matching_status === 'Matched' || it.matching_status === 'Adjusted' ? 'Completed' : 'Pending'} /> {it.matching_status}</td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => updateLine(it.id, { matchingStatus: 'Under Investigation' })}>Investigate</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => updateLine(it.id, { matchingStatus: 'Duplicate' })}>Duplicate</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- PAYMENT METHODS ----------------
export function PaymentMethodsScreen() {
  const [data, setData] = useState({ methods: [], accounts: [] });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', methodType: 'Digital Wallet', provider: '', linkedAccountId: 'acc_digital', transactionFeePct: 0, requiresApproval: false, description: '' });

  const load = () => api.get('/api/payments-ledger/methods').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    await api.post('/api/payments-ledger/methods', form);
    setAdding(false);
    setForm({ code: '', name: '', methodType: 'Digital Wallet', provider: '', linkedAccountId: 'acc_digital', transactionFeePct: 0, requiresApproval: false, description: '' });
    load();
  }

  async function toggle(m) {
    await api.put(`/api/payments-ledger/methods/${m.id}`, { status: m.status === 'Active' ? 'Inactive' : 'Active' });
    load();
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader title="Payment Methods" subtitle="Configure accepted payment instruments, linked financial accounts & fee rules" actions={<button type="button" className="btn-gold" onClick={() => setAdding((a) => !a)}><Plus size={14} /> Add Method</button>} />
      {adding && (
        <form className="hot-card" style={{ marginBottom: '1rem', maxWidth: 680 }} onSubmit={save}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="KOKO" /></div>
            <div className="hot-field"><label>Method Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Provider</label><input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></div>
            <div className="hot-field"><label>Linked Account</label><select value={form.linkedAccountId} onChange={(e) => setForm({ ...form, linkedAccountId: e.target.value })}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="hot-field"><label>Fee (%)</label><input type="number" step="0.1" min={0} value={form.transactionFeePct} onChange={(e) => setForm({ ...form, transactionFeePct: Number(e.target.value) })} /></div>
          </div>
          <div style={{ marginTop: '0.8rem' }}><button type="submit" className="btn-gold btn-sm">Save Method</button></div>
        </form>
      )}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Method</th><th>Type</th><th>Provider</th><th>Linked Account</th><th>Fee %</th><th>Approval</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.methods.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.code}</strong></td>
                <td>{m.name}</td>
                <td>{m.method_type}</td>
                <td>{m.provider}</td>
                <td>{m.account_name}</td>
                <td>{m.transaction_fee_pct}%</td>
                <td>{m.requires_approval ? 'Required' : 'No'}</td>
                <td><StatusBadge status={m.status} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => toggle(m)}>{m.status === 'Active' ? 'Disable' : 'Enable'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- PAYMENT REPORTS (16 Reports) ----------------
const REPORT_LIST = [
  { id: 'ledger', label: 'Complete Payment Ledger' },
  { id: 'daily', label: 'Daily Payment Collection' },
  { id: 'monthly', label: 'Monthly Payment Collection' },
  { id: 'customer', label: 'Customer Payment Report' },
  { id: 'advance', label: 'Advance Payment Report' },
  { id: 'unallocated-advance', label: 'Unallocated Advances' },
  { id: 'outstanding', label: 'Outstanding Receivables' },
  { id: 'supplier', label: 'Supplier Payment Report' },
  { id: 'refund', label: 'Refund Report' },
  { id: 'method-summary', label: 'Payment Method Summary' },
  { id: 'cash', label: 'Cash Collection Report' },
  { id: 'bank', label: 'Bank Transaction Report' },
  { id: 'reconciliation', label: 'Reconciliation Report' },
  { id: 'cashier', label: 'Cashier Collection Report' },
  { id: 'branch', label: 'Branch Payment Report' },
];

export function PaymentReportsScreen() {
  const [reportType, setReportType] = useState('ledger');
  const [rows, setRows] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams({ type: reportType, ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
    api.get(`/api/payments-ledger/reports?${qs}`).then((d) => setRows(d.rows || [])).catch(() => {});
  }, [reportType, from, to]);

  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Payment Reports"
        subtitle="15+ live financial reports from the central payment ledger"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV(`hot-report-${reportType}.csv`, rows)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          </>
        }
      />

      <div className="hot-card no-print" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 260px' }}>
          <label>Report Type</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
            {REPORT_LIST.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
        <div className="hot-field"><label>From</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="hot-field"><label>To</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {rows.length === 0 ? <p style={{ color: '#6B6A65', textAlign: 'center' }}>No rows match this report filter.</p> : (
          <table className="hot-table">
            <thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, ' ').toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>{cols.map((c) => <td key={c}>{typeof r[c] === 'number' && /amount|collected|incoming|outgoing|balance|total|paid|difference/i.test(c) ? formatLKR(r[c]) : String(r[c] ?? '—')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
