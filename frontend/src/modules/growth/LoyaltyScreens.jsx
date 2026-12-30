import { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Cake,
  CalendarClock,
  Check,
  Coins,
  Crown,
  Gift,
  HeartHandshake,
  History,
  Layers,
  Medal,
  PieChart,
  Plus,
  Receipt,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

const LOYAL_NAV = [
  { label: 'Dashboard', path: '/loyalty/dashboard', icon: PieChart },
  { label: 'Members', path: '/loyalty/members', icon: Users },
  { label: 'Points', path: '/loyalty/points', icon: Coins },
  { label: 'Earn Rules', path: '/loyalty/earn-rules', icon: ArrowUpRight },
  { label: 'Redeem Rules', path: '/loyalty/redeem-rules', icon: ArrowDownRight },
  { label: 'Rewards', path: '/loyalty/rewards', icon: Gift },
  { label: 'Campaigns', path: '/loyalty/reward-campaigns', icon: Sparkles },
  { label: 'Bonus Pts', path: '/loyalty/bonus-points', icon: Zap },
  { label: 'Birthday', path: '/loyalty/birthday-rewards', icon: Cake },
  { label: 'Anniversary', path: '/loyalty/anniversary-rewards', icon: HeartHandshake },
  { label: 'Ledger', path: '/loyalty/transactions', icon: Receipt },
  { label: 'Expiry', path: '/loyalty/expiry', icon: CalendarClock },
  { label: 'Adjustments', path: '/loyalty/adjustments', icon: SlidersHorizontal },
  { label: 'Segments', path: '/loyalty/segments', icon: Layers },
  { label: 'Tiers', path: '/loyalty/tiers', icon: Award },
  { label: 'Analytics', path: '/loyalty/analytics', icon: BarChart3 },
  { label: 'History', path: '/loyalty/history', icon: History },
];

export function LoyaltyNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {LOYAL_NAV.map((it) => {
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

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'L';
}

// SVG Tier Distribution Donut (real SQLite member counts)
function LoyaltyTierDonut({ breakdown = [], total = 0 }) {
  const palette = { Silver: '#9AA3AE', Gold: '#C49A3A', Platinum: '#262522' };
  const R = 50;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="136" height="136" viewBox="0 0 136 136">
        <circle cx="68" cy="68" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {breakdown.map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.id}
              cx="68"
              cy="68"
              r={R}
              fill="none"
              stroke={palette[b.name] || '#C49A3A'}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 68 68)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="68" y="65" textAnchor="middle" fontSize="19" fontWeight="800" fill="#171717">{total}</text>
        <text x="68" y="80" textAnchor="middle" fontSize="9.5" fill="#7D786E">Members</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem', fontSize: '0.8rem', minWidth: 145 }}>
        {breakdown.map((b) => {
          const pct = total ? ((b.count / total) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: palette[b.name] || '#C49A3A' }} />
                <strong>{b.name}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{b.count} ({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// SVG Points Distribution by Tier Bar Chart (real SQLite points balance)
function LoyaltyPointsBarChart({ breakdown = [], kpis }) {
  const bars = [
    { label: 'Total Earned', val: Number(kpis.totalPointsEarned || 0), color: '#C49A3A' },
    { label: 'Outstanding', val: Number(kpis.outstandingPoints || 0), color: '#5B4616' },
    { label: 'Redeemed', val: Number(kpis.totalPointsRedeemed || 0), color: '#1F7A2B' },
    ...breakdown.map((b) => ({
      label: `${b.name} Bal.`,
      val: Number(b.pointsBalance || 0),
      color: b.name === 'Gold' ? '#D9AC3E' : b.name === 'Platinum' ? '#262522' : '#9AA3AE',
    })),
  ];
  const maxVal = Math.max(100, ...bars.map((b) => b.val));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', flex: 1, justifyContent: 'center' }}>
      {bars.map((b) => {
        const pct = Math.max(b.val > 0 ? 4 : 0, Math.round((b.val / maxVal) * 100));
        return (
          <div key={b.label} style={{ display: 'grid', gridTemplateColumns: '98px 1fr 72px', alignItems: 'center', gap: '0.6rem', fontSize: '0.76rem' }}>
            <span style={{ fontWeight: 600, color: '#4E4A42' }}>{b.label}</span>
            <div style={{ height: 11, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', borderRadius: 99, background: b.color, transition: 'width 0.35s ease' }} />
            </div>
            <span style={{ textAlign: 'right', fontWeight: 800, color: '#171717' }}>{b.val.toLocaleString()} pts</span>
          </div>
        );
      })}
    </div>
  );
}

export function LoyaltyDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/loyalty/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Loyalty Dashboard...</div>;

  const {
    kpis,
    tierBreakdown = [],
    rewards = [],
    topMembers = [],
    recentTransactions = [],
    activeCampaigns = [],
    expiringRows = [],
    segments = [],
  } = data;

  const kpiCards = [
    { label: 'Total Members', value: kpis.totalMembers.toLocaleString(), sub: 'Enrolled customers', icon: Users, cls: 'gold', path: '/loyalty/members' },
    { label: 'Active Members', value: kpis.activeMembers.toLocaleString(), sub: 'Valid accounts', icon: Star, cls: 'green', path: '/loyalty/members' },
    { label: 'VIP (Gold/Platinum)', value: kpis.vipMembers.toLocaleString(), sub: 'High-value tiers', icon: Crown, cls: 'amber', path: '/loyalty/tiers' },
    { label: 'Points Earned', value: kpis.totalPointsEarned.toLocaleString(), sub: 'Lifetime issued', icon: Award, cls: 'gold', path: '/loyalty/transactions' },
    { label: 'Points Redeemed', value: kpis.totalPointsRedeemed.toLocaleString(), sub: `${kpis.rewardsRedeemed} rewards used`, icon: Gift, cls: 'purple', path: '/loyalty/rewards' },
    { label: 'Outstanding Points', value: kpis.outstandingPoints.toLocaleString(), sub: 'Current liability', icon: Coins, cls: 'green', path: '/loyalty/points' },
  ];

  const tierIcons = { Silver: Medal, Gold: Trophy, Platinum: Crown };

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span>Loyalty</span>
        <span>›</span>
        <strong>Dashboard</strong>
      </div>

      {/* Executive Header */}
      <div className="mbd-header">
        <div className="mbd-title-wrap">
          <div className="mbd-crown-badge"><Award size={22} /></div>
          <div>
            <h1 className="mbd-title">Customer Loyalty Dashboard</h1>
            <div className="mbd-subtitle">Tiered membership programme, immutable points ledger & member rewards</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/loyalty/points')}><Plus size={14} /> Post Points</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/loyalty/members')}><Users size={14} /> View Members</button>
        </div>
      </div>

      <LoyaltyNav />

      {/* 6 Full-Width Luxury KPI Cards */}
      <div className="mbd-kpi-row">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="mbd-kpi" onClick={() => navigate(c.path)}>
              <div className={`mbd-kpi-icon ${c.cls}`}><Icon size={19} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbd-kpi-label">{c.label}</div>
                <div className="mbd-kpi-value">{c.value}</div>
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
            <h3>Points Balance & Flow</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>Live Ledger</span>
          </div>
          <LoyaltyPointsBarChart breakdown={tierBreakdown} kpis={kpis} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Members by Tier</h3></div>
          <LoyaltyTierDonut breakdown={tierBreakdown} total={kpis.totalMembers} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Program Health & Segments</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/segments')}>Segments</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.7rem' }}>
            <div style={{ background: '#FAF7EF', border: '1px solid #ECE4CE', borderRadius: 10, padding: '0.55rem 0.65rem' }}>
              <div style={{ fontSize: '0.67rem', color: '#6B6A65', fontWeight: 700 }}>Active Earn Rules</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#171717' }}>{kpis.earnRulesCount}</div>
            </div>
            <div style={{ background: '#FAF7EF', border: '1px solid #ECE4CE', borderRadius: 10, padding: '0.55rem 0.65rem' }}>
              <div style={{ fontSize: '0.67rem', color: '#6B6A65', fontWeight: 700 }}>Redeem Rules</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#171717' }}>{kpis.redeemRulesCount}</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '0.65rem' }}>
            {segments.map((s) => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.76rem', padding: '0.32rem 0.5rem', borderRadius: 8, background: '#FAF9F5' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
                  {s.label}
                </span>
                <strong style={{ color: '#171717' }}>{s.count}</strong>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '0.73rem', color: '#6B6A65', marginTop: 'auto', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #EFECE3', paddingTop: '0.5rem' }}>
            <span>Active Campaigns: <strong style={{ color: '#171717' }}>{kpis.activeCampaignsCount}</strong></span>
            <span>Expiring Soon: <strong style={{ color: expiringRows.length ? '#B45309' : '#1F7A2B' }}>{expiringRows.length}</strong></span>
          </div>
        </div>
      </div>

      {/* Row 3: Styled Loyalty Tiers | Top Loyalty Members */}
      <div className="mbd-bot-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Loyalty Tiers & Privileges</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/tiers')}>Configure Tiers</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.7rem' }}>
            {tierBreakdown.map((t) => {
              const Icon = tierIcons[t.name] || Award;
              const cls = String(t.name).toLowerCase();
              return (
                <div key={t.id} className="mbd-tier-card">
                  <div className={`mbd-tier-top ${cls}`}>
                    <Icon size={22} style={{ marginBottom: 4 }} />
                    <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{t.name}</div>
                    <div style={{ fontSize: '0.69rem', fontWeight: 700, opacity: 0.85 }}>Min {formatLKR(t.minSpend)}</div>
                  </div>
                  <div className="mbd-tier-body">
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> {t.discountPct}% eligible discount</div>
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}><Check size={12} color="#C49A3A" /> {t.pointsMultiplier}× points multiplier</div>
                    <div style={{ fontSize: '0.69rem', color: '#6B6A65', marginTop: 2, lineHeight: 1.35 }}>{t.benefits}</div>
                  </div>
                  <div className="mbd-tier-foot">
                    <span className={`mbd-tier-pill ${cls === 'gold' ? 'gold' : cls === 'platinum' ? 'vip' : ''}`}>{t.count} Member{t.count === 1 ? '' : 's'} · {t.pointsBalance} pts</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Top Loyalty Members</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/members')}>View All</button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="hot-table">
              <thead><tr><th>Member</th><th>Tier</th><th style={{ textAlign: 'right' }}>Balance</th><th style={{ textAlign: 'right' }}>Lifetime</th></tr></thead>
              <tbody>
                {topMembers.map((m) => (
                  <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/loyalty/members/${m.customer_id}`)}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span className="mbm-avatar" style={{ width: 30, height: 30, fontSize: '0.7rem' }}>{getInitials(m.full_name)}</span>
                        <div>
                          <div style={{ fontWeight: 700, color: '#171717', lineHeight: 1.15 }}>{m.full_name}</div>
                          <div style={{ fontSize: '0.68rem', color: '#7D786E' }}>{m.member_no}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={`mbm-tier-badge ${String(m.tier_name || 'silver').toLowerCase()}`}>{m.tier_name}</span></td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#1F7A2B' }}>{m.points_balance} pts</td>
                    <td style={{ textAlign: 'right', color: '#5D5A52' }}>{m.lifetime_earned} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 4: Active Rewards Catalogue | Recent Points Ledger */}
      <div className="mbd-bot-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Active Rewards Catalogue</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/rewards')}>Manage Rewards</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {rewards.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No rewards configured yet.</div>
            ) : rewards.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 0.78rem', border: '1px solid #ECE7DA', borderRadius: 11, background: '#FDFBF6' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div className="mbd-kpi-icon gold" style={{ width: 34, height: 34 }}><Gift size={16} /></div>
                  <div>
                    <div style={{ fontWeight: 800, color: '#171717', fontSize: '0.86rem' }}>{r.name}</div>
                    <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{r.description} • Redeemed {r.redeemed_count || 0}×</div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <span className="badge badge-green" style={{ fontWeight: 800 }}>{r.points_required} pts</span>
                  {Number(r.value_lkr) > 0 && <div style={{ fontSize: '0.68rem', color: '#7D786E', marginTop: 2 }}>{formatLKR(r.value_lkr)}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Points Ledger</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/transactions')}>Full Ledger</button>
          </div>
          {recentTransactions.length === 0 ? (
            <div style={{ padding: '1.2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No points transactions yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="hot-table">
                <thead><tr><th>Customer</th><th>Type</th><th style={{ textAlign: 'right' }}>Points</th><th style={{ textAlign: 'right' }}>Date</th></tr></thead>
                <tbody>
                  {recentTransactions.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.full_name}</strong><div style={{ fontSize: '0.69rem', color: '#7D786E' }}>{l.reason}</div></td>
                      <td>{l.tx_type}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: l.points >= 0 ? '#1F7A2B' : '#B42318', whiteSpace: 'nowrap' }}>{l.points > 0 ? `+${l.points}` : l.points} pts</td>
                      <td style={{ textAlign: 'right', color: '#6B6A65', whiteSpace: 'nowrap', fontSize: '0.74rem' }}>{String(l.created_at).slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Active Campaigns Preview (if any) */}
      {activeCampaigns.length > 0 && (
        <div className="mbd-panel" style={{ marginBottom: '1rem' }}>
          <div className="mbd-panel-head">
            <h3>Active Loyalty & Bonus Campaigns</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/loyalty/reward-campaigns')}>Manage Campaigns</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.6rem' }}>
            {activeCampaigns.map((c) => (
              <div key={c.id} style={{ padding: '0.65rem 0.8rem', borderRadius: 10, border: '1px solid #EAE5DA', background: '#FAF8F2' }}>
                <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#171717' }}>{c.name}</div>
                <div style={{ fontSize: '0.72rem', color: '#6B6A65', marginTop: 2 }}>{c.campaign_kind} • {c.multiplier}× / +{c.bonus_points} pts</div>
                <div style={{ fontSize: '0.68rem', color: '#9B7520', fontWeight: 700, marginTop: 4 }}>Ends {c.end_date}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Actions Bar */}
      <div className="mbd-quick-bar">
        <span className="mbd-quick-label">Quick Actions</span>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/members')}><Users size={15} color="#C49A3A" /> View Members</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/points')}><Coins size={15} color="#C49A3A" /> Post Points</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/earn-rules')}><ArrowUpRight size={15} color="#C49A3A" /> Earn Rules</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/redeem-rules')}><ArrowDownRight size={15} color="#C49A3A" /> Redeem Rules</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/rewards')}><Gift size={15} color="#C49A3A" /> Reward Catalogue</button>
        <button type="button" className="mbd-quick-btn" onClick={() => navigate('/loyalty/analytics')}><BarChart3 size={15} color="#C49A3A" /> Loyalty Analytics</button>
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
