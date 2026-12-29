import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import AppointmentNav from './AppointmentNav';

export function CustomerAppointmentsMgmtScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  useEffect(() => { api.get('/api/appointments-mgmt/customers').then((d) => setCustomers(d.customers || [])).catch(() => {}); }, []);
  return (
    <div>
      <AppointmentNav />
      <PageHeader title="Customer Appointments" subtitle="Visit counts & appointment history linked directly to Customer Management" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Customer</th><th>Phone</th><th>Total</th><th>Completed</th><th>Cancelled</th><th>Last Visit</th><th>Action</th></tr></thead>
          <tbody>{customers.map((c) => <tr key={c.id}><td>{c.customer_code}</td><td><strong>{c.full_name}</strong></td><td>{c.phone}</td><td>{c.total_appointments}</td><td>{c.completed}</td><td>{c.cancelled}</td><td>{c.last_visit || '—'}</td><td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}`)}>CRM Profile</button></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function StaffAvailabilityScreen() {
  const [staff, setStaff] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/appointments-mgmt/staff-availability').then((d) => setStaff(d.staff || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function toggleAccept(s) {
    await api.put(`/api/appointments-mgmt/staff-availability/${s.id}`, {
      workingDays: s.working_days, startTime: s.start_time, endTime: s.end_time, breakStart: s.break_start, breakEnd: s.break_end, isAccepting: !s.is_accepting_appointments,
    });
    setMsg(`Updated availability for ${s.full_name}.`);
    load();
  }

  return (
    <div>
      <AppointmentNav />
      <PageHeader title="Staff Availability" subtitle="Working hours, breaks & booking eligibility synced with Employee Management" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Employee</th><th>Role</th><th>Dept</th><th>Working Days</th><th>Hours</th><th>Break</th><th>Accepting Bookings</th><th>Action</th></tr></thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td>{s.emp_code}</td><td><strong>{s.full_name}</strong></td><td>{s.role}</td><td>{s.department}</td><td>{s.working_days}</td><td>{s.start_time}–{s.end_time}</td><td>{s.break_start}–{s.break_end}</td>
                <td><StatusBadge status={s.is_accepting_appointments ? 'Active' : 'Inactive'} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => toggleAccept(s)}>{s.is_accepting_appointments ? 'Pause' : 'Enable'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AppointmentRemindersScreen() {
  const [reminders, setReminders] = useState([]);
  useEffect(() => { api.get('/api/appointments-mgmt/reminders').then((d) => setReminders(d.reminders || [])).catch(() => {}); }, []);
  return (
    <div>
      <AppointmentNav />
      <PageHeader title="Appointment Reminders" subtitle="Reminders remain Pending until an external SMS / Email / WhatsApp gateway confirms delivery" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Apt #</th><th>Customer</th><th>Method</th><th>Timing</th><th>Scheduled For</th><th>Contact</th><th>Status</th><th>Provider Note</th></tr></thead>
          <tbody>{reminders.map((r) => <tr key={r.id}><td>{r.appointment_no}</td><td><strong>{r.customer_name}</strong></td><td>{r.method}</td><td>{r.remind_offset}</td><td>{r.scheduled_for}</td><td>{r.contact || '—'}</td><td><StatusBadge status="Pending" /> {r.status}</td><td style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{r.provider_note}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function AppointmentHistoryScreen() {
  const [data, setData] = useState({ appointments: [], logs: [] });
  useEffect(() => { api.get('/api/appointments-mgmt/history').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <AppointmentNav />
      <PageHeader title="Appointment History" subtitle="Completed, cancelled, rescheduled and no-show appointments with full status audit trail" />
      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Historical Appointments</h3>
          <table className="hot-table">
            <thead><tr><th>Apt #</th><th>Customer</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>{data.appointments.map((a) => <tr key={a.id}><td>{a.appointment_no}</td><td>{a.customer_name}</td><td>{a.appointment_date}</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody>
          </table>
        </div>
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Status Change Log</h3>
          <table className="hot-table">
            <thead><tr><th>Apt #</th><th>Change</th><th>Actor</th><th>Note</th></tr></thead>
            <tbody>{data.logs.map((l) => <tr key={l.id}><td>{l.appointment_no}</td><td>{l.from_status || 'New'} → <strong>{l.to_status}</strong></td><td>{l.actor}</td><td>{l.note}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
