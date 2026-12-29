import { useEffect, useState } from 'react';
import { Calendar, CalendarCheck, CalendarClock, CheckCircle2, Clock, UserX, XCircle } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import AppointmentNav from './AppointmentNav';

export default function AppointmentDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/appointments-mgmt/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Appointment Dashboard...</div>;

  const { kpis, charts, todaysSchedule, upcoming } = data;
  const maxType = Math.max(1, ...(charts.byType || []).map((t) => t.count));
  const cards = [
    { label: 'Total Appointments', value: kpis.total, icon: Calendar, path: '/appointments' },
    { label: "Today's Visits", value: kpis.todayCount, icon: CalendarClock, path: '/appointments/calendar' },
    { label: 'Upcoming', value: kpis.upcomingCount, icon: Clock, path: '/appointments' },
    { label: 'Pending Confirm', value: kpis.pendingCount, icon: Clock, path: '/appointments' },
    { label: 'Confirmed', value: kpis.confirmedCount, icon: CalendarCheck, path: '/appointments' },
    { label: 'Completed', value: kpis.completedCount, icon: CheckCircle2, path: '/appointments/history' },
    { label: 'Cancelled', value: kpis.cancelledCount, icon: XCircle, path: '/appointments/history' },
    { label: 'No-Show', value: kpis.noShowCount, icon: UserX, path: '/appointments/history' },
  ];

  return (
    <div>
      <AppointmentNav />
      <PageHeader
        title="Appointment Dashboard"
        subtitle="Customer visits, fitting schedules & staff bookings — independent from garment order completion"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/appointments/create')}>+ Create Appointment</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/appointments/calendar')}>Open Calendar</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={17} /></div>
              <div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value">{c.value}</div></div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Upcoming Customer Visits</h3>
          {upcoming.length === 0 ? <p style={{ color: '#6B6A65' }}>No upcoming appointments.</p> : upcoming.map((a) => (
            <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => navigate(`/appointments/${a.id}`)}>
              <div>
                <strong>{a.customer_name}</strong> — {a.appointment_type}
                <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{a.appointment_date} at {a.appointment_time} • {a.assigned_staff}</div>
              </div>
              <StatusBadge status={a.status} />
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Appointments by Type</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byType || []).map((t) => (
              <div key={t.type} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{t.type}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(10, (t.count / maxType) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>{t.count}</span>
              </div>
            ))}
          </div>
          {todaysSchedule.length > 0 && <div style={{ marginTop: '0.8rem', fontSize: '0.82rem' }}>Today's scheduled count: <strong>{todaysSchedule.length}</strong></div>}
        </div>
      </div>
    </div>
  );
}
