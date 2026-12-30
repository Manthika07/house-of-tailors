import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit,
  Eye,
  FileText,
  Filter,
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
  ShoppingBag,
  Trophy,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import OrderNav, { ORDER_STATUS_FILTERS } from './OrderNav';
import './orders.css';

const EMPTY_FILTERS = {
  search: '',
  status: '',
  priority: '',
  category: '',
  garmentType: '',
  tailorId: '',
  orderDateFrom: '',
  orderDateTo: '',
  dueDateFrom: '',
  dueDateTo: '',
  paymentStatus: '',
  branch: '',
};

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function orderProgressPct(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'delivered' || s === 'completed') return 100;
  if (s === 'ready for delivery') return 90;
  if (s === 'quality checking') return 75;
  if (s === 'in production') return 50;
  if (s === 'confirmed') return 35;
  if (s === 'pending') return 15;
  return 0;
}

function orderStatusBadge(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'delivered' || s === 'completed') return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s === 'ready for delivery') return { bg: '#E6F5FB', color: '#0369A1' };
  if (s === 'quality checking') return { bg: '#F1ECFB', color: '#6D28D9' };
  if (s === 'in production') return { bg: '#E8F0FE', color: '#1D4ED8' };
  if (s === 'confirmed') return { bg: '#FAF2DC', color: '#9B7520' };
  if (s === 'pending') return { bg: '#FEF6E5', color: '#A16207' };
  if (s === 'cancelled') return { bg: '#FDECEC', color: '#B42318' };
  return { bg: '#F1F0EC', color: '#57534E' };
}

function prioBadge(prio = '') {
  const p = String(prio).toLowerCase();
  if (p === 'urgent') return { bg: '#FDECEC', color: '#B42318' };
  if (p === 'high') return { bg: '#FEF6E5', color: '#A16207' };
  if (p === 'low') return { bg: '#F1F0EC', color: '#57534E' };
  return { bg: '#E8F0FE', color: '#1D4ED8' };
}

const STATUS_COLORS = {
  Draft: '#9AA3AE',
  Pending: '#D97706',
  Confirmed: '#C49A3A',
  'In Production': '#1D4ED8',
  'Quality Checking': '#6D28D9',
  'Ready for Delivery': '#0369A1',
  Delivered: '#1F7A2B',
  Completed: '#15803D',
  Cancelled: '#B42318',
};

