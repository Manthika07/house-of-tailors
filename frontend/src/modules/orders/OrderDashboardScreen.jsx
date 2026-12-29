import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  Factory,
  PlusCircle,
  Ruler,
  Sparkles,
  Truck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import OrderNav from './OrderNav';
import './orders.css';

function StatusDonut({ segments, total }) {
  const size = 152;
  const sw = 24;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {segments.map((s) => {
            const len = total ? (s.count / total) * c : 0;
            const dash = `${Math.max(len - 2, 0)} ${c}`;
            const cur = offset;
            offset += len;
            return (
              <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="transparent" stroke={s.color} strokeWidth={sw} strokeDasharray={dash} strokeDashoffset={-cur} />
            );
          })}
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <strong style={{ fontSize: '1.35rem', color: '#171717' }}>{total}</strong>
        <span style={{ fontSize: '0.72rem', color: '#6B6A65' }}>Orders</span>
      </div>
    </div>
  );
}

function DailyLineChart({ data }) {
  const w = 280;
  const h = 120;
  const max = Math.max(...data.map((d) => d.orders), 25);
  const pts = data.map((d, i) => {
    const x = (i / Math.max(data.length - 1, 1)) * (w - 24) + 12;
    const y = h - 18 - (d.orders / max) * (h - 32);
    return `${x},${y}`;
  });
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 120 }}>
        <polyline fill="none" stroke="#C49A3A" strokeWidth="2.5" points={pts.join(' ')} />
        {data.map((d, i) => {
          const x = (i / Math.max(data.length - 1, 1)) * (w - 24) + 12;
          const y = h - 18 - (d.orders / max) * (h - 32);
          return (
            <g key={d.day}>
              <circle cx={x} cy={y} r="3.5" fill="#171717" stroke="#C49A3A" strokeWidth="1.5" />
              <text x={x} y={h - 4} textAnchor="middle" fontSize="9" fill="#6B6A65">{d.day}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function OrderDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/orders/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="hot-card">Loading Order Management Dashboard...</div>;

  const {
    summary,
    statusDistribution,
    byCategory,
    byTailor,
    onTimeVsDelayed,
    monthlyVolume,
    dailyTrend,
    recentOrders,
    upcomingDeadlines,
    overdueOrders,
    awaitingTailor,
    awaitingQC,
    recentActivities,
  } = data;

  const kpis = [
    { label: 'Total Orders', val: summary.totalOrders, meta: 'All active orders', icon: ClipboardList, to: '/orders' },
    { label: 'New Orders', val: summary.newOrders, meta: 'Created today', icon: Sparkles, to: '/orders' },
    { label: 'Pending Orders', val: summary.pendingOrders, meta: 'Awaiting confirmation', icon: Clock, to: '/orders?status=Pending' },
    { label: 'Confirmed Orders', val: summary.confirmedOrders, meta: 'Accepted orders', icon: CheckCircle2, to: '/orders?status=Confirmed' },
    { label: 'In Production', val: summary.inProduction, meta: 'In workshop now', icon: Factory, to: '/orders/tracking' },
    { label: 'Quality Checking', val: summary.qualityChecking, meta: 'Awaiting inspection', icon: ClipboardCheck, to: '/orders?status=Quality Checking' },
    { label: 'Ready for Delivery', val: summary.readyForDelivery, meta: 'Completed production', icon: Truck, to: '/orders?status=Ready for Delivery' },
    { label: 'Overdue Orders', val: summary.overdueOrders, meta: 'Past delivery deadline', icon: AlertTriangle, to: '/orders/overdue', overdue: true },
  ];

  const maxMonthly = Math.max(...monthlyVolume.map((m) => m.orders), 120);
  const totalOTD = Math.max(1, onTimeVsDelayed.onTime + onTimeVsDelayed.delayed);
  const onTimePct = Math.round((onTimeVsDelayed.onTime / totalOTD) * 100);

  return (
    <div>
      <PageHeader
        title="Order Dashboard"
        subtitle="Operational overview of House of Tailors order pipeline, analytics, and deadlines"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/customers/new')}><UserPlus size={14} /> Register Customer</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/new')}><Ruler size={14} /> Add Measurements</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/production/assign')}><UserCheck size={14} /> Assign Tailor</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/new')}><CreditCard size={14} /> Record Payment</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/orders/create')}><PlusCircle size={15} /> Create New Order</button>
          </div>
        }
      />
      <OrderNav />

      {/* 8 KPI Cards */}
      <div className="om-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className={`om-kpi-card ${k.overdue ? 'overdue' : ''}`} onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value">{k.val}</div>
                <div className="om-kpi-meta" style={k.overdue ? { color: '#991B1B' } : undefined}>{k.meta}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.9rem', fontSize: '0.96rem' }}>Order Status Distribution</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <StatusDonut segments={statusDistribution} total={summary.totalOrders} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.78rem' }}>
              {statusDistribution.map((s) => (
                <div key={s.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
                    {s.label}
                  </span>
                  <strong>{s.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.9rem', fontSize: '0.96rem' }}>Monthly Order Volume</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.6rem', height: 145, paddingTop: 10 }}>
            {monthlyVolume.map((m) => (
              <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: '0.7rem', color: '#6B6A65', marginBottom: 3 }}>{m.orders}</span>
                <div style={{ width: '74%', height: `${Math.max(12, (m.orders / maxMonthly) * 105)}px`, background: 'linear-gradient(180deg, #C49A3A 0%, #9B7520 100%)', borderRadius: '5px 5px 0 0' }} />
                <span style={{ fontSize: '0.73rem', marginTop: 5, color: '#6B6A65' }}>{m.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.96rem' }}>Daily Order Trends</h3>
          <DailyLineChart data={dailyTrend} />
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #F0EDE6', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
            <span>On-Time Rate: <strong style={{ color: '#166534' }}>{onTimePct}%</strong></span>
            <span>Delayed: <strong style={{ color: '#991B1B' }}>{onTimeVsDelayed.delayed}</strong></span>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Orders by Garment Category</h3>
          {byCategory.map((c) => (
            <div key={c.category} style={{ marginBottom: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                <span>{c.category}</span>
                <strong>{c.count} orders</strong>
              </div>
              <div style={{ height: 8, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((c.count / Math.max(1, summary.totalOrders)) * 100)}%`, height: '100%', background: '#171717' }} />
              </div>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Orders by Assigned Tailor</h3>
          {byTailor.map((t) => (
            <div key={t.tailor} style={{ marginBottom: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                <span>{t.tailor}</span>
                <strong>{t.count} orders</strong>
              </div>
              <div style={{ height: 8, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((t.count / Math.max(1, summary.totalOrders)) * 100)}%`, height: '100%', background: '#C49A3A' }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Operational Info Panels */}
      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recently Created Orders</h3>
            <button type="button" className="om-link" onClick={() => navigate('/orders')}>View All →</button>
          </div>
          <table className="hot-table">
            <thead><tr><th>Order No.</th><th>Customer</th><th>Garment</th><th>Status</th><th>Total</th></tr></thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o.id}>
                  <td><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button></td>
                  <td><button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/customers/${o.customer_id}`)}>{o.customer_name}</button></td>
                  <td>{o.garment_type}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>{formatLKR(o.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Upcoming Delivery Deadlines</h3>
            <button type="button" className="om-link" onClick={() => navigate('/orders/due')}>Open Due View →</button>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No upcoming deadlines.</p>
          ) : (
            upcomingDeadlines.map((o) => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
                <span><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button> · {o.customer_name}</span>
                <span><strong>{o.due_date}</strong></span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem', color: '#991B1B' }}>Overdue Orders ({overdueOrders.length})</h3>
          {overdueOrders.length === 0 ? <p style={{ fontSize: '0.82rem', color: '#166534' }}>All orders on schedule.</p> : overdueOrders.map((o) => (
            <div key={o.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button> · Due {o.due_date}
              {o.delay_reason && <div style={{ fontSize: '0.74rem', color: '#991B1B' }}>{o.delay_reason}</div>}
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Awaiting Tailor / QC</h3>
          <div style={{ fontSize: '0.82rem', marginBottom: 6 }}><strong>Unassigned Tailor ({awaitingTailor.length}):</strong></div>
          {awaitingTailor.map((o) => (
            <div key={o.id} style={{ fontSize: '0.8rem', padding: '0.2rem 0' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button> · {o.garment_type}
            </div>
          ))}
          <div style={{ fontSize: '0.82rem', margin: '0.65rem 0 0.25rem' }}><strong>Awaiting QC ({awaitingQC.length}):</strong></div>
          {awaitingQC.map((o) => (
            <div key={o.id} style={{ fontSize: '0.8rem', padding: '0.2rem 0' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button> · {o.garment_type}
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Recent Order Activities</h3>
          {recentActivities.map((a) => (
            <div key={a.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.78rem' }}>
              <strong>{a.order_no}</strong> → {a.to_status}
              <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{a.changed_by} · {a.note}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
