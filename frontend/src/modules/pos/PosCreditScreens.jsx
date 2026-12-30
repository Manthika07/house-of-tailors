import { useEffect, useState } from 'react';
import { AlertTriangle, Check, CreditCard, Plus, Wallet, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

const CREDIT_TABS = [
  { label: 'Dashboard', path: '/pos/credit/dashboard' },
  { label: 'Customers', path: '/pos/credit/customers' },
  { label: 'Applications', path: '/pos/credit/applications' },
  { label: 'Approvals', path: '/pos/credit/approvals' },
  { label: 'Limits', path: '/pos/credit/limits' },
  { label: 'Credit Sales', path: '/pos/credit/sales' },
  { label: 'Outstanding', path: '/pos/credit/outstanding' },
  { label: 'Collections', path: '/pos/credit/collections' },
  { label: 'Settlements', path: '/pos/credit/settlements' },
  { label: 'Installments', path: '/pos/credit/installments' },
  { label: 'Statements', path: '/pos/credit/statements' },
  { label: 'Overdue', path: '/pos/credit/overdue' },
  { label: 'Adjustments', path: '/pos/credit/adjustments' },
  { label: 'History', path: '/pos/credit/history' },
  { label: 'Reports', path: '/pos/credit/reports' },
  { label: 'Settings', path: '/pos/credit/settings' },
];

export function CreditSubNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <PosNav />
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {CREDIT_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#171717' : 'transparent', color: path === t.path ? '#C49A3A' : '#4E4B43', padding: '0.26rem 0.55rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CreditDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/pos-payments/credit/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Credit Dashboard...</div>;
  const k = data.kpis;
  return (
    <div>
      <CreditSubNav />
      <PageHeader title="Credit Payment Dashboard" subtitle="Authorised customer credit limits, pay-later sales & installment schedules" actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/credit/sales')}><Plus size={14} /> New Credit Sale</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><CreditCard size={13} /> Total Limit</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.totalLimit)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><Wallet size={13} /> Outstanding</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.totalOutstanding)}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Available Credit</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.availableCredit)}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label"><AlertTriangle size={13} /> Overdue</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.overdueAmount)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Pending Apps</div><div className="om-kpi-val">{k.pendingApps}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label">Open Installments</div><div className="om-kpi-val">{k.pendingInstallments}</div></div>
      </div>
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Account #</th><th>Customer</th><th>Credit Limit</th><th>Outstanding</th><th>Available</th><th>Period</th><th>Status</th></tr></thead>
          <tbody>{data.accounts.map((a) => <tr key={a.id}><td><strong>{a.account_no}</strong></td><td>{a.full_name}</td><td>{formatLKR(a.credit_limit)}</td><td>{formatLKR(a.outstanding_balance)}</td><td><strong style={{ color: '#1F7A2B' }}>{formatLKR(a.credit_limit - a.outstanding_balance)}</strong></td><td>{a.credit_period_days}d</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function CreditCustomersScreen({ title = 'Credit Customers', onlyOutstanding = false }) {
  const [accounts, setAccounts] = useState([]);
  const [settleModal, setSettleModal] = useState(null);
  const [amt, setAmt] = useState('');
  const [method, setMethod] = useState('Cash');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.get('/api/pos-payments/credit/customers').then((d) => setAccounts(onlyOutstanding ? (d.accounts || []).filter((a) => a.outstanding_balance > 0) : (d.accounts || []))).catch(() => {});
  useEffect(() => { load(); }, [onlyOutstanding]);
  async function settle(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/api/pos-payments/credit/settlements', { accountId: settleModal.id, amount: Number(amt), method });
      setMsg(`Settled ${formatLKR(amt)} (${r.settlementNo} / ${r.receiptNo}).`); setSettleModal(null); load();
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title={title} subtitle="Approved customer credit accounts with live available limit calculation" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Account #</th><th>Customer</th><th>Phone</th><th>Approved Limit</th><th>Outstanding</th><th>Available</th><th>Status</th><th></th></tr></thead>
          <tbody>{accounts.map((a) => <tr key={a.id}><td><strong>{a.account_no}</strong></td><td>{a.full_name}</td><td>{a.phone}</td><td>{formatLKR(a.credit_limit)}</td><td><strong>{formatLKR(a.outstanding_balance)}</strong></td><td style={{ color: '#1F7A2B', fontWeight: 700 }}>{formatLKR(a.available_credit)}</td><td><StatusBadge status={a.status} /></td><td>{a.outstanding_balance > 0 && <button type="button" className="btn-gold btn-sm" onClick={() => { setSettleModal(a); setAmt(String(a.outstanding_balance)); }}>Settle</button>}</td></tr>)}</tbody>
        </table>
      </div>
      {settleModal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={settle}>
            <h3 style={{ marginTop: 0 }}>Record Credit Settlement</h3>
            <div style={{ fontSize: '0.8rem', marginBottom: '0.7rem' }}>{settleModal.full_name} • Outstanding: <strong>{formatLKR(settleModal.outstanding_balance)}</strong></div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Amount (LKR)</label><input type="number" required min={1} max={settleModal.outstanding_balance} value={amt} onChange={(e) => setAmt(e.target.value)} /></div>
              <div className="hot-field"><label>Payment Method</label><select value={method} onChange={(e) => setMethod(e.target.value)}><option>Cash</option><option>Debit Card</option><option>Credit Card</option><option>Bank Transfer</option></select></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: '1rem' }}><button type="button" className="btn-outline" onClick={() => setSettleModal(null)}>Cancel</button><button type="submit" className="btn-gold">Post to Ledger</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

export function CreditApplicationsScreen({ title = 'Credit Applications' }) {
  const [apps, setApps] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({ customerId: '', requestedLimit: 50000, creditPeriodDays: 30, justification: '' });
  const [msg, setMsg] = useState('');
  const load = () => {
    api.get('/api/pos-payments/credit/applications').then((d) => setApps(d.applications || [])).catch(() => {});
    api.get('/api/customers').then((d) => setCustomers(d.customers || d || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); await api.post('/api/pos-payments/credit/applications', form); setMsg('Credit application submitted.'); setForm({ ...form, justification: '' }); load(); }
  async function decide(id, status) { await api.put(`/api/pos-payments/credit/applications/${id}`, { status, reviewNote: `${status} via Credit Approvals` }); setMsg(`Application ${status}.`); load(); }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title={title} subtitle="Submit, evaluate and approve customer credit limit applications" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>App #</th><th>Customer</th><th>Requested Limit</th><th>Period</th><th>Status</th><th>Action</th></tr></thead><tbody>{apps.map((a) => <tr key={a.id}><td><strong>{a.app_no}</strong></td><td>{a.full_name}</td><td>{formatLKR(a.requested_limit)}</td><td>{a.credit_period_days}d</td><td><StatusBadge status={a.status} /></td><td style={{ display: 'flex', gap: 4 }}>{a.status === 'Pending' && <><button type="button" className="btn-gold btn-sm" onClick={() => decide(a.id, 'Approved')}><Check size={12} /></button><button type="button" className="btn-outline btn-sm" onClick={() => decide(a.id, 'Rejected')}><X size={12} /></button></>}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>New Credit Application</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Customer *</label><select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}><option value="">Select...</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select></div>
            <div className="hot-field"><label>Requested Limit (LKR)</label><input type="number" value={form.requestedLimit} onChange={(e) => setForm({ ...form, requestedLimit: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Credit Period (days)</label><input type="number" value={form.creditPeriodDays} onChange={(e) => setForm({ ...form, creditPeriodDays: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Justification</label><textarea rows={2} value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Submit Application</button>
        </form>
      </div>
    </div>
  );
}

export function CreditSalesScreen({ onlyOverdue = false, title = 'Credit Sales' }) {
  const [sales, setSales] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState({ accountId: '', principalAmount: 30000, downPayment: 5000, installments: 3 });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const load = () => {
    api.get('/api/pos-payments/credit/sales').then((d) => setSales(onlyOverdue ? (d.sales || []).filter((s) => s.status === 'Open' && s.due_date < today) : (d.sales || []))).catch(() => {});
    api.get('/api/pos-payments/credit/customers').then((d) => { setAccounts(d.accounts || []); if (d.accounts?.[0] && !form.accountId) setForm((f) => ({ ...f, accountId: d.accounts[0].id })); }).catch(() => {});
  };
  useEffect(() => { load(); }, [onlyOverdue]);
  async function createSale(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/api/pos-payments/credit/sales', form);
      setMsg(`Credit sale ${r.sale.credit_sale_no} recorded. Remaining limit: ${formatLKR(r.remainingLimit)}.`); load();
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title={title} subtitle="Enforces approved credit limit & generates monthly installment schedules" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Sale #</th><th>Customer</th><th>Principal</th><th>Down</th><th>Balance</th><th>Due</th><th>Type</th><th>Status</th></tr></thead><tbody>{sales.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No records.</td></tr> : sales.map((s) => <tr key={s.id}><td><strong>{s.credit_sale_no}</strong></td><td>{s.full_name}</td><td>{formatLKR(s.principal_amount)}</td><td>{formatLKR(s.down_payment)}</td><td><strong>{formatLKR(s.balance_due)}</strong></td><td>{s.due_date}</td><td>{s.arrangement_type}</td><td><StatusBadge status={s.status} /></td></tr>)}</tbody></table></div>
        {!onlyOverdue && (
          <form className="hot-card" onSubmit={createSale}>
            <h3 style={{ marginTop: 0 }}>Create Credit / Installment Sale</h3>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Credit Account *</label><select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.account_no} — {a.full_name} (Avail: {formatLKR(a.available_credit)})</option>)}</select></div>
              <div className="hot-field"><label>Total Amount (LKR)</label><input type="number" min={1} value={form.principalAmount} onChange={(e) => setForm({ ...form, principalAmount: Number(e.target.value) })} /></div>
              <div className="hot-field"><label>Down Payment (LKR)</label><input type="number" min={0} value={form.downPayment} onChange={(e) => setForm({ ...form, downPayment: Number(e.target.value) })} /></div>
              <div className="hot-field"><label>Installments (0 = Pay Later)</label><input type="number" min={0} max={12} value={form.installments} onChange={(e) => setForm({ ...form, installments: Number(e.target.value) })} /></div>
            </div>
            <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Create Credit Sale</button>
          </form>
        )}
      </div>
    </div>
  );
}

export function CreditInstallmentsScreen() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/pos-payments/credit/installments').then((d) => setRows(d.installments || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function pay(id) {
    const r = await api.post(`/api/pos-payments/credit/installments/${id}/pay`, { method: 'Cash' });
    setMsg(`Installment settled into central ledger (${r.receiptNo}).`); load();
  }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title="Credit Installment Schedules" subtitle="Scheduled due dates and one-click collection into the central payments ledger" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Sale #</th><th>Customer</th><th>Inst #</th><th>Due Date</th><th>Scheduled</th><th>Paid</th><th>Status</th><th></th></tr></thead><tbody>{rows.map((i) => <tr key={i.id}><td><strong>{i.credit_sale_no}</strong></td><td>{i.full_name}</td><td>#{i.installment_no}</td><td>{i.due_date}</td><td>{formatLKR(i.scheduled_amount)}</td><td>{formatLKR(i.paid_amount)}</td><td><StatusBadge status={i.status} /></td><td>{i.status !== 'Paid' && <button type="button" className="btn-gold btn-sm" onClick={() => pay(i.id)}>Mark Paid</button>}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function CreditCollectionsScreen() {
  const [rows, setRows] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState({ accountId: '', contactMethod: 'Phone Call', promisedDate: '', promisedAmount: '', notes: '' });
  const load = () => {
    api.get('/api/pos-payments/credit/collections').then((d) => setRows(d.collections || []));
    api.get('/api/pos-payments/credit/customers').then((d) => { setAccounts(d.accounts || []); if (d.accounts?.[0] && !form.accountId) setForm((f) => ({ ...f, accountId: d.accounts[0].id })); });
  };
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); await api.post('/api/pos-payments/credit/collections', form); setForm({ ...form, notes: '' }); load(); }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title="Credit Collections & Follow-ups" subtitle="Log customer collection calls, promises-to-pay and reminders" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Customer</th><th>Method</th><th>Promised</th><th>Notes</th></tr></thead><tbody>{rows.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No collection notes yet.</td></tr> : rows.map((r) => <tr key={r.id}><td>{String(r.created_at).slice(0, 10)}</td><td>{r.full_name}</td><td>{r.contact_method}</td><td>{r.promised_date || '—'}</td><td>{r.notes}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>Log Collection Activity</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Account</label><select value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.account_no} — {a.full_name}</option>)}</select></div>
            <div className="hot-field"><label>Method</label><select value={form.contactMethod} onChange={(e) => setForm({ ...form, contactMethod: e.target.value })}><option>Phone Call</option><option>In-Person</option><option>WhatsApp</option><option>Email</option></select></div>
            <div className="hot-field"><label>Promised Date</label><input type="date" value={form.promisedDate} onChange={(e) => setForm({ ...form, promisedDate: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes *</label><textarea required rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Log Follow-up</button>
        </form>
      </div>
    </div>
  );
}

export function CreditHistoryScreen({ title = 'Credit History & Settlements' }) {
  const [data, setData] = useState({ limits: [], settlements: [] });
  useEffect(() => { api.get('/api/pos-payments/credit/history').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <CreditSubNav />
      <PageHeader title={title} subtitle="Complete credit limit change log and settlement records" />
      <div className="hot-grid-2">
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>Limit History</h3><table className="hot-table"><thead><tr><th>Account</th><th>Customer</th><th>Change</th><th>Reason</th></tr></thead><tbody>{data.limits.map((l) => <tr key={l.id}><td>{l.account_no}</td><td>{l.full_name}</td><td>{formatLKR(l.old_limit)} → {formatLKR(l.new_limit)}</td><td>{l.reason}</td></tr>)}</tbody></table></div>
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>Settlements</h3><table className="hot-table"><thead><tr><th>Settlement #</th><th>Customer</th><th>Method</th><th>Amount</th></tr></thead><tbody>{data.settlements.length === 0 ? <tr><td colSpan={4} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No settlements yet.</td></tr> : data.settlements.map((s) => <tr key={s.id}><td><strong>{s.settlement_no}</strong></td><td>{s.full_name}</td><td>{s.method}</td><td>{formatLKR(s.amount)}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

export function CreditSettingsScreen() {
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/api/pos-payments/credit/settings').then((d) => setForm(d.settings)).catch(() => {}); }, []);
  if (!form) return <div className="hot-card">Loading settings...</div>;
  async function save(e) { e.preventDefault(); await api.put('/api/pos-payments/credit/settings', form); setMsg('Credit configuration saved.'); }
  return (
    <div>
      <CreditSubNav />
      <PageHeader title="Credit Configuration" subtitle="Default limits, credit periods, installment caps & approval thresholds" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 620 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Default Limit (LKR)</label><input type="number" value={form.default_credit_limit} onChange={(e) => setForm({ ...form, default_credit_limit: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Credit Period (Days)</label><input type="number" value={form.default_period_days} onChange={(e) => setForm({ ...form, default_period_days: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Max Installments</label><input type="number" value={form.max_installments} onChange={(e) => setForm({ ...form, max_installments: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Approval Threshold (LKR)</label><input type="number" value={form.require_approval_above} onChange={(e) => setForm({ ...form, require_approval_above: Number(e.target.value) })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Save Credit Rules</button>
      </form>
    </div>
  );
}
