import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Edit,
  Eye,
  FileText,
  Filter,
  Layers,
  MoreVertical,
  Package,
  PlusCircle,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  Users,
  Workflow,
} from 'lucide-react';
import { api, exportCSV } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import ProductionNav from './ProductionNav';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function stageBadgeStyle(stage = '') {
  const s = String(stage).toLowerCase();
  if (s.includes('handover') || s.includes('final') || s.includes('complete')) return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s.includes('quality') || s.includes('qc') || s.includes('inspect')) return { bg: '#E8F0FE', color: '#1D4ED8' };
  if (s.includes('stitch')) return { bg: '#FAF2DC', color: '#9B7520' };
  if (s.includes('cut')) return { bg: '#F1ECFB', color: '#6D28D9' };
  if (s.includes('finish') || s.includes('press')) return { bg: '#E6F5FB', color: '#0369A1' };
  return { bg: '#F4F1E9', color: '#4E4A42' };
}

function prioBadgeStyle(prio = '') {
  const p = String(prio).toLowerCase();
  if (p === 'urgent') return { bg: '#FDECEC', color: '#B42318' };
  if (p === 'high') return { bg: '#FEF6E5', color: '#A16207' };
  return { bg: '#F1F0EC', color: '#57534E' };
}

function prodStatusCls(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('complete')) return 'active';
  if (s.includes('progress')) return 'suspended';
  if (s.includes('pending')) return 'pending';
  if (s.includes('delay') || s.includes('hold')) return 'cancelled';
  return 'pending';
}

const PIPELINE_STAGES = [
  { key: 'prep', label: 'Order Prep', icon: FileText, match: /prep|confirm|queue/i },
  { key: 'cut', label: 'Cutting', icon: Scissors, match: /cut/i },
  { key: 'stitch', label: 'Stitching', icon: Shirt, match: /stitch|sew/i },
  { key: 'asm', label: 'Assembly', icon: Layers, match: /assembl|baste|fit/i },
  { key: 'qc', label: 'QC', icon: ShieldCheck, match: /quality|qc|inspect/i },
  { key: 'fin', label: 'Finishing', icon: Settings, match: /finish|press|iron/i },
  { key: 'hand', label: 'Handover', icon: Package, match: /handover|final|complete|ready/i },
];

