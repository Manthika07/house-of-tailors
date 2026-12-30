import { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  FlaskConical,
  Gift,
  History,
  Layers,
  Percent,
  PieChart,
  Plus,
  Snowflake,
  Sparkles,
  Tag,
  Ticket,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

const PROMO_NAV = [
  { label: 'Dashboard', path: '/promotions/dashboard', icon: PieChart },
  { label: 'All Campaigns', path: '/promotions', icon: Tag },
  { label: 'Create', path: '/promotions/create', icon: Plus },
  { label: 'Active', path: '/promotions/active', icon: CheckCircle2 },
  { label: 'Scheduled', path: '/promotions/scheduled', icon: Calendar },
  { label: 'Drafts', path: '/promotions/drafts', icon: FileText },
  { label: 'Expired', path: '/promotions/expired', icon: XCircle },
  { label: 'Coupons', path: '/promotions/coupons', icon: Ticket },
  { label: 'Rules', path: '/promotions/discount-rules', icon: Percent },
  { label: 'Bundles', path: '/promotions/bundles', icon: Gift },
  { label: 'Seasonal', path: '/promotions/seasonal', icon: Snowflake },
  { label: 'Audiences', path: '/promotions/audiences', icon: Users },
  { label: 'Calendar', path: '/promotions/calendar', icon: Clock },
  { label: 'Approvals', path: '/promotions/approvals', icon: ClipboardCheck },
  { label: 'A/B Testing', path: '/promotions/experiments', icon: FlaskConical },
  { label: 'Analytics', path: '/promotions/analytics', icon: BarChart3 },
  { label: 'History', path: '/promotions/history', icon: History },
];

export function PromoNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {PROMO_NAV.map((it) => {
        const Icon = it.icon;
        return (
          <button
            key={it.path}
            type="button"
            className={`mbd-tab ${path === it.path ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => navigate(it.path)}
          >
            <Icon size={13} />
            <span>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function PromoStatusDonut({ breakdown = [], total = 0 }) {
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {breakdown.filter((b) => b.count > 0).map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="66"
              cy="66"
              r={R}
              fill="none"
              stroke={b.color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 66 66)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="66" y="63" textAnchor="middle" fontSize="19" fontWeight="800" fill="#171717">{total}</text>
        <text x="66" y="78" textAnchor="middle" fontSize="9.5" fill="#7D786E">Campaigns</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.78rem', minWidth: 130 }}>
        {breakdown.map((b) => {
          const pct = total ? ((b.count / total) * 100).toFixed(0) : '0';
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color }} />
                <strong>{b.label}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{b.count} ({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function promoStatusPillClass(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'active') return 'active';
  if (s === 'scheduled') return 'pending';
  if (s === 'expired') return 'expired';
  if (s === 'paused') return 'suspended';
  return 'expired';
}

export function PromotionsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/promotions/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Promotions Dashboard...</div>;

  const {
    kpis,
    campaigns = [],
    statusBreakdown = [],
    byType = [],
    rules = [],
    pendingApprovals = [],
    experiments = [],
  } = data;

  const maxTypeCount = Math.max(1, ...byType.map((t) => t.count));

  const kpiCards = [
    { label: 'Total Campaigns', value: kpis.total, sub: 'All registered', icon: Tag, cls: 'gold', path: '/promotions' },
    { label: 'Active Campaigns', value: kpis.active, sub: 'Live in POS', icon: CheckCircle2, cls: 'green', path: '/promotions/active' },
    { label: 'Scheduled', value: kpis.scheduled, sub: 'Upcoming offers', icon: Calendar, cls: 'amber', path: '/promotions/scheduled' },
    { label: 'Expired', value: kpis.expired, sub: 'Past validity', icon: XCircle, cls: 'red', path: '/promotions/expired' },
    { label: 'Discount Given', value: formatLKR(kpis.totalDiscountValue), sub: 'Realized total', icon: Percent, cls: 'purple', path: '/promotions/analytics' },
    { label: 'Campaign Sales', value: formatLKR(kpis.campaignSales), sub: 'Attributed sales', icon: TrendingUp, cls: 'gold', path: '/promotions/analytics' },
    { label: 'Redemptions', value: kpis.redemptions, sub: 'Total uses', icon: Ticket, cls: 'green', path: '/promotions/history' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span>Promotions</span>
        <span>›</span>
        <strong>Dashboard</strong>
      </div>

      {/* Executive Header */}
      <div className="mbd-header">
        <div className="mbd-title-wrap">
          <div className="mbd-crown-badge"><Tag size={22} /></div>
          <div>
            <h1 className="mbd-title">Promotion Campaign Dashboard</h1>
            <div className="mbd-subtitle">Manage seasonal campaigns, bundle offers & automated POS promotions</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/promotions')}>All Campaigns</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/promotions/create')}><Plus size={14} /> Create Campaign</button>
        </div>
      </div>

      <PromoNav />

      {/* 7 Full-Width Luxury KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))', gap: '0.68rem', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="mbd-kpi" onClick={() => navigate(c.path)}>
              <div className={`mbd-kpi-icon ${c.cls}`}><Icon size={18} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbd-kpi-label">{c.label}</div>
                <div className="mbd-kpi-value" style={String(c.value).startsWith('LKR') ? { fontSize: '1.02rem' } : undefined}>{c.value}</div>
                <div className="mbd-kpi-meta">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Campaign Status</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>Live</span>
          </div>
          <PromoStatusDonut breakdown={statusBreakdown} total={kpis.total} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Campaigns by Type</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem', justifyContent: 'center', flex: 1 }}>
            {byType.length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>No campaigns registered.</div>
            ) : byType.map((t, idx) => {
              const colors = ['#C49A3A', '#171717', '#5B4616', '#9AA3AE'];
              const pct = Math.max(12, Math.round((t.count / maxTypeCount) * 100));
              return (
                <div key={t.type} style={{ display: 'grid', gridTemplateColumns: '132px 1fr 32px', alignItems: 'center', gap: '0.55rem', fontSize: '0.76rem' }}>
                  <span style={{ fontWeight: 600, color: '#4E4A42', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.type}</span>
                  <div style={{ height: 11, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', borderRadius: 99, background: colors[idx % colors.length] }} />
                  </div>
                  <strong style={{ textAlign: 'right', color: '#171717' }}>{t.count}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Promotion Engine Summary</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/promotions/analytics')}>Analytics</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <div style={{ background: '#FAF7EF', border: '1px solid #ECE4CE', borderRadius: 10, padding: '0.55rem 0.65rem', cursor: 'pointer' }} onClick={() => navigate('/promotions/coupons')}>
              <div style={{ fontSize: '0.67rem', color: '#6B6A65', fontWeight: 700 }}>Active Coupons</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{kpis.activeCoupons}</div>
            </div>
            <div style={{ background: '#FAF7EF', border: '1px solid #ECE4CE', borderRadius: 10, padding: '0.55rem 0.65rem', cursor: 'pointer' }} onClick={() => navigate('/promotions/discount-rules')}>
              <div style={{ fontSize: '0.67rem', color: '#6B6A65', fontWeight: 700 }}>Discount Rules</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{kpis.discountRulesCount}</div>
            </div>
            <div style={{ background: '#FAF7EF', border: '1px solid #ECE4CE', borderRadius: 10, padding: '0.55rem 0.65rem', cursor: 'pointer' }} onClick={() => navigate('/promotions/audiences')}>
              <div style={{ fontSize: '0.67rem', color: '#6B6A65', fontWeight: 700 }}>Target Audiences</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{kpis.audiencesCount}</div>
            </div>
            <div style={{ background: '#FEF6E5', border: '1px solid #EFE1B8', borderRadius: 10, padding: '0.55rem 0.65rem', cursor: 'pointer' }} onClick={() => navigate('/promotions/approvals')}>
              <div style={{ fontSize: '0.67rem', color: '#A16207', fontWeight: 700 }}>Pending Approvals</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#A16207' }}>{kpis.pendingApprovalsCount}</div>
            </div>
          </div>
          <div style={{ fontSize: '0.73rem', color: '#6B6A65', marginTop: 'auto', paddingTop: '0.6rem', borderTop: '1px solid #EFECE3', display: 'flex', justifyContent: 'space-between' }}>
            <span>A/B Experiments: <strong style={{ color: '#171717' }}>{kpis.experimentsCount}</strong></span>
            <span style={{ color: '#9B7520', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/promotions/experiments')}>View Tests →</span>
          </div>
        </div>
      </div>

      {/* Main Campaigns Register Table (fixes duplicate status label bug!) */}
      <div className="mbd-panel" style={{ marginBottom: '1rem' }}>
        <div className="mbd-panel-head">
          <h3>Promotion Campaigns Register</h3>
          <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/promotions')}>Manage All</button>
        </div>
        <div className="mbm-table-wrap">
          <table className="mbm-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Campaign</th>
                <th>Type</th>
                <th>Value</th>
                <th>Min Purchase</th>
                <th>Dates</th>
                <th>Stackable</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/promotions/${c.id}`)}>
                  <td><span className="mbm-code-pill">{c.code}</span></td>
                  <td>
                    <div style={{ fontWeight: 700, color: '#171717' }}>{c.name}</div>
                    <div style={{ fontSize: '0.7rem', color: '#7D786E' }}>{c.target_audience} • {c.applicable_products}</div>
                  </td>
                  <td>{c.campaign_type}</td>
                  <td><strong>{c.campaign_type.includes('Percentage') || c.campaign_type.includes('Bundle') ? `${c.discount_value}%` : formatLKR(c.discount_value)}</strong></td>
                  <td>{formatLKR(c.min_purchase)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{c.start_date} → {c.end_date}</td>
                  <td>
                    <span className={`mbm-status-pill ${c.is_stackable ? 'active' : 'expired'}`}>
                      <span>{c.is_stackable ? 'Yes' : 'No'}</span>
                    </span>
                  </td>
                  <td>
                    <span className={`mbm-status-pill ${promoStatusPillClass(c.status)}`}>
                      <span className="mbm-status-dot" />
                      <span>{c.status}</span>
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="mbm-icon-btn" title="View Campaign" onClick={() => navigate(`/promotions/${c.id}`)}>
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Row: Discount Rules | Pending Approvals & A/B Tests */}
      <div className="mbd-bot-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Active Automated Discount Rules</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/promotions/discount-rules')}>Manage Rules</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {rules.length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.82rem' }}>No discount rules configured.</div>
            ) : rules.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', padding: '0.6rem 0.75rem', borderRadius: 10, border: '1px solid #ECE7DA', background: '#FDFBF6' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#171717' }}>{r.name} <span style={{ fontSize: '0.7rem', color: '#9B7520', fontFamily: 'monospace' }}>{r.code}</span></div>
                  <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.condition_text} • Min {formatLKR(r.min_purchase)}</div>
                </div>
                <span className="badge badge-gold">{r.discount_type === 'Percentage' ? `${r.discount_value}%` : formatLKR(r.discount_value)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Pending Approvals & A/B Tests</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/promotions/approvals')}>Review Queue</button>
          </div>
          {pendingApprovals.map((a) => (
            <div key={a.id} style={{ padding: '0.62rem 0.75rem', borderRadius: 10, border: '1px solid #EFE1B8', background: '#FEF9EC', marginBottom: '0.55rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.84rem', color: '#171717' }}>{a.campaign_name || a.campaign_code}</strong>
                <span className="mbm-status-pill suspended"><span className="mbm-status-dot" /><span>Pending Approval</span></span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#6B6A65', marginTop: 2 }}>{a.comments} • By {a.requested_by}</div>
            </div>
          ))}
          {experiments.map((e) => (
            <div key={e.id} style={{ padding: '0.62rem 0.75rem', borderRadius: 10, border: '1px solid #E6E1D5', background: '#FAF8F3', marginBottom: '0.45rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.84rem', color: '#171717' }}>{e.name}</strong>
                <span className="badge badge-gold">{e.winner || 'Running'}</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#6B6A65', marginTop: 2 }}>
                Variant A: {e.variant_a_conversions}/{e.variant_a_views} • Variant B: {e.variant_b_conversions}/{e.variant_b_views} ({e.metric})
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="mbd-quick-bar">
        <span className="mbd-quick-label">Quick Actions</span>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/create')}><Plus size={15} color="#C49A3A" /> Create Campaign</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/coupons')}><Ticket size={15} color="#C49A3A" /> Coupons & Codes</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/discount-rules')}><Percent size={15} color="#C49A3A" /> Discount Rules</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/audiences')}><Users size={15} color="#C49A3A" /> Audiences</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/approvals')}><ClipboardCheck size={15} color="#C49A3A" /> Approvals</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/promotions/analytics')}><BarChart3 size={15} color="#C49A3A" /> Analytics</button>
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