function OrdersStatusDonut({ orders = [] }) {
  const counts = ORDER_STATUS_FILTERS.map((st) => ({
    label: st,
    count: orders.filter((o) => o.status === st).length,
    color: STATUS_COLORS[st] || '#9AA3AE',
  }));
  const total = orders.length || 1;
  const R = 44;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="126" height="126" viewBox="0 0 126 126">
        <circle cx="63" cy="63" r={R} fill="none" stroke="#F1EFE8" strokeWidth="17" />
        {counts.filter((x) => x.count > 0).map((b) => {
          const frac = b.count / total;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="63"
              cy="63"
              r={R}
              fill="none"
              stroke={b.color}
              strokeWidth="17"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 63 63)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="63" y="60" textAnchor="middle" fontSize="18" fontWeight="800" fill="#171717">{orders.length}</text>
        <text x="63" y="74" textAnchor="middle" fontSize="9" fill="#7D786E">Orders</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', fontSize: '0.7rem', minWidth: 148 }}>
        {counts.map((b) => {
          const pct = orders.length ? ((b.count / orders.length) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: b.color }} />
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

function OrdersTrendChart({ orders = [] }) {
  const byDate = {};
  for (const o of orders) {
    const d = String(o.order_date || '').slice(0, 10);
    if (!d) continue;
    byDate[d] = (byDate[d] || 0) + 1;
  }
  const series = Object.entries(byDate).sort((a, b) => a[0].localeCompare(b[0])).map(([d, count]) => ({ label: d.slice(5), count }));
  if (series.length === 0) return <div style={{ padding: '1.5rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.8rem' }}>No dated orders yet.</div>;

  const W = 320;
  const H = 140;
  const PAD_L = 26;
  const PAD_R = 14;
  const PAD_T = 14;
  const PAD_B = 24;
  const maxVal = Math.max(2, ...series.map((s) => s.count));
  const xAt = (i) => (series.length > 1 ? PAD_L + (i * (W - PAD_L - PAD_R)) / (series.length - 1) : (W + PAD_L - PAD_R) / 2);
  const yScale = (v) => PAD_T + (1 - v / maxVal) * (H - PAD_T - PAD_B);
  const pts = series.map((s, i) => `${xAt(i)},${yScale(s.count)}`).join(' ');
  const areaPts = `${xAt(0)},${H - PAD_B} ${pts} ${xAt(series.length - 1)},${H - PAD_B}`;
  const ticks = [0, Math.ceil(maxVal / 2), maxVal];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="ordGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C49A3A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C49A3A" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((tk) => (
        <g key={tk}>
          <line x1={PAD_L} x2={W - PAD_R} y1={yScale(tk)} y2={yScale(tk)} stroke="#EEEAE0" strokeDasharray="3 3" />
          <text x={PAD_L - 6} y={yScale(tk) + 3} fontSize="8.5" fill="#8A857B" textAnchor="end">{tk}</text>
        </g>
      ))}
      {series.length > 1 && <polygon points={areaPts} fill="url(#ordGoldArea)" />}
      {series.length > 1 && <polyline points={pts} fill="none" stroke="#C49A3A" strokeWidth="2.4" strokeLinejoin="round" />}
      {series.map((s, i) => (
        <g key={s.label}>
          <circle cx={xAt(i)} cy={yScale(s.count)} r="3.4" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="2" />
          <text x={xAt(i)} y={H - 7} fontSize="8.5" fill="#6B6A65" textAnchor="middle">{s.label}</text>
        </g>
      ))}
    </svg>
  );
}

export default function AllOrdersScreen({ initialStatus = '' }) {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [prodTasks, setProdTasks] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, status: initialStatus });
  const [applied, setApplied] = useState({ ...EMPTY_FILTERS, status: initialStatus });
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Confirmed');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortAsc, setSortAsc] = useState(false);
  const [statusModal, setStatusModal] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const loadOrders = (f = applied) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params.set(k, v); });
    api.get(`/api/orders?${params.toString()}`).then((d) => setOrders(d.orders || [])).catch(() => {});
  };

  useEffect(() => {
    api.get('/api/employees').then((d) => setTailors((d.employees || []).filter((e) => e.role === 'Tailor' || e.role === 'Production Staff'))).catch(() => {});
    api.get('/api/production').then((d) => setProdTasks(d.tasks || [])).catch(() => {});
    loadOrders(applied);
  }, []);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const summary = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => o.status === 'Pending').length,
    inProduction: orders.filter((o) => o.status === 'In Production').length,
    qc: orders.filter((o) => o.status === 'Quality Checking').length,
    ready: orders.filter((o) => o.status === 'Ready for Delivery').length,
    delivered: orders.filter((o) => o.status === 'Delivered').length,
    completed: orders.filter((o) => o.status === 'Completed').length,
    overdue: orders.filter((o) => o.due_date < today && !['Delivered', 'Completed', 'Cancelled'].includes(o.status)).length,
  }), [orders, today]);
  const pct = (n) => (summary.total ? `${((n / summary.total) * 100).toFixed(1)}%` : '0.0%');

  const workflowCounts = useMemo(() => [
    { key: 'order', label: 'Order', icon: FileText, count: orders.length },
    { key: 'cut', label: 'Cutting', icon: Scissors, count: prodTasks.filter((t) => /cut/i.test(t.current_stage)).length },
    { key: 'stitch', label: 'Stitching', icon: Shirt, count: prodTasks.filter((t) => /stitch|sew/i.test(t.current_stage)).length },
    { key: 'qc', label: 'QC', icon: ShieldCheck, count: summary.qc + prodTasks.filter((t) => /quality|qc/i.test(t.current_stage)).length },
    { key: 'fin', label: 'Finishing', icon: Package, count: prodTasks.filter((t) => /finish|handover|final/i.test(t.current_stage)).length },
    { key: 'del', label: 'Delivery', icon: Truck, count: summary.ready + summary.delivered },
  ], [orders, prodTasks, summary]);

  const sorted = useMemo(() => {
    const list = [...orders];
    list.sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return list;
  }, [orders, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function showToast(msg) {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2800);
  }

  function applyFilters() {
    setApplied(filters); setPage(1); loadOrders(filters);
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS); setApplied(EMPTY_FILTERS); setPage(1); loadOrders(EMPTY_FILTERS);
  }

  function selectStatusPill(st) {
    const next = { ...filters, status: st };
    setFilters(next); setApplied(next); setPage(1); loadOrders(next);
  }

  function toggleSort(col) {
    if (sortBy === col) setSortAsc(!sortAsc);
    else { setSortBy(col); setSortAsc(true); }
  }

  async function runBulkStatus() {
    if (selectedIds.length === 0) return;
    await api.patch('/api/orders/bulk-status', { orderIds: selectedIds, status: bulkStatus });
    const count = selectedIds.length;
    setSelectedIds([]);
    showToast(`Updated ${count} orders to ${bulkStatus}.`);
    loadOrders();
  }

  async function saveQuickStatus() {
    if (!statusModal) return;
    try {
      await api.patch(`/api/orders/${statusModal.id}/status`, { status: newStatus, note: statusNote });
      setStatusModal(null); setStatusNote('');
      showToast(`Order ${statusModal.order_no} updated to ${newStatus}.`);
      loadOrders();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function archiveOrder(order) {
    setOpenMenuId(null);
    await api.patch(`/api/orders/${order.id}/archive`, { reason: 'Archived from All Orders' });
    showToast(`Order ${order.order_no} moved to Archived Orders.`);
    loadOrders();
  }

  const kpiCards = [
    { label: 'Total Orders', value: summary.total, sub: 'All active', icon: ShoppingBag, cls: 'gold', tint: 'tint-cream' },
    { label: 'Pending', value: summary.pending, sub: `(${pct(summary.pending)})`, icon: Clock, cls: 'amber', tint: 'tint-warm' },
    { label: 'In Production', value: summary.inProduction, sub: `(${pct(summary.inProduction)})`, icon: Settings, cls: 'gold', tint: 'tint-yellow' },
    { label: 'Quality Checking', value: summary.qc, sub: `(${pct(summary.qc)})`, icon: Search, cls: 'purple', tint: 'tint-cream' },
    { label: 'Ready for Delivery', value: summary.ready, sub: `(${pct(summary.ready)})`, icon: Truck, cls: 'bronze', tint: 'tint-warm' },
    { label: 'Delivered', value: summary.delivered, sub: `(${pct(summary.delivered)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Completed', value: summary.completed, sub: `(${pct(summary.completed)})`, icon: Trophy, cls: 'gold', tint: 'tint-sand' },
    { label: 'Overdue', value: summary.overdue, sub: 'Past due date', icon: AlertTriangle, cls: 'red', tint: 'tint-red', valColor: summary.overdue > 0 ? '#B42318' : '#171717' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/orders/dashboard')}>Orders</span>
        <span>›</span>
        <strong>All Orders</strong>
      </div>

      {/* Horizontal Nav */}
      <OrderNav activeStatus={applied.status} onSelectStatus={selectStatusPill} />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Orders</h1>
          <div className="mbd-subtitle">Manage tailoring orders, priorities, production assignments, and balances</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-all-orders.csv', sorted)}><Download size={14} /> Export</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/orders/create')}><PlusCircle size={15} /> New Order</button>
        </div>
      </div>

      {feedback && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{feedback}</div>}

      {/* 8 Full-Width Tinted KPI Cards */}
      <div className="mbm-kpi-row">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ color: c.valColor || '#171717' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 0.95fr) minmax(0, 1.35fr) minmax(240px, 0.9fr)', gap: '0.82rem', marginBottom: '0.92rem' }}>
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Orders by Status</h3></div>
          <OrdersStatusDonut orders={orders} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Production Workflow (Order Count)</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/production/tracking')}>Tracking →</button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.28rem', overflowX: 'auto', flex: 1, padding: '0.35rem 0' }}>
            {workflowCounts.map((st, idx) => {
              const Icon = st.icon;
              return (
                <div key={st.key} style={{ display: 'flex', alignItems: 'center', gap: '0.28rem', flex: 1, minWidth: 66 }}>
                  <div
                    onClick={() => navigate('/production/orders')}
                    style={{
                      flex: 1,
                      borderRadius: 11,
                      border: st.count > 0 ? '1.5px solid #DFC47B' : '1px solid #EAE5DA',
                      background: st.count > 0 ? '#FDF7E7' : '#FAF9F5',
                      padding: '0.62rem 0.35rem',
                      textAlign: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <Icon size={18} color="#9B7520" style={{ marginBottom: 4 }} />
                    <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#4E4A42' }}>{st.label}</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#171717', marginTop: 2 }}>{st.count}</div>
                  </div>
                  {idx < workflowCounts.length - 1 && <ArrowRight size={12} color="#C49A3A" style={{ flexShrink: 0 }} />}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Orders Trend</h3></div>
          <OrdersTrendChart orders={orders} />
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row" style={{ marginBottom: '0.5rem' }}>
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" placeholder="Search order no, customer, phone..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && applyFilters()} />
          </div>
          <select className="mbm-filter-select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select className="mbm-filter-select" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </select>
          <select className="mbm-filter-select" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
            <option value="">All Categories</option>
            <option value="For Him">For Him</option>
            <option value="For Her">For Her</option>
          </select>
          <input className="mbm-filter-select" style={{ minWidth: 165, fontWeight: 500 }} placeholder="Garment type..." value={filters.garmentType} onChange={(e) => setFilters({ ...filters, garmentType: e.target.value })} />
        </div>
        <div className="mbm-filter-row">
          <select className="mbm-filter-select" value={filters.tailorId} onChange={(e) => setFilters({ ...filters, tailorId: e.target.value })}>
            <option value="">All Tailors</option>
            {tailors.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
          </select>
          <input type="date" className="mbm-filter-select" title="Due From" value={filters.dueDateFrom} onChange={(e) => setFilters({ ...filters, dueDateFrom: e.target.value })} />
          <input type="date" className="mbm-filter-select" title="Due To" value={filters.dueDateTo} onChange={(e) => setFilters({ ...filters, dueDateTo: e.target.value })} />
          <select className="mbm-filter-select" value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}>
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
          <input className="mbm-filter-select" style={{ minWidth: 135, fontWeight: 500 }} placeholder="Branch..." value={filters.branch} onChange={(e) => setFilters({ ...filters, branch: e.target.value })} />
          <button type="button" className="btn-gold btn-sm" onClick={applyFilters}><Filter size={13} /> Apply Filters</button>
          <button type="button" className="mbm-more-btn" onClick={clearFilters}><RotateCcw size={13} /> Clear Filters</button>
        </div>
      </div>

      {/* Bulk Action Strip (when checked) */}
      {selectedIds.length > 0 && (
        <div className="hot-card no-print" style={{ marginBottom: '0.8rem', display: 'flex', gap: 10, alignItems: 'center', background: '#FBF4E0', borderColor: '#E5D095' }}>
          <strong>{selectedIds.length} selected</strong>
          <select className="mbm-filter-select" value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
            {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={runBulkStatus}>Update Status</button>
          <button type="button" className="mbm-clear-btn" onClick={() => setSelectedIds([])}>Clear</button>
        </div>
      )}

      {/* Luxury Orders Table */}
      <div className="mbm-table-card">
        <div className="mbm-table-wrap">
          <table className="mbm-table">
            <thead>
              <tr>
                <th style={{ width: 32 }} className="no-print">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={(e) => setSelectedIds(e.target.checked ? pageRows.map((x) => x.id) : [])}
                    style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                  />
                </th>
                <th className="sortable" onClick={() => toggleSort('order_no')}>Order No.</th>
                <th className="sortable" onClick={() => toggleSort('customer_name')}>Customer</th>
                <th>Garment</th>
                <th>Qty</th>
                <th className="sortable" onClick={() => toggleSort('order_date')}>Order Date</th>
                <th className="sortable" onClick={() => toggleSort('due_date')}>Due Date</th>
                <th>Assigned Tailor</th>
                <th>Priority</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Total</th>
                <th style={{ textAlign: 'right' }}>Balance</th>
                <th>Progress</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={14} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No orders matching current filters.</td></tr>
              ) : pageRows.map((o) => {
                const bal = Math.max(0, Number(o.total_amount || 0) - Number(o.advance_paid || 0));
                const isOverdue = o.due_date < today && !['Delivered', 'Completed', 'Cancelled'].includes(o.status);
                const pr = prioBadge(o.priority);
                const st = orderStatusBadge(o.status);
                const prog = orderProgressPct(o.status);
                return (
                  <tr key={o.id} className={selectedIds.includes(o.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(o.id)}
                        onChange={() => setSelectedIds((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [...p, o.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.id}`)}>
                        {o.order_no}
                      </button>
                    </td>
                    <td>
                      <div className="mbm-member-cell" style={{ minWidth: 140, cursor: 'pointer' }} onClick={() => navigate(`/customers/${o.customer_id}`)}>
                        <span className="mbm-avatar" style={{ width: 29, height: 29, fontSize: '0.68rem' }}>{getInitials(o.customer_name)}</span>
                        <strong style={{ color: '#171717', fontSize: '0.8rem' }}>{o.customer_name}</strong>
                      </div>
                    </td>
                    <td>{o.garment_type}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{o.quantity || 1}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{o.order_date}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem', color: isOverdue ? '#B42318' : '#22201C', fontWeight: isOverdue ? 800 : 500 }}>{o.due_date}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.77rem' }}>
                      {o.tailor_name || <button type="button" style={{ background: 'none', border: 0, padding: 0, color: '#9B7520', fontWeight: 800, cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.id}/edit`)}>Assign</button>}
                    </td>
                    <td>
                      <span style={{ padding: '0.18rem 0.5rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 800, background: pr.bg, color: pr.color }}>
                        {o.priority || 'Normal'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => { setStatusModal(o); setNewStatus(o.status); }}
                        style={{ border: 0, cursor: 'pointer', padding: '0.2rem 0.56rem', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700, background: st.bg, color: st.color, whiteSpace: 'nowrap' }}
                      >
                        {o.status}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(o.total_amount)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: bal > 0 ? '#B42318' : '#1B7A2C', whiteSpace: 'nowrap' }}>{formatLKR(bal)}</td>
                    <td style={{ minWidth: 96 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ flex: 1, height: 7, borderRadius: 99, background: '#EEEAE0', overflow: 'hidden' }}>
                          <div style={{ width: `${prog}%`, height: '100%', borderRadius: 99, background: prog >= 100 ? '#1F7A2B' : prog >= 75 ? '#6D28D9' : '#C49A3A' }} />
                        </div>
                        <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#4E4A42', minWidth: 28, textAlign: 'right' }}>{prog}%</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Order" onClick={() => navigate(`/orders/${o.id}`)}><Eye size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit Order" onClick={() => navigate(`/orders/${o.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Assign Tailor" onClick={() => navigate(`/orders/${o.id}/edit`)}><UserCheck size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Print Invoice" onClick={() => navigate(`/orders/${o.id}/invoice`)}><Printer size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === o.id ? null : o.id))}><MoreVertical size={13} /></button>
                        {openMenuId === o.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => { setOpenMenuId(null); setStatusModal(o); setNewStatus(o.status); }}><Settings size={13} /> Change Status</button>
                            <button type="button" onClick={() => archiveOrder(o)} style={{ color: '#B42318' }}><Archive size={13} /> Archive Order</button>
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
            Showing <strong>{sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, sorted.length)}</strong> of <strong>{sorted.length}</strong> order{sorted.length === 1 ? '' : 's'}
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

      {/* Quick Status Update Modal */}
      {statusModal && (
        <div className="hot-modal-backdrop" onClick={() => setStatusModal(null)}>
          <div className="hot-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Update Order Status — {statusModal.order_no}</h3>
              <button type="button" className="mbm-icon-btn" onClick={() => setStatusModal(null)}><X size={14} /></button>
            </div>
            <div className="hot-field" style={{ marginBottom: '0.75rem' }}>
              <label>New Status</label>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="hot-field" style={{ marginBottom: '1rem' }}>
              <label>Note (optional)</label>
              <textarea rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Status change reason..." />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-outline" onClick={() => setStatusModal(null)}>Cancel</button>
              <button type="button" className="btn-gold" onClick={saveQuickStatus}>Save Status</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
