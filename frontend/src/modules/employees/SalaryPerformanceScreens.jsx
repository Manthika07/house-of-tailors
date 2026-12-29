import { useEffect, useState } from 'react';
import { Plus, Printer, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import EmployeeNav from './EmployeeNav';

// ---------------- SALARIES & PAYROLL ----------------
export function SalariesScreen({ payrollMode = false }) {
  const { navigate } = useRouter();
  const [data, setData] = useState({ payrolls: [], rules: [], summary: {} });
  const [emps, setEmps] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ employeeId: '', salaryMonth: '2026-12', overtimePay: 0, bonuses: 0, manualDeduction: 0, notes: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/employees-mgmt/salaries'), api.get('/api/employees-mgmt/employees')])
      .then(([s, e]) => { setData(s); setEmps(e.employees || []); if (!form.employeeId && e.employees?.[0]?.id) setForm((f) => ({ ...f, employeeId: e.employees[0].id })); })
      .catch((ex) => setErr(ex.message));
  };
  useEffect(() => { load(); }, []);

  async function generate(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/employees-mgmt/salaries/generate', form);
      setModalOpen(false);
      setMsg('Monthly payroll generated.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function pay(id) {
    setErr('');
    try {
      await api.post(`/api/employees-mgmt/salaries/${id}/pay`, { method: 'Bank Transfer' });
      setMsg('Salary paid & recorded in central Payments ledger.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function toggleRule(r) {
    await api.put(`/api/employees-mgmt/payroll-rules/${r.id}`, { ratePct: r.rate_pct, isActive: !r.is_active });
    load();
  }

  return (
    <div>
      <EmployeeNav />
      <PageHeader
        title={payrollMode ? 'Monthly Payroll Run' : 'Salary Records & Payroll'}
        subtitle="Statutory EPF/ETF & tax rules are fully configurable (never hardcoded); payments link straight to the central Payments ledger"
        actions={<button type="button" className="btn-gold" onClick={() => setModalOpen(true)}><Plus size={14} /> Generate Payroll</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Payroll (Net)</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.totalPayroll)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Basic Salaries</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.totalBasic)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Pending Payments</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{data.summary.pendingCount || 0}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Paid Records</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1F7A2B' }}>{data.summary.paidCount || 0}</div></div>
      </div>

      <div className="hot-card" style={{ marginBottom: '1rem', overflowX: 'auto' }}>
        <h3 style={{ marginTop: 0, fontSize: '0.95rem' }}>Configurable Statutory / Deduction Rules</h3>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Rule Name</th><th>Rate %</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {(data.rules || []).map((r) => (
              <tr key={r.id}>
                <td><strong>{r.code}</strong></td><td>{r.name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.description}</div></td><td>{r.rate_pct}%</td><td><StatusBadge status={r.is_active ? 'Active' : 'Inactive'} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => toggleRule(r)}>{r.is_active ? 'Disable' : 'Enable'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Payroll #</th><th>Employee</th><th>Month</th><th>Basic</th><th>Allowances</th><th>OT / Bonus</th><th>Deductions</th><th>Net Salary</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.payrolls.length === 0 ? <tr><td colSpan={10} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.2rem' }}>No payroll runs generated yet. Click "+ Generate Payroll".</td></tr> : data.payrolls.map((p) => (
              <tr key={p.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/employees/salaries/${p.id}`)}>{p.payroll_no}</button></td>
                <td><strong>{p.full_name}</strong></td>
                <td>{p.salary_month}</td>
                <td>{formatLKR(p.basic_salary)}</td>
                <td>{formatLKR(p.allowances)}</td>
                <td>{formatLKR(Number(p.overtime_pay || 0) + Number(p.bonuses || 0))}</td>
                <td>{formatLKR(p.deductions)}</td>
                <td><strong>{formatLKR(p.net_salary)}</strong></td>
                <td><StatusBadge status={p.status === 'Paid' ? 'Paid' : 'Pending'} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  {p.status !== 'Paid' && <button type="button" className="btn-gold btn-sm" onClick={() => pay(p.id)}>Pay via Ledger</button>}
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/employees/salaries/${p.id}`)}>Payslip</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 460 }} onSubmit={generate}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Generate Monthly Payroll</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Employee *</label><select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>{emps.map((e) => <option key={e.id} value={e.id}>{e.emp_code} — {e.full_name}</option>)}</select></div>
              <div className="hot-field"><label>Salary Month *</label><input type="month" required value={form.salaryMonth} onChange={(e) => setForm({ ...form, salaryMonth: e.target.value })} /></div>
              <div className="hot-field"><label>Overtime Pay</label><input type="number" min={0} value={form.overtimePay} onChange={(e) => setForm({ ...form, overtimePay: Number(e.target.value) })} /></div>
              <div className="hot-field"><label>Bonuses</label><input type="number" min={0} value={form.bonuses} onChange={(e) => setForm({ ...form, bonuses: Number(e.target.value) })} /></div>
              <div className="hot-field"><label>Manual Deduction</label><input type="number" min={0} value={form.manualDeduction} onChange={(e) => setForm({ ...form, manualDeduction: Number(e.target.value) })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Generate</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function PayslipDetailScreen({ payrollId }) {
  const { navigate } = useRouter();
  const [p, setP] = useState(null);
  useEffect(() => { api.get(`/api/employees-mgmt/salaries/${payrollId}`).then((d) => setP(d.payroll)).catch(() => {}); }, [payrollId]);
  if (!p) return <div className="hot-card">Loading payslip...</div>;
  return (
    <div>
      <EmployeeNav />
      <PageHeader title={`Payslip ${p.payroll_no}`} subtitle={`${p.full_name} — ${p.salary_month}`} actions={<><button type="button" className="btn-outline" onClick={() => navigate('/employees/salaries')}>Back</button><button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={14} /> Print Payslip</button></>} />
      <div className="pos-a4-receipt">
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #171717', paddingBottom: '0.8rem', marginBottom: '1rem' }}>
          <BrandLogo variant="full" size={38} />
          <div style={{ textAlign: 'right' }}><strong>PAYSLIP</strong><div>{p.salary_month}</div></div>
        </div>
        <div style={{ marginBottom: '1rem', fontSize: '0.88rem' }}>
          <strong>{p.full_name}</strong> ({p.emp_code}) • {p.role} • {p.department}
        </div>
        <div className="pos-summary-line"><span>Basic Salary</span><span>{formatLKR(p.basic_salary)}</span></div>
        <div className="pos-summary-line"><span>Allowances</span><span>{formatLKR(p.allowances)}</span></div>
        <div className="pos-summary-line"><span>Overtime</span><span>{formatLKR(p.overtime_pay)}</span></div>
        <div className="pos-summary-line"><span>Bonuses</span><span>{formatLKR(p.bonuses)}</span></div>
        <div className="pos-summary-line"><span>Deductions</span><span>− {formatLKR(p.deductions)}</span></div>
        <div className="pos-summary-total"><span>Net Salary</span><span>{formatLKR(p.net_salary)}</span></div>
      </div>
    </div>
  );
}

// ---------------- TAILOR PERFORMANCE (Real production_tasks only!) ----------------
export function TailorPerformanceScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/api/employees-mgmt/tailor-performance').then((d) => setRows(d.performance || [])).catch(() => {}); }, []);

  return (
    <div>
      <EmployeeNav />
      <PageHeader title="Tailor Performance" subtitle="100% evidence-based metrics computed strictly from actual Production Orders & QC results" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Tailor</th><th>Role</th><th>Assigned</th><th>Completed</th><th>In Progress</th><th>Overdue</th><th>QC Pass Rate</th><th>Rework</th><th>Alterations</th><th>Action</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.employee_id}>
                <td>{r.emp_code}</td>
                <td><strong>{r.full_name}</strong></td>
                <td>{r.role}</td>
                <td>{r.assigned_jobs}</td>
                <td style={{ color: '#1F7A2B', fontWeight: 700 }}>{r.completed_jobs}</td>
                <td>{r.in_progress_jobs}</td>
                <td style={{ color: r.overdue_jobs > 0 ? '#B42318' : '#6B6A65', fontWeight: 700 }}>{r.overdue_jobs}</td>
                <td>{r.qc_pass_rate !== null ? <strong>{r.qc_pass_rate}%</strong> : <span style={{ color: '#6B6A65' }}>No QC yet</span>}</td>
                <td>{r.rework_count}</td>
                <td>{r.alterations_assigned}</td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/employees/tailor-performance/${r.employee_id}`)}>Details</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TailorPerformanceDetailScreen({ employeeId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get(`/api/employees-mgmt/tailor-performance/${employeeId}`).then(setData).catch(() => {}); }, [employeeId]);
  if (!data) return <div className="hot-card">Loading tailor metrics...</div>;
  const { tailor, jobs, alterations } = data;
  return (
    <div>
      <EmployeeNav />
      <PageHeader title={`${tailor.full_name} — Performance`} subtitle={`${tailor.role} • ${tailor.garment_skills || tailor.specialization || ''}`} actions={<button type="button" className="btn-outline" onClick={() => navigate('/employees/tailor-performance')}>Back</button>} />
      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Production Jobs ({jobs.length})</h3>
          <table className="hot-table">
            <thead><tr><th>Prod #</th><th>Order #</th><th>Garment</th><th>Stage</th><th>QC</th><th>Status</th></tr></thead>
            <tbody>{jobs.map((j) => <tr key={j.id}><td>{j.production_code}</td><td>{j.order_no}</td><td>{j.garment_type}</td><td>{j.stage}</td><td><StatusBadge status={j.qc_status} /></td><td><StatusBadge status={j.status} /></td></tr>)}</tbody>
          </table>
        </div>
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0 }}>Alterations Assigned ({alterations.length})</h3>
          <table className="hot-table">
            <thead><tr><th>Alt #</th><th>Garment</th><th>Status</th></tr></thead>
            <tbody>{alterations.length === 0 ? <tr><td colSpan={3} style={{ color: '#6B6A65' }}>No alterations assigned.</td></tr> : alterations.map((a) => <tr key={a.id}><td>{a.alteration_no}</td><td>{a.garment}</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
