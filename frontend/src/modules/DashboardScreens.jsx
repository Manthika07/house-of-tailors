import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  Factory,
  PlusCircle,
  Receipt,
  Ruler,
  Scissors,
  TrendingUp,
  Truck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { MODULE_SCREENS } from '../routes/screenInventory';
import BrandLogo from '../components/BrandLogo';
import { PageHeader, StatusBadge } from '../components/ui';
import tailorBg from '../assets/tailor-bg.jpg';
import './membership/membership.css';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function dashStatusStyle(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('deliver') || s.includes('complete')) return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s.includes('ready')) return { bg: '#FAF2DC', color: '#9B7520' };
  if (s.includes('out for') || s.includes('prod')) return { bg: '#E8F0FE', color: '#1D4ED8' };
  if (s.includes('quality')) return { bg: '#F1ECFB', color: '#6D28D9' };
  if (s.includes('confirm')) return { bg: '#FEF6E5', color: '#A16207' };
  if (s.includes('cancel')) return { bg: '#FDECEC', color: '#B42318' };
  return { bg: '#F1F0EC', color: '#57534E' };
}

function formatDateChip(dateStr = '') {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const parts = String(dateStr).slice(0, 10).split('-');
  if (parts.length !== 3) return { mon: 'TBD', day: '--' };
  const m = Number(parts[1]) - 1;
  return { mon: months[m] || '---', day: parts[2] };
}

