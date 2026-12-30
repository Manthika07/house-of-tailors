import { useEffect, useState } from 'react';
import { Award, Crown, Gift, Plus, Star, Users } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

const LOYAL_NAV = [
  { label: 'Dashboard', path: '/loyalty/dashboard' },
  { label: 'Members', path: '/loyalty/members' },
  { label: 'Points', path: '/loyalty/points' },
  { label: 'Earn Rules', path: '/loyalty/earn-rules' },
  { label: 'Redeem Rules', path: '/loyalty/redeem-rules' },
  { label: 'Rewards', path: '/loyalty/rewards' },
  { label: 'Reward Camps', path: '/loyalty/reward-campaigns' },
  { label: 'Bonus Pts', path: '/loyalty/bonus-points' },
  { label: 'Birthday', path: '/loyalty/birthday-rewards' },
  { label: 'Anniversary', path: '/loyalty/anniversary-rewards' },
  { label: 'Transactions', path: '/loyalty/transactions' },
  { label: 'Expiry', path: '/loyalty/expiry' },
  { label: 'Adjustments', path: '/loyalty/adjustments' },
  { label: 'Segments', path: '/loyalty/segments' },
  { label: 'Tiers', path: '/loyalty/tiers' },
  { label: 'Analytics', path: '/loyalty/analytics' },
  { label: 'History', path: '/loyalty/history' },
];