function GarmentDonutChart({ tasks = [] }) {
  const m = {};
  for (const t of tasks) {
    const k = t.garment_name || 'Custom';
    m[k] = (m[k] || 0) + 1;
  }
  const palette = ['#C49A3A', '#D9AC3E', '#9AA3AE', '#5B4616', '#171717', '#1F7A2B'];
  const entries = Object.entries(m).map(([label, count], idx) => ({ label, count, color: palette[idx % palette.length] })).sort((a, b) => b.count - a.count);
  const total = tasks.length || 1;
  const R = 44;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="122" height="122" viewBox="0 0 122 122">
        <circle cx="61" cy="61" r={R} fill="none" stroke="#F1EFE8" strokeWidth="16" />
        {entries.map((b) => {
          const frac = b.count / total;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="61"
              cy="61"
              r={R}
              fill="none"
              stroke={b.color}
              strokeWidth="16"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 61 61)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="61" y="58" textAnchor="middle" fontSize="17" fontWeight="800" fill="#171717">{tasks.length}</text>
        <text x="61" y="72" textAnchor="middle" fontSize="8.5" fill="#7D786E">Orders</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.73rem', minWidth: 132 }}>
        {entries.slice(0, 5).map((b) => {
          const pct = tasks.length ? Math.round((b.count / tasks.length) * 100) : 0;
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: b.color, flexShrink: 0 }} />
                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 96 }}>{b.label}</strong>
              </span>
              <span style={{ color: '#5D5A52', whiteSpace: 'nowrap' }}>{pct}% ({b.count})</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProductionOrdersScreen() {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tailorFilter, setTailorFilter] = useState('');
  const [prioFilter, setPrioFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    api.get('/api/production').then((d) => setTasks(d.tasks || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const stages = useMemo(() => [...new Set(tasks.map((t) => t.current_stage).filter(Boolean))], [tasks]);
  const statuses = useMemo(() => [...new Set(tasks.map((t) => t.status).filter(Boolean))], [tasks]);
  const tailors = useMemo(() => [...new Set(tasks.map((t) => t.tailor_name).filter(Boolean))], [tasks]);

  const filtered = useMemo(() => tasks.filter((t) => {
    if (search.trim() && !`${t.production_code} ${t.order_no} ${t.customer_name} ${t.garment_name} ${t.tailor_name || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (stageFilter && t.current_stage !== stageFilter) return false;
    if (statusFilter && t.status !== statusFilter) return false;
    if (tailorFilter && (t.tailor_name || 'Unassigned') !== tailorFilter) return false;
    if (prioFilter && t.priority !== prioFilter) return false;
    return true;
  }), [tasks, search, stageFilter, statusFilter, tailorFilter, prioFilter]);

  const total = filtered.length;
  const inProgCnt = filtered.filter((t) => /progress/i.test(t.status)).length;
  const compCnt = filtered.filter((t) => /complete/i.test(t.status)).length;
  const pendCnt = filtered.filter((t) => /pending/i.test(t.status)).length;
  const urgentCnt = filtered.filter((t) => /urgent|high/i.test(t.priority)).length;
  const today = new Date().toISOString().slice(0, 10);
  const onTimeCnt = filtered.filter((t) => /complete/i.test(t.status) || !t.expected_date || t.expected_date >= today).length;
  const onTimePct = total ? ((onTimeCnt / total) * 100).toFixed(1) : '0.0';
  const avgProg = total ? Math.round(filtered.reduce((s, t) => s + Number(t.progress_pct || 0), 0) / total) : 0;
  const activeTailorsCount = new Set(filtered.map((t) => t.tailor_name).filter(Boolean)).size;
  const pct = (n) => (total ? `${((n / total) * 100).toFixed(1)}%` : '0.0%');

  const dueGroups = useMemo(() => {
    const m = {};
    for (const t of filtered) {
      const k = String(t.expected_date || '').slice(5, 10) || 'TBD';
      m[k] = (m[k] || 0) + 1;
    }
    return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 7);
  }, [filtered]);
  const maxDueCnt = Math.max(1, ...dueGroups.map((g) => g[1]));

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function resetFilters() {
    setSearch(''); setStageFilter(''); setStatusFilter(''); setTailorFilter(''); setPrioFilter(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Orders', value: total, sub: 'Workshop jobs', icon: ClipboardList, cls: 'gold', tint: 'tint-cream' },
    { label: 'In Progress', value: inProgCnt, sub: `(${pct(inProgCnt)})`, icon: Settings, cls: 'amber', tint: 'tint-warm' },
    { label: 'Completed', value: compCnt, sub: `(${pct(compCnt)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Pending', value: pendCnt, sub: `(${pct(pendCnt)})`, icon: Calendar, cls: 'red', tint: 'tint-red' },
    { label: 'Urgent / High', value: urgentCnt, sub: `(${pct(urgentCnt)})`, icon: AlertTriangle, cls: 'red', tint: 'tint-red' },
    { label: 'On-Time Rate', value: `${onTimePct}%`, sub: 'Not overdue', icon: Clock, cls: 'gold', tint: 'tint-cream' },
    { label: 'Avg. Progress', value: `${avgProg}%`, sub: 'Across jobs', icon: BarChart3, cls: 'bronze', tint: 'tint-yellow' },
    { label: 'Active Tailors', value: `${activeTailorsCount} Tailor${activeTailorsCount === 1 ? '' : 's'}`, sub: 'Assigned', icon: Users, cls: 'gold', tint: 'tint-sand', small: true },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/production/dashboard')}>Production</span>
        <span>›</span>
        <strong>Production Orders</strong>
      </div>

      {/* Horizontal Nav */}
      <ProductionNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">Production Orders</h1>
          <div className="mbd-subtitle">All workshop jobs linked to confirmed customer orders, measurements, designs & materials</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/production/dashboard')}><BarChart3 size={14} /> Production Report</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('production-orders.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/production/orders/create')}><PlusCircle size={15} /> Create Production Order</button>
        </div>
      </div>

      {/* 8 Full-Width Tinted KPI Cards */}
      <div className="mbm-kpi-row">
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

      {/* Middle 3-Column Analytics Row: Garment Donut | 7-Stage Pipeline | Due-Date Trend */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 0.9fr) minmax(0, 1.55fr) minmax(240px, 0.9fr)', gap: '0.82rem', marginBottom: '0.95rem' }}>
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Orders by Garment Type</h3></div>
          <GarmentDonutChart tasks={filtered} />
        </div>

        {/* 7-Stage Production Pipeline */}
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>7-Stage Production Pipeline</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/production/tracking')}>Open 7-Stage View →</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.28rem', overflowX: 'auto', flex: 1, padding: '0.35rem 0' }}>
            {PIPELINE_STAGES.map((st, idx) => {
              const Icon = st.icon;
              const cnt = filtered.filter((t) => st.match.test(String(t.current_stage || ''))).length;
              return (
                <div key={st.key} style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flex: 1, minWidth: 68 }}>
                  <div
                    onClick={() => navigate('/production/tracking')}
                    style={{
                      flex: 1,
                      borderRadius: 11,
                      border: cnt > 0 ? '1.5px solid #DFC47B' : '1px solid #EAE5DA',
                      background: cnt > 0 ? '#FDF7E7' : '#FAF9F5',
                      padding: '0.62rem 0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Icon size={18} color="#9B7520" style={{ marginBottom: 4 }} />
                    <div style={{ fontSize: '0.64rem', fontWeight: 700, color: '#4E4A42', lineHeight: 1.15 }}>{st.label}</div>
                    <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#171717', marginTop: 2 }}>{cnt}</div>
                  </div>
                  {idx < PIPELINE_STAGES.length - 1 && <ArrowRight size={12} color="#C49A3A" style={{ flexShrink: 0 }} />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Due-Date Load Bars */}
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Jobs by Due Date</h3></div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '0.45rem', flex: 1, minHeight: 112, paddingTop: '0.5rem' }}>
            {dueGroups.length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>No due dates scheduled.</div>
            ) : dueGroups.map(([label, cnt]) => {
              const hPct = Math.max(16, Math.round((cnt / maxDueCnt) * 100));
              return (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flex: 1 }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#171717' }}>{cnt}</span>
                  <div style={{ width: '70%', maxWidth: 26, height: 68, display: 'flex', alignItems: 'flex-end', background: '#F4F1E9', borderRadius: 6, overflow: 'hidden' }}>
                    <div style={{ width: '100%', height: `${hPct}%`, background: 'linear-gradient(180deg, #D9AC3E, #B5841D)', borderRadius: 6 }} />
                  </div>
                  <span style={{ fontSize: '0.65rem', color: '#6B6A65', fontWeight: 600 }}>{label}</span>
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
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search prod ID, order ID, customer, garment..." />
          </div>
          <select className="mbm-filter-select" value={stageFilter} onChange={(e) => { setStageFilter(e.target.value); setPage(1); }}>
            <option value="">Stage: All Stages</option>
            {stages.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="mbm-filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Status: All Statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="mbm-filter-select" value={tailorFilter} onChange={(e) => { setTailorFilter(e.target.value); setPage(1); }}>
            <option value="">Tailor: All Tailors</option>
            {tailors.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="mbm-filter-select" value={prioFilter} onChange={(e) => { setPrioFilter(e.target.value); setPage(1); }}>
            <option value="">Priority: All</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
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
                <th>Prod ID</th>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Garment</th>
                <th>Qty</th>
                <th>Tailor</th>
                <th>Stage</th>
                <th>Due Date</th>
                <th>Progress</th>
                <th>Priority</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={13} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No production orders matching current filters.</td></tr>
              ) : pageRows.map((r) => {
                const stS = stageBadgeStyle(r.current_stage);
                const prS = prioBadgeStyle(r.priority);
                const prog = Number(r.progress_pct || 0);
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
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/production/orders/${r.id}`)}>
                        {r.production_code}
                      </button>
                    </td>
                    <td>
                      <button type="button" className="om-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontWeight: 700, fontSize: '0.76rem' }} onClick={() => navigate(`/orders/${r.order_id}`)}>
                        {r.order_no}
                      </button>
                    </td>
                    <td>
                      <div className="mbm-member-cell" style={{ minWidth: 140 }}>
                        <span className="mbm-avatar" style={{ width: 29, height: 29, fontSize: '0.68rem' }}>{getInitials(r.customer_name)}</span>
                        <strong style={{ color: '#171717', fontSize: '0.8rem' }}>{r.customer_name}</strong>
                      </div>
                    </td>
                    <td>{r.garment_name}</td>
                    <td style={{ fontWeight: 700, textAlign: 'center' }}>{r.quantity}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>
                      {r.tailor_name || <button type="button" className="om-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: '#9B7520', fontWeight: 800 }} onClick={() => navigate('/production/assign-tailor')}>Assign</button>}
                    </td>
                    <td>
                      <span style={{ padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: stS.bg, color: stS.color, whiteSpace: 'nowrap' }}>
                        {r.current_stage}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} color="#7D786E" /> {r.expected_date || '—'}
                      </span>
                    </td>
                    <td style={{ minWidth: 108 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ flex: 1, height: 7, borderRadius: 99, background: '#EEEAE0', overflow: 'hidden' }}>
                          <div style={{ width: `${prog}%`, height: '100%', borderRadius: 99, background: prog >= 100 ? '#1F7A2B' : '#C49A3A' }} />
                        </div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#4E4A42', minWidth: 30, textAlign: 'right' }}>{prog}%</span>
                      </div>
                    </td>
                    <td>
                      <span style={{ padding: '0.18rem 0.5rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 800, background: prS.bg, color: prS.color }}>
                        {r.priority || 'Normal'}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${prodStatusCls(r.status)}`}>
                        <span className="mbm-status-dot" />
                        <span>{r.status}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="Details" onClick={() => navigate(`/production/orders/${r.id}`)}><Eye size={14} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit" onClick={() => navigate(`/production/orders/${r.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="7-Stage Tracking" onClick={() => navigate(`/production/tracking/${r.id}`)}><Workflow size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === r.id ? null : r.id))}><MoreVertical size={14} /></button>
                        {openMenuId === r.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/production/orders/${r.id}`)}><Eye size={13} /> View Details</button>
                            <button type="button" onClick={() => navigate(`/production/orders/${r.id}/edit`)}><Edit size={13} /> Edit Job</button>
                            <button type="button" onClick={() => navigate(`/production/tracking/${r.id}`)}><Workflow size={13} /> 7-Stage Tracking</button>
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

export function ProductionOrderFormScreen({ productionId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(productionId);
  const [orders, setOrders] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [form, setForm] = useState({
    orderId: '',
    garmentName: '',
    quantity: 1,
    priority: 'Normal',
    department: 'Tailoring Floor',
    tailorId: '',
    startDate: new Date().toISOString().slice(0, 10),
    expectedDate: '2027-01-10',
    estimatedHours: 12,
    notes: '',
  });

  useEffect(() => {
    Promise.all([api.get('/api/orders'), api.get('/api/employees')]).then(([o, e]) => {
      setOrders(o.orders || []);
      setTailors((e.employees || []).filter((x) => x.role === 'Tailor' || x.role === 'Production Staff'));
      if (!isEdit && o.orders?.[0]) {
        setForm((f) => ({ ...f, orderId: o.orders[0].id, garmentName: o.orders[0].garment_type, expectedDate: o.orders[0].due_date }));
      }
    });
    if (isEdit) {
      api.get(`/api/production/${productionId}`).then(({ task: t }) => {
        setForm({
          orderId: t.order_id,
          garmentName: t.garment_name || '',
          quantity: t.quantity || 1,
          priority: t.priority || 'Normal',
          department: t.department || 'Tailoring Floor',
          tailorId: t.tailor_id || '',
          startDate: t.start_date || '',
          expectedDate: t.expected_date || '',
          estimatedHours: t.estimated_hours || 12,
          notes: t.notes || '',
        });
      });
    }
  }, [productionId, isEdit]);

  async function submit(e) {
    e.preventDefault();
    if (isEdit) {
      await api.put(`/api/production/${productionId}`, form);
      navigate(`/production/orders/${productionId}`);
    } else {
      const res = await api.post('/api/production', form);
      navigate(`/production/orders/${res.task.id}`);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Production Job' : 'Create Production Order'} subtitle="Generate a tracked garment job from a confirmed customer order" />
      <ProductionNav />
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Customer Order *</label>
            <select value={form.orderId} disabled={isEdit} onChange={(e) => {
              const o = orders.find((x) => x.id === e.target.value);
              setForm({ ...form, orderId: e.target.value, garmentName: o?.garment_type || '', expectedDate: o?.due_date || form.expectedDate });
            }}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name} ({o.garment_type})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Garment Type</label><input value={form.garmentName} onChange={(e) => setForm({ ...form, garmentName: e.target.value })} /></div>
          <div className="hot-field"><label>Quantity</label><input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>
          <div className="hot-field"><label>Priority</label><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>Normal</option><option>High</option><option>Urgent</option></select></div>
          <div className="hot-field"><label>Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
          <div className="hot-field"><label>Assign Tailor</label><select value={form.tailorId} onChange={(e) => setForm({ ...form, tailorId: e.target.value })}><option value="">-- Assign Later --</option>{tailors.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select></div>
          <div className="hot-field"><label>Start Date</label><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          <div className="hot-field"><label>Expected Completion</label><input type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} /></div>
          <div className="hot-field"><label>Estimated Hours</label><input type="number" value={form.estimatedHours} onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })} /></div>
          <div className="hot-field full"><label>Production Instructions</label><textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <button type="submit" className="btn-gold">{isEdit ? 'Save Changes' : 'Create Production Job'}</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/production/orders')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

const PROD_TABS = ['Overview', 'Customer Information', 'Order & Garment', 'Measurements', 'Design & Customization', 'Materials', 'Tailor Assignment', 'Production Stages', 'Quality Inspection', 'Production Notes', 'Attachments', 'Activity History'];

export function ProductionOrderDetailScreen({ productionId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');
  useEffect(() => {
    api.get(`/api/production/${productionId}`).then(setData).catch(() => {});
  }, [productionId]);
  if (!data) return <div className="hot-card">Loading production details...</div>;
  const { task: t, assignments, rework, measurements } = data;

  return (
    <div>
      <PageHeader
        title={`${t.production_code} — ${t.garment_name}`}
        subtitle={`Order ${t.order_no} · Customer: ${t.customer_name} · Due: ${t.expected_date}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={t.status} />
            <StatusBadge status={`QC: ${t.qc_status}`} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/orders/${t.id}/edit`)}><Edit size={14} /> Edit</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => window.print()}><Printer size={14} /> Job Sheet</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/production/tracking/${t.id}`)}><Workflow size={14} /> Open 7-Stage Tracking</button>
          </div>
        }
      />
      <ProductionNav />
      <div className="hot-subnav">
        {PROD_TABS.map((x) => <button key={x} type="button" className={`hot-subnav-btn ${tab === x ? 'active' : ''}`} onClick={() => setTab(x)}>{x}</button>)}
      </div>

      {tab === 'Overview' && (
        <div className="hot-grid-3">
          <div className="hot-card"><p><strong>Stage:</strong> <StatusBadge status={t.current_stage} /></p><p><strong>Progress:</strong> {t.progress_pct}%</p><p><strong>Rework Count:</strong> {t.rework_count || 0}</p></div>
          <div className="hot-card"><p><strong>Assigned Tailor:</strong> {t.tailor_name || 'Unassigned'}</p><p><strong>Department:</strong> {t.department}</p><p><strong>Est. Hours:</strong> {t.estimated_hours} hrs</p></div>
          <div className="hot-card"><p><strong>Start:</strong> {t.start_date}</p><p><strong>Expected:</strong> {t.expected_date}</p><p><strong>Priority:</strong> <StatusBadge status={t.priority} /></p></div>
        </div>
      )}
      {tab === 'Customer Information' && <div className="hot-card"><p><strong>Name:</strong> {t.customer_name}</p><p><strong>Phone:</strong> {t.customer_phone}</p><p><strong>Address:</strong> {t.customer_address || '—'}</p></div>}
      {tab === 'Order & Garment' && <div className="hot-card"><p><strong>Order No.:</strong> {t.order_no}</p><p><strong>Garment:</strong> {t.garment_name} (Qty {t.quantity})</p><p><strong>Fabric / Colour:</strong> {t.fabric || '—'} / {t.color || '—'}</p></div>}
      {tab === 'Measurements' && (
        <div className="hot-card">
          {measurements.length === 0 ? <p>No measurements linked.</p> : measurements.map((m) => (
            <div key={m.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{m.profile_name}</strong> ({m.garment_type}) · <button type="button" className="om-link" onClick={() => navigate(`/measurements/${m.id}/print`)}>Print Sheet</button>
            </div>
          ))}
        </div>
      )}
      {tab === 'Design & Customization' && <div className="hot-card"><p>{t.order_notes || t.notes || 'Standard catalogue specifications.'}</p></div>}
      {tab === 'Materials' && <div className="hot-card"><p>Issue and track consumed fabrics against <strong>{t.order_no}</strong>.</p><button type="button" className="btn-gold btn-sm" onClick={() => navigate('/materials/stock-out')}>Issue Materials from Stock</button></div>}
      {tab === 'Tailor Assignment' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Assignment History</h3>
          {assignments.map((a) => (
            <div key={a.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <strong>{a.tailor_name}</strong> ({a.department}) {a.is_current ? <span className="badge badge-green">Current</span> : <span className="badge badge-gray">Previous</span>}
              <div style={{ fontSize: '0.74rem', color: '#6B6A65' }}>Assigned by {a.assigned_by} at {a.assigned_at}</div>
            </div>
          ))}
        </div>
      )}
      {tab === 'Production Stages' && (
        <div className="hot-card">
          {t.stages.map((s) => (
            <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <span><strong>{s.stage_order}. {s.stage_name}</strong> · {s.assigned_employee || 'Unassigned'}</span>
              <StatusBadge status={s.status} />
            </div>
          ))}
        </div>
      )}
      {tab === 'Quality Inspection' && (
        <div className="hot-card">
          <p><strong>QC Status:</strong> <StatusBadge status={t.qc_status} /></p>
          {rework.length > 0 && rework.map((r) => (
            <div key={r.id} style={{ padding: '0.5rem', background: '#FEF2F2', borderRadius: 8, marginTop: 8, fontSize: '0.82rem' }}>
              <strong>Rework Triggered:</strong> Returned to {r.return_to_stage} — {r.reason} ({r.created_at})
            </div>
          ))}
        </div>
      )}
      {(tab === 'Production Notes' || tab === 'Attachments' || tab === 'Activity History') && (
        <div className="hot-card"><p>{t.notes || 'No additional records.'}</p></div>
      )}
    </div>
  );
}
