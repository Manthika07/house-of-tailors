import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Edit,
  Eye,
  Filter,
  Home,
  Hourglass,
  MapPin,
  MoreVertical,
  Package,
  PlusCircle,
  Printer,
  RotateCcw,
  Search,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import DeliveryNav from './DeliveryNav';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function delStatusCls(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('delivered') || s.includes('collected') || s.includes('completed')) return 'active';
  if (s.includes('out for') || s.includes('ready') || s.includes('scheduled')) return 'pending';
  if (s.includes('failed') || s.includes('return') || s.includes('cancel')) return 'cancelled';
  return 'suspended';
}

function payBadgeStyle(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'paid') return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s === 'waived' || s === 'free') return { bg: '#F1F0EC', color: '#57534E' };
  if (s === 'unpaid' || s === 'cod' || s === 'pending') return { bg: '#FEF6E5', color: '#A16207' };
  return { bg: '#E8F0FE', color: '#1D4ED8' };
}

function DeliveryPerformanceDonut({ rows = [] }) {
  const groups = [
    { label: 'Delivered', color: '#1F7A2B', count: rows.filter((r) => /delivered|collected/i.test(r.status)).length },
    { label: 'Out for Delivery', color: '#1D4ED8', count: rows.filter((r) => /out for/i.test(r.status)).length },
    { label: 'Scheduled / Ready', color: '#C49A3A', count: rows.filter((r) => /scheduled|ready/i.test(r.status)).length },
    { label: 'Pending', color: '#9AA3AE', count: rows.filter((r) => /pending/i.test(r.status)).length },
    { label: 'Returned / Failed', color: '#B42318', count: rows.filter((r) => /return|fail|cancel/i.test(r.status)).length },
  ];
  const total = rows.length || 1;
  const delPct = rows.length ? ((groups[0].count / rows.length) * 100).toFixed(1) : '0.0';
  const R = 48;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="134" height="134" viewBox="0 0 134 134">
        <circle cx="67" cy="67" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {groups.filter((g) => g.count > 0).map((b) => {
          const frac = b.count / total;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="67"
              cy="67"
              r={R}
              fill="none"
              stroke={b.color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 67 67)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="67" y="64" textAnchor="middle" fontSize="15.5" fontWeight="800" fill="#171717">{delPct}%</text>
        <text x="67" y="79" textAnchor="middle" fontSize="9" fill="#7D786E">Delivered</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.76rem', minWidth: 165 }}>
        {groups.map((b) => {
          const pct = rows.length ? ((b.count / rows.length) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color }} />
                <strong>{b.label}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{b.count} ({pct}%)</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DeliveryTrendChart({ rows = [] }) {
  const byDate = {};
  for (const r of rows) {
    const d = String(r.scheduled_date || '').slice(0, 10);
    if (!d) continue;
    byDate[d] = (byDate[d] || 0) + 1;
  }
  const series = Object.entries(byDate).sort((a, b) => a[0].localeCompare(b[0])).map(([d, count]) => ({ label: d.slice(5), count }));
  if (series.length === 0) return <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No scheduled dates yet.</div>;

  const W = 420;
  const H = 155;
  const PAD_L = 32;
  const PAD_R = 16;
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
        <linearGradient id="delGoldArea" x1="0" y1="0" x2="0" y2="1">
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
      {series.length > 1 && <polygon points={areaPts} fill="url(#delGoldArea)" />}
      {series.length > 1 && <polyline points={pts} fill="none" stroke="#C49A3A" strokeWidth="2.4" strokeLinejoin="round" />}
      {series.map((s, i) => (
        <g key={s.label}>
          <circle cx={xAt(i)} cy={yScale(s.count)} r="3.8" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="2.2" />
          <text x={xAt(i)} y={H - 8} fontSize="9" fill="#6B6A65" textAnchor="middle">{s.label}</text>
        </g>
      ))}
    </svg>
  );
}

export function AllDeliveriesScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    const q = typeFilter ? `?type=${encodeURIComponent(typeFilter)}` : '';
    api.get(`/api/deliveries${q}`).then((d) => setRows(d.deliveries || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [typeFilter]);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const branches = useMemo(() => [...new Set(rows.map((r) => r.branch).filter(Boolean))], [rows]);
  const statuses = useMemo(() => [...new Set(rows.map((r) => r.status).filter(Boolean))], [rows]);

  const filtered = useMemo(() => rows.filter((r) => {
    if (search.trim() && !`${r.delivery_no} ${r.order_no} ${r.customer_name} ${r.garment_type} ${r.address || ''} ${r.delivery_person || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (branchFilter && r.branch !== branchFilter) return false;
    return true;
  }), [rows, search, statusFilter, branchFilter]);

  const total = filtered.length;
  const deliveredCnt = filtered.filter((r) => /delivered|collected/i.test(r.status)).length;
  const outCnt = filtered.filter((r) => /out for/i.test(r.status)).length;
  const schedCnt = filtered.filter((r) => /scheduled|ready/i.test(r.status)).length;
  const pendCnt = filtered.filter((r) => /pending/i.test(r.status)).length;
  const failCnt = filtered.filter((r) => /return|fail|cancel/i.test(r.status)).length;
  const codAmt = filtered.filter((r) => /unpaid|cod|pending/i.test(r.payment_status)).reduce((s, r) => s + Number(r.total_charge || 0), 0);
  const revAmt = filtered.reduce((s, r) => s + Number(r.total_charge || 0), 0);
  const pct = (n) => (total > 0 ? `${((n / total) * 100).toFixed(1)}%` : '0.0%');

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function resetFilters() {
    setSearch(''); setTypeFilter(''); setStatusFilter(''); setBranchFilter(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Deliveries', value: total, sub: 'All records', icon: Truck, cls: 'gold', tint: 'tint-cream' },
    { label: 'Delivered', value: deliveredCnt, sub: `(${pct(deliveredCnt)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Out for Delivery', value: outCnt, sub: `(${pct(outCnt)})`, icon: Package, cls: 'amber', tint: 'tint-warm' },
    { label: 'Scheduled / Ready', value: schedCnt, sub: `(${pct(schedCnt)})`, icon: Calendar, cls: 'gold', tint: 'tint-yellow' },
    { label: 'Pending', value: pendCnt, sub: `(${pct(pendCnt)})`, icon: Hourglass, cls: 'bronze', tint: 'tint-sand' },
    { label: 'Returned / Failed', value: failCnt, sub: `(${pct(failCnt)})`, icon: XCircle, cls: 'red', tint: 'tint-red' },
    { label: 'COD / Unpaid', value: formatLKR(codAmt), sub: 'Pending fees', icon: Wallet, cls: 'amber', tint: 'tint-cream', small: true },
    { label: 'Delivery Revenue', value: formatLKR(revAmt), sub: 'Total charges', icon: Coins, cls: 'gold', tint: 'tint-warm', small: true },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/deliveries/dashboard')}>Deliveries</span>
        <span>›</span>
        <strong>All Deliveries</strong>
      </div>

      {/* Horizontal Nav */}
      <DeliveryNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Deliveries</h1>
          <div className="mbd-subtitle">Manage branch pickups and doorstep deliveries with independent payment status</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/deliveries/schedule')}><Calendar size={14} /> Schedule Delivery</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/deliveries/tracking')}><MapPin size={14} /> Live Tracking</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('deliveries.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/deliveries/create')}><PlusCircle size={14} /> Create Delivery</button>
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

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search delivery ID, order ID, customer, garment..." />
          </div>
          <select className="mbm-filter-select" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="">Method: All Methods</option>
            <option value="Customer Pickup">Customer Pickup</option>
            <option value="Doorstep Delivery">Doorstep Delivery</option>
          </select>
          <select className="mbm-filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Status: All Statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="mbm-filter-select" value={branchFilter} onChange={(e) => { setBranchFilter(e.target.value); setPage(1); }}>
            <option value="">Branch: All Branches</option>
            {branches.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Luxury Data Table */}
      <div className="mbm-table-card" style={{ marginBottom: '1rem' }}>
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
                <th>Delivery ID</th>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Garment</th>
                <th>Method</th>
                <th>Destination</th>
                <th>Scheduled</th>
                <th>Staff</th>
                <th style={{ textAlign: 'right' }}>Fee</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Tracking</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={14} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No deliveries matching your current filters.</td></tr>
              ) : pageRows.map((r) => {
                const isPickup = r.delivery_type === 'Customer Pickup';
                const pStyle = payBadgeStyle(r.payment_status);
                const isLive = /out for/i.test(r.status);
                const isDone = /delivered|collected/i.test(r.status);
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
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/deliveries/${r.id}`)}>
                        {r.delivery_no}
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
                    <td>{r.garment_type || '—'}</td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: isPickup ? '#E8F0FE' : '#FAF2DC', color: isPickup ? '#1D4ED8' : '#9B7520', whiteSpace: 'nowrap' }}>
                        {isPickup ? <Package size={12} /> : <Home size={12} />}
                        {r.delivery_type}
                      </span>
                    </td>
                    <td style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.address || r.branch || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} color="#7D786E" /> {r.scheduled_date || '—'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem' }}>{r.delivery_person || 'Unassigned'}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(r.total_charge || 0)}</td>
                    <td>
                      <span style={{ padding: '0.18rem 0.52rem', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700, background: pStyle.bg, color: pStyle.color, whiteSpace: 'nowrap' }}>
                        {r.payment_status || 'Unpaid'}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${delStatusCls(r.status)}`}>
                        <span className="mbm-status-dot" />
                        <span>{r.status}</span>
                      </span>
                    </td>
                    <td>
                      {isLive ? (
                        <button type="button" onClick={() => navigate(`/deliveries/tracking/${r.id}`)} style={{ border: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3, padding: '0.18rem 0.5rem', borderRadius: 999, background: '#EAF7EC', color: '#1B7A2C', fontSize: '0.7rem', fontWeight: 800 }}>
                          <MapPin size={11} /> Live
                        </button>
                      ) : isDone ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '0.18rem 0.5rem', borderRadius: 999, background: '#EAF7EC', color: '#1B7A2C', fontSize: '0.7rem', fontWeight: 700 }}>
                          <MapPin size={11} /> Completed
                        </span>
                      ) : <span style={{ color: '#A09C92' }}>—</span>}
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Delivery" onClick={() => navigate(`/deliveries/${r.id}`)}><Eye size={14} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit Delivery" onClick={() => navigate(`/deliveries/${r.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === r.id ? null : r.id))}><MoreVertical size={14} /></button>
                        {openMenuId === r.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/deliveries/${r.id}`)}><Eye size={13} /> View Details</button>
                            <button type="button" onClick={() => navigate(`/deliveries/${r.id}/edit`)}><Edit size={13} /> Edit Delivery</button>
                            <button type="button" onClick={() => navigate(`/deliveries/tracking/${r.id}`)}><MapPin size={13} /> Open Tracking</button>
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

      {/* Bottom 3-Column Analytics Row (matching mockup placement!) */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Delivery Performance</h3></div>
          <DeliveryPerformanceDonut rows={filtered} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Delivery Trend</h3></div>
          <DeliveryTrendChart rows={filtered} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Recent Delivery Activities</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/deliveries/history')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
            {rows.slice(0, 4).map((r) => (
              <div key={r.id} onClick={() => navigate(`/deliveries/${r.id}`)} style={{ display: 'flex', alignItems: 'center', gap: '0.58rem', padding: '0.5rem 0.62rem', borderRadius: 10, border: '1px solid #F0ECE1', background: '#FDFBF6', cursor: 'pointer' }}>
                <div className="mbd-kpi-icon gold" style={{ width: 32, height: 32, borderRadius: 8 }}>
                  {r.delivery_type === 'Customer Pickup' ? <Package size={15} /> : <Truck size={15} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.delivery_no} — {r.status}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: '#7D786E' }}>{r.garment_type} • {r.customer_name} • {r.scheduled_date}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DeliveryFormScreen({ deliveryId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(deliveryId);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({
    orderId: '',
    deliveryType: 'Doorstep Delivery',
    address: '',
    city: 'Colombo 07',
    branch: 'Colombo 07 - Flagship',
    scheduledDate: '2027-01-05',
    scheduledTime: '10:00 - 12:00',
    priority: 'Normal',
    deliveryPerson: 'Kasun Silva',
    baseCharge: 800,
    distanceCharge: 200,
    additionalCharge: 0,
    discount: 0,
    tax: 0,
    instructions: '',
  });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (!isEdit && d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id }));
    });
    if (isEdit) {
      api.get(`/api/deliveries/${deliveryId}`).then(({ delivery: d }) => {
        setForm({
          orderId: d.order_id,
          deliveryType: d.delivery_type,
          address: d.address || '',
          city: d.city || 'Colombo',
          branch: d.branch || 'Colombo 07 - Flagship',
          scheduledDate: d.scheduled_date || '',
          scheduledTime: d.scheduled_time || '10:00 - 12:00',
          priority: d.priority || 'Normal',
          deliveryPerson: d.delivery_person || '',
          baseCharge: d.base_charge || 0,
          distanceCharge: d.distance_charge || 0,
          additionalCharge: d.additional_charge || 0,
          discount: d.discount || 0,
          tax: d.tax || 0,
          instructions: d.instructions || '',
        });
      });
    }
  }, [deliveryId, isEdit]);

  const isPickup = form.deliveryType === 'Customer Pickup';
  const totalFee = isPickup ? 0 : Math.max(0, Number(form.baseCharge) + Number(form.distanceCharge) + Number(form.additionalCharge) - Number(form.discount) + Number(form.tax));

  async function submit(e) {
    e.preventDefault();
    if (isEdit) {
      await api.put(`/api/deliveries/${deliveryId}`, form);
      navigate(`/deliveries/${deliveryId}`);
    } else {
      const res = await api.post('/api/deliveries', form);
      navigate(`/deliveries/${res.delivery.id}`);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Delivery' : 'Create Delivery / Pickup'} subtitle="Schedule branch pickup or doorstep delivery for completed garments" />
      <DeliveryNav />
      <form className="hot-card" onSubmit={submit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Order *</label>
            <select value={form.orderId} disabled={isEdit} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name} ({o.garment_type})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Fulfilment Method</label>
            <select value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value })}>
              <option value="Doorstep Delivery">Doorstep Delivery</option>
              <option value="Customer Pickup">Customer Pickup (Branch)</option>
            </select>
          </div>
          <div className="hot-field"><label>{isPickup ? 'Branch' : 'Delivery Address'}</label><input value={isPickup ? form.branch : form.address} onChange={(e) => setForm(isPickup ? { ...form, branch: e.target.value } : { ...form, address: e.target.value })} /></div>
          <div className="hot-field"><label>City</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div className="hot-field"><label>Scheduled Date *</label><input type="date" required value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} /></div>
          <div className="hot-field"><label>Preferred Time Slot</label><input value={form.scheduledTime} onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })} /></div>
          <div className="hot-field"><label>Priority</label><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>Normal</option><option>High</option><option>Urgent</option></select></div>
          <div className="hot-field"><label>Assigned Staff</label><input value={form.deliveryPerson} onChange={(e) => setForm({ ...form, deliveryPerson: e.target.value })} /></div>
          {!isPickup && (
            <>
              <div className="hot-field"><label>Base Charge (LKR)</label><input type="number" value={form.baseCharge} onChange={(e) => setForm({ ...form, baseCharge: e.target.value })} /></div>
              <div className="hot-field"><label>Distance Charge (LKR)</label><input type="number" value={form.distanceCharge} onChange={(e) => setForm({ ...form, distanceCharge: e.target.value })} /></div>
            </>
          )}
          <div className="hot-field full"><label>Delivery / Collection Instructions</label><textarea rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTop: '1px solid #E8E5DE' }}>
          <div>Total Delivery Fee: <strong>{formatLKR(totalFee)}</strong></div>
          <button type="submit" className="btn-gold"><Truck size={15} /> {isEdit ? 'Save Changes' : 'Create Delivery'}</button>
        </div>
      </form>
    </div>
  );
}

