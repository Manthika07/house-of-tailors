import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  DollarSign,
  PlusCircle,
  Scissors,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import AlterationNav from './AlterationNav';

export default function AlterationDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get('/api/alterations/dashboard').then(setData).catch(() => {});
  }, []);
  if (!data) return <div className="hot-card">Loading Alteration Dashboard...</div>;
  const { summary, freeVsChargeable, recent, alerts } = data;

  const kpis = [
    { label: 'Total Alterations', val: summary.totalAlterations, icon: Scissors, to: '/alterations' },
    { label: 'New Requests', val: summary.newRequests, icon: Sparkles, to: '/alterations' },
    { label: 'Pending Assessment', val: summary.pendingAssessment, icon: Clock, to: '/alterations/assessment' },
    { label: 'Awaiting Approval', val: summary.awaitingApproval, icon: Clock, to: '/alterations/charges' },
    { label: 'Assigned', val: summary.assigned, icon: UserCheck, to: '/alterations/assign-tailor' },
    { label: 'In Progress', val: summary.inProgress, icon: Scissors, to: '/alterations/tracking' },
    { label: 'Quality Inspection', val: summary.qualityInspection, icon: ClipboardCheck, to: '/alterations/quality-inspection' },
    { label: 'Ready for Collection', val: summary.readyForCollection, icon: CheckCircle2, to: '/alterations' },
    { label: 'Overdue', val: summary.overdue, icon: AlertTriangle, to: '/alterations', overdue: summary.overdue > 0 },
    { label: 'Total Charges', val: formatLKR(summary.totalCharges), icon: DollarSign, to: '/alterations/charges' },
  ];

  const totFC = Math.max(1, freeVsChargeable.freeCount + freeVsChargeable.chargeableCount);

  return (
    <div>
      <PageHeader
        title="Alteration Dashboard"
        subtitle="Overview of customer-requested garment corrections, assessments, charges, and QC"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/alterations/create')}><PlusCircle size={15} /> Create Alteration</button>}
      />
      <AlterationNav />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.8rem', marginBottom: '1rem' }}>
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className={`om-kpi-card ${k.overdue ? 'overdue' : ''}`} onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={18} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value" style={{ fontSize: typeof k.val === 'string' ? '1rem' : '1.3rem' }}>{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Free / Warranty vs Chargeable</h3>
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 4 }}>
              <span>Chargeable Alterations</span><strong>{freeVsChargeable.chargeableCount}</strong>
            </div>
            <div style={{ height: 9, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(freeVsChargeable.chargeableCount / totFC) * 100}%`, height: '100%', background: '#C49A3A' }} />
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 4 }}>
              <span>Warranty / Free Alterations</span><strong>{freeVsChargeable.freeCount}</strong>
            </div>
            <div style={{ height: 9, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(freeVsChargeable.freeCount / totFC) * 100}%`, height: '100%', background: '#16A34A' }} />
            </div>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Alteration Alerts ({alerts.length})</h3>
          {alerts.length === 0 ? <p style={{ color: '#166534', fontSize: '0.83rem' }}>No alerts.</p> : alerts.map((a, i) => (
            <div key={i} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.81rem' }}>
              <span className="badge badge-red" style={{ marginRight: 6 }}>{a.type}</span>
              <button type="button" className="om-link" onClick={() => navigate(`/alterations/${a.id}`)}>{a.text}</button>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Recent Alteration Requests</h3>
        <table className="hot-table">
          <thead><tr><th>Alt ID</th><th>Customer</th><th>Order ID</th><th>Garment</th><th>Type</th><th>Tailor</th><th>Due Date</th><th>Charges</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>
            {recent.map((r) => (
              <tr key={r.id}>
                <td><button type="button" className="om-link" onClick={() => navigate(`/alterations/${r.id}`)}>{r.alteration_no}</button></td>
                <td>{r.customer_name}</td>
                <td>{r.order_no}</td>
                <td>{r.garment}</td>
                <td>{r.alteration_type}</td>
                <td>{r.tailor_name || 'Unassigned'}</td>
                <td>{r.deadline}</td>
                <td>{formatLKR(r.charge)}</td>
                <td><StatusBadge status={r.payment_status} /></td>
                <td><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
