import { useEffect, useState } from 'react';
import { Banknote, Building2, CreditCard, Gift, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

// ---------------- CONSOLIDATED POS PAYMENT HUB ----------------
export function PosPaymentHubScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/pos-payments/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading POS Payment Hub...</div>;
  const k = data.kpis;
  return (
    <div>
      <PosNav />
      <PageHeader
        title="POS Payment Management Hub"
        subtitle="Unified central ledger view separating Payment Methods from Payment Arrangements"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/advance-payments/dashboard')}>Advances</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/credit/dashboard')}>Credit & Installments</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/pos/vouchers')}>Gift Vouchers</button>
          </>
        }
      />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Wallet size={13} /> Total Collected</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.totalCollected)}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label"><Banknote size={13} /> Cash Collected</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.cashCollected)}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label"><CreditCard size={13} /> Card Collected</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.cardCollected)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><Building2 size={13} /> Bank Transfers</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.bankTransfers)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Advances Received</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.advancesReceived)}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label">Unallocated Adv.</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.unallocatedAdvances)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label">Outstanding Credit</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.outstandingCredit)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Total Refunds</div><div className="om-kpi-val" style={{ fontSize: '1.1rem' }}>{formatLKR(k.totalRefunds)}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Collections by Payment Method</h3>
          <table className="hot-table">
            <thead><tr><th>Payment Method</th><th>Collected (LKR)</th></tr></thead>
            <tbody>{data.byMethod.map((m) => <tr key={m.method}><td><strong>{m.method}</strong></td><td>{formatLKR(m.total)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Payment Administration</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            {[
              ['Cash In / Cash Out', '/pos/cash-movements'],
              ['Gift Vouchers', '/pos/vouchers'],
              ['Payment Gateways', '/pos/payment-admin/gateways'],
              ['Bank Accounts', '/pos/payment-admin/banks'],
              ['Payment Fees', '/pos/payment-admin/fees'],
              ['Approval Rules', '/pos/payment-admin/approvals'],
              ['Numbering Config', '/pos/payment-admin/numbering'],
              ['Reconciliation', '/payments/reconciliation'],
            ].map(([lbl, p]) => (
              <button key={p} type="button" className="btn-outline btn-sm" style={{ justifyContent: 'flex-start' }} onClick={() => navigate(p)}>{lbl}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- GIFT VOUCHERS (/pos/vouchers) ----------------
export function PosVouchersScreen() {
  const [vouchers, setVouchers] = useState([]);
  const [form, setForm] = useState({ code: '', value: 5000, expiresAt: '2027-12-31', notes: '' });
  const [err, setErr] = useState('');
  const load = () => api.get('/api/pos-payments/vouchers').then((d) => setVouchers(d.vouchers || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/api/pos-payments/vouchers', form); setForm({ ...form, code: '', notes: '' }); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <PosNav />
      <PageHeader title="Gift Vouchers" subtitle="Issue and validate House of Tailors gift voucher balances" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Original</th><th>Remaining</th><th>Expires</th><th>Status</th></tr></thead><tbody>{vouchers.map((v) => <tr key={v.id}><td><strong><Gift size={13} /> {v.code}</strong></td><td>{formatLKR(v.original_value)}</td><td><strong>{formatLKR(v.remaining_balance)}</strong></td><td>{v.expires_at || '—'}</td><td><StatusBadge status={v.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Issue Gift Voucher</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Voucher Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="GV-HOT-2001" /></div>
            <div className="hot-field"><label>Value (LKR) *</label><input type="number" required min={1} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Expiry Date</label><input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
            <div className="hot-field"><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Issue Voucher</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- CASH IN / CASH OUT (/pos/cash-movements) ----------------
export function PosCashMovementsScreen() {
  const [data, setData] = useState({ movements: [], openShift: null });
  const [form, setForm] = useState({ movementType: 'Cash In', amount: '', reason: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/pos-payments/cash-movements').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api.post('/api/pos-payments/cash-movements', form); setMsg('Cash drawer movement recorded.'); setForm({ ...form, amount: '', reason: '' }); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <PosNav />
      <PageHeader title="Cash Drawer — Cash In / Cash Out" subtitle={data.openShift ? `Open shift: ${data.openShift.shift_no}` : 'No open shift — open a register shift first'} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Shift</th><th>Type</th><th>Amount</th><th>Reason</th><th>By</th><th>Time</th></tr></thead><tbody>{data.movements.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No cash movements logged yet.</td></tr> : data.movements.map((m) => <tr key={m.id}><td>{m.shift_no}</td><td><StatusBadge status={m.movement_type === 'Cash In' ? 'Active' : 'Pending'} /> {m.movement_type}</td><td><strong>{formatLKR(m.amount)}</strong></td><td>{m.reason}</td><td>{m.recorded_by}</td><td>{String(m.created_at).slice(0, 16)}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Record Cash Movement</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="hot-field"><label>Movement Type</label><select value={form.movementType} onChange={(e) => setForm({ ...form, movementType: e.target.value })}><option>Cash In</option><option>Cash Out</option></select></div>
            <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="hot-field"><label>Reason *</label><input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g., Petty cash replenishment" /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Record Movement</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- PAYMENT ADMIN SCREENS ----------------
export function PosPaymentAdminScreen({ section = 'gateways' }) {
  const [data, setData] = useState(null);
  const [numForm, setNumForm] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    setData(null);
    if (section === 'numbering') api.get('/api/pos-payments/admin/numbering').then((d) => { setData(d); setNumForm(d.numbering); });
    else api.get(`/api/pos-payments/admin/${section}`).then(setData).catch(() => {});
  }, [section]);

  async function saveNumbering(e) {
    e.preventDefault();
    await api.put('/api/pos-payments/admin/numbering', numForm);
    setMsg('Payment numbering prefixes saved.');
  }

  return (
    <div>
      <PosNav />
      <PageHeader title={`Payment Administration — ${section.charAt(0).toUpperCase() + section.slice(1)}`} subtitle="Central payment provider, bank account, fee, approval & numbering configuration" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      {!data ? <div className="hot-card">Loading...</div> : section === 'gateways' ? (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Provider</th><th>Channel</th><th>Mode</th><th>Fee %</th><th>Status</th><th>Notes</th></tr></thead><tbody>{(data.gateways || []).map((g) => <tr key={g.id}><td><strong>{g.code}</strong></td><td>{g.provider_name}</td><td>{g.channel}</td><td>{g.mode}</td><td>{g.fee_pct}%</td><td><StatusBadge status={g.status} /></td><td style={{ fontSize: '0.76rem', color: '#6B6A65' }}>{g.notes}</td></tr>)}</tbody></table></div>
      ) : section === 'banks' ? (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Bank</th><th>Branch</th><th>Account Name</th><th>Account #</th><th>Currency</th><th>Status</th></tr></thead><tbody>{(data.banks || []).map((b) => <tr key={b.id}><td><strong>{b.bank_name}</strong></td><td>{b.branch}</td><td>{b.account_name}</td><td><code>{b.account_no}</code></td><td>{b.currency}</td><td><StatusBadge status={b.status} /></td></tr>)}</tbody></table></div>
      ) : section === 'fees' ? (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Method</th><th>Fee Type</th><th>Fee Value</th><th>Paid By</th><th>Status</th></tr></thead><tbody>{(data.fees || []).map((f) => <tr key={f.id}><td><strong>{f.method_name}</strong></td><td>{f.fee_type}</td><td>{f.fee_value}%</td><td>{f.paid_by}</td><td><StatusBadge status={f.status} /></td></tr>)}</tbody></table></div>
      ) : section === 'approvals' ? (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Rule</th><th>Applies To</th><th>Threshold (LKR)</th><th>Approver Role</th><th>Status</th></tr></thead><tbody>{(data.rules || []).map((r) => <tr key={r.id}><td><strong><ShieldCheck size={13} /> {r.rule_name}</strong></td><td>{r.applies_to}</td><td>{formatLKR(r.threshold_lkr)}</td><td>{r.approver_role}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
      ) : numForm ? (
        <form className="hot-card" style={{ maxWidth: 620 }} onSubmit={saveNumbering}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {['receipt_prefix', 'advance_prefix', 'credit_prefix', 'settlement_prefix', 'refund_prefix', 'voucher_prefix'].map((k) => (
              <div key={k} className="hot-field"><label>{k.replace(/_/g, ' ').toUpperCase()}</label><input value={numForm[k] || ''} onChange={(e) => setNumForm({ ...numForm, [k]: e.target.value })} /></div>
            ))}
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Save Numbering</button>
        </form>
      ) : null}
    </div>
  );
}
