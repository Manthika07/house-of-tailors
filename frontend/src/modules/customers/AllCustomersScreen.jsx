import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CreditCard,
  Download,
  Edit,
  Eye,
  History,
  PlusCircle,
  Printer,
  Ruler,
  UserPlus,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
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
    returning: customers.filter((c) => c.total_orders >= 2).length,
    inactive: customers.filter((c) => c.status === 'Inactive').length,
  }), [customers]);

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

  async function archiveCustomer(c) {
    await api.patch(`/api/customers/${c.id}/archive`, { reason: 'Archived from All Customers' });
    setFeedback(`${c.full_name} archived (order & payment history preserved).`);
    setTimeout(() => setFeedback(''), 2800);
    load();
  }

  function initials(name) {
    return String(name || 'C').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  return (
    <div>
      <PageHeader
        title="All Customers"
        subtitle="Manage customer profiles, contact information, and business relationships"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-customers.csv', sorted)}><Download size={15} /> Export Excel/CSV</button>
            <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={15} /> Print</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Add New Customer</button>
          </div>
        }
      />
      <CustomerNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      {/* 5 Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.8rem', marginBottom: '1rem' }}>
        <div className="hot-card"><div className="om-kpi-label">Total Customers</div><div className="om-kpi-value">{summary.total}</div></div>
        <div className="hot-card"><div className="om-kpi-label">New This Month</div><div className="om-kpi-value">{summary.newMonth}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Active Customers</div><div className="om-kpi-value">{summary.active}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Returning Customers</div><div className="om-kpi-value">{summary.returning}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Inactive Customers</div><div className="om-kpi-value">{summary.inactive}</div></div>
      </div>

      {/* Filters */}
      <div className="hot-card no-print" style={{ marginBottom: '1rem' }}>
        <div className="om-filter-grid">
          <input placeholder="Search ID, name, phone, email..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
          <select value={filters.gender} onChange={(e) => setFilters({ ...filters, gender: e.target.value })}>
            <option value="">All Genders</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
            <option value="Other">Other</option>
          </select>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select value={filters.customerType} onChange={(e) => setFilters({ ...filters, customerType: e.target.value })}>
            <option value="">All Types</option>
            <option value="New">New</option>
            <option value="Returning">Returning</option>
            <option value="VIP">VIP</option>
          </select>
          <input placeholder="City / Location..." value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} />
          <input type="date" title="Registered From" value={filters.regFrom} onChange={(e) => setFilters({ ...filters, regFrom: e.target.value })} />
          <input type="date" title="Registered To" value={filters.regTo} onChange={(e) => setFilters({ ...filters, regTo: e.target.value })} />
          <select value={filters.orderActivity} onChange={(e) => setFilters({ ...filters, orderActivity: e.target.value })}>
            <option value="">Order Activity (All)</option>
            <option value="has_orders">Has Orders</option>
            <option value="no_orders">No Orders</option>
          </select>
          <select value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}>
            <option value="">Payment Status (All)</option>
            <option value="Paid">Paid</option>
            <option value="Outstanding">Outstanding</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-gold btn-sm" onClick={() => { setPage(1); load(filters); }}>Apply Filters</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => { setFilters(EMPTY); setPage(1); load(EMPTY); }}>Clear Filters</button>
        </div>
      </div>

      {/* Table */}
      <div className="hot-card">
        <div className="hot-table-wrap">
          <table className="hot-table">
            <thead>
              <tr>
                <th><input type="checkbox" checked={pageRows.length > 0 && selected.length === pageRows.length} onChange={(e) => setSelected(e.target.checked ? pageRows.map((x) => x.id) : [])} /></th>
                <th onClick={() => { setSortBy('customer_code'); setSortAsc(!sortAsc); }}>Customer ID</th>
                <th onClick={() => { setSortBy('full_name'); setSortAsc(!sortAsc); }}>Customer</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Gender</th>
                <th onClick={() => { setSortBy('total_orders'); setSortAsc(!sortAsc); }}>Orders</th>
                <th onClick={() => { setSortBy('total_spent'); setSortAsc(!sortAsc); }}>Total Spent</th>
                <th onClick={() => { setSortBy('outstanding_balance'); setSortAsc(!sortAsc); }}>Outstanding</th>
                <th>Last Order</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={12} style={{ textAlign: 'center', padding: '2rem', color: '#6B6A65' }}>No customers match your filters.</td></tr>
              ) : pageRows.map((c) => (
                <tr key={c.id}>
                  <td><input type="checkbox" checked={selected.includes(c.id)} onChange={() => setSelected((p) => p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id])} /></td>
                  <td><button type="button" className="om-link" onClick={() => navigate(`/customers/${c.id}`)}>{c.customer_code || c.id}</button></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#171717', color: '#C49A3A', fontSize: '0.7rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {initials(c.full_name)}
                      </span>
                      <button type="button" className="om-link" style={{ color: '#171717' }} onClick={() => navigate(`/customers/${c.id}`)}>{c.full_name}</button>
                    </div>
                  </td>
                  <td>{c.phone}</td>
                  <td>{c.email || '—'}</td>
                  <td>{c.gender}</td>
                  <td>{c.total_orders}</td>
                  <td>{formatLKR(c.total_spent)}</td>
                  <td style={{ color: c.outstanding_balance > 0 ? '#991B1B' : '#166534', fontWeight: 600 }}>{formatLKR(c.outstanding_balance)}</td>
                  <td>{c.last_order_date || '—'}</td>
                  <td><StatusBadge status={c.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 3 }}>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}`)} title="View Profile"><Eye size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}/edit`)} title="Edit"><Edit size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/orders/create')} title="Create Order"><PlusCircle size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/new')} title="Add Measurement"><Ruler size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}/payments`)} title="Payments"><CreditCard size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}/history`)} title="History"><History size={13} /></button>
                      <button type="button" className="btn-outline btn-sm" onClick={() => archiveCustomer(c)} title="Archive"><Archive size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-pagination no-print">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>Showing {pageRows.length} of {sorted.length} customers</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} style={{ height: 30, borderRadius: 6, border: '1px solid #E8E5DE' }}>
              {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button type="button" className="btn-outline btn-sm" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <span>Page {safePage} / {totalPages}</span>
            <button type="button" className="btn-outline btn-sm" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
