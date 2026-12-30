import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  Filter,
  Hourglass,
  Lock,
  MoreVertical,
  Phone,
  Plane,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import EmployeeNav from './EmployeeNav';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'E';
}

function deptIcon(dept = '') {
  const d = String(dept).toLowerCase();
  if (d.includes('tailor')) return Scissors;
  if (d.includes('prod')) return Briefcase;
  if (d.includes('fin')) return Wallet;
  if (d.includes('deliv')) return Truck;
  return Building2;
}

function deptBadgeStyle(dept = '') {
  const d = String(dept).toLowerCase();
  if (d.includes('admin')) return { bg: '#E8F0FE', color: '#1D4ED8' };
  if (d.includes('tailor')) return { bg: '#F1ECFB', color: '#6D28D9' };
  if (d.includes('prod')) return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (d.includes('fin')) return { bg: '#FEF6E5', color: '#A16207' };
  if (d.includes('deliv')) return { bg: '#E6F5FB', color: '#0369A1' };
  if (d.includes('sales')) return { bg: '#FDECEC', color: '#B42318' };
  return { bg: '#F4F1E9', color: '#4E4A42' };
}

function attPillCls(att = '') {
  const a = String(att).toLowerCase();
  if (a === 'present') return 'active';
  if (a === 'late') return 'suspended';
  if (a.includes('leave')) return 'pending';
  if (a === 'absent') return 'cancelled';
  return 'pending';
}

