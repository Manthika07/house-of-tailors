import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Coins,
  CreditCard,
  DollarSign,
  Download,
  Edit,
  Eye,
  Filter,
  MoreVertical,
  PlusCircle,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Settings,
  Target,
  UserCheck,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import AlterationNav from './AlterationNav';

const ALT_TYPES = [
  'Trouser Length Adjustment', 'Waist Adjustment', 'Trouser Tapering', 'Shirt Sleeve Adjustment',
  'Suit Jacket Adjustment', 'Shoulder Adjustment', 'Dress Length Adjustment', 'Bust Adjustment',
  'Blouse Adjustment', 'Skirt Length Adjustment', 'Fitting Correction', 'Button Replacement',
  'Zip Replacement', 'Stitching Repair', 'Fabric Repair', 'Custom Modification',
];

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function altProgressPct(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('delivered') || s.includes('collected')) return 100;
  if (s.includes('ready')) return 90;
  if (s.includes('quality')) return 80;
  if (s.includes('in progress')) return 60;
  if (s.includes('rework')) return 50;
  if (s.includes('assigned')) return 40;
  if (s.includes('approved') && !s.includes('awaiting')) return 30;
  if (s.includes('assessment')) return 20;
  if (s.includes('requested')) return 10;
  return 0;
}

function altStatusCls(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('delivered') || s.includes('collected') || s.includes('ready')) return 'active';
  if (s.includes('in progress') || s.includes('assigned') || s.includes('approved')) return 'suspended';
  if (s.includes('rework') || s.includes('cancel')) return 'cancelled';
  return 'pending';
}

function altTypeStyle(type = '') {
  const t = String(type).toLowerCase();
  if (t.includes('sleeve') || t.includes('shirt') || t.includes('fit')) return { color: '#C49A3A', bg: '#E8F0FE', text: '#1D4ED8' };
  if (t.includes('waist') || t.includes('length') || t.includes('trouser')) return { color: '#D9AC3E', bg: '#F1ECFB', text: '#6D28D9' };
  if (t.includes('blouse') || t.includes('dress') || t.includes('skirt')) return { color: '#1F7A2B', bg: '#EAF7EC', text: '#1B7A2C' };
  if (t.includes('repair') || t.includes('zip') || t.includes('button')) return { color: '#9AA3AE', bg: '#FEF6E5', text: '#A16207' };
  return { color: '#171717', bg: '#F4F1E9', text: '#4E4A42' };
}

function altPayBadge(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'paid') return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s === 'free' || s === 'waived') return { bg: '#F1F0EC', color: '#57534E' };
  return { bg: '#FDECEC', color: '#B42318' };
}

function AlterationsTrendChart({ rows = [] }) {
  const byDate = {};
  for (const r of rows) {
    const d = String(r.deadline || r.created_at || '').slice(0, 10);
    if (!d) continue;
    byDate[d] = (byDate[d] || 0) + 1;
  }
  const series = Object.entries(byDate).sort((a, b) => a[0].localeCompare(b[0])).map(([d, count]) => ({ label: d.slice(5), count }));
  if (series.length === 0) return <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.8rem' }}>No dated alterations yet.</div>;

  const W = 380;
  const H = 155;
  const PAD_L = 28;
  const PAD_R = 14;
  const PAD_T = 16;
  const PAD_B = 26;
  const maxVal = Math.max(2, ...series.map((s) => s.count));
  const xAt = (i) => (series.length > 1 ? PAD_L + (i * (W - PAD_L - PAD_R)) / (series.length - 1) : (W + PAD_L - PAD_R) / 2);
  const yScale = (v) => PAD_T + (1 - v / maxVal) * (H - PAD_T - PAD_B);
  const pts = series.map((s, i) => `${xAt(i)},${yScale(s.count)}`).join(' ');
  const areaPts = `${xAt(0)},${H - PAD_B} ${pts} ${xAt(series.length - 1)},${H - PAD_B}`;
  const ticks = [0, Math.ceil(maxVal / 2), maxVal];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="altGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C49A3A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C49A3A" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((tk) => (
        <g key={tk}>
          <line x1={PAD_L} x2={W - PAD_R} y1={yScale(tk)} y2={yScale(tk)} stroke="#EEEAE0" strokeDasharray="3 3" />
          <text x={PAD_L - 6} y={yScale(tk) + 3} fontSize="9" fill="#8A857B" textAnchor="end">{tk}</text>
        </g>
      ))}
      {series.length > 1 && <polygon points={areaPts} fill="url(#altGoldArea)" />}
      {series.length > 1 && <polyline points={pts} fill="none" stroke="#C49A3A" strokeWidth="2.4" strokeLinejoin="round" />}
      {series.map((s, i) => (
        <g key={s.label}>
          <circle cx={xAt(i)} cy={yScale(s.count)} r="3.6" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="2.1" />
          <text x={xAt(i)} y={H - 8} fontSize="8.5" fill="#6B6A65" textAnchor="middle">{s.label}</text>
        </g>
      ))}
    </svg>
  );
}