function MiniSparkline({ stroke = '#C49A3A', gradId = 'sp1' }) {
  return (
    <svg width="78" height="32" viewBox="0 0 78 32" style={{ flexShrink: 0, opacity: 0.9 }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d="M2 28 L16 22 L28 24 L42 16 L56 18 L70 8 L76 6 L76 30 L2 30 Z" fill={`url(#${gradId})`} />
      <path d="M2 28 L16 22 L28 24 L42 16 L56 18 L70 8 L76 6" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function OrderDistributionDonut({ orderStatus = [], totalOrders = 0 }) {
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = orderStatus.reduce((s, x) => s + Number(x.count || 0), 0) || 1;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="136" height="136" viewBox="0 0 136 136">
        <circle cx="68" cy="68" r={R} fill="none" stroke="#F1EFE8" strokeWidth="19" />
        {orderStatus.filter((x) => x.count > 0).map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="68"
              cy="68"
              r={R}
              fill="none"
              stroke={b.color || '#C49A3A'}
              strokeWidth="19"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 68 68)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="68" y="64" textAnchor="middle" fontSize="20" fontWeight="800" fill="#171717">{totalOrders}</text>
        <text x="68" y="79" textAnchor="middle" fontSize="9.5" fill="#7D786E">Orders</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.77rem', minWidth: 152 }}>
        {orderStatus.map((s) => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.color || '#C49A3A' }} />
              <strong>{s.label}</strong>
            </span>
            <span style={{ color: '#5D5A52', fontWeight: 600 }}>{s.count} ({s.percentage}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthlyOrdersComboChart({ monthlyOrders = [] }) {
  if (!monthlyOrders.length) return <div style={{ color: '#6B6A65', fontSize: '0.82rem' }}>No monthly data yet.</div>;
  const W = 420;
  const H = 165;
  const PAD_L = 32;
  const PAD_R = 44;
  const PAD_T = 18;
  const PAD_B = 26;
  const maxOrd = Math.max(4, ...monthlyOrders.map((m) => Number(m.count || 0)));
  const maxRev = Math.max(10000, ...monthlyOrders.map((m) => Number(m.revenue || 0)));
  const step = (W - PAD_L - PAD_R) / monthlyOrders.length;
  const yOrd = (v) => PAD_T + (1 - v / maxOrd) * (H - PAD_T - PAD_B);
  const yRev = (v) => PAD_T + (1 - v / maxRev) * (H - PAD_T - PAD_B);
  const linePts = monthlyOrders.map((m, i) => `${PAD_L + i * step + step / 2},${yRev(Number(m.revenue || 0))}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {[0, 0.5, 1].map((f) => {
        const y = PAD_T + (1 - f) * (H - PAD_T - PAD_B);
        return (
          <g key={f}>
            <line x1={PAD_L} x2={W - PAD_R} y1={y} y2={y} stroke="#EEEAE0" strokeDasharray="3 3" />
            <text x={PAD_L - 6} y={y + 3} fontSize="8.5" fill="#8A857B" textAnchor="end">{Math.round(maxOrd * f)}</text>
            <text x={W - PAD_R + 6} y={y + 3} fontSize="8.5" fill="#8A857B" textAnchor="start">{Math.round((maxRev * f) / 1000)}K</text>
          </g>
        );
      })}
      {monthlyOrders.map((m, i) => {
        const x = PAD_L + i * step + step * 0.22;
        const bw = step * 0.56;
        const bh = Math.max(m.count > 0 ? 6 : 0, H - PAD_B - yOrd(Number(m.count || 0)));
        return (
          <g key={m.month}>
            <rect x={x} y={H - PAD_B - bh} width={bw} height={bh} rx="5" fill={i === monthlyOrders.length - 1 ? '#C49A3A' : '#E5C670'} />
            <text x={PAD_L + i * step + step / 2} y={H - 8} fontSize="9" fill="#6B6A65" textAnchor="middle">{m.month}</text>
            {m.count > 0 && <text x={PAD_L + i * step + step / 2} y={H - PAD_B - bh - 4} fontSize="8.5" fontWeight="700" fill="#5B4616" textAnchor="middle">{m.count}</text>}
          </g>
        );
      })}
      <polyline points={linePts} fill="none" stroke="#9B7520" strokeWidth="2.2" strokeLinejoin="round" />
      {monthlyOrders.map((m, i) => (
        <circle key={`dot-${m.month}`} cx={PAD_L + i * step + step / 2} cy={yRev(Number(m.revenue || 0))} r="3.4" fill="#FFFFFF" stroke="#9B7520" strokeWidth="2" />
      ))}
    </svg>
  );
}

export function DashboardOverviewScreen({ user }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="hot-card">Loading House of Tailors business overview...</div>;
  }

  const { stats, orderStatus = [], monthlyOrders = [], recentOrders = [], upcomingDeliveries = [], lowStockItems = [], recentActivities = [] } = data;

  const row1Kpis = [
    { label: 'Total Orders', value: stats.totalOrders, sub: 'All orders', icon: ClipboardList, cls: 'gold', tint: 'tint-cream', spark: '#C49A3A', id: 'sp-o', path: '/orders' },
    { label: 'Orders in Production', value: stats.inProduction, sub: 'Active workshop', icon: Factory, cls: 'amber', tint: 'tint-warm', spark: '#1D4ED8', id: 'sp-p', path: '/production/orders' },
    { label: 'Ready for Delivery', value: stats.readyForDelivery, sub: 'Awaiting handover', icon: Truck, cls: 'purple', tint: 'tint-cream', spark: '#6D28D9', id: 'sp-r', path: '/deliveries' },
    { label: 'Completed Orders', value: stats.completedOrders, sub: 'Finished jobs', icon: CheckCircle2, cls: 'green', tint: 'tint-green', spark: '#1F7A2B', id: 'sp-c', path: '/orders' },
  ];

  const row2Kpis = [
    { label: 'Total Customers', value: stats.totalCustomers, sub: 'CRM master', icon: Users, cls: 'gold', tint: 'tint-cream', path: '/customers' },
    { label: 'Total Revenue', value: formatLKR(stats.totalRevenue), sub: 'Collected ledger', icon: DollarSign, cls: 'green', tint: 'tint-green', path: '/payments/ledger' },
    { label: 'Pending Payments', value: formatLKR(stats.pendingPayments), sub: 'Outstanding balance', icon: CreditCard, cls: 'red', tint: 'tint-red', path: '/payments/outstanding' },
    { label: 'Monthly Sales', value: formatLKR(stats.monthlySales), sub: 'Current period', icon: TrendingUp, cls: 'gold', tint: 'tint-yellow', path: '/reports/sales' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <strong>Dashboard</strong>
      </div>

      {/* Hero Welcome Banner */}
      <div
        style={{
          position: 'relative',
          borderRadius: 15,
          overflow: 'hidden',
          minHeight: 112,
          background: '#171717',
          padding: '1.3rem 1.75rem',
          marginBottom: '0.95rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          boxShadow: '0 8px 24px rgba(23,23,23,0.16)',
        }}
      >
        <img
          src={tailorBg}
          alt=""
          style={{ position: 'absolute', right: 0, top: 0, width: '56%', height: '100%', objectFit: 'cover', objectPosition: '20% 25%', opacity: 0.72 }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(90deg, #151411 0%, #1F1B14 48%, rgba(21,20,17,0.28) 100%)',
          }}
        />
        <div style={{ position: 'relative', zIndex: 2, color: '#FFFFFF' }}>
          <h1 style={{ margin: '0 0 0.25rem', fontFamily: "'Montserrat', sans-serif", fontSize: '1.52rem', fontWeight: 800 }}>
            Welcome Back, <span style={{ color: '#E8C968' }}>{user?.firstName || 'Sinethyaa'}!</span>
          </h1>
          <p style={{ margin: 0, fontSize: '0.86rem', color: '#D8D2C5' }}>
            House of Tailors - Sri Lanka (Since 1977) — Enterprise Tailoring Management System
          </p>
        </div>
        <div style={{ position: 'relative', zIndex: 2, background: 'rgba(248, 245, 236, 0.92)', padding: '0.55rem 0.95rem', borderRadius: 11, display: 'inline-flex', alignItems: 'center', gap: 10, border: '1px solid #E5D4A1' }}>
          <BrandLogo size={34} />
          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontWeight: 800, fontSize: '0.8rem', letterSpacing: '0.08em', color: '#171717' }}>HOUSE OF TAILORS</div>
            <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.14em', color: '#9B7520' }}>SINCE 1977</div>
          </div>
        </div>
      </div>

      {/* Row 1 KPIs with Sparklines */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.78rem', marginBottom: '0.72rem' }}>
        {row1Kpis.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className={`mbm-kpi ${c.tint}`} style={{ justifyContent: 'space-between', alignItems: 'center', padding: '0.88rem 1rem' }} onClick={() => navigate(c.path)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.72rem', minWidth: 0 }}>
                <div className={`mbm-kpi-icon ${c.cls}`} style={{ width: 42, height: 42, borderRadius: 11 }}><Icon size={20} /></div>
                <div style={{ minWidth: 0 }}>
                  <div className="mbm-kpi-label">{c.label}</div>
                  <div className="mbm-kpi-value" style={{ fontSize: '1.45rem' }}>{c.value}</div>
                  <div className="mbm-kpi-sub">{c.sub}</div>
                </div>
              </div>
              <MiniSparkline stroke={c.spark} gradId={c.id} />
            </button>
          );
        })}
      </div>

      {/* Row 2 KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.78rem', marginBottom: '0.95rem' }}>
        {row2Kpis.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className={`mbm-kpi ${c.tint}`} style={{ alignItems: 'center', padding: '0.84rem 1rem' }} onClick={() => navigate(c.path)}>
              <div className={`mbm-kpi-icon ${c.cls}`} style={{ width: 40, height: 40, borderRadius: 11 }}><Icon size={19} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: '1.22rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Middle 3-Column Row: Status Donut | Monthly Combo | Quick Actions */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Order Status Distribution</h3></div>
          <OrderDistributionDonut orderStatus={orderStatus} totalOrders={stats.totalOrders} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Monthly Orders & Revenue</h3>
            <div style={{ display: 'flex', gap: '0.65rem', fontSize: '0.7rem', color: '#5D5A52', fontWeight: 600 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#C49A3A' }} /> Orders</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#9B7520' }} /> Revenue</span>
            </div>
          </div>
          <MonthlyOrdersComboChart monthlyOrders={monthlyOrders} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Quick Actions</h3></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.52rem', flex: 1 }}>
            {[
              { label: 'New Order', icon: PlusCircle, path: '/orders/create' },
              { label: 'Add Customer', icon: UserPlus, path: '/customers/new' },
              { label: 'Measurement', icon: Ruler, path: '/measurements/new' },
              { label: 'Create Invoice', icon: Receipt, path: '/pos/terminal' },
              { label: 'Payment', icon: CreditCard, path: '/payments/receive' },
              { label: 'Alteration', icon: Scissors, path: '/alterations/create' },
            ].map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => navigate(qa.path)}
                  style={{
                    border: '1px solid #EAE0C4',
                    borderRadius: 10,
                    background: '#FDFBF6',
                    padding: '0.62rem 0.7rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#171717',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} color="#C49A3A" />
                  <span>{qa.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row 1: Recent Orders | Upcoming Deliveries */}
      <div className="mbd-bot-grid" style={{ gridTemplateColumns: 'minmax(0, 1.32fr) minmax(0, 0.95fr)' }}>
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Orders</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/orders')}>
              View All Orders →
            </button>
          </div>
          <div className="mbm-table-wrap">
            <table className="mbm-table">
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Customer</th>
                  <th>Garment</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => {
                  const st = dashStatusStyle(o.status);
                  return (
                    <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.id}`)}>
                      <td><span className="mbm-code-pill">{o.orderNo}</span></td>
                      <td>
                        <div className="mbm-member-cell" style={{ minWidth: 135 }}>
                          <span className="mbm-avatar" style={{ width: 27, height: 27, fontSize: '0.65rem' }}>{getInitials(o.customer)}</span>
                          <strong style={{ color: '#171717', fontSize: '0.79rem' }}>{o.customer}</strong>
                        </div>
                      </td>
                      <td>{o.item}</td>
                      <td>
                        <span style={{ padding: '0.18rem 0.54rem', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700, background: st.bg, color: st.color, whiteSpace: 'nowrap' }}>
                          {o.status}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>{o.dueDate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Upcoming Deliveries</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/deliveries')}>
              Manage Deliveries →
            </button>
          </div>
          {upcomingDeliveries.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No upcoming deliveries scheduled.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {upcomingDeliveries.map((d) => {
                const chip = formatDateChip(d.scheduledDate);
                const st = dashStatusStyle(d.status);
                return (
                  <div
                    key={d.id}
                    onClick={() => navigate(`/deliveries/${d.id}`)}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', padding: '0.58rem 0.72rem', border: '1px solid #ECE7DA', borderRadius: 11, background: '#FDFBF6', cursor: 'pointer' }}
                  >
                    <div style={{ width: 44, height: 44, borderRadius: 9, background: '#F4EFE1', border: '1px solid #E5D9B9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1.05 }}>
                      <span style={{ fontSize: '0.58rem', fontWeight: 800, color: '#9B7520' }}>{chip.mon}</span>
                      <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#171717' }}>{chip.day}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.orderNo} · {d.customer}</div>
                      <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{d.deliveryType}</div>
                    </div>
                    <span style={{ padding: '0.2rem 0.56rem', borderRadius: 999, fontSize: '0.69rem', fontWeight: 700, background: st.bg, color: st.color, whiteSpace: 'nowrap' }}>
                      {d.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row 2: Low Stock Alerts | Recent Activities */}
      <div className="mbd-bot-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.05fr)' }}>
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={16} color="#B42318" /> Low Stock Alerts
            </h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/materials/low-stock')}>
              View Stock →
            </button>
          </div>
          {lowStockItems.length === 0 ? (
            <p style={{ color: '#1F7A2B', fontSize: '0.84rem' }}>All materials are above minimum stock levels.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {lowStockItems.map((m) => (
                <div key={m.id} onClick={() => navigate(`/materials/${m.id}`)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '0.6rem 0.72rem', borderRadius: 10, border: '1px solid #F2DADA', background: '#FFF9F9', cursor: 'pointer', fontSize: '0.82rem' }}>
                  <span style={{ fontWeight: 700, color: '#171717' }}><strong>{m.materialCode}</strong> · {m.name}</span>
                  <span style={{ padding: '0.18rem 0.55rem', borderRadius: 7, fontSize: '0.72rem', fontWeight: 800, background: '#FDECEC', color: '#B42318', whiteSpace: 'nowrap' }}>
                    {m.quantity} / {m.reorderLevel} {m.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Activities</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/settings/audit-logs')}>
              Audit Logs →
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {recentActivities.slice(0, 5).map((a) => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.48rem 0.62rem', borderRadius: 10, border: '1px solid #F0ECE1', background: '#FDFBF6' }}>
                <div className="mbd-kpi-icon gold" style={{ width: 32, height: 32, borderRadius: 8 }}><UserCheck size={15} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.79rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {a.actor} - {a.action} <span style={{ color: '#9B7520' }}>({a.module})</span>
                  </div>
                  {a.details && <div style={{ fontSize: '0.7rem', color: '#6B6A65', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.details}</div>}
                </div>
                <span style={{ fontSize: '0.68rem', color: '#7D786E', whiteSpace: 'nowrap' }}>{String(a.created_at || '').slice(0, 16)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ScreenInventoryScreen() {
  const { navigate } = useRouter();
  return (
    <div>
      <PageHeader
        title="System Screen Inventory"
        subtitle="Complete directory of all 17 modules and their dedicated screens"
      />
      <div className="hot-grid-3">
        {MODULE_SCREENS.map((mod) => (
          <div key={mod.module} className="hot-card">
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '1rem', color: '#171717', borderBottom: '1px solid #E8E5DE', paddingBottom: '0.45rem' }}>
              {mod.module}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {mod.screens.map((scr) => {
                const clickable = !scr.path.includes(':');
                return (
                  <button
                    key={scr.path}
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && navigate(scr.path)}
                    style={{
                      textAlign: 'left',
                      background: clickable ? '#FAF5E8' : '#F4F3EE',
                      border: '1px solid #E8E5DE',
                      borderRadius: 6,
                      padding: '0.38rem 0.6rem',
                      fontSize: '0.8rem',
                      cursor: clickable ? 'pointer' : 'default',
                      color: clickable ? '#252525' : '#6B6A65',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{scr.title}</span>
                    <span style={{ fontSize: '0.7rem', color: '#9B7520' }}>{scr.path}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
