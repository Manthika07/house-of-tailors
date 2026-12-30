import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  Download,
  Edit,
  Eye,
  Filter,
  History,
  Printer,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  ShoppingBag,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Wallet,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import CustomerNav from './CustomerNav';

const EMPTY = {
  search: '',
  gender: '',
  status: '',
  customerType: '',
  regFrom: '',
  regTo: '',
  city: '',
  orderActivity: '',
  paymentStatus: '',
};

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function typeBadgeStyle(t = '') {
  const s = String(t).toLowerCase();
  if (s.includes('vip')) return { bg: '#F1ECFB', color: '#6D28D9' };
  if (s.includes('return') || s.includes('loyalty')) return { bg: '#EAF7EC', color: '#1B7A2C' };
  if (s.includes('corp')) return { bg: '#E8F0FE', color: '#1D4ED8' };
  return { bg: '#F1F0EC', color: '#57534E' };
}

function CustomerSegmentDonut({ customers = [] }) {
  const map = {};
  for (const c of customers) {
    const k = c.customer_type || 'Regular';
    map[k] = (map[k] || 0) + 1;
  }
  const palette = ['#C49A3A', '#1F7A2B', '#6D28D9', '#1D4ED8', '#9AA3AE'];
  const entries = Object.entries(map).map(([label, count], idx) => ({ label, count, color: palette[idx % palette.length] })).sort((a, b) => b.count - a.count);
  const total = customers.length || 1;
  const R = 48;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="134" height="134" viewBox="0 0 134 134">
        <circle cx="67" cy="67" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {entries.map((b) => {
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
        <text x="67" y="64" textAnchor="middle" fontSize="18" fontWeight="800" fill="#171717">{customers.length}</text>
        <text x="67" y="79" textAnchor="middle" fontSize="9" fill="#7D786E">Customers</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.77rem', minWidth: 150 }}>
        {entries.map((b) => {
          const pct = customers.length ? ((b.count / customers.length) * 100).toFixed(1) : '0.0';
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color }} />
                <strong>{b.label}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{pct}% ({b.count})</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AllCustomersScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState(EMPTY);
  const [selected, setSelected] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortAsc, setSortAsc] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = (f = filters) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params.set(k, v); });
    api.get(`/api/customers?${params.toString()}`).then((d) => setCustomers(d.customers || [])).catch(() => {});
  };
  useEffect(() => { load(EMPTY); }, []);

  const summary = useMemo(() => ({
    total: customers.length,
    newMonth: customers.filter((c) => c.customer_type === 'New').length,
    active: customers.filter((c) => c.status === 'Active').length,
    returning: customers.filter((c) => Number(c.total_orders || 0) >= 2).length,
    inactive: customers.filter((c) => c.status === 'Inactive').length,
    totalSpend: customers.reduce((s, c) => s + Number(c.total_spent || 0), 0),
    outstanding: customers.reduce((s, c) => s + Number(c.outstanding_balance || 0), 0),
  }), [customers]);
  const pct = (n) => (summary.total ? `${((n / summary.total) * 100).toFixed(1)}%` : '0.0%');

  const topSpenders = useMemo(() => [...customers].sort((a, b) => Number(b.total_spent || 0) - Number(a.total_spent || 0)).slice(0, 5), [customers]);
  const maxSpend = Math.max(1, ...topSpenders.map((c) => Number(c.total_spent || 0)));

  const sorted = useMemo(() => {
    const list = [...customers];
    list.sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return list;
  }, [customers, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selected.includes(r.id));

  async function archiveCustomer(c) {
    if (!window.confirm(`Archive ${c.full_name}? Order & payment history remain preserved.`)) return;
    await api.patch(`/api/customers/${c.id}/archive`, { reason: 'Archived from All Customers' });
    setFeedback(`${c.full_name} archived (order & payment history preserved).`);
    setTimeout(() => setFeedback(''), 2800);
    load();
  }

  const kpiCards = [
    { label: 'Total Customers', value: summary.total, sub: 'CRM master', icon: Users, cls: 'gold', tint: 'tint-cream' },
    { label: 'New Customers', value: summary.newMonth, sub: 'Type: New', icon: UserPlus, cls: 'green', tint: 'tint-green' },
    { label: 'Active Customers', value: summary.active, sub: `(${pct(summary.active)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Returning Customers', value: summary.returning, sub: `(${pct(summary.returning)})`, icon: UserCheck, cls: 'amber', tint: 'tint-warm' },
    { label: 'Inactive Customers', value: summary.inactive, sub: `(${pct(summary.inactive)})`, icon: UserX, cls: 'red', tint: 'tint-red' },
    { label: 'Total Customer Spend', value: formatLKR(summary.totalSpend), sub: 'Lifetime orders', icon: Coins, cls: 'gold', tint: 'tint-yellow', small: true },
    { label: 'Outstanding Balance', value: formatLKR(summary.outstanding), sub: 'Pending dues', icon: Wallet, cls: 'red', tint: 'tint-cream', small: true, valColor: summary.outstanding > 0 ? '#B42318' : '#1B7A2C' },
  ];

  const quickActions = [
    { label: 'Add Customer', icon: UserPlus, path: '/customers/new' },
    { label: 'View Directory', icon: BookOpen, path: '/customers/directory' },
    { label: 'Customer Orders', icon: ShoppingBag, path: '/customers/orders' },
    { label: 'Payments', icon: CreditCard, path: '/customers/payments' },
    { label: 'Measurements', icon: Ruler, path: '/customers/measurements' },
    { label: 'Alterations', icon: Scissors, path: '/customers/alterations' },
    { label: 'Appointments', icon: Calendar, path: '/customers/appointments' },
    { label: 'Reports', icon: BarChart3, path: '/reports/customers' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/customers/dashboard')}>Customers</span>
        <span>›</span>
        <strong>All Customers</strong>
      </div>

      {/* Horizontal Nav */}
      <CustomerNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Customers</h1>
          <div className="mbd-subtitle">Manage customer profiles, contact information, and business relationships</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-customers.csv', sorted)}><Download size={14} /> Export Excel/CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Add New Customer</button>
        </div>
      </div>

      {feedback && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{feedback}</div>}

      {/* 7 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(154px, 1fr))', gap: '0.62rem', marginBottom: '0.92rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: c.small ? '0.96rem' : '1.2rem', color: c.valColor || '#171717' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Row: Top Customers Spend | Segment Donut | Quick Actions Grid */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Top Customers by Spend</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>Live Orders</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', justifyContent: 'center', flex: 1 }}>
            {topSpenders.map((c) => {
              const barPct = Math.max(Number(c.total_spent || 0) > 0 ? 8 : 0, Math.round((Number(c.total_spent || 0) / maxSpend) * 100));
              return (
                <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 3, cursor: 'pointer' }} onClick={() => navigate(`/customers/${c.id}`)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                    <strong style={{ color: '#171717' }}>{c.full_name}</strong>
                    <strong style={{ color: '#9B7520' }}>{formatLKR(c.total_spent || 0)}</strong>
                  </div>
                  <div style={{ height: 9, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${barPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg, #B5841D, #E2BC5A)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Customers by Segment</h3></div>
          <CustomerSegmentDonut customers={customers} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Quick Actions</h3></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.48rem', flex: 1 }}>
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => navigate(qa.path)}
                  style={{
                    border: '1px solid #ECE7DA',
                    borderRadius: 10,
                    background: '#FAF8F2',
                    padding: '0.55rem 0.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: '#2E2C27',
                    textAlign: 'center',
                  }}
                >
                  <Icon size={17} color="#9B7520" />
                  <span>{qa.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row" style={{ marginBottom: '0.5rem' }}>
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" placeholder="Search by ID, name, phone, email..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && load(filters)} />
          </div>
          <select className="mbm-filter-select" value={filters.gender} onChange={(e) => setFilters({ ...filters, gender: e.target.value })}>
            <option value="">All Genders</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
            <option value="Other">Other</option>
          </select>
          <select className="mbm-filter-select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select className="mbm-filter-select" value={filters.customerType} onChange={(e) => setFilters({ ...filters, customerType: e.target.value })}>
            <option value="">All Types</option>
            <option value="New">New</option>
            <option value="Returning">Returning</option>
            <option value="VIP">VIP</option>
          </select>
          <select className="mbm-filter-select" value={filters.orderActivity} onChange={(e) => setFilters({ ...filters, orderActivity: e.target.value })}>
            <option value="">Order Activity (All)</option>
            <option value="has_orders">Has Orders</option>
            <option value="no_orders">No Orders</option>
          </select>
          <select className="mbm-filter-select" value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}>
            <option value="">Payment Status (All)</option>
            <option value="Paid">Paid</option>
            <option value="Outstanding">Outstanding</option>
          </select>
        </div>
        <div className="mbm-filter-row">
          <input className="mbm-filter-select" style={{ minWidth: 160, fontWeight: 500 }} placeholder="City / Location..." value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} />
          <input type="date" className="mbm-filter-select" title="Registered From" value={filters.regFrom} onChange={(e) => setFilters({ ...filters, regFrom: e.target.value })} />
          <input type="date" className="mbm-filter-select" title="Registered To" value={filters.regTo} onChange={(e) => setFilters({ ...filters, regTo: e.target.value })} />
          <button type="button" className="btn-gold btn-sm" onClick={() => { setPage(1); load(filters); }}><Filter size={13} /> Apply Filters</button>
          <button type="button" className="mbm-more-btn" onClick={() => { setFilters(EMPTY); setPage(1); load(EMPTY); }}><RotateCcw size={13} /> Clear Filters</button>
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
                    onChange={(e) => setSelected(e.target.checked ? pageRows.map((x) => x.id) : [])}
                    style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                  />
                </th>
                <th className="sortable" onClick={() => { setSortBy('customer_code'); setSortAsc(!sortAsc); }}>Customer ID</th>
                <th className="sortable" onClick={() => { setSortBy('full_name'); setSortAsc(!sortAsc); }}>Customer</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Gender</th>
                <th>Customer Type</th>
                <th style={{ textAlign: 'center' }}>Orders</th>
                <th style={{ textAlign: 'right' }}>Total Spent</th>
                <th style={{ textAlign: 'right' }}>Outstanding</th>
                <th>Last Order</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={13} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No customers matching your current filters.</td></tr>
              ) : pageRows.map((c) => {
                const isMen = c.gender === 'Men';
                const tbs = typeBadgeStyle(c.customer_type);
                const out = Number(c.outstanding_balance || 0);
                return (
                  <tr key={c.id} className={selected.includes(c.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selected.includes(c.id)}
                        onChange={() => setSelected((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/customers/${c.id}`)}>
                        {c.customer_code}
                      </button>
                    </td>
                    <td>
                      <div className="mbm-member-cell" style={{ cursor: 'pointer', minWidth: 150 }} onClick={() => navigate(`/customers/${c.id}`)}>
                        <span className="mbm-avatar" style={{ width: 31, height: 31, fontSize: '0.7rem' }}>{getInitials(c.full_name)}</span>
                        <strong style={{ color: '#171717', fontSize: '0.82rem' }}>{c.full_name}</strong>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>{c.phone || '—'}</td>
                    <td style={{ fontSize: '0.75rem', color: '#5D5A52' }}>{c.email || '—'}</td>
                    <td>
                      <span style={{ padding: '0.18rem 0.5rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: isMen ? '#E8F0FE' : '#FCE7F3', color: isMen ? '#1D4ED8' : '#BE185D' }}>
                        {c.gender || '—'}
                      </span>
                    </td>
                    <td>
                      <span style={{ padding: '0.18rem 0.54rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: tbs.bg, color: tbs.color, whiteSpace: 'nowrap' }}>
                        {c.customer_type || 'Regular'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{c.total_orders || 0}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(c.total_spent || 0)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 800, color: out > 0 ? '#B42318' : '#1B7A2C', whiteSpace: 'nowrap' }}>{formatLKR(out)}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{c.last_order_date || '—'}</td>
                    <td>
                      <span className={`mbm-status-pill ${c.status === 'Active' ? 'active' : 'expired'}`}>
                        <span className="mbm-status-dot" />
                        <span>{c.status || 'Active'}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions">
                        <button type="button" className="mbm-icon-btn" title="Profile" onClick={() => navigate(`/customers/${c.id}`)}><Eye size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit" onClick={() => navigate(`/customers/${c.id}/edit`)}><Edit size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Measurements" onClick={() => navigate(`/customers/${c.id}/measurements`)}><Ruler size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Payments" onClick={() => navigate(`/customers/${c.id}/payments`)}><CreditCard size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="History" onClick={() => navigate(`/customers/${c.id}/history`)}><History size={13} /></button>
                        <button type="button" className="mbm-icon-btn" style={{ color: '#B42318' }} title="Archive" onClick={() => archiveCustomer(c)}><Archive size={13} /></button>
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
            Showing <strong>{sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, sorted.length)}</strong> of <strong>{sorted.length}</strong> customer{sorted.length === 1 ? '' : 's'}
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
