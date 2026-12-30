import { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Crown,
  Download,
  FileText,
  Gem,
  Layers,
  Maximize2,
  Medal,
  Plus,
  Printer,
  RefreshCw,
  Settings,
  Share2,
  ShieldAlert,
  TrendingUp,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import CardVisual from './cards/CardVisual';
import '../orders/orders.css';
import '../pos/pos.css';
import './membership.css';

const MEMBER_TABS = [
  { label: 'Dashboard', path: '/membership/dashboard', icon: Users },
  { label: 'Members', path: '/membership/members', icon: UserCheck },
  { label: 'Plans', path: '/membership/plans', icon: Layers },
  { label: 'Tiers', path: '/membership/tiers', icon: Award },
  { label: 'Benefits', path: '/membership/benefits', icon: ClipboardCheck },
  { label: 'Cards', path: '/membership/cards', icon: CreditCard },
  { label: 'Applications', path: '/membership/applications', icon: FileText },
  { label: 'Renewals', path: '/membership/renewals', icon: RefreshCw },
  { label: 'Upgrades', path: '/membership/upgrades', icon: ArrowUpRight },
  { label: 'Downgrades', path: '/membership/downgrades', icon: ArrowDownRight },
  { label: 'Payments', path: '/membership/payments', icon: CreditCard },
  { label: 'Reports', path: '/membership/analytics', icon: BarChart3 },
  { label: 'Automation', path: '/membership/automation', icon: TrendingUp },
  { label: 'Groups', path: '/membership/family-corporate', icon: Users },
  { label: 'Referrals', path: '/membership/referrals', icon: Award },
  { label: 'Settings', path: '/membership/settings', icon: Settings },
];

export function MembershipNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="mbd-tab-bar no-print">
      {MEMBER_TABS.map((t) => {
        const Icon = t.icon;
        const isActive = t.path === '/membership/cards' ? path.startsWith('/membership/cards') : path === t.path;
        return (
          <button key={t.path} type="button" className={`mbd-tab ${isActive ? 'active' : ''}`} onClick={() => navigate(t.path)}>
            <Icon size={13} />
            <span>{t.label}</span>
          </button>
        );
      })}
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

// SVG Dual Line + Area Growth Chart (Real data from SQLite start_date!)
function MembershipGrowthChart({ series = [] }) {
  const W = 460;
  const H = 190;
  const PAD_L = 28;
  const PAD_R = 12;
  const PAD_T = 16;
  const PAD_B = 26;
  const maxVal = Math.max(4, ...series.map((d) => Math.max(d.total, d.active)));
  const xStep = (W - PAD_L - PAD_R) / Math.max(1, series.length - 1);
  const yScale = (v) => PAD_T + (1 - v / maxVal) * (H - PAD_T - PAD_B);
  const totalPts = series.map((d, i) => `${PAD_L + i * xStep},${yScale(d.total)}`).join(' ');
  const activePts = series.map((d, i) => `${PAD_L + i * xStep},${yScale(d.active)}`).join(' ');
  const areaPts = `${PAD_L},${H - PAD_B} ${totalPts} ${PAD_L + (series.length - 1) * xStep},${H - PAD_B}`;
  const ticks = [0, Math.ceil(maxVal / 2), maxVal];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="mbdGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C49A3A" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#C49A3A" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tk) => (
        <g key={tk}>
          <line x1={PAD_L} x2={W - PAD_R} y1={yScale(tk)} y2={yScale(tk)} stroke="#EEEAE0" strokeDasharray="3 3" />
          <text x={PAD_L - 6} y={yScale(tk) + 3} fontSize="9" fill="#8A857B" textAnchor="end">{tk}</text>
        </g>
      ))}
      <polygon points={areaPts} fill="url(#mbdGoldArea)" />
      <polyline points={totalPts} fill="none" stroke="#C49A3A" strokeWidth="2.4" strokeLinejoin="round" />
      <polyline points={activePts} fill="none" stroke="#5B4616" strokeWidth="2" strokeLinejoin="round" />
      {series.map((d, i) => (
        <g key={d.label}>
          <circle cx={PAD_L + i * xStep} cy={yScale(d.total)} r="2.8" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="1.8" />
          <text x={PAD_L + i * xStep} y={H - 8} fontSize="9" fill="#7D786E" textAnchor="middle">{d.label}</text>
        </g>
      ))}
    </svg>
  );
}

