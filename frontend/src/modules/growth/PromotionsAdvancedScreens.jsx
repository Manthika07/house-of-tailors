import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { PromoNav } from './PromotionsScreens';

// ---------------- COUPONS (/promotions/coupons) ----------------
export function PromoCouponsScreen() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState({ code: '', discountType: 'Percentage', discountValue: 10, minPurchase: 5000, maxDiscount: 5000, usageLimit: 100, expiresAt: '2027-06-30' });
  const [err, setErr] = useState('');
  const load = () => api.get('/api/growth/promotions-ext/coupons').then((d) => setCoupons(d.coupons || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function submit(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/api/growth/promotions-ext/coupons', form); setForm({ ...form, code: '' }); load(); } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <PromoNav />
      <PageHeader title="Coupon & Promo Codes" subtitle="Create, monitor and validate checkout coupon codes" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Discount</th><th>Min Spend</th><th>Usage</th><th>Expires</th><th>Status</th></tr></thead>
            <tbody>{coupons.map((c) => <tr key={c.id}><td><strong>{c.code}</strong></td><td>{c.discount_type === 'Percentage' ? `${c.discount_value}%` : formatLKR(c.discount_value)}</td><td>{formatLKR(c.min_purchase)}</td><td>{c.used_count}/{c.usage_limit || '∞'}</td><td>{c.expires_at || '—'}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody>
          </table>
        </div>
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>Create Coupon Code</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="SUIT15" /></div>
            <div className="hot-field"><label>Type</label><select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}><option>Percentage</option><option>Fixed</option></select></div>
            <div className="hot-field"><label>Value</label><input type="number" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Min Purchase</label><input type="number" value={form.minPurchase} onChange={(e) => setForm({ ...form, minPurchase: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Usage Limit</label><input type="number" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Expires At</label><input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Add Coupon</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- DISCOUNT RULES (/promotions/discount-rules) ----------------
export function PromoDiscountRulesScreen() {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', ruleType: 'Cart Threshold', conditionText: '', discountType: 'Percentage', discountValue: 5, minPurchase: 10000, priority: 10, isStackable: false });
  const load = () => api.get('/api/growth/promotions-ext/discount-rules').then((d) => setRules(d.rules || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); await api.post('/api/growth/promotions-ext/discount-rules', form); setForm({ ...form, code: '', name: '', conditionText: '' }); load(); }
  return (
    <div>
      <PromoNav />
      <PageHeader title="Automated Discount Rules" subtitle="Priority-ordered conditions controlling automated POS discount eligibility & stacking" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Priority</th><th>Code</th><th>Rule</th><th>Condition</th><th>Discount</th><th>Stack?</th></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td><strong>#{r.priority}</strong></td><td>{r.code}</td><td><strong>{r.name}</strong><div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.rule_type}</div></td><td>{r.condition_text}</td><td>{r.discount_type === 'Percentage' ? `${r.discount_value}%` : formatLKR(r.discount_value)}</td><td>{r.is_stackable ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>New Discount Rule</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Rule Type</label><select value={form.ruleType} onChange={(e) => setForm({ ...form, ruleType: e.target.value })}><option>Cart Threshold</option><option>Bundle Discount</option><option>Buy X Get Y</option><option>First Purchase</option><option>Category Discount</option></select></div>
            <div className="hot-field"><label>Priority</label><input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Condition</label><input value={form.conditionText} onChange={(e) => setForm({ ...form, conditionText: e.target.value })} placeholder="e.g., Buy 2 formal suits" /></div>
            <div className="hot-field"><label>Discount Value</label><input type="number" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: '1.3rem' }}><input type="checkbox" checked={form.isStackable} onChange={(e) => setForm({ ...form, isStackable: e.target.checked })} /><label style={{ margin: 0 }}>Stackable</label></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Save Rule</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- AUDIENCES (/promotions/audiences) ----------------
export function PromoAudiencesScreen() {
  const [audiences, setAudiences] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', criteriaSummary: '', minSpend: 0, targetTier: 'Any' });
  const load = () => api.get('/api/growth/promotions-ext/audiences').then((d) => setAudiences(d.audiences || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); await api.post('/api/growth/promotions-ext/audiences', form); setForm({ code: '', name: '', criteriaSummary: '', minSpend: 0, targetTier: 'Any' }); load(); }
  return (
    <div>
      <PromoNav />
      <PageHeader title="Customer Targeting & Audiences" subtitle="Define reusable customer segments for promotion campaigns" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Segment</th><th>Criteria</th><th>Min Spend</th><th>Tier</th></tr></thead><tbody>{audiences.map((a) => <tr key={a.id}><td><strong>{a.code}</strong></td><td><strong>{a.name}</strong></td><td>{a.criteria_summary}</td><td>{formatLKR(a.min_spend)}</td><td>{a.target_tier}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>Create Audience Segment</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Criteria</label><input value={form.criteriaSummary} onChange={(e) => setForm({ ...form, criteriaSummary: e.target.value })} /></div>
            <div className="hot-field"><label>Min Spend</label><input type="number" value={form.minSpend} onChange={(e) => setForm({ ...form, minSpend: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Target Tier</label><input value={form.targetTier} onChange={(e) => setForm({ ...form, targetTier: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Create Segment</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- CALENDAR (/promotions/calendar) ----------------
export function PromoCalendarScreen() {
  const [campaigns, setCampaigns] = useState([]);
  useEffect(() => { api.get('/api/growth/promotions').then((d) => setCampaigns(d.campaigns || [])).catch(() => {}); }, []);
  return (
    <div>
      <PromoNav />
      <PageHeader title="Campaign Schedule Calendar" subtitle="Visual timeline of active, scheduled, draft and historical campaigns" />
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Campaign</th><th>Type</th><th>Start Date</th><th>End Date</th><th>Audience</th><th>Status</th></tr></thead>
          <tbody>{campaigns.map((c) => <tr key={c.id}><td><strong>{c.code}</strong> — {c.name}</td><td>{c.campaign_type}</td><td>{c.start_date}</td><td>{c.end_date}</td><td>{c.target_audience}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- APPROVALS (/promotions/approvals) ----------------
export function PromoApprovalsScreen() {
  const [approvals, setApprovals] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/growth/promotions-ext/approvals').then((d) => setApprovals(d.approvals || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function decide(id, decision) { await api.put(`/api/growth/promotions-ext/approvals/${id}`, { decision, comments: `${decision} via Promotions Approvals` }); setMsg(`Campaign marked ${decision}.`); load(); }
  return (
    <div>
      <PromoNav />
      <PageHeader title="Campaign Approvals" subtitle="Review budgets, discounts and authorise campaigns before activation" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Campaign</th><th>Discount</th><th>Requested By</th><th>Notes</th><th>Decision</th><th>Actions</th></tr></thead>
          <tbody>{approvals.map((a) => <tr key={a.id}><td><strong>{a.campaign_code}</strong> — {a.campaign_name}</td><td>{a.discount_value} ({a.campaign_type})</td><td>{a.requested_by}</td><td>{a.comments}</td><td><StatusBadge status={a.decision} /></td><td style={{ display: 'flex', gap: 6 }}>{a.decision === 'Pending' && <><button type="button" className="btn-gold btn-sm" onClick={() => decide(a.id, 'Approved')}><Check size={13} /> Approve</button><button type="button" className="btn-outline btn-sm" onClick={() => decide(a.id, 'Rejected')}><X size={13} /> Reject</button></>}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- A/B TESTING (/promotions/experiments) ----------------
export function PromoExperimentsScreen() {
  const [exps, setExps] = useState([]);
  const load = () => api.get('/api/growth/promotions-ext/experiments').then((d) => setExps(d.experiments || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  return (
    <div>
      <PromoNav />
      <PageHeader title="A/B Testing Experiments" subtitle="Compare conversion performance between competing campaign variants" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '1rem' }}>
        {exps.map((e) => {
          const rA = e.variant_a_views ? ((e.variant_a_conversions / e.variant_a_views) * 100).toFixed(1) : '0.0';
          const rB = e.variant_b_views ? ((e.variant_b_conversions / e.variant_b_views) * 100).toFixed(1) : '0.0';
          return (
            <div key={e.id} className="hot-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3 style={{ margin: 0 }}>{e.name}</h3><StatusBadge status={e.status} /></div>
              <div style={{ fontSize: '0.76rem', color: '#6B6A65', marginBottom: '0.8rem' }}>{e.code} • Split {e.split_pct}/{100 - e.split_pct} • Metric: {e.metric}</div>
              <div className="pos-summary-line"><span><strong>A:</strong> {e.variant_a_name || 'Variant A'}</span><strong>{e.variant_a_conversions}/{e.variant_a_views} ({rA}%)</strong></div>
              <div className="pos-summary-line"><span><strong>B:</strong> {e.variant_b_name || 'Variant B'}</span><strong>{e.variant_b_conversions}/{e.variant_b_views} ({rB}%)</strong></div>
              <div style={{ marginTop: '0.6rem', fontSize: '0.8rem', color: '#9B7520', fontWeight: 700 }}>Outcome: {e.winner}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- ANALYTICS & HISTORY ----------------
export function PromoAnalyticsScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/promotions-ext/analytics').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading promotion analytics...</div>;
  return (
    <div>
      <PromoNav />
      <PageHeader title="Campaign Analytics" subtitle="Revenue attribution, discount cost, redemptions and conversion overview" />
      <div className="hot-grid-2">
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>By Status</h3><table className="hot-table"><thead><tr><th>Status</th><th>Count</th><th>Sales</th><th>Discount Cost</th></tr></thead><tbody>{data.byStatus.map((s) => <tr key={s.status}><td><StatusBadge status={s.status} /></td><td>{s.count}</td><td>{formatLKR(s.sales)}</td><td>{formatLKR(s.discount)}</td></tr>)}</tbody></table></div>
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>By Promotion Type</h3><table className="hot-table"><thead><tr><th>Type</th><th>Campaigns</th><th>Redemptions</th></tr></thead><tbody>{data.byType.map((t) => <tr key={t.campaign_type}><td>{t.campaign_type}</td><td>{t.count}</td><td>{t.redemptions}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

export function PromoHistoryScreen() {
  const [data, setData] = useState({ logs: [], redemptions: [] });
  useEffect(() => { api.get('/api/growth/promotions-ext/history').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <PromoNav />
      <PageHeader title="Promotion History & Audit Trail" subtitle="Every campaign creation, approval decision and redemption event" />
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
          <tbody>{data.logs.length === 0 ? <tr><td colSpan={4} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No promotion audit entries yet.</td></tr> : data.logs.map((l) => <tr key={l.id}><td>{l.created_at}</td><td>{l.actor}</td><td><strong>{l.action}</strong></td><td>{l.details}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- BUNDLES & SEASONAL (filtered campaign views) ----------------
export function PromoFilteredTypeScreen({ typeMatch, title, subtitle }) {
  const [campaigns, setCampaigns] = useState([]);
  useEffect(() => { api.get('/api/growth/promotions').then((d) => setCampaigns((d.campaigns || []).filter((c) => `${c.campaign_type} ${c.name} ${c.season_name || ''}`.toLowerCase().includes(typeMatch.toLowerCase())))).catch(() => {}); }, [typeMatch]);
  return (
    <div>
      <PromoNav />
      <PageHeader title={title} subtitle={subtitle} />
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Campaign</th><th>Type</th><th>Discount</th><th>Dates</th><th>Status</th></tr></thead>
          <tbody>{campaigns.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No matching campaigns yet — create one in the Campaign Builder.</td></tr> : campaigns.map((c) => <tr key={c.id}><td><strong>{c.code}</strong></td><td>{c.name}</td><td>{c.campaign_type}</td><td>{c.discount_value}</td><td>{c.start_date} → {c.end_date}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
