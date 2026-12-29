import { useEffect, useState } from 'react';
import { Calendar, Plus, Printer } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import AppointmentNav from './AppointmentNav';

// ---------------- CALENDAR (Day / Week / Month / Agenda) ----------------
export function AppointmentCalendarScreen() {
  const { navigate } = useRouter();
  const [appointments, setAppointments] = useState([]);
  const [view, setView] = useState('agenda');
  const [staffFilter, setStaffFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    api.get('/api/appointments-mgmt/appointments').then((d) => setAppointments(d.appointments || [])).catch(() => {});
  }, []);

  const staffList = [...new Set(appointments.map((a) => a.assigned_staff).filter(Boolean))];
  const filtered = appointments.filter((a) => (!staffFilter || a.assigned_staff === staffFilter) && (!statusFilter || a.status === statusFilter));
  const byDate = filtered.reduce((acc, a) => {
    if (!acc[a.appointment_date]) acc[a.appointment_date] = [];
    acc[a.appointment_date].push(a);
    return acc;
  }, {});
  const dates = Object.keys(byDate).sort();

  return (
    <div>
      <AppointmentNav />
      <PageHeader
        title="Appointment Calendar"
        subtitle="Interactive schedule with double-booking & approved-leave conflict protection"
        actions={
          <>
            {['day', 'week', 'month', 'agenda'].map((v) => (
              <button key={v} type="button" className={view === v ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setView(v)}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
            <button type="button" className="btn-gold" onClick={() => navigate('/appointments/create')}><Plus size={14} /> New Booking</button>
          </>
        }
      />

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} style={{ padding: '0.42rem', borderRadius: 8, border: '1px solid #DDD8CE' }}>
          <option value="">All Staff</option>
          {staffList.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '0.42rem', borderRadius: 8, border: '1px solid #DDD8CE' }}>
          <option value="">All Statuses</option>
          <option>Draft</option><option>Pending Confirmation</option><option>Confirmed</option><option>Rescheduled</option><option>Checked In</option><option>In Progress</option><option>Completed</option><option>Cancelled</option><option>No-Show</option>
        </select>
      </div>

      <div className="hot-grid-3">
        {dates.length === 0 ? <div className="hot-card">No appointments match the current filter.</div> : dates.map((d) => (
          <div key={d} className="hot-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#171717', borderBottom: '2px solid #C49A3A', paddingBottom: '0.4rem', marginBottom: '0.6rem' }}>
              <Calendar size={15} color="#9B7520" /> {d} ({byDate[d].length})
            </div>
            {byDate[d].map((a) => (
              <div key={a.id} style={{ padding: '0.5rem', background: '#FAF8F2', borderRadius: 8, marginBottom: '0.45rem', cursor: 'pointer' }} onClick={() => navigate(`/appointments/${a.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
                  <span>{a.appointment_time}–{a.end_time || ''}</span>
                  <StatusBadge status={a.status} />
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', marginTop: 2 }}>{a.customer_name}</div>
                <div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>{a.appointment_type} • {a.assigned_staff}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- APPOINTMENT LIST ----------------
export function AppointmentListScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const load = () => api.get('/api/appointments-mgmt/appointments').then((d) => setRows(d.appointments || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function setAptStatus(id, next) {
    await api.put(`/api/appointments-mgmt/appointments/${id}`, { status: next });
    load();
  }

  const filtered = rows.filter((r) => (!status || r.status === status) && (!search.trim() || `${r.appointment_no || ''} ${r.customer_name} ${r.appointment_type} ${r.assigned_staff}`.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <AppointmentNav />
      <PageHeader title="All Appointments" subtitle="Manage bookings, confirmations, check-ins, completions & cancellations" actions={<button type="button" className="btn-gold" onClick={() => navigate('/appointments/create')}><Plus size={14} /> Create Appointment</button>} />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, customer, type, staff..." style={{ flex: '1 1 240px', padding: '0.45rem 0.7rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }}><option value="">All Statuses</option><option>Draft</option><option>Pending Confirmation</option><option>Confirmed</option><option>Rescheduled</option><option>Completed</option><option>Cancelled</option><option>No-Show</option></select>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Customer</th><th>Type</th><th>Date</th><th>Time</th><th>Staff</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/appointments/${a.id}`)}>{a.appointment_no || a.id}</button></td>
                <td><strong>{a.customer_name}</strong><div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{a.customer_phone}</div></td>
                <td>{a.appointment_type}</td>
                <td>{a.appointment_date}</td>
                <td>{a.appointment_time}</td>
                <td>{a.assigned_staff}</td>
                <td>{a.order_no || '—'}</td>
                <td><StatusBadge status={a.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/appointments/${a.id}`)}>View</button>
                  {a.status !== 'Completed' && a.status !== 'Cancelled' && (
                    <button type="button" className="btn-gold btn-sm" onClick={() => setAptStatus(a.id, 'Completed')}>Complete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- CREATE / EDIT APPOINTMENT ----------------
export function AppointmentFormScreen({ appointmentId }) {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [staff, setStaff] = useState([]);
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({
    customerId: '', orderId: '', employeeId: '', appointmentType: 'Measurement Session',
    appointmentDate: '2027-01-05', appointmentTime: '10:00', durationMins: 45,
    branch: 'Colombo 07 - Flagship', priority: 'Normal', reminderMethod: 'SMS', reminderOffset: '24 Hours Before',
    customerRequirements: '', notes: '', overrideConflict: false, overrideReason: '',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/customers'),
      api.get('/api/orders'),
      api.get('/api/employees-mgmt/employees'),
      api.get('/api/appointments-mgmt/types'),
    ]).then(([c, o, e, t]) => {
      setCustomers(c.customers || []);
      setOrders(o.orders || []);
      setStaff(e.employees || []);
      setTypes(t.types || []);
      if (!appointmentId) {
        if (c.customers?.[0]?.id) setForm((f) => ({ ...f, customerId: c.customers[0].id }));
        if (e.employees?.[1]?.id) setForm((f) => ({ ...f, employeeId: e.employees[1].id }));
      }
    }).catch(() => {});

    if (appointmentId) {
      api.get(`/api/appointments-mgmt/appointments/${appointmentId}`).then((d) => {
        const a = d.appointment;
        setForm((f) => ({ ...f, customerId: a.customer_id, orderId: a.order_id || '', employeeId: a.employee_id || '', appointmentType: a.appointment_type, appointmentDate: a.appointment_date, appointmentTime: a.appointment_time, durationMins: a.duration_mins || 30, notes: a.notes || '' }));
      }).catch((ex) => setErr(ex.message));
    }
  }, [appointmentId]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      if (appointmentId) {
        await api.put(`/api/appointments-mgmt/appointments/${appointmentId}`, form);
        navigate(`/appointments/${appointmentId}`);
      } else {
        const res = await api.post('/api/appointments-mgmt/appointments', form);
        navigate(`/appointments/${res.appointment.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <AppointmentNav />
      <PageHeader title={appointmentId ? 'Edit / Reschedule Appointment' : 'Create Appointment'} subtitle="Automatically checks for double-bookings and approved staff leave" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field"><label>Customer *</label><select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>{customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} — {c.full_name}</option>)}</select></div>
          <div className="hot-field"><label>Appointment Type *</label><select value={form.appointmentType} onChange={(e) => setForm({ ...form, appointmentType: e.target.value })}>{types.map((t) => <option key={t.id} value={t.name}>{t.name} ({t.default_duration_mins}m)</option>)}</select></div>
          <div className="hot-field"><label>Assigned Staff *</label><select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.role})</option>)}</select></div>
          <div className="hot-field"><label>Date *</label><input type="date" required value={form.appointmentDate} onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })} /></div>
          <div className="hot-field"><label>Start Time *</label><input type="time" required value={form.appointmentTime} onChange={(e) => setForm({ ...form, appointmentTime: e.target.value })} /></div>
          <div className="hot-field"><label>Duration (mins)</label><input type="number" min={15} step={15} value={form.durationMins} onChange={(e) => setForm({ ...form, durationMins: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Link Order (Optional)</label><select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}><option value="">None (Consultation)</option>{orders.filter((o) => o.customer_id === form.customerId).map((o) => <option key={o.id} value={o.id}>{o.order_no} — {o.garment_type}</option>)}</select></div>
          <div className="hot-field"><label>Reminder Method</label><select value={form.reminderMethod} onChange={(e) => setForm({ ...form, reminderMethod: e.target.value })}><option>SMS</option><option>WhatsApp</option><option>Email</option></select></div>
          <div className="hot-field"><label>Reminder Timing</label><select value={form.reminderOffset} onChange={(e) => setForm({ ...form, reminderOffset: e.target.value })}><option>24 Hours Before</option><option>12 Hours Before</option><option>2 Hours Before</option></select></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes / Customer Requirements</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.overrideConflict} onChange={(e) => setForm({ ...form, overrideConflict: e.target.checked })} /> Authorised Manager Override Conflict (requires reason)</label>
            {form.overrideConflict && <input style={{ marginTop: 6 }} placeholder="Override reason..." value={form.overrideReason} onChange={(e) => setForm({ ...form, overrideReason: e.target.value })} />}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/appointments')}>Cancel</button>
          <button type="submit" className="btn-gold">{appointmentId ? 'Save / Reschedule' : 'Confirm Appointment'}</button>
        </div>
      </form>
    </div>
  );
}

// ---------------- APPOINTMENT DETAILS ----------------
export function AppointmentDetailScreen({ appointmentId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const load = () => api.get(`/api/appointments-mgmt/appointments/${appointmentId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [appointmentId]);
  if (!data) return <div className="hot-card">Loading appointment...</div>;
  const { appointment: a, reminders, history } = data;

  async function changeStatus(status) {
    await api.put(`/api/appointments-mgmt/appointments/${a.id}`, { status });
    load();
  }

  return (
    <div>
      <AppointmentNav />
      <PageHeader
        title={`${a.appointment_no || a.id} — ${a.appointment_type}`}
        subtitle={`${a.customer_name} • ${a.appointment_date} at ${a.appointment_time} (${a.duration_mins}m)`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/appointments/${a.id}/edit`)}>Edit / Reschedule</button>
            <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
            {a.status !== 'Completed' && <button type="button" className="btn-gold" onClick={() => changeStatus('Completed')}>Mark Completed</button>}
            {a.status !== 'Cancelled' && <button type="button" className="btn-outline" onClick={() => changeStatus('Cancelled')}>Cancel</button>}
          </>
        }
      />
      <div className="hot-grid-2">
        <div className="hot-card" style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
          <div><strong>Status:</strong> <StatusBadge status={a.status} /></div>
          <div><strong>Customer:</strong> {a.customer_name} ({a.customer_phone})</div>
          <div><strong>Assigned Staff:</strong> {a.assigned_staff}</div>
          <div><strong>Branch:</strong> {a.branch}</div>
          <div><strong>Linked Order:</strong> {a.order_no ? `${a.order_no} (${a.order_status})` : 'None'}</div>
          {a.original_date && <div style={{ color: '#9B7520' }}><strong>Original Slot:</strong> {a.original_date} {a.original_time}</div>}
          <div><strong>Notes:</strong> {a.notes || '—'}</div>
          <div style={{ fontSize: '0.74rem', color: '#6B6A65', marginTop: '0.6rem' }}>Completing this appointment does NOT automatically complete any linked garment order.</div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Reminders</h3>
          {reminders.map((r) => <div key={r.id} style={{ fontSize: '0.82rem', padding: '0.35rem 0' }}>{r.method} ({r.remind_offset}) — <StatusBadge status="Pending" /> {r.status} <div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{r.provider_note}</div></div>)}
          <h3 style={{ marginTop: '1rem' }}>Status History</h3>
          {history.map((h) => <div key={h.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.35rem 0', fontSize: '0.8rem' }}><strong>{h.from_status || 'New'} → {h.to_status}</strong> ({h.note}) • {h.actor}</div>)}
        </div>
      </div>
    </div>
  );
}