function AlterationsTypeDonut({ byType = [], total = 0 }) {
  const R = 44;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="122" height="122" viewBox="0 0 122 122">
        <circle cx="61" cy="61" r={R} fill="none" stroke="#F1EFE8" strokeWidth="16" />
        {byType.map((b) => {
          const frac = b.count / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.type}
              cx="61"
              cy="61"
              r={R}
              fill="none"
              stroke={altTypeStyle(b.type).color}
              strokeWidth="16"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 61 61)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="61" y="58" textAnchor="middle" fontSize="17" fontWeight="800" fill="#171717">{total}</text>
        <text x="61" y="72" textAnchor="middle" fontSize="8.5" fill="#7D786E">Total</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.36rem', fontSize: '0.72rem', minWidth: 135 }}>
        {byType.slice(0, 5).map((b) => {
          const pct = total ? Math.round((b.count / total) * 100) : 0;
          return (
            <div key={b.type} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: altTypeStyle(b.type).color, flexShrink: 0 }} />
                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 98 }}>{b.type}</strong>
              </span>
              <span style={{ color: '#5D5A52', whiteSpace: 'nowrap' }}>{pct}% ({b.count})</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AllAlterationsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [payFilter, setPayFilter] = useState('');
  const [tailorFilter, setTailorFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    api.get(`/api/alterations${q}`).then((d) => setRows(d.alterations || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [statusFilter]);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const types = useMemo(() => [...new Set(rows.map((r) => r.alteration_type).filter(Boolean))], [rows]);
  const tailors = useMemo(() => [...new Set(rows.map((r) => r.tailor_name).filter(Boolean))], [rows]);

  const filtered = useMemo(() => rows.filter((r) => {
    if (search.trim() && !`${r.alteration_no} ${r.order_no} ${r.customer_name} ${r.garment} ${r.alteration_type}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (typeFilter && r.alteration_type !== typeFilter) return false;
    if (payFilter && r.payment_status !== payFilter) return false;
    if (tailorFilter && (r.tailor_name || 'Unassigned') !== tailorFilter) return false;
    return true;
  }), [rows, search, typeFilter, payFilter, tailorFilter]);

  const total = filtered.length;
  const inProgCnt = filtered.filter((r) => /in progress|assigned|rework/i.test(r.status)).length;
  const assessCnt = filtered.filter((r) => /assessment/i.test(r.status)).length;
  const awaitCnt = filtered.filter((r) => /awaiting/i.test(r.status)).length;
  const compCnt = filtered.filter((r) => /ready|delivered|collected/i.test(r.status)).length;
  const unpaidAmt = filtered.filter((r) => /unpaid|pending/i.test(r.payment_status)).reduce((s, r) => s + Number(r.charge || 0), 0);
  const totalCharges = filtered.reduce((s, r) => s + Number(r.charge || 0), 0);
  const avgProgress = total ? Math.round(filtered.reduce((s, r) => s + altProgressPct(r.status), 0) / total) : 0;
  const compRate = total ? ((compCnt / total) * 100).toFixed(1) : '0.0';
  const pct = (n) => (total ? `${((n / total) * 100).toFixed(1)}%` : '0.0%');

  const byType = useMemo(() => {
    const m = {};
    for (const r of filtered) {
      const k = r.alteration_type || 'Other';
      m[k] = (m[k] || 0) + 1;
    }
    return Object.entries(m).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function resetFilters() {
    setSearch(''); setTypeFilter(''); setStatusFilter(''); setPayFilter(''); setTailorFilter(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Alterations', value: total, sub: 'All requests', icon: Scissors, cls: 'gold', tint: 'tint-cream' },
    { label: 'In Progress', value: inProgCnt, sub: `(${pct(inProgCnt)})`, icon: Settings, cls: 'amber', tint: 'tint-warm' },
    { label: 'Under Assessment', value: assessCnt, sub: `(${pct(assessCnt)})`, icon: Search, cls: 'bronze', tint: 'tint-sand' },
    { label: 'Awaiting Approval', value: awaitCnt, sub: `(${pct(awaitCnt)})`, icon: UserCheck, cls: 'purple', tint: 'tint-cream' },
    { label: 'Completed / Ready', value: compCnt, sub: `(${pct(compCnt)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Unpaid Amount', value: formatLKR(unpaidAmt), sub: 'Pending charges', icon: CreditCard, cls: 'red', tint: 'tint-red', small: true },
    { label: 'Total Charges', value: formatLKR(totalCharges), sub: 'Recorded fees', icon: Coins, cls: 'gold', tint: 'tint-yellow', small: true },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/alterations/dashboard')}>Alterations</span>
        <span>›</span>
        <strong>All Alterations</strong>
      </div>

      {/* Horizontal Nav */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}><AlterationNav /></div>
        <button type="button" className="btn-gold no-print" onClick={() => navigate('/alterations/create')}><PlusCircle size={15} /> Create Alteration</button>
      </div>

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Alterations</h1>
          <div className="mbd-subtitle">Central register of all garment corrections with separate alteration & payment statuses</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/alterations/charges')}><BarChart3 size={14} /> Charges Report</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('alterations.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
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
                <div className="mbm-kpi-value" style={{ fontSize: c.small ? '0.96rem' : '1.2rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 4-Column Analytics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1.1fr) minmax(195px, 0.72fr) minmax(0, 0.98fr)', gap: '0.78rem', marginBottom: '0.95rem' }}>
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Alterations Trend</h3></div>
          <AlterationsTrendChart rows={filtered} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Alterations by Type</h3></div>
          <AlterationsTypeDonut byType={byType} total={total} />
        </div>

        <div className="mbd-panel" style={{ justifyContent: 'center', gap: '0.9rem' }}>
          <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 800 }}>Progress Summary</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div className="mbd-kpi-icon green" style={{ width: 38, height: 38 }}><Clock size={18} /></div>
            <div>
              <div style={{ fontSize: '0.69rem', color: '#6B6A65', fontWeight: 600 }}>Avg. Workflow Progress</div>
              <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#1B7A2C' }}>{avgProgress}%</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div className="mbd-kpi-icon gold" style={{ width: 38, height: 38 }}><Target size={18} /></div>
            <div>
              <div style={{ fontSize: '0.69rem', color: '#6B6A65', fontWeight: 600 }}>Completion Rate</div>
              <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#171717' }}>{compRate}%</div>
            </div>
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Latest Activities</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/alterations/history')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {rows.slice(0, 3).map((r) => (
              <div key={r.id} onClick={() => navigate(`/alterations/${r.id}`)} style={{ display: 'flex', alignItems: 'center', gap: '0.52rem', padding: '0.46rem 0.56rem', borderRadius: 10, border: '1px solid #F0ECE1', background: '#FDFBF6', cursor: 'pointer' }}>
                <div className="mbd-kpi-icon gold" style={{ width: 30, height: 30, borderRadius: 8 }}><Scissors size={14} /></div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.alteration_no} — {r.status}</div>
                  <div style={{ fontSize: '0.67rem', color: '#7D786E', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.garment} • {r.customer_name}</div>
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
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search alt ID, order ID, customer, garment..." />
          </div>
          <select className="mbm-filter-select" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="">Type: All Types</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="mbm-filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Status: All Statuses</option>
            {['Draft', 'Requested', 'Under Assessment', 'Awaiting Customer Approval', 'Approved', 'Assigned', 'In Progress', 'Quality Inspection', 'Rework Required', 'Ready for Collection', 'Delivered / Collected', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="mbm-filter-select" value={payFilter} onChange={(e) => { setPayFilter(e.target.value); setPage(1); }}>
            <option value="">Payment: All</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Paid">Paid</option>
            <option value="Free">Free</option>
          </select>
          <select className="mbm-filter-select" value={tailorFilter} onChange={(e) => { setTailorFilter(e.target.value); setPage(1); }}>
            <option value="">Tailor: All Tailors</option>
            {tailors.map((t) => <option key={t} value={t}>{t}</option>)}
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
                <th>Alt ID</th>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Garment</th>
                <th>Type</th>
                <th>Tailor</th>
                <th>Due Date</th>
                <th style={{ textAlign: 'right' }}>Charges</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Progress</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={13} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No alterations matching your current filters.</td></tr>
              ) : pageRows.map((r) => {
                const ts = altTypeStyle(r.alteration_type);
                const ps = altPayBadge(r.payment_status);
                const prog = altProgressPct(r.status);
                return (
                  <tr key={r.id} className={selectedIds.includes(r.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => setSelectedIds((p) => (p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/alterations/${r.id}`)}>
                        {r.alteration_no}
                      </button>
                    </td>
                    <td>
                      <button type="button" className="om-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontWeight: 700, fontSize: '0.76rem' }} onClick={() => navigate(`/orders/${r.order_id}`)}>
                        {r.order_no}
                      </button>
                    </td>
                    <td>
                      <div className="mbm-member-cell" style={{ minWidth: 145 }}>
                        <span className="mbm-avatar" style={{ width: 29, height: 29, fontSize: '0.68rem' }}>{getInitials(r.customer_name)}</span>
                        <strong style={{ color: '#171717', fontSize: '0.8rem' }}>{r.customer_name}</strong>
                      </div>
                    </td>
                    <td>{r.garment}</td>
                    <td>
                      <span style={{ padding: '0.2rem 0.54rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: ts.bg, color: ts.text, whiteSpace: 'nowrap' }}>
                        {r.alteration_type}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>{r.tailor_name || 'Unassigned'}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} color="#7D786E" /> {r.deadline || '—'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(r.charge || 0)}</td>
                    <td>
                      <span style={{ padding: '0.18rem 0.5rem', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700, background: ps.bg, color: ps.color, whiteSpace: 'nowrap' }}>
                        {r.payment_status || 'Unpaid'}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${altStatusCls(r.status)}`}>
                        <span className="mbm-status-dot" />
                        <span>{r.status}</span>
                      </span>
                    </td>
                    <td style={{ minWidth: 105 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ flex: 1, height: 7, borderRadius: 99, background: '#EEEAE0', overflow: 'hidden' }}>
                          <div style={{ width: `${prog}%`, height: '100%', borderRadius: 99, background: prog >= 90 ? '#1F7A2B' : '#C49A3A' }} />
                        </div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#4E4A42', minWidth: 28, textAlign: 'right' }}>{prog}%</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Alteration" onClick={() => navigate(`/alterations/${r.id}`)}><Eye size={14} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit Alteration" onClick={() => navigate(`/alterations/${r.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === r.id ? null : r.id))}><MoreVertical size={14} /></button>
                        {openMenuId === r.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/alterations/${r.id}`)}><Eye size={13} /> View Details</button>
                            <button type="button" onClick={() => navigate('/alterations/assessment')}><ClipboardCheck size={13} /> Assessment</button>
                            <button type="button" onClick={() => navigate('/alterations/charges')}><DollarSign size={13} /> Charges</button>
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
            Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> record{filtered.length === 1 ? '' : 's'}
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

export function AlterationFormScreen({ altId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(altId);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({
    orderId: '',
    garment: '',
    alterationType: 'Fitting Correction',
    reason: '',
    requirements: '',
    urgency: 'Normal',
    garmentCondition: 'Good',
    chargeType: 'Chargeable',
    charge: 1500,
    deadline: '2027-01-08',
    appointmentDate: '2027-01-03',
    appointmentTime: '11:00',
  });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (!isEdit && d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id, garment: d.orders[0].garment_type }));
    });
    if (isEdit) {
      api.get(`/api/alterations/${altId}`).then(({ alteration: a }) => {
        setForm({
          orderId: a.order_id,
          garment: a.garment,
          alterationType: a.alteration_type || 'Fitting Correction',
          reason: a.reason || '',
          requirements: a.requirements || '',
          urgency: a.urgency || 'Normal',
          garmentCondition: a.garment_condition || 'Good',
          chargeType: a.charge_type || 'Chargeable',
          charge: a.charge || 0,
          deadline: a.deadline || '',
          appointmentDate: a.appointment_date || '',
          appointmentTime: a.appointment_time || '',
        });
      });
    }
  }, [altId, isEdit]);

  async function save(status = 'Requested') {
    if (isEdit) {
      await api.put(`/api/alterations/${altId}`, { ...form, status });
      navigate(`/alterations/${altId}`);
    } else {
      const res = await api.post('/api/alterations', { ...form, status });
      navigate(status === 'Under Assessment' ? '/alterations/assessment' : `/alterations/${res.alteration.id}`);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Alteration Request' : 'Create Alteration Request'} subtitle="Linked to original customer & order without overwriting original production history" />
      <AlterationNav />
      <div className="hot-card">
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Original Customer Order *</label>
            <select value={form.orderId} disabled={isEdit} onChange={(e) => {
              const o = orders.find((x) => x.id === e.target.value);
              setForm({ ...form, orderId: e.target.value, garment: o?.garment_type || '' });
            }}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name} ({o.garment_type})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Garment</label><input value={form.garment} onChange={(e) => setForm({ ...form, garment: e.target.value })} /></div>
          <div className="hot-field">
            <label>Alteration Type</label>
            <select value={form.alterationType} onChange={(e) => setForm({ ...form, alterationType: e.target.value })}>
              {ALT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Charge Type</label>
            <select value={form.chargeType} onChange={(e) => setForm({ ...form, chargeType: e.target.value })}>
              <option value="Chargeable">Chargeable</option>
              <option value="Warranty / Free">Warranty / Free</option>
            </select>
          </div>
          <div className="hot-field"><label>Estimated Charge (LKR)</label><input type="number" disabled={form.chargeType === 'Warranty / Free'} value={form.chargeType === 'Warranty / Free' ? 0 : form.charge} onChange={(e) => setForm({ ...form, charge: e.target.value })} /></div>
          <div className="hot-field"><label>Urgency</label><select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}><option>Normal</option><option>High</option><option>Urgent</option></select></div>
          <div className="hot-field"><label>Expected Completion</label><input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
          <div className="hot-field"><label>Garment Condition</label><input value={form.garmentCondition} onChange={(e) => setForm({ ...form, garmentCondition: e.target.value })} /></div>
          <div className="hot-field full"><label>Requested Changes / Description *</label><textarea rows={3} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} required /></div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!isEdit && <button type="button" className="btn-outline" onClick={() => save('Draft')}>Save as Draft</button>}
          <button type="button" className="btn-gold" onClick={() => save('Requested')}><Scissors size={15} /> Submit Request</button>
          {!isEdit && <button type="button" className="btn-dark" onClick={() => save('Under Assessment')}>Submit & Assess</button>}
        </div>
      </div>
    </div>
  );
}

export function AlterationDetailScreen({ altId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get(`/api/alterations/${altId}`).then(setData).catch(() => {});
  }, [altId]);
  if (!data) return <div className="hot-card">Loading alteration details...</div>;
  const { alteration: a, assignments, history } = data;

  return (
    <div>
      <PageHeader
        title={`${a.alteration_no} — ${a.garment}`}
        subtitle={`Order ${a.order_no} · Customer: ${a.customer_name} · ${a.alteration_type}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={a.status} />
            <StatusBadge status={a.payment_status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/alterations/${a.id}/edit`)}>Edit</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/alterations/assessment')}>Assess</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/alterations/charges')}>Charges</button>
          </div>
        }
      />
      <AlterationNav />
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><p><strong>Customer:</strong> {a.customer_name}</p><p><strong>Phone:</strong> {a.customer_phone}</p><p><strong>Original Order:</strong> {a.order_no}</p></div>
        <div className="hot-card"><p><strong>Tailor:</strong> {a.tailor_name || 'Unassigned'}</p><p><strong>Deadline:</strong> {a.deadline}</p><p><strong>QC Status:</strong> <StatusBadge status={a.qc_status} /></p></div>
        <div className="hot-card"><p><strong>Charge Type:</strong> {a.charge_type}</p><p><strong>Total:</strong> {formatLKR(a.charge)}</p><p><strong>Paid:</strong> {formatLKR(a.paid_amount)}</p></div>
      </div>
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Requested Corrections</h3>
          <p>{a.requirements}</p>
          {a.assessment_notes && <p><strong>Assessment Notes:</strong> {a.assessment_notes}</p>}
          {assignments.length > 0 && (
            <>
              <h4>Assignment History</h4>
              {assignments.map((x) => <div key={x.id} style={{ fontSize: '0.82rem', padding: '0.3rem 0', borderBottom: '1px solid #F0EDE6' }}><strong>{x.tailor_name}</strong> · {x.assigned_at}</div>)}
            </>
          )}
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Activity Timeline</h3>
          {history.map((h) => (
            <div key={h.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <strong>{h.action}</strong> · {h.note}
              <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{h.actor} · {h.created_at}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
