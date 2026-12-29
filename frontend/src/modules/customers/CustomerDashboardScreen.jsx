import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CreditCard,
  PlusCircle,
  Repeat,
  Ruler,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import CustomerNav from './CustomerNav';

export default function CustomerDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/customers/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="hot-card">Loading Customer Management Dashboard...</div>;

  const {
    summary,
    byGender,
    byLocation,
    registrationTrends,
    newVsReturning,
    topCustomers,
    recentCustomers,
    pendingPayments,
    upcomingAppointments,
    upcomingCollections,
    recentActivities,
  } = data;

  const maxTrend = Math.max(...registrationTrends.map((t) => t.count), 45);
  const kpis = [
    { label: 'Total Customers', val: summary.totalCustomers, icon: Users, to: '/customers' },
    { label: 'New Customers', val: summary.newCustomers, icon: Sparkles, to: '/customers' },
    { label: 'Active Customers', val: summary.activeCustomers, icon: UserCheck, to: '/customers' },
    { label: 'Returning Customers', val: summary.returningCustomers, icon: Repeat, to: '/customers' },
    { label: 'Inactive Customers', val: summary.inactiveCustomers, icon: UserMinus, to: '/customers/archived' },
    { label: 'Outstanding Balances', val: summary.outstandingCustomers, icon: AlertCircle, to: '/customers/payments', warn: true },
  ];

  const totalGender = Math.max(1, byGender.reduce((s, g) => s + g.count, 0));

  return (
    <div>
      <PageHeader
        title="Customer Dashboard"
        subtitle="House of Tailors CRM overview, client insights, and engagement activity"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/new')}><Ruler size={14} /> Add Measurement</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/orders/create')}><PlusCircle size={14} /> Create Order</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/new')}><CreditCard size={14} /> Record Payment</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/appointments/new')}><Calendar size={14} /> Book Appointment</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Register Customer</button>
          </div>
        }
      />
      <CustomerNav />

      {/* 6 KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className={`om-kpi-card ${k.warn ? 'overdue' : ''}`} onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value">{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Analytics & Charts */}
      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Customer Registration Trends</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.6rem', height: 140 }}>
            {registrationTrends.map((t) => (
              <div key={t.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: '0.7rem', color: '#6B6A65', marginBottom: 3 }}>{t.count}</span>
                <div style={{ width: '72%', height: `${Math.max(12, (t.count / maxTrend) * 100)}px`, background: 'linear-gradient(180deg, #C49A3A 0%, #9B7520 100%)', borderRadius: '5px 5px 0 0' }} />
                <span style={{ fontSize: '0.72rem', marginTop: 4, color: '#6B6A65' }}>{t.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Gender & Client Split</h3>
          {byGender.map((g) => (
            <div key={g.label} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 3 }}>
                <span>{g.label}</span>
                <strong>{g.count} ({Math.round((g.count / totalGender) * 100)}%)</strong>
              </div>
              <div style={{ height: 8, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${(g.count / totalGender) * 100}%`, height: '100%', background: g.color }} />
              </div>
            </div>
          ))}
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #F0EDE6', display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span>New: <strong>{newVsReturning.newCount}</strong></span>
            <span>Returning: <strong>{newVsReturning.returningCount}</strong></span>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Distribution by Location</h3>
          {byLocation.map((l) => (
            <div key={l.location} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
              <span>{l.location}</span>
              <strong>{l.count} clients</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Top Customers & Recently Registered */}
      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Top Customers by Purchase Value</h3>
            <button type="button" className="om-link" onClick={() => navigate('/customers')}>View All →</button>
          </div>
          <table className="hot-table">
            <thead><tr><th>Customer</th><th>Type</th><th>Orders</th><th>Total Spent</th></tr></thead>
            <tbody>
              {topCustomers.map((c) => (
                <tr key={c.id}>
                  <td><button type="button" className="om-link" onClick={() => navigate(`/customers/${c.id}`)}>{c.full_name}</button></td>
                  <td><StatusBadge status={c.customer_type} /></td>
                  <td>{c.total_orders}</td>
                  <td><strong>{formatLKR(c.total_spent)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recently Registered Customers</h3>
            <button type="button" className="om-link" onClick={() => navigate('/customers/directory')}>Directory →</button>
          </div>
          {recentCustomers.map((c) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
              <span>
                <button type="button" className="om-link" onClick={() => navigate(`/customers/${c.id}`)}>{c.full_name}</button>
                <span style={{ color: '#6B6A65', marginLeft: 6 }}>{c.phone}</span>
              </span>
              <StatusBadge status={c.customer_type} />
            </div>
          ))}
        </div>
      </div>

      {/* Appointments, Pending Payments, Collections, Activity */}
      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Upcoming Appointments</h3>
          {upcomingAppointments.length === 0 ? <p style={{ fontSize: '0.82rem', color: '#6B6A65' }}>No upcoming appointments.</p> : upcomingAppointments.map((a) => (
            <div key={a.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.8rem' }}>
              <strong>{a.customer_name}</strong> · {a.appointment_type}
              <div style={{ color: '#6B6A65', fontSize: '0.74rem' }}>{a.appointment_date} at {a.appointment_time}</div>
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem', color: '#991B1B' }}>Pending Payments & Collections</h3>
          {pendingPayments.map((c) => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0', fontSize: '0.8rem', borderBottom: '1px solid #F0EDE6' }}>
              <button type="button" className="om-link" onClick={() => navigate(`/customers/${c.id}/payments`)}>{c.full_name}</button>
              <strong style={{ color: '#991B1B' }}>{formatLKR(c.outstanding_balance)}</strong>
            </div>
          ))}
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginTop: 10, marginBottom: 4 }}>Upcoming Collections:</div>
          {upcomingCollections.map((d) => (
            <div key={d.id} style={{ fontSize: '0.78rem', padding: '0.2rem 0' }}>
              {d.customer_name} · {d.order_no} ({d.scheduled_date})
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Recent Customer Activities</h3>
          {recentActivities.map((a) => (
            <div key={a.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.78rem' }}>
              <strong>{a.customer_name}</strong> · {a.activity_type}
              <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{a.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
