import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Factory,
  PlusCircle,
  Scissors,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import ProductionNav from './ProductionNav';

export default function ProductionDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get('/api/production/dashboard').then(setData).catch(() => {});
  }, []);
  if (!data) return <div className="hot-card">Loading Production Dashboard...</div>;
  const { summary, byStage, onTimeVsDelayed, recentOrders, alerts } = data;

  const kpis = [
    { label: 'Total Production', val: summary.totalProduction, icon: Factory, to: '/production/orders' },
    { label: 'Pending', val: summary.pendingProduction, icon: Clock, to: '/production/orders' },
    { label: 'In Progress', val: summary.inProgress, icon: Sparkles, to: '/production/tracking' },
    { label: 'Cutting', val: summary.cutting, icon: Scissors, to: '/production/tracking' },
    { label: 'Stitching', val: summary.stitching, icon: Factory, to: '/production/tracking' },
    { label: 'Finishing', val: summary.finishing, icon: Sparkles, to: '/production/tracking' },
    { label: 'Quality Inspection', val: summary.qualityInspection, icon: ClipboardCheck, to: '/production/tracking' },
    { label: 'Completed Today', val: summary.completedToday, icon: CheckCircle2, to: '/production/orders' },
    { label: 'Overdue Production', val: summary.overdueProduction, icon: AlertTriangle, to: '/production/orders', overdue: summary.overdueProduction > 0 },
  ];

  const totalOTD = Math.max(1, onTimeVsDelayed.onTime + onTimeVsDelayed.delayed);

  return (
    <div>
      <PageHeader
        title="Production Dashboard"
        subtitle="Real-time garment workshop tracking across all 7 production stages"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/production/assign-tailor')}><UserCheck size={14} /> Assign Tailor</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/production/schedule')}><Calendar size={14} /> Schedule</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/production/workload')}><Users size={14} /> Workload</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/production/orders/create')}><PlusCircle size={15} /> Create Production Order</button>
          </div>
        }
      />
      <ProductionNav />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className={`om-kpi-card ${k.overdue ? 'overdue' : ''}`} onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value">{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card" style={{ gridColumn: 'span 2' }}>
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Production Orders by Stage</h3>
          {byStage.map((s) => (
            <div key={s.stage} style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                <span>{s.stage}</span><strong>{s.count}</strong>
              </div>
              <div style={{ height: 8, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, (s.count / Math.max(1, summary.totalProduction)) * 100)}%`, height: '100%', background: '#C49A3A' }} />
              </div>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.96rem' }}>Alerts & Efficiency</h3>
          <div style={{ padding: '0.65rem', background: '#FAF5E8', borderRadius: 8, fontSize: '0.82rem', marginBottom: 10 }}>
            On-Time Rate: <strong>{Math.round((onTimeVsDelayed.onTime / totalOTD) * 100)}%</strong> · Delayed: <strong style={{ color: '#991B1B' }}>{onTimeVsDelayed.delayed}</strong>
          </div>
          {alerts.length === 0 ? <p style={{ color: '#166534', fontSize: '0.82rem' }}>No production alerts.</p> : alerts.map((a, i) => (
            <div key={i} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.8rem' }}>
              <span className="badge badge-red" style={{ marginRight: 6 }}>{a.type}</span>
              <button type="button" className="om-link" onClick={() => navigate(`/production/tracking/${a.id}`)}>{a.text}</button>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recent Production Orders</h3>
          <button type="button" className="om-link" onClick={() => navigate('/production/orders')}>View All →</button>
        </div>
        <table className="hot-table">
          <thead><tr><th>Prod ID</th><th>Order ID</th><th>Customer</th><th>Garment</th><th>Tailor</th><th>Current Stage</th><th>Due Date</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>
            {recentOrders.map((t) => (
              <tr key={t.id}>
                <td><button type="button" className="om-link" onClick={() => navigate(`/production/orders/${t.id}`)}>{t.production_code}</button></td>
                <td>{t.order_no}</td>
                <td>{t.customer_name}</td>
                <td>{t.garment_name}</td>
                <td>{t.tailor_name || 'Unassigned'}</td>
                <td><StatusBadge status={t.current_stage} /></td>
                <td>{t.expected_date}</td>
                <td><strong>{t.progress_pct}%</strong></td>
                <td><StatusBadge status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
