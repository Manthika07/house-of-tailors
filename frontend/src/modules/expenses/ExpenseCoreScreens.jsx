import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Filter,
  Landmark,
  MoreVertical,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import ExpenseNav from './ExpenseNav';

const CAT_PALETTE = {
  Utilities: { color: '#C49A3A', bg: '#EAF2FF', text: '#1D4ED8', icon: Zap },
  'Equipment Maintenance': { color: '#D9B96E', bg: '#F2EEFA', text: '#5B3FA0', icon: Wrench },
  'Fabric Purchase': { color: '#9AA3AE', bg: '#EAF7EC', text: '#1B7A2C', icon: Scissors },
  'Rent & Property': { color: '#5B4616', bg: '#FAF2DC', text: '#7C5A0B', icon: Building2 },
  Transportation: { color: '#3B4652', bg: '#FEF6E5', text: '#A16207', icon: Coins },
  Marketing: { color: '#171717', bg: '#FDECEC', text: '#B42318', icon: Coins },
};

function catStyle(cat = '') {
  return CAT_PALETTE[cat] || { color: '#6B7280', bg: '#F4F2ED', text: '#4E4A42', icon: Coins };
}

function methodIcon(method = '') {
  const m = String(method).toLowerCase();
  if (m.includes('bank')) return Landmark;
  if (m.includes('cash')) return Banknote;
  return CreditCard;
}

