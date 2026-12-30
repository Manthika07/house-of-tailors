import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Percent, Plus, Tag, TrendingUp } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

const PROMO_NAV = [
  { label: 'Dashboard', path: '/promotions/dashboard' },
  { label: 'All Campaigns', path: '/promotions' },
  { label: 'Create', path: '/promotions/create' },
  { label: 'Active', path: '/promotions/active' },
  { label: 'Scheduled', path: '/promotions/scheduled' },
  { label: 'Drafts', path: '/promotions/drafts' },
  { label: 'Expired', path: '/promotions/expired' },
  { label: 'Coupons', path: '/promotions/coupons' },
  { label: 'Discount Rules', path: '/promotions/discount-rules' },
  { label: 'Bundles', path: '/promotions/bundles' },
  { label: 'Seasonal', path: '/promotions/seasonal' },
  { label: 'Audiences', path: '/promotions/audiences' },
  { label: 'Calendar', path: '/promotions/calendar' },
  { label: 'Approvals', path: '/promotions/approvals' },
  { label: 'A/B Testing', path: '/promotions/experiments' },
  { label: 'Analytics', path: '/promotions/analytics' },
  { label: 'History', path: '/promotions/history' },
];

export function PromoNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {PROMO_NAV.map((it) => (
          <button key={it.path} type="button" className={`om-nav-tab ${path === it.path ? 'active' : ''}`} onClick={() => navigate(it.path)}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PromotionsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/promotions/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Promotions Dashboard...</div>;
  const { kpis, campaigns } = data;
  const cards = [
    { label: 'Total Campaigns', value: kpis.total, icon: Tag },
    { label: 'Active Campaigns', value: kpis.active, icon: CheckCircle2 },
    { label: 'Scheduled', value: kpis.scheduled, icon: Calendar },
    { label: 'Expired', value: kpis.expired, icon: Tag },
    { label: 'Discount Value Given', value: formatLKR(kpis.totalDiscountValue), icon: Percent },
    { label: 'Campaign Sales', value: formatLKR(kpis.campaignSales), icon: TrendingUp },
    { label: 'Redemptions', value: kpis.redemptions, icon: CheckCircle2 },
  ];
  return (
    <div>
      <PromoNav />
      <PageHeader title="Promotion Campaign Dashboard" subtitle="Manage seasonal campaigns, bundle offers & automated POS promotions" actions={<button type="button" className="btn-gold" onClick={() => navigate('/promotions/create')}><Plus size={14} /> Create Campaign</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => { const Icon = c.icon; return <div key={c.label} className="om-kpi-card"><div className="om-kpi-icon"><Icon size={17} /></div><div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value" style={{ fontSize: '1.1rem' }}>{c.value}</div></div></div>; })}
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Campaign</th><th>Type</th><th>Value</th><th>Min Purchase</th><th>Dates</th><th>Stackable</th><th>Status</th></tr></thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/promotions/${c.id}`)}>
                <td><strong>{c.code}</strong></td><td>{c.name}</td><td>{c.campaign_type}</td>
                <td>{c.campaign_type.includes('Percentage') || c.campaign_type.includes('Bundle') ? `${c.discount_value}%` : formatLKR(c.discount_value)}</td>
                <td>{formatLKR(c.min_purchase)}</td><td>{c.start_date} → {c.end_date}</td>
                <td>{c.is_stackable ? 'Yes' : 'No'}</td><td><StatusBadge status={c.status === 'Active' ? 'Active' : c.status === 'Scheduled' ? 'Scheduled' : 'Cancelled'} /> {c.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PromotionsListScreen({ statusFilter = '' }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get(`/api/growth/promotions${statusFilter ? `?status=${statusFilter}` : ''}`).then((d) => setRows(d.campaigns || [])).catch(() => {});
  useEffect(() => { load(); }, [statusFilter]);
  async function setStatus(id, status) { await api.put(`/api/growth/promotions/${id}`, { status }); load(); }

  return (
    <div>
      <PromoNav />
      <PageHeader title={statusFilter ? `${statusFilter} Campaigns` : 'All Promotion Campaigns'} subtitle="Automatic POS eligibility & stacking controls" actions={<button type="button" className="btn-gold" onClick={() => navigate('/promotions/create')}><Plus size={14} /> New Campaign</button>} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Campaign</th><th>Type</th><th>Discount</th><th>Audience</th><th>Products</th><th>Validity</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.code}</strong></td><td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/promotions/${c.id}`)}>{c.name}</button></td>
                <td>{c.campaign_type}</td><td>{c.campaign_type.includes('Percentage') || c.campaign_type.includes('Bundle') ? `${c.discount_value}%` : formatLKR(c.discount_value)}</td>
                <td>{c.target_audience}</td><td>{c.applicable_products}</td><td>{c.start_date} → {c.end_date}</td><td><StatusBadge status={c.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  {c.status !== 'Active' && <button type="button" className="btn-gold btn-sm" onClick={() => setStatus(c.id, 'Active')}>Activate</button>}
                  {c.status === 'Active' && <button type="button" className="btn-outline btn-sm" onClick={() => setStatus(c.id, 'Paused')}>Pause</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PromotionFormScreen({ campaignId }) {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ code: '', name: '', description: '', campaignType: 'Percentage Discount', discountValue: 10, minPurchase: 0, maxDiscount: 5000, targetAudience: 'All Customers', applicableProducts: 'All Products', isStackable: false, startDate: '2027-01-01', endDate: '2027-01-31', status: 'Active' });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!campaignId) return;
    api.get(`/api/growth/promotions/${campaignId}`).then((d) => {
      const c = d.campaign;
      setForm({ code: c.code, name: c.name, description: c.description || '', campaignType: c.campaign_type, discountValue: c.discount_value, minPurchase: c.min_purchase, maxDiscount: c.max_discount, targetAudience: c.target_audience, applicableProducts: c.applicable_products, isStackable: Boolean(c.is_stackable), startDate: c.start_date, endDate: c.end_date, status: c.status });
    }).catch((e) => setErr(e.message));
  }, [campaignId]);

  async function save(e) {
    e.preventDefault(); setErr('');
    try {
      if (campaignId) await api.put(`/api/growth/promotions/${campaignId}`, form);
      else await api.post('/api/growth/promotions', form);
      navigate('/promotions');
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PromoNav />
      <PageHeader title={campaignId ? 'Edit Campaign' : 'Create Promotion Campaign'} subtitle="Define conditions, eligible categories & stackability rules" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <form className="hot-card" style={{ maxWidth: 740 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Campaign Code *</label><input required disabled={Boolean(campaignId)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="NEWYEAR2027" /></div>
          <div className="hot-field"><label>Campaign Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Type</label><select value={form.campaignType} onChange={(e) => setForm({ ...form, campaignType: e.target.value })}><option>Percentage Discount</option><option>Fixed Discount</option><option>Buy X Get Y</option><option>Bundle Offer</option><option>Category Promotion</option><option>Seasonal Campaign</option><option>First Purchase</option><option>Loyalty Promotion</option></select></div>
          <div className="hot-field"><label>Discount Value</label><input type="number" min={0} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Min Purchase (LKR)</label><input type="number" min={0} value={form.minPurchase} onChange={(e) => setForm({ ...form, minPurchase: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Max Discount Cap (LKR)</label><input type="number" min={0} value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Target Audience</label><select value={form.targetAudience} onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}><option>All Customers</option><option>New Customers</option><option>Returning Customers</option><option>VIP Customers</option><option>Loyalty Members</option></select></div>
          <div className="hot-field"><label>Applicable Products</label><select value={form.applicableProducts} onChange={(e) => setForm({ ...form, applicableProducts: e.target.value })}><option>All Products</option><option>For Him</option><option>For Her</option><option>Formal Suits</option><option>Linen Shirts</option><option>Formal Trousers</option><option>Blouses</option></select></div>
          <div className="hot-field"><label>Start Date *</label><input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          <div className="hot-field"><label>End Date *</label><input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
          <div className="hot-field"><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option>Draft</option><option>Scheduled</option><option>Active</option><option>Paused</option></select></div>
          <div className="hot-field"><label style={{ display: 'flex', gap: 8, marginTop: 22 }}><input type="checkbox" checked={form.isStackable} onChange={(e) => setForm({ ...form, isStackable: e.target.checked })} /> Stackable with other offers</label></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save Campaign</button>
      </form>
    </div>
  );
}

export function PromotionDetailScreen({ campaignId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/api/growth/promotions/${campaignId}`).then(setData).catch(() => {}); }, [campaignId]);
  if (!data) return <div className="hot-card">Loading campaign...</div>;
  const { campaign: c, redemptions } = data;
  return (
    <div>
      <PromoNav />
      <PageHeader title={`${c.name} (${c.code})`} subtitle={c.description} actions={<button type="button" className="btn-gold" onClick={() => navigate(`/promotions/${c.id}/edit`)}>Edit Campaign</button>} />
      <div className="hot-card" style={{ maxWidth: 680, lineHeight: 1.9 }}>
        <div><strong>Status:</strong> <StatusBadge status={c.status} /></div>
        <div><strong>Type:</strong> {c.campaign_type} • <strong>Value:</strong> {c.discount_value}</div>
        <div><strong>Min Purchase:</strong> {formatLKR(c.min_purchase)} • <strong>Max Cap:</strong> {formatLKR(c.max_discount)}</div>
        <div><strong>Validity:</strong> {c.start_date} → {c.end_date}</div>
        <div><strong>Stackable:</strong> {c.is_stackable ? 'Yes' : 'No (exclusive)'}</div>
        <div><strong>Redemptions:</strong> {redemptions.length}</div>
      </div>
    </div>
  );
}
