import { useEffect, useState } from 'react';
import { Archive, Edit3, Lock, Plus } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import EmployeeNav from './EmployeeNav';

// ---------------- EMPLOYEE LIST ----------------
export function EmployeeListScreen() {
  const { navigate } = useRouter();
  const [emps, setEmps] = useState([]);
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('');
  const [status, setStatus] = useState('');

  const load = () => api.get('/api/employees-mgmt/employees').then((d) => setEmps(d.employees || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const filtered = emps.filter((e) => {
    if (search.trim() && !`${e.emp_code} ${e.full_name} ${e.role} ${e.phone}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (dept && e.department !== dept) return false;
    if (status && e.status !== status) return false;
    return true;
  });

  async function archive(e) {
    if (!window.confirm(`Archive employee "${e.full_name}"? Historical production & payroll records remain preserved.`)) return;
    await api.post(`/api/employees-mgmt/employees/${e.id}/archive`, { reason: 'Archived via Employee List' });
    load();
  }

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title="Employee List"
        subtitle="Central staff master shared across Production, Orders, Alterations, Delivery, POS & Payments"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-employees.csv', filtered)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/employees/create')}><Plus size={14} /> Add Employee</button>
          </>
        }
      />

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 240px' }}><label>Search</label><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ID, name, role, phone..." /></div>
        <div className="hot-field" style={{ width: 170 }}><label>Department</label><select value={dept} onChange={(e) => setDept(e.target.value)}><option value="">All</option><option>Tailoring</option><option>Production</option><option>Sales</option><option>Finance</option><option>Delivery</option><option>Administration</option><option>Inventory</option></select></div>
        <div className="hot-field" style={{ width: 140 }}><label>Status</label><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option>Active</option><option>Inactive</option></select></div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Employee Name</th><th>Job Role</th><th>Department</th><th>Contact</th><th>Join Date</th><th>Type</th><th>Today</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.id}>
                <td><strong>{e.emp_code}</strong></td>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/employees/${e.id}`)}>{e.full_name}</button></td>
                <td>{e.role}</td>
                <td>{e.department || 'Tailoring'}</td>
                <td>{e.phone}</td>
                <td>{e.joined_date}</td>
                <td>{e.employment_type || 'Full-Time'}</td>
                <td><StatusBadge status={e.today_attendance || 'Pending'} /></td>
                <td><StatusBadge status={e.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/employees/${e.id}`)}>View</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/employees/${e.id}/edit`)}><Edit3 size={12} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => archive(e)}><Archive size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- ADD / EDIT EMPLOYEE ----------------
export function EmployeeFormScreen({ employeeId }) {
  const { navigate } = useRouter();
  const [form, setForm] = useState({
    fullName: '', role: 'Senior Tailor', department: 'Tailoring', employmentType: 'Full-Time', phone: '', email: '', branch: 'Colombo 07 - Flagship',
    dob: '', gender: 'Male', nic: '', maritalStatus: 'Single', emergencyContact: '', emergencyPhone: '', address: '', city: 'Colombo',
    salary: 85000, allowances: 10000, salaryType: 'Monthly', overtimeEligible: true, bankName: '', bankAccountHolder: '', bankAccountNumber: '',
    specialization: '', garmentSkills: '', experienceYears: 3, education: '', status: 'Active',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!employeeId) return;
    api.get(`/api/employees-mgmt/employees/${employeeId}`).then((d) => {
      const e = d.employee;
      setForm({
        fullName: e.full_name || '', role: e.role || 'Tailor', department: e.department || 'Tailoring', employmentType: e.employment_type || 'Full-Time', phone: e.phone || '', email: e.email || '', branch: e.branch || 'Colombo 07 - Flagship',
        dob: e.dob || '', gender: e.gender || 'Male', nic: '', maritalStatus: e.marital_status || 'Single', emergencyContact: e.emergency_contact || '', emergencyPhone: e.emergency_phone || '', address: e.address || '', city: e.city || 'Colombo',
        salary: e.salary ?? 0, allowances: e.allowances ?? 0, salaryType: e.salary_type || 'Monthly', overtimeEligible: Boolean(e.overtime_eligible), bankName: e.bank_name || '', bankAccountHolder: e.bank_account_holder || '', bankAccountNumber: '',
        specialization: e.specialization || '', garmentSkills: e.garment_skills || '', experienceYears: e.experience_years || 0, education: e.education || '', status: e.status || 'Active',
      });
    }).catch((ex) => setErr(ex.message));
  }, [employeeId]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      if (employeeId) {
        await api.put(`/api/employees-mgmt/employees/${employeeId}`, form);
        navigate(`/employees/${employeeId}`);
      } else {
        const res = await api.post('/api/employees-mgmt/employees', form);
        navigate(`/employees/${res.employee.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <EmployeeNav />
      <PageHeader title={employeeId ? 'Edit Employee' : 'Add New Employee'} subtitle="Register staff with department, skills, tailoring specialisations & restricted payroll details" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <form className="hot-card" onSubmit={submit}>
        <h3 style={{ marginTop: 0 }}>A. Personal & Contact Information</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Full Name *</label><input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div className="hot-field"><label>Primary Phone *</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="hot-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field"><label>NIC (stored masked)</label><input value={form.nic} onChange={(e) => setForm({ ...form, nic: e.target.value })} placeholder="Only last 4 digits stored" /></div>
          <div className="hot-field"><label>Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>Male</option><option>Female</option><option>Other</option></select></div>
          <div className="hot-field"><label>Emergency Contact</label><input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} /></div>
        </div>

        <h3>B. Employment & Skills</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Job Role *</label><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option>Master Tailor</option><option>Senior Tailor</option><option>Junior Tailor</option><option>Cutting Specialist</option><option>Stitching Operator</option><option>Finishing Specialist</option><option>QC Inspector</option><option>Sales Assistant</option><option>Cashier</option><option>Delivery Officer</option><option>Storekeeper</option><option>HR Officer</option><option>Manager</option><option>Administrator</option></select></div>
          <div className="hot-field"><label>Department</label><select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}><option>Tailoring</option><option>Production</option><option>Sales</option><option>Finance</option><option>Delivery</option><option>Administration</option><option>Inventory</option></select></div>
          <div className="hot-field"><label>Employment Type</label><select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}><option>Full-Time</option><option>Part-Time</option><option>Contract</option></select></div>
          <div className="hot-field"><label>Branch</label><select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}><option>Colombo 07 - Flagship</option><option>Colombo 03 - Liberty</option><option>Nugegoda HQ</option></select></div>
          <div className="hot-field" style={{ gridColumn: '2 / 4' }}><label>Garment Skills / Specialisation</label><input value={form.garmentSkills} onChange={(e) => setForm({ ...form, garmentSkills: e.target.value, specialization: e.target.value })} placeholder="Suits, Shirts, Trousers, Blouses, Dresses, Alterations" /></div>
        </div>

        <h3>C. Salary & Bank Information (Restricted HR/Finance)</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Basic Salary (LKR)</label><input type="number" min={0} value={form.salary} onChange={(e) => setForm({ ...form, salary: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Allowances (LKR)</label><input type="number" min={0} value={form.allowances} onChange={(e) => setForm({ ...form, allowances: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Bank Name</label><input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
          <div className="hot-field"><label>Account Holder</label><input value={form.bankAccountHolder} onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })} /></div>
          <div className="hot-field"><label>Account No (masked)</label><input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} /></div>
          <div className="hot-field"><label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option>Active</option><option>Inactive</option><option>Suspended</option></select></div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/employees')}>Cancel</button>
          <button type="submit" className="btn-gold">{employeeId ? 'Save Changes' : 'Register Employee'}</button>
        </div>
      </form>
    </div>
  );
}

// ---------------- EMPLOYEE PROFILE (10 Tabs) ----------------
const EMP_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'skills', label: 'Skills' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'leave', label: 'Leave' },
  { id: 'salary', label: 'Salary Records' },
  { id: 'performance', label: 'Performance' },
  { id: 'activity', label: 'Activity Log' },
];

export function EmployeeProfileScreen({ employeeId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    api.get(`/api/employees-mgmt/employees/${employeeId}`).then(setData).catch(() => {});
  }, [employeeId]);

  if (!data) return <div className="hot-card">Loading employee profile...</div>;
  const { employee: e, canViewConfidential, attendance, leaveRequests, leaveBalances, payroll, jobs, activities } = data;

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title={`${e.full_name} (${e.emp_code})`}
        subtitle={`${e.role} • ${e.department || 'Tailoring'} • ${e.branch}`}
        actions={<button type="button" className="btn-gold" onClick={() => navigate(`/employees/${e.id}/edit`)}><Edit3 size={14} /> Edit Profile</button>}
      />

      <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
        {EMP_TABS.map((t) => <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {tab === 'overview' && (
          <div style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
            <div><strong>Status:</strong> <StatusBadge status={e.status} /></div>
            <div><strong>Contact:</strong> {e.phone} • {e.email || '—'}</div>
            <div><strong>Joined Date:</strong> {e.joined_date} • <strong>Type:</strong> {e.employment_type}</div>
            <div><strong>Reporting Manager:</strong> {e.reporting_manager || 'Sinethyaa K.'}</div>
            <div style={{ marginTop: '0.6rem', color: '#9B7520', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Lock size={13} /> Confidential NIC: {e.nic_masked || '—'} | Bank: {e.bank_account_masked || '—'} {canViewConfidential ? '(Authorized)' : '(Restricted)'}
            </div>
          </div>
        )}
        {tab === 'skills' && <div style={{ lineHeight: 1.9 }}><div><strong>Primary Role:</strong> {e.role}</div><div><strong>Garment Specialisations:</strong> {e.garment_skills || e.specialization || 'Not specified'}</div><div><strong>Experience:</strong> {e.experience_years || 0} year(s)</div></div>}
        {tab === 'attendance' && (
          <table className="hot-table">
            <thead><tr><th>Date</th><th>Shift</th><th>In</th><th>Out</th><th>Hours</th><th>OT</th><th>Status</th></tr></thead>
            <tbody>{attendance.map((a) => <tr key={a.id}><td>{a.att_date}</td><td>{a.shift}</td><td>{a.clock_in || '—'}</td><td>{a.clock_out || '—'}</td><td>{a.working_hours}h</td><td>{a.overtime_hours}h</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'leave' && (
          <div>
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
              {leaveBalances.map((b) => <div key={b.id} style={{ background: '#FAF8F2', padding: '0.5rem 0.8rem', borderRadius: 8, fontSize: '0.82rem' }}><strong>{b.leave_type}:</strong> {b.remaining}/{b.entitlement} left</div>)}
            </div>
            <table className="hot-table">
              <thead><tr><th>Leave #</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead>
              <tbody>{leaveRequests.map((l) => <tr key={l.id}><td>{l.leave_no}</td><td>{l.leave_type}</td><td>{l.start_date} → {l.end_date}</td><td>{l.days_count}</td><td>{l.reason}</td><td><StatusBadge status={l.status} /></td></tr>)}</tbody>
            </table>
          </div>
        )}
        {tab === 'salary' && (
          !canViewConfidential ? <p style={{ color: '#B42318' }}>Restricted: Requires HR / Finance / Admin role.</p> : (
            <div>
              <p><strong>Basic Salary:</strong> {formatLKR(e.salary)} • <strong>Allowances:</strong> {formatLKR(e.allowances || 0)}</p>
              <table className="hot-table">
                <thead><tr><th>Payroll #</th><th>Month</th><th>Net Salary</th><th>Status</th></tr></thead>
                <tbody>{payroll.length === 0 ? <tr><td colSpan={4} style={{ color: '#6B6A65' }}>No payroll records generated yet.</td></tr> : payroll.map((p) => <tr key={p.id}><td>{p.payroll_no}</td><td>{p.salary_month}</td><td><strong>{formatLKR(p.net_salary)}</strong></td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
              </table>
            </div>
          )
        )}
        {tab === 'performance' && (
          <table className="hot-table">
            <thead><tr><th>Prod #</th><th>Order #</th><th>Garment</th><th>Stage</th><th>QC</th><th>Rework</th><th>Status</th></tr></thead>
            <tbody>{jobs.length === 0 ? <tr><td colSpan={7} style={{ color: '#6B6A65' }}>No production jobs assigned.</td></tr> : jobs.map((j) => <tr key={j.id}><td>{j.production_code}</td><td>{j.order_no}</td><td>{j.garment_type}</td><td>{j.stage}</td><td><StatusBadge status={j.qc_status} /></td><td>{j.rework_count}</td><td><StatusBadge status={j.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'activity' && activities.map((a) => <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.84rem' }}><strong>{a.action}</strong> — {a.details} ({String(a.created_at).slice(0, 16)})</div>)}
      </div>
    </div>
  );
}