// SVG Donut Chart for Members by Tier
function TierDonutChart({ breakdown = [], total = 0 }) {
  const palette = { SILVER: '#C49A3A', GOLD: '#E5C670', PLATINUM: '#9AA3AE', VIP: '#262522' };
  const R = 50;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const denom = total || 1;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {breakdown.map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.code}
              cx="66"
              cy="66"
              r={R}
              fill="none"
              stroke={palette[b.code] || '#C49A3A'}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 66 66)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="66" y="63" textAnchor="middle" fontSize="18" fontWeight="800" fill="#171717">{total}</text>
        <text x="66" y="78" textAnchor="middle" fontSize="9.5" fill="#7D786E">Members</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.78rem', minWidth: 120 }}>
        {breakdown.map((b) => {
          const pct = total ? ((b.count / total) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.code} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: palette[b.code] || '#C49A3A' }} />
                <strong>{b.tier}</strong>
              </span>
              <span style={{ color: '#5D5A52' }}>{b.count} ({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- 1. EXECUTIVE MEMBERSHIP DASHBOARD ----------------
export function MembershipDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [shareMsg, setShareMsg] = useState('');

  useEffect(() => { api.get('/api/membership/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Membership Dashboard...</div>;
  const k = data.kpis;
  const cards = data.previewCards || [];
  const activeCard = cards[cardIdx % Math.max(1, cards.length)] || null;

  const tierIcons = { SILVER: Medal, GOLD: Trophy, PLATINUM: Crown, VIP: Gem };

  function handleShare() {
    if (!activeCard) return;
    const text = `House of Tailors ${activeCard.tier_name} Card: ${activeCard.member_no} (Token: ${activeCard.verification_token || 'N/A'})`;
    navigator.clipboard?.writeText(text);
    setShareMsg('Card verification reference copied to clipboard.');
    setTimeout(() => setShareMsg(''), 2500);
  }

  return (
    <div>
      {/* Executive Header */}
      <div className="mbd-header">
        <div className="mbd-title-wrap">
          <div className="mbd-crown-badge"><Crown size={22} /></div>
          <div>
            <h1 className="mbd-title">Membership Management</h1>
            <div className="mbd-subtitle">Manage membership plans, members, cards, renewals and benefits.</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/membership/register')}><Plus size={14} /> Register Member</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/membership/cards/customers')}><CreditCard size={14} /> View Cards</button>
        </div>
      </div>

      <MembershipNav />
      {shareMsg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{shareMsg}</div>}

      {/* 6 KPI Cards */}
      <div className="mbd-kpi-row">
        <div className="mbd-kpi" onClick={() => navigate('/membership/members')}>
          <div className="mbd-kpi-icon gold"><Users size={19} /></div>
          <div><div className="mbd-kpi-label">Total Members</div><div className="mbd-kpi-value">{k.totalMembers}</div><div className="mbd-kpi-meta" style={{ color: '#1F7A2B' }}>All registered</div></div>
        </div>
        <div className="mbd-kpi" onClick={() => navigate('/membership/members')}>
          <div className="mbd-kpi-icon green"><UserCheck size={19} /></div>
          <div><div className="mbd-kpi-label">Active Members</div><div className="mbd-kpi-value">{k.activeMembers}</div><div className="mbd-kpi-meta" style={{ color: '#1F7A2B' }}>Currently valid</div></div>
        </div>
        <div className="mbd-kpi" onClick={() => navigate('/membership/expiry')}>
          <div className="mbd-kpi-icon amber"><CalendarClock size={19} /></div>
          <div><div className="mbd-kpi-label">Expiring Soon</div><div className="mbd-kpi-value">{k.expiringSoon}</div><div className="mbd-kpi-meta" style={{ color: '#B45309' }}>within 30 days</div></div>
        </div>
        <div className="mbd-kpi" onClick={() => navigate('/membership/expiry')}>
          <div className="mbd-kpi-icon red"><XCircle size={19} /></div>
          <div><div className="mbd-kpi-label">Expired</div><div className="mbd-kpi-value">{k.expired}</div><div className="mbd-kpi-meta" style={{ color: '#B42318' }}>Needs renewal</div></div>
        </div>
        <div className="mbd-kpi" onClick={() => navigate('/membership/approvals')}>
          <div className="mbd-kpi-icon purple"><ClipboardCheck size={19} /></div>
          <div><div className="mbd-kpi-label">Pending Approvals</div><div className="mbd-kpi-value">{k.pendingApprovals}</div><div className="mbd-kpi-meta">Applications</div></div>
        </div>
        <div className="mbd-kpi" onClick={() => navigate('/membership/payments')}>
          <div className="mbd-kpi-icon gold"><CreditCard size={19} /></div>
          <div><div className="mbd-kpi-label">Membership Revenue</div><div className="mbd-kpi-value" style={{ fontSize: '1.05rem' }}>{formatLKR(k.membershipRevenue)}</div><div className="mbd-kpi-meta" style={{ color: '#1F7A2B' }}>Live ledger</div></div>
        </div>
      </div>

      {/* Middle 3-Column Row: Growth Chart | Donut | Card Preview Carousel */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Membership Growth</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>2026 Cumulative</span>
          </div>
          <div style={{ display: 'flex', gap: '0.9rem', fontSize: '0.7rem', color: '#5D5A52', marginBottom: '0.3rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#C49A3A' }} /> Total Members</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#5B4616' }} /> Active Members</span>
          </div>
          <MembershipGrowthChart series={data.growthSeries || []} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Members by Tier</h3></div>
          <TierDonutChart breakdown={data.tierBreakdown || []} total={k.totalMembers} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Membership Card Preview</h3>
            <button type="button" className="mbd-carousel-btn" title="Open Full Live Preview" onClick={() => navigate('/membership/cards/customers')}><Maximize2 size={12} /></button>
          </div>
          {activeCard ? (
            <>
              <div className="mbd-carousel-row">
                <button type="button" className="mbd-carousel-btn" onClick={() => setCardIdx((i) => (i - 1 + cards.length) % cards.length)}><ChevronLeft size={14} /></button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <CardVisual card={activeCard} design={{ ...activeCard, showPhoto: true, showQr: true, showBarcode: false }} side="front" mode="physical" />
                </div>
                <button type="button" className="mbd-carousel-btn" onClick={() => setCardIdx((i) => (i + 1) % cards.length)}><ChevronRight size={14} /></button>
              </div>
              <div className="mbd-dots">
                {cards.map((c, idx) => (
                  <button key={c.id} type="button" className={`mbd-dot ${idx === cardIdx % cards.length ? 'active' : ''}`} onClick={() => setCardIdx(idx)} aria-label={`Preview ${c.holder_name}`} />
                ))}
              </div>
              <div className="mbd-card-actions">
                <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={() => navigate(`/membership/cards/preview/${activeCard.id}`)}><Download size={12} /> Download</button>
                <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={() => navigate(`/membership/cards/preview/${activeCard.id}`)}><Printer size={12} /> Print</button>
                <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={handleShare}><Share2 size={12} /> Share</button>
              </div>
            </>
          ) : (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No cards issued yet.</div>
          )}
        </div>
      </div>

      {/* Bottom 2-Column Row: Membership Tiers & Benefits | Recent Members */}
      <div className="mbd-bot-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Membership Tiers & Benefits</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/membership/tiers')}>Manage Tiers</button>
          </div>
          <div className="mbd-tiers-grid">
            {(data.tierBreakdown || []).map((t) => {
              const Icon = tierIcons[t.code] || Award;
              const cls = String(t.theme || t.code).toLowerCase();
              return (
                <div key={t.code} className="mbd-tier-card">
                  <div className={`mbd-tier-top ${cls}`}>
                    <Icon size={22} style={{ marginBottom: 4 }} />
                    <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>{t.tier}</div>
                    <div style={{ fontSize: '0.67rem', fontWeight: 700, opacity: 0.85 }}>{formatLKR(t.annualFee)} / year</div>
                  </div>
                  <div className="mbd-tier-body">
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> {t.discountPct}% member discount</div>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> Loyalty points ({t.pointsMultiplier}×)</div>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> {t.freeAlterations} free alteration(s)/yr</div>
                    {t.priorityAppointments && <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> Priority appointments</div>}
                  </div>
                  <div className="mbd-tier-foot">
                    <span className={`mbd-tier-pill ${cls === 'gold' ? 'gold' : cls === 'vip' ? 'vip' : ''}`}>{t.count} Member{t.count === 1 ? '' : 's'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Members</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/membership/members')}>View All</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="hot-table">
              <thead><tr><th>Member #</th><th>Customer</th><th>Tier</th><th>Joined On</th><th>Status</th></tr></thead>
              <tbody>
                {data.recentMembers.map((m) => (
                  <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/membership/members/${m.id}`)}>
                    <td><strong>{m.member_no}</strong></td>
                    <td>{m.full_name}</td>
                    <td style={{ color: m.tier_name === 'Gold' ? '#9B7520' : undefined, fontWeight: 700 }}>{m.tier_name}</td>
                    <td>{m.start_date}</td>
                    <td><StatusBadge status={m.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom Quick Actions Bar */}
      <div className="mbd-quick-bar">
        <span className="mbd-quick-label">Quick Actions</span>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/register')}><UserPlus size={15} color="#C49A3A" /> Register Member</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/plans')}><Layers size={15} color="#C49A3A" /> Create Plan</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/cards/design-studio')}><CreditCard size={15} color="#C49A3A" /> Design Membership Card</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/renewals')}><RefreshCw size={15} color="#C49A3A" /> Renew Membership</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/approvals')}><CheckCircle2 size={15} color="#C49A3A" /> Approve Applications</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/membership/analytics')}><TrendingUp size={15} color="#C49A3A" /> Membership Reports</button>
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