function EmployeeAttendanceDonut({ overview = [], total = 0 }) {
  const colors = { Present: '#1F7A2B', Late: '#D97706', 'On Leave': '#1D4ED8', 'Absent / Unmarked': '#9AA3AE' };
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  const presentRow = overview.find((o) => o.label === 'Present');
  const lateRow = overview.find((o) => o.label === 'Late');
  const pctPresent = total ? (((presentRow?.count || 0) + (lateRow?.count || 0)) / total * 100).toFixed(1) : '0.0';
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="134" height="134" viewBox="0 0 134 134">
        <circle cx="67" cy="67" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {overview.filter((o) => o.count > 0).map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="67"
              cy="67"
              r={R}
              fill="none"
              stroke={colors[b.label] || '#C49A3A'}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 67 67)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="67" y="64" textAnchor="middle" fontSize="15.5" fontWeight="800" fill="#171717">{pctPresent}%</text>
        <text x="67" y="79" textAnchor="middle" fontSize="9" fill="#7D786E">Present</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.77rem', minWidth: 150 }}>
        {overview.map((b) => {
          const pct = total ? ((b.count / total) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: colors[b.label] || '#C49A3A' }} />
                <strong>{b.label.replace(' / Unmarked', '')}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{pct}% ({b.count})</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- EMPLOYEE LIST ----------------
export function EmployeeListScreen() {
  const { navigate } = useRouter();
  const [emps, setEmps] = useState([]);
  const [dash, setDash] = useState(null);
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('');
  const [status, setStatus] = useState('');
  const [empType, setEmpType] = useState('');
  const [joinRange, setJoinRange] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    api.get('/api/employees-mgmt/employees').then((d) => setEmps(d.employees || [])).catch(() => {});
    api.get('/api/employees-mgmt/dashboard').then(setDash).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const departments = useMemo(() => [...new Set(emps.map((e) => e.department || 'Tailoring'))], [emps]);
  const empTypes = useMemo(() => [...new Set(emps.map((e) => e.employment_type || 'Full-Time'))], [emps]);

  const filtered = useMemo(() => emps.filter((e) => {
    if (search.trim() && !`${e.emp_code} ${e.full_name} ${e.role} ${e.phone}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (dept && (e.department || 'Tailoring') !== dept) return false;
    if (status && e.status !== status) return false;
    if (empType && (e.employment_type || 'Full-Time') !== empType) return false;
    if (joinRange) {
      const jd = String(e.joined_date || '');
      const now = new Date();
      if (joinRange === 'year' && !jd.startsWith(String(now.getFullYear()))) return false;
      if (joinRange === 'month' && !jd.startsWith(now.toISOString().slice(0, 7))) return false;
      if (joinRange === '90d' && jd < new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)) return false;
    }
    return true;
  }), [emps, search, dept, status, empType, joinRange]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  const k = dash?.kpis || {
    totalEmployees: emps.length,
    activeEmployees: emps.filter((e) => e.status === 'Active').length,
    onLeaveToday: 0,
    presentToday: 0,
    lateToday: 0,
    pendingLeaveRequests: 0,
  };
  const pct = (n) => (k.totalEmployees > 0 ? `${((n / k.totalEmployees) * 100).toFixed(1)}%` : '0.0%');

  const deptRows = useMemo(() => {
    const m = {};
    for (const e of emps) {
      const d = e.department || 'Tailoring';
      m[d] = (m[d] || 0) + 1;
    }
    return Object.entries(m).map(([department, count]) => ({ department, count })).sort((a, b) => b.count - a.count);
  }, [emps]);
  const maxDeptCount = Math.max(1, ...deptRows.map((d) => d.count));

  async function archive(e) {
    setOpenMenuId(null);
    if (!window.confirm(`Archive employee "${e.full_name}"? Historical production & payroll records remain preserved.`)) return;
    await api.post(`/api/employees-mgmt/employees/${e.id}/archive`, { reason: 'Archived via Employee List' });
    load();
  }

  function resetFilters() {
    setSearch(''); setDept(''); setStatus(''); setEmpType(''); setJoinRange(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Employees', value: k.totalEmployees, sub: 'Staff master', icon: Users, cls: 'gold', tint: 'tint-cream' },
    { label: 'Active Employees', value: k.activeEmployees, sub: `(${pct(k.activeEmployees)})`, icon: UserCheck, cls: 'green', tint: 'tint-green' },
    { label: 'Present Today', value: k.presentToday, sub: `(${pct(k.presentToday)})`, icon: CalendarCheck, cls: 'green', tint: 'tint-green' },
    { label: 'Late Today', value: k.lateToday, sub: `(${pct(k.lateToday)})`, icon: Clock, cls: 'red', tint: 'tint-red' },
    { label: 'On Leave', value: k.onLeaveToday, sub: `(${pct(k.onLeaveToday)})`, icon: Plane, cls: 'amber', tint: 'tint-yellow' },
    { label: 'Pending Leave', value: k.pendingLeaveRequests, sub: 'Awaiting review', icon: Hourglass, cls: 'bronze', tint: 'tint-warm' },
    { label: 'Departments', value: departments.length, sub: 'Active units', icon: Briefcase, cls: 'gold', tint: 'tint-sand' },
  ];

  const attendanceOverview = dash?.charts?.attendanceOverview || [];
  const attTotal = attendanceOverview.reduce((s, o) => s + Number(o.count || 0), 0);
  const recentActivities = dash?.recentActivities || [];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/employees/dashboard')}>Employees</span>
        <span>›</span>
        <strong>Employee List</strong>
      </div>

      {/* Horizontal Nav */}
      <EmployeeNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">Employee List</h1>
          <div className="mbd-subtitle">Central staff master shared across Production, Orders, Alterations, Delivery, POS & Payments</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => exportCSV('hot-employees.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/employees/create')}><Plus size={14} /> Add Employee</button>
        </div>
      </div>

      {/* 7 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(156px, 1fr))', gap: '0.62rem', marginBottom: '0.95rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value">{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Employee Attendance (Today)</h3></div>
          <EmployeeAttendanceDonut overview={attendanceOverview} total={attTotal} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Employees by Department</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', justifyContent: 'center', flex: 1 }}>
            {deptRows.map((d, idx) => {
              const DIcon = deptIcon(d.department);
              const barPct = Math.max(12, Math.round((d.count / maxDeptCount) * 100));
              const fills = ['#C49A3A', '#D9AC3E', '#DFC278', '#E7D39C', '#EFE1BA', '#F3EAD0'];
              return (
                <div key={d.department} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 28px', alignItems: 'center', gap: '0.5rem', fontSize: '0.76rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, color: '#3E3B34', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <DIcon size={13} color="#9B7520" />
                    <span>{d.department}</span>
                  </span>
                  <div style={{ height: 10, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${barPct}%`, height: '100%', borderRadius: 99, background: fills[idx % fills.length] }} />
                  </div>
                  <strong style={{ textAlign: 'right', color: '#171717' }}>{d.count}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Activities</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/employees/dashboard')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {recentActivities.length === 0 ? (
              <div style={{ padding: '1rem', color: '#6B6A65', fontSize: '0.8rem' }}>No recent employee activities recorded.</div>
            ) : recentActivities.slice(0, 4).map((a) => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.48rem 0.6rem', borderRadius: 10, border: '1px solid #F0ECE1', background: '#FDFBF6' }}>
                <div className="mbd-kpi-icon gold" style={{ width: 30, height: 30, borderRadius: 8 }}><Activity size={14} /></div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.77rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {a.action}{a.employee_name ? ` — ${a.employee_name}` : ''}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#7D786E' }}>{a.actor || 'System'} • {String(a.created_at).replace('T', ' ').slice(0, 16)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search ID, name, role, phone..." />
          </div>
          <select className="mbm-filter-select" value={dept} onChange={(e) => { setDept(e.target.value); setPage(1); }}>
            <option value="">Department: All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="mbm-filter-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Status: All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select className="mbm-filter-select" value={empType} onChange={(e) => { setEmpType(e.target.value); setPage(1); }}>
            <option value="">Type: All Types</option>
            {empTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="mbm-filter-select" value={joinRange} onChange={(e) => { setJoinRange(e.target.value); setPage(1); }}>
            <option value="">Join Date: All Time</option>
            <option value="month">This Month</option>
            <option value="90d">Last 90 Days</option>
            <option value="year">This Year</option>
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Luxury Data Table */}
      <div className="mbm-table-card">
        <div className="mbm-table-wrap">
          <table className="mbm-table">
            <thead>
              <tr>
                <th style={{ width: 34 }} className="no-print">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() => setSelectedIds(allVisibleSelected ? [] : pageRows.map((r) => r.id))}
                    style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                  />
                </th>
                <th>ID</th>
                <th>Employee</th>
                <th>Job Role</th>
                <th>Department</th>
                <th>Contact</th>
                <th>Join Date</th>
                <th>Type</th>
                <th>Today</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={11} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No employees matching your current filters.</td></tr>
              ) : pageRows.map((e) => {
                const att = e.today_attendance || 'Pending';
                return (
                  <tr key={e.id} className={selectedIds.includes(e.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(e.id)}
                        onChange={() => setSelectedIds((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/employees/${e.id}`)}>
                        {e.emp_code}
                      </button>
                    </td>
                    <td>
                      <div className="mbm-member-cell" style={{ cursor: 'pointer', minWidth: 165 }} onClick={() => navigate(`/employees/${e.id}`)}>
                        <span className="mbm-avatar" style={{ width: 32, height: 32, fontSize: '0.72rem' }}>{getInitials(e.full_name)}</span>
                        <span className="mbm-member-name">{e.full_name}</span>
                      </div>
                    </td>
                    <td>{e.role}</td>
                    <td>
                      <span style={{ padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, background: deptBadgeStyle(e.department).bg, color: deptBadgeStyle(e.department).color, whiteSpace: 'nowrap' }}>
                        {e.department || 'Tailoring'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#4E4A42', fontSize: '0.76rem' }}>
                        <Phone size={12} color="#9B7520" /> {e.phone || '—'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem' }}>
                        <Calendar size={12} color="#7D786E" /> {e.joined_date || '—'}
                      </span>
                    </td>
                    <td>
                      <span style={{ padding: '0.18rem 0.5rem', borderRadius: 6, background: '#F4F1E9', color: '#4E4A42', fontSize: '0.71rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {e.employment_type || 'Full-Time'}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${attPillCls(att)}`}>
                        <span className="mbm-status-dot" />
                        <span>{att}</span>
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${e.status === 'Active' ? 'active' : 'expired'}`}>
                        <span className="mbm-status-dot" />
                        <span>{e.status}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(ev) => ev.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Employee" onClick={() => navigate(`/employees/${e.id}`)}><Eye size={14} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit Employee" onClick={() => navigate(`/employees/${e.id}/edit`)}><Edit3 size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Archive Employee" style={{ color: '#B42318' }} onClick={() => archive(e)}><Archive size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === e.id ? null : e.id))}><MoreVertical size={14} /></button>
                        {openMenuId === e.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/employees/${e.id}`)}><Eye size={13} /> View Profile</button>
                            <button type="button" onClick={() => navigate(`/employees/${e.id}/edit`)}><Edit3 size={13} /> Edit Employee</button>
                            <button type="button" onClick={() => archive(e)} style={{ color: '#B42318' }}><Archive size={13} /> Archive Employee</button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="mbm-footer no-print">
          <div>
            Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> employee{filtered.length === 1 ? '' : 's'}
          </div>
          <div className="mbm-pager">
            <span>Rows per page:</span>
            <select className="mbm-filter-select" style={{ height: 30, fontSize: '0.74rem' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button type="button" className="mbm-page-btn" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={14} /></button>
            <button type="button" className="mbm-page-btn active">{safePage}</button>
            <button type="button" className="mbm-page-btn" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}><ChevronRight size={14} /></button>
          </div>
        </div>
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
