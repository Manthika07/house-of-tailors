import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api, exportCSV } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import EmployeeNav from './EmployeeNav';

// ---------------- ATTENDANCE ----------------
export function AttendanceScreen({ mode = 'daily' }) {
  const { navigate } = useRouter();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [data, setData] = useState({ attendance: [], audit: [] });
  const [emps, setEmps] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ employeeId: '', attDate: new Date().toISOString().slice(0, 10), clockIn: '09:00', clockOut: '17:30', overtimeHours: 0, status: 'Present', notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    const qs = mode === 'monthly' ? `mode=monthly&month=${month}` : `mode=daily&date=${date}`;
    Promise.all([api.get(`/api/employees-mgmt/attendance?${qs}`), api.get('/api/employees-mgmt/employees')])
      .then(([a, e]) => { setData(a); setEmps(e.employees || []); if (!form.employeeId && e.employees?.[0]?.id) setForm((f) => ({ ...f, employeeId: e.employees[0].id })); })
      .catch((ex) => setErr(ex.message));
  };
  useEffect(() => { load(); }, [mode, date, month]);

  async function save(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/employees-mgmt/attendance', form);
      setModalOpen(false);
      setMsg('Attendance recorded.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title={mode === 'monthly' ? 'Monthly Attendance' : 'Daily Attendance'}
        subtitle="Duplicate entries per employee/date are blocked; manual corrections keep an immutable audit log"
        actions={
          <>
            <button type="button" className={mode === 'daily' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => navigate('/employees/attendance/daily')}>Daily</button>
            <button type="button" className={mode === 'monthly' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => navigate('/employees/attendance/monthly')}>Monthly</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => exportCSV(`hot-attendance-${mode}.csv`, data.attendance)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Manual Entry</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
        {mode === 'monthly'
          ? <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ padding: '0.4rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
          : <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ padding: '0.4rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />}
        <span style={{ fontSize: '0.84rem', color: '#6B6A65' }}>{data.attendance.length} record(s)</span>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Employee</th><th>Dept</th><th>Date</th><th>Clock In</th><th>Clock Out</th><th>Hours</th><th>OT</th><th>Status</th></tr></thead>
          <tbody>
            {data.attendance.map((a) => (
              <tr key={a.id}>
                <td>{a.emp_code}</td><td><strong>{a.full_name}</strong></td><td>{a.department}</td><td>{a.att_date}</td><td>{a.clock_in || '—'}</td><td>{a.clock_out || '—'}</td><td>{a.working_hours}h</td><td>{a.overtime_hours}h</td><td><StatusBadge status={a.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 440 }} onSubmit={save}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Record Attendance</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Employee *</label><select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>{emps.map((e) => <option key={e.id} value={e.id}>{e.emp_code} — {e.full_name}</option>)}</select></div>
              <div className="hot-field"><label>Date *</label><input type="date" required value={form.attDate} onChange={(e) => setForm({ ...form, attDate: e.target.value })} /></div>
              <div className="hot-field"><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option>Present</option><option>Late</option><option>Absent</option><option>On Leave</option></select></div>
              <div className="hot-field"><label>Clock In</label><input type="time" value={form.clockIn} onChange={(e) => setForm({ ...form, clockIn: e.target.value })} /></div>
              <div className="hot-field"><label>Clock Out</label><input type="time" value={form.clockOut} onChange={(e) => setForm({ ...form, clockOut: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- LEAVE MANAGEMENT ----------------
export function LeaveScreen({ createMode = false }) {
  const { navigate } = useRouter();
  const [data, setData] = useState({ requests: [], balances: [] });
  const [emps, setEmps] = useState([]);
  const [form, setForm] = useState({ employeeId: '', leaveType: 'Annual Leave', startDate: '', endDate: '', reason: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/employees-mgmt/leave'), api.get('/api/employees-mgmt/employees')])
      .then(([l, e]) => { setData(l); setEmps(e.employees || []); if (!form.employeeId && e.employees?.[0]?.id) setForm((f) => ({ ...f, employeeId: e.employees[0].id })); })
      .catch((ex) => setErr(ex.message));
  };
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/employees-mgmt/leave', form);
      setMsg('Leave application submitted.');
      navigate('/employees/leave');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function decide(id, decision) {
    setErr('');
    await api.post(`/api/employees-mgmt/leave/${id}/decision`, { decision, decisionNote: decision === 'approve' ? 'Approved by HR/Admin' : 'Declined' });
    setMsg(`Leave ${decision === 'approve' ? 'approved — balances & attendance updated' : 'rejected'}.`);
    load();
  }

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title={createMode ? 'Apply for Leave' : 'Leave Management'}
        subtitle="Approved leaves automatically update leave balances & mark On Leave attendance without duplicates"
        actions={createMode ? <button type="button" className="btn-outline" onClick={() => navigate('/employees/leave')}>Back</button> : <button type="button" className="btn-gold" onClick={() => navigate('/employees/leave/create')}><Plus size={14} /> Apply Leave</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {createMode ? (
        <form className="hot-card" style={{ maxWidth: 560 }} onSubmit={submit}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Employee *</label><select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>{emps.map((e) => <option key={e.id} value={e.id}>{e.emp_code} — {e.full_name}</option>)}</select></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Leave Type *</label><select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}><option>Annual Leave</option><option>Casual Leave</option><option>Medical Leave</option><option>No-Pay Leave</option><option>Maternity Leave</option></select></div>
            <div className="hot-field"><label>Start Date *</label><input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div className="hot-field"><label>End Date *</label><input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Reason *</label><textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: '1rem' }}><button type="submit" className="btn-gold">Submit Application</button></div>
        </form>
      ) : (
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Leave #</th><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {data.requests.map((l) => (
                <tr key={l.id}>
                  <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/employees/leave/${l.id}`)}>{l.leave_no}</button></td>
                  <td><strong>{l.full_name}</strong></td>
                  <td>{l.leave_type}</td>
                  <td>{l.start_date} → {l.end_date}</td>
                  <td>{l.days_count}</td>
                  <td>{l.reason}</td>
                  <td><StatusBadge status={l.status} /></td>
                  <td>
                    {l.status === 'Pending' ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="btn-gold btn-sm" onClick={() => decide(l.id, 'approve')}><Check size={12} /> Approve</button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => decide(l.id, 'reject')}><X size={12} /></button>
                      </div>
                    ) : l.decided_by || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function LeaveDetailScreen({ leaveId }) {
  const { navigate } = useRouter();
  const [req, setReq] = useState(null);
  useEffect(() => { api.get(`/api/employees-mgmt/leave/${leaveId}`).then((d) => setReq(d.request)).catch(() => {}); }, [leaveId]);
  if (!req) return <div className="hot-card">Loading leave request...</div>;
  return (
    <div>
      <EmployeeNav />
      <PageHeader title={`Leave ${req.leave_no}`} subtitle={`${req.full_name} (${req.emp_code})`} actions={<button type="button" className="btn-outline" onClick={() => navigate('/employees/leave')}>Back</button>} />
      <div className="hot-card" style={{ maxWidth: 560, lineHeight: 1.9 }}>
        <div><strong>Status:</strong> <StatusBadge status={req.status} /></div>
        <div><strong>Type:</strong> {req.leave_type}</div>
        <div><strong>Dates:</strong> {req.start_date} → {req.end_date} ({req.days_count} days)</div>
        <div><strong>Reason:</strong> {req.reason}</div>
        <div><strong>Decision:</strong> {req.decided_by || 'Pending'} {req.decision_note ? `— ${req.decision_note}` : ''}</div>
      </div>
    </div>
  );
}
