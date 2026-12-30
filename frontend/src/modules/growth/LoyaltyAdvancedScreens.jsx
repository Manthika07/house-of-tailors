import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { LoyaltyNav } from './LoyaltyScreens';

// ---------------- EARN RULES (/loyalty/earn-rules) ----------------
export function LoyaltyEarnRulesScreen() {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', ruleType: 'Spend Ratio', pointsPerUnit: 1, spendUnitLkr: 100, tierScope: 'All Tiers', garmentCategory: 'All Products', multiplier: 1.0 });
  const load = () => api.get('/api/growth/loyalty/earn-rules').then((d) => setRules(d.rules || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/growth/loyalty/earn-rules', form); setForm({ ...form, code: '', name: '' }); load(); }
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Earn Points Rules" subtitle="Configure points earned per LKR spent, category bonuses and tier multipliers" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Rule</th><th>Rate</th><th>Category</th><th>Multiplier</th></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td><strong>{r.code}</strong></td><td>{r.name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.rule_type}</div></td><td>{r.points_per_unit} pt / {formatLKR(r.spend_unit_lkr)}</td><td>{r.garment_category}</td><td><strong>{r.multiplier}×</strong></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Add Earn Rule</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Points / Unit</label><input type="number" step="0.5" value={form.pointsPerUnit} onChange={(e) => setForm({ ...form, pointsPerUnit: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Per Spend (LKR)</label><input type="number" value={form.spendUnitLkr} onChange={(e) => setForm({ ...form, spendUnitLkr: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Garment Category</label><input value={form.garmentCategory} onChange={(e) => setForm({ ...form, garmentCategory: e.target.value })} /></div>
            <div className="hot-field"><label>Multiplier</label><input type="number" step="0.25" value={form.multiplier} onChange={(e) => setForm({ ...form, multiplier: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Add Rule</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- REDEEM RULES (/loyalty/redeem-rules) ----------------
export function LoyaltyRedeemRulesScreen() {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', redemptionType: 'Invoice Discount', pointsValueLkr: 5, minPoints: 50, maxPointsPerInvoice: 1000, maxPctOfInvoice: 20 });
  const load = () => api.get('/api/growth/loyalty/redeem-rules').then((d) => setRules(d.rules || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/growth/loyalty/redeem-rules', form); setForm({ ...form, code: '', name: '' }); load(); }
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Redeem Points Rules" subtitle="Control minimum points, LKR value per point, invoice caps and expiry checks" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Rule</th><th>Value / Pt</th><th>Min Pts</th><th>Max / Invoice</th><th>Max %</th></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td><strong>{r.code}</strong></td><td>{r.name}</td><td>{formatLKR(r.points_value_lkr)}</td><td>{r.min_points}</td><td>{r.max_points_per_invoice}</td><td>{r.max_pct_of_invoice}%</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Add Redeem Rule</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>LKR / Point</label><input type="number" value={form.pointsValueLkr} onChange={(e) => setForm({ ...form, pointsValueLkr: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Min Points</label><input type="number" value={form.minPoints} onChange={(e) => setForm({ ...form, minPoints: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Max / Invoice</label><input type="number" value={form.maxPointsPerInvoice} onChange={(e) => setForm({ ...form, maxPointsPerInvoice: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Max % Invoice</label><input type="number" value={form.maxPctOfInvoice} onChange={(e) => setForm({ ...form, maxPctOfInvoice: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Add Rule</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- REWARD / BONUS / BIRTHDAY / ANNIVERSARY CAMPAIGNS ----------------
export function LoyaltyCampaignsScreen({ kind = '', title = 'Loyalty Campaigns', subtitle = 'Bonus multipliers, birthday & anniversary reward events' }) {
  const [campaigns, setCampaigns] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', campaignKind: kind || 'Bonus Points', multiplier: 2, bonusPoints: 0, startDate: '2027-01-01', endDate: '2027-03-31', description: '' });
  const load = () => api.get(`/api/growth/loyalty/campaigns?kind=${encodeURIComponent(kind)}`).then((d) => setCampaigns(d.campaigns || [])).catch(() => {});
  useEffect(() => { load(); }, [kind]);
  async function save(e) { e.preventDefault(); await api.post('/api/growth/loyalty/campaigns', form); setForm({ ...form, code: '', name: '' }); load(); }
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title={title} subtitle={subtitle} />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Campaign</th><th>Kind</th><th>Multiplier / Bonus</th><th>Dates</th><th>Status</th></tr></thead><tbody>{campaigns.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No campaigns in this category yet.</td></tr> : campaigns.map((c) => <tr key={c.id}><td><strong>{c.code}</strong></td><td>{c.name}</td><td>{c.campaign_kind}</td><td>{c.multiplier}× / +{c.bonus_points} pts</td><td>{c.start_date} → {c.end_date}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Create {kind || 'Loyalty'} Campaign</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Multiplier</label><input type="number" step="0.5" value={form.multiplier} onChange={(e) => setForm({ ...form, multiplier: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Bonus Points</label><input type="number" value={form.bonusPoints} onChange={(e) => setForm({ ...form, bonusPoints: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Start</label><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div className="hot-field"><label>End</label><input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Create Campaign</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- POINTS EXPIRY (/loyalty/expiry) ----------------
export function LoyaltyExpiryScreen() {
  const [records, setRecords] = useState([]);
  useEffect(() => { api.get('/api/growth/loyalty/expiry').then((d) => setRecords(d.records || [])).catch(() => {}); }, []);
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Points Expiry Management" subtitle="Scheduled point expirations preventing redemption of expired points" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Customer</th><th>Code</th><th>Phone</th><th>Points Expiring</th><th>Expiry Date</th><th>Status</th></tr></thead><tbody>{records.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1rem', color: '#6B6A65' }}>No upcoming expirations recorded.</td></tr> : records.map((r) => <tr key={r.id}><td><strong>{r.full_name}</strong></td><td>{r.customer_code}</td><td>{r.phone}</td><td><strong>{r.points} pts</strong></td><td>{r.expiry_date}</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}

// ---------------- MANUAL ADJUSTMENTS (/loyalty/adjustments) ----------------
export function LoyaltyAdjustmentsScreen() {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ customerId: '', txType: 'Manual Adjustment', points: 50, reason: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.get('/api/growth/loyalty/members').then((d) => { setMembers(d.members || []); if (d.members?.[0] && !form.customerId) setForm((f) => ({ ...f, customerId: d.members[0].customer_id })); });
  useEffect(() => { load(); }, []);
  async function submit(e) {
    e.preventDefault(); setMsg(''); setErr('');
    try { const r = await api.post('/api/growth/loyalty/points/adjust', form); setMsg(`Ledger updated. New balance: ${r.balance} pts.`); setForm({ ...form, reason: '' }); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Authorised Loyalty Adjustments" subtitle="All adjustments append to the immutable points ledger (negative balances blocked)" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 620 }} onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Member *</label><select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>{members.map((m) => <option key={m.customer_id} value={m.customer_id}>{m.full_name} — {m.points_balance} pts ({m.tier_name})</option>)}</select></div>
          <div className="hot-field"><label>Adjustment Type</label><select value={form.txType} onChange={(e) => setForm({ ...form, txType: e.target.value })}><option>Manual Adjustment</option><option>Bonus Award</option><option>Refund Reversal</option><option>Correction</option></select></div>
          <div className="hot-field"><label>Points (+ or −) *</label><input type="number" required value={form.points} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Reason (Required for Audit) *</label><input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Explain why points are adjusted..." /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Post Ledger Entry</button>
      </form>
    </div>
  );
}

// ---------------- SEGMENTATION (/loyalty/segments) & ANALYTICS ----------------
export function LoyaltySegmentsScreen() {
  const [data, setData] = useState({ segments: [], totalMembers: 0 });
  useEffect(() => { api.get('/api/growth/loyalty/segments').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Loyalty Segmentation" subtitle={`Live engagement grouping across ${data.totalMembers} enrolled members`} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
        {data.segments.map((s) => (
          <div key={s.name} className="hot-card" style={{ borderTop: '4px solid #C49A3A' }}>
            <h3 style={{ marginTop: 0 }}>{s.name}</h3>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#171717' }}>{s.count}</div>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', marginTop: '0.4rem' }}>Recommended: {s.action}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoyaltyAnalyticsScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/loyalty/analytics').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading loyalty analytics...</div>;
  return (
    <div>
      <LoyaltyNav />
      <PageHeader title="Loyalty Analytics" subtitle="Points liability, tier distribution and redemption trends from the live ledger" />
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Points & Liability by Tier</h3>
        <table className="hot-table">
          <thead><tr><th>Tier</th><th>Members</th><th>Available Balance</th><th>Lifetime Earned</th><th>Lifetime Redeemed</th></tr></thead>
          <tbody>{data.byTier.map((t) => <tr key={t.tier_name}><td><strong>{t.tier_name}</strong></td><td>{t.members}</td><td><strong>{t.balance} pts</strong></td><td>{t.earned} pts</td><td>{t.redeemed} pts</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