export function LoyaltyNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {LOYAL_NAV.map((it) => (
          <button key={it.path} type="button" className={`om-nav-tab ${path === it.path ? 'active' : ''}`} onClick={() => navigate(it.path)}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LoyaltyDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/loyalty/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Loyalty Dashboard...</div>;
  const { kpis, tiers, rewards } = data;
  const cards = [
    { label: 'Total Members', value: kpis.totalMembers, icon: Users },
    { label: 'Active Members', value: kpis.activeMembers, icon: Star },
    { label: 'VIP (Gold/Platinum)', value: kpis.vipMembers, icon: Crown },
    { label: 'Points Earned', value: kpis.totalPointsEarned.toLocaleString(), icon: Award },
    { label: 'Points Redeemed', value: kpis.totalPointsRedeemed.toLocaleString(), icon: Gift },
    { label: 'Outstanding Points', value: kpis.outstandingPoints.toLocaleString(), icon: Star },
  ];
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Customer Loyalty Dashboard" subtitle="Tiered membership programme, immutable points ledger & member rewards" actions={<button type="button" className="btn-gold" onClick={() => navigate('/loyalty/members')}>View Members</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => { const Icon = c.icon; return <div key={c.label} className="om-kpi-card"><div className="om-kpi-icon"><Icon size={17} /></div><div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value">{c.value}</div></div></div>; })}
      </div>
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Membership Tiers</h3>
          {tiers.map((t) => <div key={t.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.55rem 0', display: 'flex', justifyContent: 'space-between' }}><div><strong>{t.name}</strong><div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{t.benefits}</div></div><span className="badge badge-gold">{t.discount_pct}% Off • {t.points_multiplier}×</span></div>)}
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Active Rewards Catalogue</h3>
          {rewards.map((r) => <div key={r.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.55rem 0', display: 'flex', justifyContent: 'space-between' }}><div><strong>{r.name}</strong><div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{r.description}</div></div><span className="badge badge-green">{r.points_required} pts</span></div>)}
        </div>
      </div>
    </div>
  );
}

export function LoyaltyMembersScreen() {
  const { navigate } = useRouter();
  const [members, setMembers] = useState([]);
  useEffect(() => { api.get('/api/growth/loyalty/members').then((d) => setMembers(d.members || [])).catch(() => {}); }, []);
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Loyalty Members" subtitle="Linked directly to Customer Management — zero duplicate customer records" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Member #</th><th>Customer</th><th>Tier</th><th>Discount</th><th>Points Balance</th><th>Lifetime Earned</th><th>Expiry</th><th>Action</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td><strong>{m.member_no}</strong></td><td>{m.full_name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{m.phone}</div></td>
                <td><span className="badge badge-gold">{m.tier_name}</span></td><td>{m.discount_pct}%</td>
                <td><strong>{m.points_balance} pts</strong></td><td>{m.lifetime_earned} pts</td><td>{m.expiry_date}</td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/loyalty/members/${m.customer_id}`)}>Ledger</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LoyaltyMemberDetailScreen({ customerId }) {
  const [data, setData] = useState(null);
  const [pts, setPts] = useState(50);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.get(`/api/growth/loyalty/members/${customerId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [customerId]);

  async function adjust(e) {
    e.preventDefault(); setErr('');
    try {
      await api.post('/api/growth/loyalty/points/adjust', { customerId, points: Number(pts), reason });
      setReason('');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading member...</div>;
  const { member: m, ledger } = data;
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title={`${m.full_name} — ${m.tier_name} Member`} subtitle={`${m.member_no} • Available: ${m.points_balance} pts (${m.discount_pct}% eligible discount)`} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <form className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }} onSubmit={adjust}>
        <div className="hot-field" style={{ width: 120 }}><label>Points (+/-)</label><input type="number" required value={pts} onChange={(e) => setPts(e.target.value)} /></div>
        <div className="hot-field" style={{ flex: 1 }}><label>Audit Reason *</label><input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Bonus points / refund reversal" /></div>
        <button type="submit" className="btn-gold btn-sm">Post Ledger Entry</button>
      </form>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Type</th><th>Points</th><th>Balance After</th><th>Reason</th><th>Actor</th><th>Date</th></tr></thead>
          <tbody>{ledger.map((l) => <tr key={l.id}><td>{l.tx_type}</td><td style={{ fontWeight: 700, color: l.points >= 0 ? '#1F7A2B' : '#B42318' }}>{l.points > 0 ? `+${l.points}` : l.points}</td><td>{l.balance_after} pts</td><td>{l.reason}</td><td>{l.actor}</td><td>{String(l.created_at).slice(0, 16)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function LoyaltyTiersScreen() {
  const [tiers, setTiers] = useState([]);
  useEffect(() => { api.get('/api/growth/loyalty/tiers').then((d) => setTiers(d.tiers || [])).catch(() => {}); }, []);
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Membership Tiers" subtitle="Configurable Silver, Gold & Platinum rules — never hardcoded" />
      <div className="hot-grid-3">
        {tiers.map((t) => (
          <div key={t.id} className="hot-card" style={{ borderTop: '4px solid #C49A3A' }}>
            <h3 style={{ marginTop: 0 }}>{t.name}</h3>
            <p><strong>Min Lifetime Spend:</strong> {formatLKR(t.min_lifetime_spend)}</p>
            <p><strong>Eligible Discount:</strong> {t.discount_pct}%</p>
            <p><strong>Points Multiplier:</strong> {t.points_multiplier}×</p>
            <p style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{t.benefits}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoyaltyRewardsScreen() {
  const [rewards, setRewards] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', pointsRequired: 100, valueLkr: 500, description: '' });
  const load = () => api.get('/api/growth/loyalty/rewards').then((d) => setRewards(d.rewards || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/growth/loyalty/rewards', form); setForm({ code: '', name: '', pointsRequired: 100, valueLkr: 500, description: '' }); load(); }
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Rewards & Benefits" subtitle="Vouchers and complimentary services redeemable in POS" />
      <form className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }} onSubmit={save}>
        <div className="hot-field" style={{ width: 120 }}><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="RWD-VIP" /></div>
        <div className="hot-field" style={{ flex: 1 }}><label>Reward Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="hot-field" style={{ width: 110 }}><label>Pts Needed</label><input type="number" value={form.pointsRequired} onChange={(e) => setForm({ ...form, pointsRequired: Number(e.target.value) })} /></div>
        <div className="hot-field" style={{ width: 110 }}><label>Value LKR</label><input type="number" value={form.valueLkr} onChange={(e) => setForm({ ...form, valueLkr: Number(e.target.value) })} /></div>
        <button type="submit" className="btn-gold btn-sm">Add Reward</button>
      </form>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Reward</th><th>Type</th><th>Points</th><th>Value</th><th>Status</th></tr></thead>
          <tbody>{rewards.map((r) => <tr key={r.id}><td><strong>{r.code}</strong></td><td>{r.name}</td><td>{r.reward_type}</td><td>{r.points_required} pts</td><td>{formatLKR(r.value_lkr)}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function LoyaltyTransactionsScreen() {
  const [ledger, setLedger] = useState([]);
  useEffect(() => { api.get('/api/growth/loyalty/transactions').then((d) => setLedger(d.ledger || [])).catch(() => {}); }, []);
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Loyalty Points Ledger" subtitle="Every earn, redeem, adjustment & refund reversal is recorded immutably" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Customer</th><th>Type</th><th>Points</th><th>Balance After</th><th>Reason</th><th>Actor</th><th>Date</th></tr></thead>
          <tbody>{ledger.map((l) => <tr key={l.id}><td><strong>{l.full_name}</strong></td><td>{l.tx_type}</td><td style={{ fontWeight: 700, color: l.points >= 0 ? '#1F7A2B' : '#B42318' }}>{l.points > 0 ? `+${l.points}` : l.points}</td><td>{l.balance_after} pts</td><td>{l.reason}</td><td>{l.actor}</td><td>{String(l.created_at).slice(0, 16)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
