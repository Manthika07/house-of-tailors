import { useEffect, useState } from 'react';
import { Award, CheckCircle2, CreditCard, Crown, Plus, Printer, RefreshCw, ShieldAlert, UserPlus } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

const MEMBER_TABS = [
  { label: 'Dashboard', path: '/membership/dashboard' },
  { label: 'All Members', path: '/membership/members' },
  { label: 'Register', path: '/membership/register' },
  { label: 'Plans', path: '/membership/plans' },
  { label: 'Tiers', path: '/membership/tiers' },
  { label: 'Benefits', path: '/membership/benefits' },
  { label: 'Cards', path: '/membership/cards' },
  { label: 'Applications', path: '/membership/applications' },
  { label: 'Renewals', path: '/membership/renewals' },
  { label: 'Upgrades', path: '/membership/upgrades' },
  { label: 'Downgrades', path: '/membership/downgrades' },
  { label: 'Expiry', path: '/membership/expiry' },
  { label: 'Payments', path: '/membership/payments' },
  { label: 'Approvals', path: '/membership/approvals' },
  { label: 'Analytics', path: '/membership/analytics' },
  { label: 'History', path: '/membership/history' },
  { label: 'Inactive', path: '/membership/inactive' },
];

export function MembershipNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {MEMBER_TABS.map((t) => {
          const isActive = t.path === '/membership/cards' ? path.startsWith('/membership/cards') : path === t.path;
          return (
            <button key={t.path} type="button" className={`om-nav-tab ${isActive ? 'active' : ''}`} onClick={() => navigate(t.path)}>
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const CARD_THEMES = {
  silver: { bg: 'linear-gradient(135deg, #2D3136 0%, #525860 55%, #23262B 100%)', accent: '#E2E6EC', badge: '#CBD5E1' },
  gold: { bg: 'linear-gradient(135deg, #171717 0%, #302615 55%, #1A1610 100%)', accent: '#C49A3A', badge: '#E6C66A' },
  platinum: { bg: 'linear-gradient(135deg, #1A1F24 0%, #3B4652 55%, #15191D 100%)', accent: '#E5E7EB', badge: '#F3F4F6' },
  vip: { bg: 'linear-gradient(135deg, #0D0D0D 0%, #261C0E 50%, #4A3512 100%)', accent: '#F0C95A', badge: '#FDE68A' },
};

export function LuxuryMembershipCard({ tierName = 'Gold', memberNo = 'HOT-MB-000101', holderName = 'Member Name', validUntil = '2027-12-31', theme = 'gold', status = 'Active' }) {
  const t = CARD_THEMES[String(theme || tierName).toLowerCase()] || CARD_THEMES.gold;
  return (
    <div style={{ background: t.bg, color: '#FFFFFF', borderRadius: 16, padding: '1.35rem 1.5rem', border: `1.5px solid ${t.accent}`, boxShadow: '0 14px 30px rgba(0,0,0,0.28)', maxWidth: 400, position: 'relative', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <BrandLogo size={36} />
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, letterSpacing: '0.12em', color: t.accent }}>HOUSE OF TAILORS</div>
            <div style={{ fontSize: '0.62rem', letterSpacing: '0.16em', color: '#D6D2C9' }}>ESTABLISHED SINCE 1977</div>
          </div>
        </div>
        <span style={{ fontSize: '0.66rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#171717', background: t.badge, padding: '0.2rem 0.55rem', borderRadius: 999 }}>
          {tierName}
        </span>
      </div>
      <div style={{ fontFamily: "'Courier New', monospace", fontSize: '1.12rem', fontWeight: 800, letterSpacing: '0.14em', color: t.accent, marginBottom: '0.9rem' }}>
        {memberNo}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ fontSize: '0.6rem', color: '#BDB8AC', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Member Name</div>
          <div style={{ fontSize: '0.98rem', fontWeight: 700 }}>{holderName}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.6rem', color: '#BDB8AC', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Valid Thru</div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: t.accent }}>{validUntil}</div>
          <div style={{ fontSize: '0.6rem', color: status === 'Active' ? '#7AE582' : '#FDA29B', fontWeight: 700 }}>{status}</div>
        </div>
      </div>
    </div>
  );
}

// ---------------- 1. DASHBOARD ----------------
export function MembershipDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/membership/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Membership Dashboard...</div>;
  const k = data.kpis;
  return (
    <div>
      <MembershipNav />
      <PageHeader
        title="Membership Dashboard"
        subtitle="Manage House of Tailors plans, tiers (Silver / Gold / Platinum / VIP), privileges & subscriptions"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/membership/cards')}><CreditCard size={14} /> Cards</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/membership/register')}><UserPlus size={14} /> Register Member</button>
          </>
        }
      />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold" onClick={() => navigate('/membership/members')}><div className="om-kpi-label"><Crown size={13} /> Total Members</div><div className="om-kpi-val">{k.totalMembers}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label"><CheckCircle2 size={13} /> Active Members</div><div className="om-kpi-val">{k.activeMembers}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/membership/expiry')}><div className="om-kpi-label"><RefreshCw size={13} /> Expiring (30d)</div><div className="om-kpi-val">{k.expiringSoon}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/membership/expiry')}><div className="om-kpi-label"><ShieldAlert size={13} /> Expired</div><div className="om-kpi-val">{k.expired}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/membership/approvals')}><div className="om-kpi-label"><Award size={13} /> Pending Approvals</div><div className="om-kpi-val">{k.pendingApprovals}</div></div>
        <div className="om-kpi-card green" onClick={() => navigate('/membership/payments')}><div className="om-kpi-label"><CreditCard size={13} /> Revenue</div><div className="om-kpi-val" style={{ fontSize: '1.15rem' }}>{formatLKR(k.membershipRevenue)}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Members by Tier</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {data.tierBreakdown.map((tb) => {
              const pct = k.totalMembers ? Math.round((tb.count / k.totalMembers) * 100) : 0;
              return (
                <div key={tb.code} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 70px', gap: '0.6rem', alignItems: 'center', fontSize: '0.84rem' }}>
                  <strong>{tb.tier}</strong>
                  <div style={{ height: 10, background: '#F1EFE8', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, #C49A3A, #171717)', borderRadius: 99 }} />
                  </div>
                  <span style={{ textAlign: 'right', color: '#5C5951' }}>{tb.count} ({tb.activeCount} act)</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recent Members</h3>
          <table className="hot-table">
            <thead><tr><th>Member #</th><th>Customer</th><th>Tier</th><th>Valid Thru</th><th>Status</th></tr></thead>
            <tbody>
              {data.recentMembers.map((m) => (
                <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/membership/members/${m.id}`)}>
                  <td><strong>{m.member_no}</strong></td>
                  <td>{m.full_name}</td>
                  <td>{m.tier_name} ({m.discount_pct}%)</td>
                  <td>{m.end_date}</td>
                  <td><StatusBadge status={m.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- 2. ALL MEMBERS / INACTIVE ----------------
export function MembershipMembersScreen({ statusFilter = '', title = 'All Members' }) {
  const { navigate } = useRouter();
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const load = () => api.get(`/api/membership/members?status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`).then((d) => setMembers(d.members || [])).catch(() => {});
  useEffect(() => { load(); }, [statusFilter]);

  return (
    <div>
      <MembershipNav />
      <PageHeader
        title={title}
        subtitle="Central directory linked to master Customer Management records"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/membership/register')}><Plus size={14} /> Register New Member</button>}
      />
      <div className="hot-card" style={{ marginBottom: '0.85rem', display: 'flex', gap: '0.5rem' }}>
        <input className="hot-input" style={{ maxWidth: 320 }} placeholder="Search member #, name, phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" className="btn-dark btn-sm" onClick={load}>Filter</button>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Member #</th><th>Customer</th><th>Plan</th><th>Tier</th><th>Discount</th><th>Valid Period</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {members.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.5rem' }}>No members matching this view.</td></tr> : members.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.member_no}</strong></td>
                <td>{m.full_name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{m.phone}</div></td>
                <td>{m.plan_name}</td>
                <td><strong>{m.tier_name}</strong></td>
                <td>{m.discount_pct}%</td>
                <td>{m.start_date} → {m.end_date}</td>
                <td><StatusBadge status={m.status} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/membership/members/${m.id}`)}>View</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 3. REGISTER NEW MEMBER ----------------
export function MembershipRegisterScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ customerId: '', planId: '', branchName: 'Colombo 07 - Flagship', startDate: new Date().toISOString().slice(0, 10), paymentMethod: 'Card', autoRenew: true, notes: '' });
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/customers').then((d) => setCustomers(d.customers || d || [])).catch(() => {});
    api.get('/api/membership/plans').then((d) => {
      setPlans(d.plans || []);
      if (d.plans?.[0]?.id) setForm((f) => ({ ...f, planId: d.plans[0].id }));
    }).catch(() => {});
  }, []);

  const selectedPlan = plans.find((p) => p.id === form.planId);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.post('/api/membership/register', { ...form, feePaid: selectedPlan?.fee_lkr || 0 });
      navigate(`/membership/members/${res.member.id}`);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <MembershipNav />
      <PageHeader title="Register New Member" subtitle="Enroll an existing customer into a House of Tailors membership plan & issue their card" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <form className="hot-card" onSubmit={submit}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Customer *</label>
              <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
              </select>
            </div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Membership Plan *</label>
              <select required value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.tier_name} ({formatLKR(p.fee_lkr)} / {p.validity_months}m)</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Start Date</label><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div className="hot-field"><label>Payment Method</label><select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}><option>Cash</option><option>Card</option><option>Bank Transfer</option></select></div>
            <div className="hot-field"><label>Branch</label><select value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })}><option>Colombo 07 - Flagship</option><option>Colombo 03 - Liberty</option></select></div>
            <div className="hot-field" style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: '1.4rem' }}>
              <input type="checkbox" checked={form.autoRenew} onChange={(e) => setForm({ ...form, autoRenew: e.target.checked })} />
              <label style={{ margin: 0 }}>Enable Auto-Renew</label>
            </div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Enrollment Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: '1rem' }}>
            <button type="button" className="btn-outline" onClick={() => navigate('/membership/members')}>Cancel</button>
            <button type="submit" className="btn-gold">Enroll & Issue Card</button>
          </div>
        </form>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Card Preview</h3>
          <LuxuryMembershipCard
            tierName={selectedPlan?.tier_name || 'Silver'}
            holderName={customers.find((c) => c.id === form.customerId)?.full_name || 'Example Customer'}
            memberNo="HOT-MB-AUTO"
            validUntil={form.startDate ? `${Number(form.startDate.slice(0, 4)) + 1}${form.startDate.slice(4)}` : '2027-12-31'}
            theme={selectedPlan?.card_theme || 'gold'}
          />
          {selectedPlan && (
            <div style={{ marginTop: '1rem', fontSize: '0.82rem', color: '#4B4840', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div><strong>Plan Fee:</strong> {formatLKR(selectedPlan.fee_lkr)}</div>
              <div><strong>Discount Privilege:</strong> {selectedPlan.discount_pct}%</div>
              <div><strong>Reward Multiplier:</strong> {selectedPlan.reward_multiplier}× points</div>
              <div><strong>Free Alterations:</strong> {selectedPlan.free_alterations} / year</div>
              <div><strong>Delivery Benefit:</strong> {selectedPlan.doorstep_delivery_benefit}</div>
              {selectedPlan.requires_approval === 1 && <div style={{ color: '#9B7520', fontWeight: 700 }}>Note: This plan requires manager approval before activation.</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- 4. MEMBER PROFILE ----------------
export function MembershipMemberProfileScreen({ memberId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get(`/api/membership/members/${memberId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [memberId]);

  async function updateStatus(status) {
    setErr(''); setMsg('');
    try {
      await api.put(`/api/membership/members/${data.member.id}/status`, { status, reason });
      setMsg(`Membership status changed to ${status}.`);
      setReason('');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function renewNow() {
    setErr(''); setMsg('');
    try {
      const res = await api.post('/api/membership/renewals', { memberId: data.member.id, months: 12, feeLkr: data.member.fee_lkr || 0, paymentMethod: 'Card' });
      setMsg(`Renewed (${res.renewalNo}) through ${res.newEndDate}.`);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading member profile...</div>;
  const m = data.member;

  return (
    <div>
      <MembershipNav />
      <PageHeader
        title={`${m.full_name} — ${m.member_no}`}
        subtitle={`${m.plan_name} • ${m.tier_name} Tier (${m.discount_pct}% perk)`}
        actions={
          <>
            <button type="button" className="btn-outline no-print" onClick={() => window.print()}><Printer size={14} /> Print Card</button>
            <button type="button" className="btn-outline no-print" onClick={() => navigate(`/customers/${m.customer_id}`)}>Customer Profile</button>
            <button type="button" className="btn-gold no-print" onClick={renewNow}><RefreshCw size={14} /> Renew 12m</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <LuxuryMembershipCard
            tierName={m.tier_name}
            memberNo={m.member_no}
            holderName={m.full_name}
            validUntil={m.end_date}
            theme={m.card_theme}
            status={m.status}
          />
          <div style={{ marginTop: '0.9rem', fontSize: '0.82rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
            <div><strong>Status:</strong> <StatusBadge status={m.status} /></div>
            <div><strong>Valid:</strong> {m.start_date} → {m.end_date}</div>
            <div><strong>Points Multiplier:</strong> {m.points_multiplier}×</div>
            <div><strong>Alterations:</strong> {m.alterations_used}/{m.free_alterations_per_year}</div>
            <div><strong>Delivery:</strong> {m.doorstep_delivery_perk}</div>
            <div><strong>Loyalty Pts:</strong> {m.loyalty_points || 0}</div>
          </div>
        </div>

        <div className="hot-card no-print">
          <h3 style={{ marginTop: 0 }}>Lifecycle Controls</h3>
          <div className="hot-field" style={{ marginBottom: '0.7rem' }}>
            <label>Reason (required for status changes)</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Customer requested pause or policy violation" />
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn-gold btn-sm" onClick={() => updateStatus('Active')}>Activate</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => updateStatus('Suspended')}>Suspend</button>
            <button type="button" className="btn-outline btn-sm" style={{ color: '#B42318' }} onClick={() => updateStatus('Cancelled')}>Cancel Membership</button>
          </div>
          <hr style={{ border: 0, borderTop: '1px solid #ECE8DF', margin: '1rem 0' }} />
          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <button type="button" className="btn-dark btn-sm" onClick={() => navigate('/membership/upgrades')}>Upgrade Tier</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/membership/downgrades')}>Downgrade Tier</button>
          </div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Membership Payments</h3>
          <table className="hot-table">
            <thead><tr><th>Receipt #</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id}><td><strong>{p.receipt_no}</strong></td><td>{p.payment_type}</td><td>{p.method}</td><td>{formatLKR(p.amount)}</td><td>{String(p.paid_at).slice(0, 10)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Audit History</h3>
          <table className="hot-table">
            <thead><tr><th>Event</th><th>Change</th><th>Reason</th><th>By</th></tr></thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id}><td><strong>{h.event_type}</strong></td><td>{h.old_value} → {h.new_value}</td><td>{h.reason}</td><td>{h.actor}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
