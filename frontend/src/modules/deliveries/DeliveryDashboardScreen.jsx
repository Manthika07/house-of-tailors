import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Home,
  MapPin,
  PlusCircle,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import DeliveryNav from './DeliveryNav';

export default function DeliveryDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get('/api/deliveries/dashboard').then(setData).catch(() => {});
  }, []);
  if (!data) return <div className="hot-card">Loading Delivery Dashboard...</div>;
  const { summary, fulfilmentSplit, todaysSchedule, alerts } = data;

  const kpis = [
    { label: 'Total Deliveries', val: summary.totalDeliveries, icon: Truck, to: '/deliveries' },
    { label: 'Pending', val: summary.pendingDeliveries, icon: Clock, to: '/deliveries' },
    { label: 'Scheduled Today', val: summary.scheduledToday, icon: Clock, to: '/deliveries/schedule' },
    { label: 'Out for Delivery', val: summary.outForDelivery, icon: MapPin, to: '/deliveries/tracking' },
    { label: 'Delivered', val: summary.delivered, icon: CheckCircle2, to: '/deliveries/doorstep' },
    { label: 'Ready for Pickup', val: summary.readyForPickup, icon: ShoppingBag, to: '/deliveries/pickups' },
    { label: 'Collected Today', val: summary.collectedToday, icon: CheckCircle2, to: '/deliveries/pickups' },
    { label: 'Failed Deliveries', val: summary.failedDeliveries, icon: XCircle, to: '/deliveries/doorstep', overdue: summary.failedDeliveries > 0 },
    { label: 'Overdue', val: summary.overdueDeliveries, icon: AlertTriangle, to: '/deliveries', overdue: summary.overdueDeliveries > 0 },
    { label: 'Delivery Charges', val: formatLKR(summary.totalCharges), icon: DollarSign, to: '/deliveries/charges' },
  ];

  const tot = Math.max(1, fulfilmentSplit.pickupCount + fulfilmentSplit.doorstepCount);

  return (
    <div>
      <PageHeader
        title="Delivery Dashboard"
        subtitle="Customer branch pickups, doorstep deliveries, staff dispatch, and fulfilment tracking"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/deliveries/pickups')}><ShoppingBag size={14} /> Pickups</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/deliveries/doorstep')}><Home size={14} /> Doorstep</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/deliveries/create')}><PlusCircle size={15} /> Create Delivery</button>
          </div>
        }
      />
      <DeliveryNav />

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
          <h3 style={{ marginTop: 0 }}>Customer Pickup vs Doorstep Delivery</h3>
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 4 }}>
              <span>Customer Pickup</span><strong>{fulfilmentSplit.pickupCount}</strong>
            </div>
            <div style={{ height: 9, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(fulfilmentSplit.pickupCount / tot) * 100}%`, height: '100%', background: '#171717' }} />
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: 4 }}>
              <span>Doorstep Delivery</span><strong>{fulfilmentSplit.doorstepCount}</strong>
            </div>
            <div style={{ height: 9, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(fulfilmentSplit.doorstepCount / tot) * 100}%`, height: '100%', background: '#C49A3A' }} />
            </div>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Delivery Alerts ({alerts.length})</h3>
          {alerts.length === 0 ? <p style={{ fontSize: '0.82rem', color: '#166534' }}>No delivery alerts.</p> : alerts.map((a, i) => (
            <div key={i} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.81rem' }}>
              <span className="badge badge-gold" style={{ marginRight: 6 }}>{a.type}</span>
              <button type="button" className="om-link" onClick={() => navigate(`/deliveries/${a.id}`)}>{a.text}</button>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Active & Today&apos;s Delivery Schedule</h3>
        <table className="hot-table">
          <thead><tr><th>Delivery ID</th><th>Order ID</th><th>Customer</th><th>Method</th><th>Destination</th><th>Staff</th><th>Slot</th><th>Status</th></tr></thead>
          <tbody>
            {todaysSchedule.map((d) => (
              <tr key={d.id}>
                <td><button type="button" className="om-link" onClick={() => navigate(`/deliveries/${d.id}`)}>{d.delivery_no}</button></td>
                <td>{d.order_no}</td>
                <td>{d.customer_name}</td>
                <td>{d.delivery_type}</td>
                <td>{d.address || d.branch}</td>
                <td>{d.delivery_person || 'Unassigned'}</td>
                <td>{d.scheduled_time}</td>
                <td><StatusBadge status={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
