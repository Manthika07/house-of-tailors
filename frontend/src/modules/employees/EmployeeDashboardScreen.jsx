import { useEffect, useState } from 'react';
import { Award, CalendarClock, CheckCircle2, Clock, CreditCard, Scissors, Truck, UserCheck, UserX, Users, Wallet } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import EmployeeNav from './EmployeeNav';

export default function EmployeeDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/employees-mgmt/dashboard').then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading Employee Dashboard...</div>;

  const { kpis, charts, pendingLeaves, recentActivities } = data;
  const maxDept = Math.max(1, ...(charts.byDepartment || []).map((d) => d.count));

  const kpiCards = [
    { label: 'Total Employees', value: kpis.totalEmployees, icon: Users, path: '/employees' },
    { label: 'Active Employees', value: kpis.activeEmployees, icon: UserCheck, path: '/employees' },
    { label: 'Inactive', value: kpis.inactiveEmployees, icon: UserX, path: '/employees' },
    { label: 'Tailors', value: kpis.tailors, icon: Scissors, path: '/employees/tailor-performance' },
    { label: 'Production Staff', value: kpis.productionStaff, icon: Award, path: '/employees/tailor-performance' },
    { label: 'Cashiers', value: kpis.cashiers, icon: CreditCard, path: '/employees' },
    { label: 'Delivery Staff', value: kpis.deliveryPersonnel, icon: Truck, path: '/employees' },
    { label: 'Present Today', value: kpis.presentToday, icon: CheckCircle2, path: '/employees/attendance' },
    { label: 'Absent / Unmarked', value: kpis.absentToday, icon: Clock, path: '/employees/attendance' },
    { label: 'On Leave Today', value: kpis.onLeaveToday, icon: CalendarClock, path: '/employees/leave' },
    { label: 'Pending Leave Req.', value: kpis.pendingLeaveRequests, icon: CalendarClock, path: '/employees/leave' },
    { label: 'Pending Salaries', value: kpis.upcomingSalaryPayments, icon: Wallet, path: '/employees/salaries' },
  ];

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title="Employee Dashboard"
        subtitle="Central workforce directory, daily attendance, leave approvals, payroll & tailor performance"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/employees/create')}>+ Add Employee</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/employees/attendance')}>Record Attendance</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/employees/salaries')}>Payroll</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={17} /></div>
              <div>
                <div className="om-kpi-label">{c.label}</div>
                <div className="om-kpi-value" style={{ fontSize: '1.15rem' }}>{c.value}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Employees by Department</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byDepartment || []).map((d) => (
              <div key={d.department} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{d.department}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(10, (d.count / maxDept) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>{d.count} staff</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Today's Attendance Overview</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            {(charts.attendanceOverview || []).map((a) => (
              <div key={a.label} style={{ background: '#FAF8F2', padding: '0.8rem', borderRadius: 9 }}>
                <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{a.label}</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#171717' }}>{a.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Pending Leave Approvals</h3>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/employees/leave')}>Manage All</button>
          </div>
          {pendingLeaves.length === 0 ? <p style={{ color: '#6B6A65', fontSize: '0.85rem' }}>No pending leave requests.</p> : pendingLeaves.map((l) => (
            <div key={l.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>{l.employee_name}</strong> — {l.leave_type} ({l.days_count}d)
                <div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>{l.start_date} to {l.end_date} • {l.reason}</div>
              </div>
              <StatusBadge status="Pending" />
            </div>
          ))}
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Recent Employee Activities</h3>
          {recentActivities.map((a) => (
            <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.83rem' }}>
              <strong>{a.employee_name || 'Employee'}</strong> — {a.action}: {a.details}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