export function DeliveryDetailScreen({ deliveryId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');
  useEffect(() => {
    api.get(`/api/deliveries/${deliveryId}`).then(setData).catch(() => {});
  }, [deliveryId]);
  if (!data) return <div className="hot-card">Loading delivery details...</div>;
  const { delivery: d, events, attempts, proofs, assignments } = data;
  const tabs = ['Overview', 'Tracking Timeline', 'Attempts', 'Proof of Delivery', 'Assignment History'];

  return (
    <div>
      <PageHeader
        title={`${d.delivery_no} — ${d.delivery_type}`}
        subtitle={`Order ${d.order_no} · Customer: ${d.customer_name}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={d.status} />
            <StatusBadge status={d.payment_status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/deliveries/${d.id}/edit`)}>Edit</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/deliveries/tracking/${d.id}`)}>Track</button>
          </div>
        }
      />
      <DeliveryNav />
      <div className="hot-subnav">
        {tabs.map((t) => <button key={t} type="button" className={`hot-subnav-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'Overview' && (
        <div className="hot-grid-3">
          <div className="hot-card"><p><strong>Customer:</strong> {d.customer_name}</p><p><strong>Phone:</strong> {d.customer_phone}</p><p><strong>Order:</strong> {d.order_no} ({d.garment_type})</p></div>
          <div className="hot-card"><p><strong>Destination:</strong> {d.address || d.branch}</p><p><strong>Date:</strong> {d.scheduled_date} ({d.scheduled_time})</p><p><strong>Staff:</strong> {d.delivery_person || 'Unassigned'}</p></div>
          <div className="hot-card"><p><strong>Delivery Fee:</strong> {formatLKR(d.total_charge)}</p><p><strong>Order Balance:</strong> {formatLKR(d.order_balance)}</p><p><strong>Received By:</strong> {d.received_by || 'Pending'}</p></div>
        </div>
      )}
      {tab === 'Tracking Timeline' && (
        <div className="hot-card">
          {events.map((e) => (
            <div key={e.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <StatusBadge status={e.status} /> <strong style={{ marginLeft: 8 }}>{e.location_note}</strong> · {e.notes}
              <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{e.recorded_by} · {e.created_at}</div>
            </div>
          ))}
        </div>
      )}
      {tab === 'Attempts' && (
        <div className="hot-card">
          {attempts.length === 0 ? <p>No delivery attempts recorded.</p> : attempts.map((a) => (
            <div key={a.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <StatusBadge status={a.outcome} /> {a.failure_reason || a.notes} · <span style={{ color: '#6B6A65', fontSize: '0.78rem' }}>{a.created_at}</span>
            </div>
          ))}
        </div>
      )}
      {tab === 'Proof of Delivery' && (
        <div className="hot-card">
          {proofs.length === 0 ? <p>No proof of delivery recorded yet.</p> : proofs.map((p) => (
            <div key={p.id}><p><strong>Received By:</strong> {p.received_by}</p><p><strong>Method:</strong> {p.verification_method}</p><p><strong>Notes:</strong> {p.notes || '—'}</p><p><strong>Recorded At:</strong> {p.created_at}</p></div>
          ))}
        </div>
      )}
      {tab === 'Assignment History' && (
        <div className="hot-card">
          {assignments.length === 0 ? <p>No assignment history.</p> : assignments.map((a) => (
            <div key={a.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6' }}><strong>{a.staff_name}</strong> ({a.vehicle}) · {a.assigned_at}</div>
          ))}
        </div>
      )}
    </div>
  );
}