function ExpenseTrendChart({ rows = [] }) {
  const byDate = {};
  for (const e of rows) {
    const d = String(e.expense_date || '').slice(0, 10);
    if (!d) continue;
    byDate[d] = (byDate[d] || 0) + Number(e.total_amount || e.amount || 0);
  }
  const series = Object.entries(byDate)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, amount]) => ({ label: date.slice(5), amount }));

  if (series.length === 0) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No dated expenses yet.</div>;
  }

  const W = 420;
  const H = 165;
  const PAD_L = 48;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 26;
  const maxVal = Math.max(1000, ...series.map((s) => s.amount));
  const xStep = series.length > 1 ? (W - PAD_L - PAD_R) / (series.length - 1) : 0;
  const yScale = (v) => PAD_T + (1 - v / maxVal) * (H - PAD_T - PAD_B);
  const pts = series.map((s, i) => `${series.length > 1 ? PAD_L + i * xStep : (W + PAD_L - PAD_R) / 2},${yScale(s.amount)}`).join(' ');
  const firstX = series.length > 1 ? PAD_L : (W + PAD_L - PAD_R) / 2;
  const lastX = series.length > 1 ? PAD_L + (series.length - 1) * xStep : (W + PAD_L - PAD_R) / 2;
  const areaPts = `${firstX},${H - PAD_B} ${pts} ${lastX},${H - PAD_B}`;
  const ticks = [0, Math.round(maxVal / 2), Math.round(maxVal)];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="expGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C49A3A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C49A3A" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((tk) => (
        <g key={tk}>
          <line x1={PAD_L} x2={W - PAD_R} y1={yScale(tk)} y2={yScale(tk)} stroke="#EEEAE0" strokeDasharray="3 3" />
          <text x={PAD_L - 6} y={yScale(tk) + 3} fontSize="9" fill="#8A857B" textAnchor="end">
            {tk >= 1000 ? `${Math.round(tk / 1000)}K` : tk}
          </text>
        </g>
      ))}
      {series.length > 1 && <polygon points={areaPts} fill="url(#expGoldArea)" />}
      {series.length > 1 && <polyline points={pts} fill="none" stroke="#C49A3A" strokeWidth="2.5" strokeLinejoin="round" />}
      {series.map((s, i) => {
        const cx = series.length > 1 ? PAD_L + i * xStep : (W + PAD_L - PAD_R) / 2;
        return (
          <g key={s.label}>
            <circle cx={cx} cy={yScale(s.amount)} r="3.8" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="2.2" />
            <text x={cx} y={H - 8} fontSize="9" fill="#6B6A65" textAnchor="middle">{s.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function ExpenseCategoryDonut({ catBreakdown = [], total = 0 }) {
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="136" height="136" viewBox="0 0 136 136">
        <circle cx="68" cy="68" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {catBreakdown.map((b) => {
          const frac = b.amount / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.category}
              cx="68"
              cy="68"
              r={R}
              fill="none"
              stroke={catStyle(b.category).color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 68 68)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="68" y="62" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#171717">{formatLKR(total).replace('LKR ', '')}</text>
        <text x="68" y="77" textAnchor="middle" fontSize="9" fill="#7D786E">LKR Total</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.76rem', minWidth: 165 }}>
        {catBreakdown.map((b) => {
          const pct = total ? Math.round((b.amount / total) * 100) : 0;
          return (
            <div key={b.category} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: catStyle(b.category).color, flexShrink: 0 }} />
                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.category}</strong>
              </span>
              <span style={{ color: '#5D5A52', whiteSpace: 'nowrap' }}>{pct}% · {formatLKR(b.amount)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- EXPENSE LIST ----------------
export function ExpenseListScreen() {
  const { navigate } = useRouter();
  const [expenses, setExpenses] = useState([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [sortDir, setSortDir] = useState('desc');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => api.get('/api/expenses-mgmt/expenses').then((d) => setExpenses(d.expenses || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const categories = useMemo(() => [...new Set(expenses.map((e) => e.category).filter(Boolean))], [expenses]);

  const filtered = useMemo(() => {
    const list = expenses.filter((e) => {
      if (search.trim() && !`${e.expense_no || ''} ${e.title || e.description} ${e.payee_name || ''} ${e.invoice_no || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
      if (cat && e.category !== cat) return false;
      if (payStatus && e.payment_status !== payStatus) return false;
      if (approvalStatus && e.approval_status !== approvalStatus) return false;
      if (fromDate && String(e.expense_date || '') < fromDate) return false;
      if (toDate && String(e.expense_date || '') > toDate) return false;
      return true;
    });
    return [...list].sort((a, b) => (sortDir === 'desc' ? String(b.expense_date).localeCompare(String(a.expense_date)) : String(a.expense_date).localeCompare(String(b.expense_date))));
  }, [expenses, search, cat, payStatus, approvalStatus, fromDate, toDate, sortDir]);

  const totalAmt = filtered.reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0);
  const approvedAmt = filtered.filter((e) => e.approval_status === 'Approved').reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0);
  const pendingAmt = filtered.filter((e) => e.approval_status === 'Pending Approval').reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0);
  const paidAmt = filtered.reduce((s, e) => s + Number(e.paid_amount || 0), 0);
  const unpaidAmt = Math.max(0, totalAmt - paidAmt);
  const thisMonthPrefix = new Date().toISOString().slice(0, 7);
  const thisMonthAmt = filtered.filter((e) => String(e.expense_date || '').startsWith(thisMonthPrefix)).reduce((s, e) => s + Number(e.total_amount || e.amount || 0), 0);
  const pctOf = (n) => (totalAmt > 0 ? Math.round((n / totalAmt) * 100) : 0);

  const catBreakdown = useMemo(() => {
    const map = {};
    for (const e of filtered) {
      const k = e.category || 'Other';
      map[k] = (map[k] || 0) + Number(e.total_amount || e.amount || 0);
    }
    return Object.entries(map).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  async function archive(e) {
    setOpenMenuId(null);
    if (!window.confirm(`Archive expense ${e.expense_no}? Records remain preserved for reports.`)) return;
    await api.post(`/api/expenses-mgmt/expenses/${e.id}/archive`, { reason: 'Archived via list' });
    load();
  }

  function resetFilters() {
    setSearch(''); setCat(''); setPayStatus(''); setApprovalStatus(''); setFromDate(''); setToDate(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Expenses', value: formatLKR(totalAmt), sub: `${filtered.length} record(s)`, icon: Coins, cls: 'gold', tint: 'tint-cream' },
    { label: 'Approved', value: formatLKR(approvedAmt), sub: `(${pctOf(approvedAmt)}%)`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Pending Approval', value: formatLKR(pendingAmt), sub: `(${pctOf(pendingAmt)}%)`, icon: Clock, cls: 'amber', tint: 'tint-yellow' },
    { label: 'Paid', value: formatLKR(paidAmt), sub: `(${pctOf(paidAmt)}%)`, icon: CreditCard, cls: 'green', tint: 'tint-green' },
    { label: 'Unpaid', value: formatLKR(unpaidAmt), sub: `(${pctOf(unpaidAmt)}%)`, icon: CreditCard, cls: 'red', tint: 'tint-red' },
    { label: 'This Month', value: formatLKR(thisMonthAmt), sub: thisMonthPrefix, icon: Calendar, cls: 'gold', tint: 'tint-warm' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/expenses/dashboard')}>Expenses</span>
        <span>›</span>
        <strong>Expense List</strong>
      </div>

      {/* Horizontal Nav */}
      <ExpenseNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">Expense List</h1>
          <div className="mbd-subtitle">Approval status and payment status are tracked independently</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => exportCSV('hot-expenses.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/expenses/create')}><Plus size={14} /> Add Expense</button>
        </div>
      </div>

      {/* 6 Full-Width Tinted KPI Cards */}
      <div className="mbd-kpi-row">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={18} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: '1.05rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Expense Trend</h3></div>
          <ExpenseTrendChart rows={filtered} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Expenses by Category</h3></div>
          <ExpenseCategoryDonut catBreakdown={catBreakdown} total={totalAmt} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Top Expense Categories</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/expenses/categories')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', justifyContent: 'center', flex: 1 }}>
            {catBreakdown.slice(0, 4).map((b) => {
              const st = catStyle(b.category);
              const Icon = st.icon;
              const pct = totalAmt > 0 ? Math.round((b.amount / totalAmt) * 100) : 0;
              return (
                <div key={b.category} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', padding: '0.42rem 0.55rem', borderRadius: 10, background: '#FDFBF6', border: '1px solid #EFECE2' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                    <div className="mbd-kpi-icon gold" style={{ width: 32, height: 32, borderRadius: 8 }}><Icon size={15} /></div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.79rem', color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.category}</div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#5D5A52' }}>{formatLKR(b.amount)}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#9B7520', background: '#FAF2DC', padding: '0.18rem 0.5rem', borderRadius: 7 }}>{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search ID, title, payee, bill #..." />
          </div>
          <select className="mbm-filter-select" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
            <option value="">Category: All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="mbm-filter-select" value={payStatus} onChange={(e) => { setPayStatus(e.target.value); setPage(1); }}>
            <option value="">Payment: All Payments</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partial">Partial</option>
            <option value="Paid">Paid</option>
          </select>
          <select className="mbm-filter-select" value={approvalStatus} onChange={(e) => { setApprovalStatus(e.target.value); setPage(1); }}>
            <option value="">Approval: All Approvals</option>
            <option value="Approved">Approved</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Rejected">Rejected</option>
            <option value="Draft">Draft</option>
          </select>
          <input type="date" className="mbm-filter-select" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} title="From Date" />
          <input type="date" className="mbm-filter-select" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} title="To Date" />
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Refresh</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Expense Data Table */}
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
                <th className="sortable" onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}>Date {sortDir === 'desc' ? '↓' : '↑'}</th>
                <th>Title</th>
                <th>Category</th>
                <th>Payee</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
                <th>Method</th>
                <th>Approval</th>
                <th>Payment</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={11} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No expenses matching current filters.</td></tr>
              ) : pageRows.map((e) => {
                const st = catStyle(e.category);
                const CatIcon = st.icon;
                const MIcon = methodIcon(e.payment_method);
                const appCls = e.approval_status === 'Approved' ? 'active' : e.approval_status === 'Rejected' ? 'cancelled' : e.approval_status === 'Draft' ? 'expired' : 'suspended';
                const payCls = e.payment_status === 'Paid' ? 'active' : e.payment_status === 'Partial' ? 'pending' : 'cancelled';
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
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/expenses/${e.id}`)}>
                        {e.expense_no || e.id}
                      </button>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{e.expense_date}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 28, height: 28, borderRadius: 8, background: '#FAF4E3', color: '#9B7520', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <CatIcon size={14} />
                        </span>
                        <strong style={{ color: '#171717' }}>{e.title || e.description}</strong>
                      </div>
                    </td>
                    <td>
                      <span style={{ padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, background: st.bg, color: st.text, whiteSpace: 'nowrap' }}>
                        {e.category}
                      </span>
                    </td>
                    <td>{e.payee_name || '—'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: '#9B7520', whiteSpace: 'nowrap' }}>{formatLKR(e.total_amount || e.amount)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', fontWeight: 600, color: '#2E2C27' }}>
                        <MIcon size={13} color="#5D5A52" /> {e.payment_method || 'Cash'}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${appCls}`}>
                        <span className="mbm-status-dot" />
                        <span>{e.approval_status}</span>
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${payCls}`}>
                        <span className="mbm-status-dot" />
                        <span>{e.payment_status}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(ev) => ev.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Expense" onClick={() => navigate(`/expenses/${e.id}`)}><Eye size={14} /></button>
                        {e.approval_status !== 'Approved' && (
                          <button type="button" className="mbm-icon-btn" title="Edit Expense" onClick={() => navigate(`/expenses/${e.id}/edit`)}><Edit3 size={13} /></button>
                        )}
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === e.id ? null : e.id))}><MoreVertical size={14} /></button>
                        {openMenuId === e.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/expenses/${e.id}`)}><Eye size={13} /> View Details</button>
                            <button type="button" onClick={() => archive(e)} style={{ color: '#B42318' }}><Archive size={13} /> Archive Expense</button>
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
            Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> expense{filtered.length === 1 ? '' : 's'}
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

// ---------------- ADD / EDIT EXPENSE ----------------
export function ExpenseFormScreen({ expenseId }) {
  const { navigate } = useRouter();
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({
    title: '', category: 'Utilities', subcategory: '', description: '', expenseDate: new Date().toISOString().slice(0, 10),
    branch: 'Colombo 07 - Flagship', payeeType: 'Service Provider', payeeName: '', invoiceNo: '',
    amount: '', discount: 0, tax: 0, additionalCharges: 0, paymentMethod: 'Bank Transfer', isRecurring: false, recurrenceFrequency: 'Monthly',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/expenses-mgmt/categories').then((d) => setCats(d.categories || [])).catch(() => {});
    if (expenseId) {
      api.get(`/api/expenses-mgmt/expenses/${expenseId}`).then((d) => {
        const e = d.expense;
        setForm({
          title: e.title || e.description, category: e.category, subcategory: e.subcategory || '', description: e.description || '', expenseDate: e.expense_date,
          branch: e.branch || 'Colombo 07 - Flagship', payeeType: e.payee_type || 'Service Provider', payeeName: e.payee_name || '', invoiceNo: e.invoice_no || '',
          amount: e.amount, discount: e.discount || 0, tax: e.tax || 0, additionalCharges: e.additional_charges || 0, paymentMethod: e.payment_method || 'Cash', isRecurring: Boolean(e.is_recurring), recurrenceFrequency: e.recurrence_frequency || 'Monthly',
        });
      }).catch((ex) => setErr(ex.message));
    }
  }, [expenseId]);

  async function save(saveAsDraft = false) {
    setErr('');
    try {
      if (expenseId) {
        await api.put(`/api/expenses-mgmt/expenses/${expenseId}`, { ...form, amount: Number(form.amount), submitForApproval: !saveAsDraft });
        navigate(`/expenses/${expenseId}`);
      } else {
        const res = await api.post('/api/expenses-mgmt/expenses', { ...form, amount: Number(form.amount), saveAsDraft });
        navigate(`/expenses/${res.expense.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title={expenseId ? 'Edit Expense' : 'Add New Expense'} subtitle="Record a business cost separately from financial payment execution" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-card">
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field" style={{ gridColumn: '1 / 3' }}><label>Expense Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Showroom Electricity Bill — Dec" /></div>
          <div className="hot-field"><label>Date *</label><input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} /></div>
          <div className="hot-field"><label>Category *</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{cats.map((c) => <option key={c.id}>{c.name}</option>)}</select></div>
          <div className="hot-field"><label>Payee Type</label><select value={form.payeeType} onChange={(e) => setForm({ ...form, payeeType: e.target.value })}><option>Service Provider</option><option>Supplier</option><option>Employee</option><option>Other</option></select></div>
          <div className="hot-field"><label>Payee Name</label><input value={form.payeeName} onChange={(e) => setForm({ ...form, payeeName: e.target.value })} /></div>
          <div className="hot-field"><label>Bill / Invoice #</label><input value={form.invoiceNo} onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })} placeholder="CEB-2026-12" /></div>
          <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="hot-field"><label>Payment Method</label><select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}><option>Bank Transfer</option><option>Cash</option><option>Card</option><option>Other</option></select></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/expenses')}>Cancel</button>
          <button type="button" className="btn-outline" onClick={() => save(true)}>Save Draft</button>
          <button type="button" className="btn-gold" onClick={() => save(false)}>Submit for Approval</button>
        </div>
      </div>
    </div>
  );
}

// ---------------- EXPENSE DETAIL ----------------
export function ExpenseDetailScreen({ expenseId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Bank Transfer', transactionRef: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get(`/api/expenses-mgmt/expenses/${expenseId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [expenseId]);

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading expense...</div>;

  const { expense: e, attachments, approvals, payments, activities } = data;
  const total = Number(e.total_amount || e.amount || 0);
  const outstanding = Math.max(0, total - Number(e.paid_amount || 0));

  async function decide(decision) {
    setErr('');
    await api.post(`/api/expenses-mgmt/expenses/${e.id}/decision`, { decision });
    setMsg(`Expense ${decision === 'approve' ? 'approved' : 'updated'}.`);
    load();
  }

  async function pay(ev) {
    ev.preventDefault();
    setErr('');
    try {
      await api.post(`/api/expenses-mgmt/expenses/${e.id}/pay`, { ...payForm, amount: Number(payForm.amount) });
      setPayOpen(false);
      setMsg('Payment recorded via central Payments ledger (no double-counting).');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <ExpenseNav />
      <PageHeader
        title={`${e.expense_no} — ${e.title || e.description}`}
        subtitle={`${e.category} • ${e.payee_name || 'General'} • ${e.expense_date}`}
        actions={
          <>
            {e.approval_status !== 'Approved' && (
              <>
                <button type="button" className="btn-gold" onClick={() => decide('approve')}>Approve</button>
                <button type="button" className="btn-outline" onClick={() => decide('reject')}>Reject</button>
              </>
            )}
            {e.approval_status === 'Approved' && outstanding > 0 && (
              <button type="button" className="btn-gold" onClick={() => { setPayForm({ ...payForm, amount: String(outstanding) }); setPayOpen(true); }}><CreditCard size={14} /> Record Payment</button>
            )}
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Approval</div><StatusBadge status={e.approval_status === 'Approved' ? 'Completed' : 'Pending'} /> {e.approval_status}</div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Payment Status</div><StatusBadge status={e.payment_status} /></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Cost</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(total)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: outstanding > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(outstanding)}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Linked Central Payments ({payments.length})</h3>
          {payments.length === 0 ? <p style={{ color: '#6B6A65' }}>No linked payments recorded yet.</p> : payments.map((p) => (
            <div key={p.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.85rem', cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${p.payment_id}`)}>
              <span className="om-link">{p.receipt_no}</span> — <strong>{formatLKR(p.amount)}</strong> ({p.method})
            </div>
          ))}
          <h3 style={{ marginTop: '1rem' }}>Receipts & Evidence ({attachments.length})</h3>
          {attachments.length === 0 ? <p style={{ color: '#6B6A65' }}>No receipts attached yet.</p> : attachments.map((a) => <div key={a.id}>{a.attachment_no}: {a.file_name} ({a.doc_type})</div>)}
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Approvals & Audit History</h3>
          {approvals.map((ap) => <div key={ap.id} style={{ fontSize: '0.83rem', padding: '0.3rem 0' }}><strong>{ap.decision}</strong> by {ap.decided_by}</div>)}
          <hr style={{ border: 0, borderTop: '1px solid #ECEAE3', margin: '0.7rem 0' }} />
          {activities.map((a) => <div key={a.id} style={{ fontSize: '0.8rem', padding: '0.3rem 0' }}><strong>{a.action}</strong> — {a.old_value ? `${a.old_value} → ` : ''}{a.new_value} ({a.actor})</div>)}
        </div>
      </div>

      {payOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={pay}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Pay Expense (Central Ledger)</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setPayOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Amount (max {formatLKR(outstanding)}) *</label><input type="number" required min={1} max={outstanding} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Method</label><select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}><option>Bank Transfer</option><option>Cash</option><option>Card</option></select></div>
              <div className="hot-field"><label>Reference #</label><input value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setPayOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Record Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- ARCHIVED EXPENSES ----------------
export function ArchivedExpensesScreen() {
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/expenses-mgmt/expenses?archived=1').then((d) => setRows(d.expenses || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function restore(id) { await api.post(`/api/expenses-mgmt/expenses/${id}/restore`, {}); load(); }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Archived Expenses" subtitle="Financial history is permanently preserved — never deleted" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Amount</th><th>Archived Date</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No archived expenses.</td></tr> : rows.map((e) => (
              <tr key={e.id}><td>{e.expense_no}</td><td>{e.title || e.description}</td><td>{e.category}</td><td>{formatLKR(e.total_amount || e.amount)}</td><td>{String(e.archived_at || '').slice(0, 10)}</td><td>{e.archive_reason}</td><td><button type="button" className="btn-gold btn-sm" onClick={() => restore(e.id)}><RotateCcw size={12} /> Restore</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
