import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CreditCard,
  Download,
  Edit,
  Eye,
  PlusCircle,
  Printer,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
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

export default function AllOrdersScreen({ initialStatus = '' }) {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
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
  const [feedback, setFeedback] = useState('');

  const loadOrders = (f = applied) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    api.get(`/api/orders?${params.toString()}`).then((d) => setOrders(d.orders || [])).catch(() => {});
  };

  useEffect(() => {
    api.get('/api/employees').then((d) => setTailors((d.employees || []).filter((e) => e.role === 'Tailor' || e.role === 'Production Staff')));
    loadOrders(applied);
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const summary = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => o.status === 'Pending').length,
    inProduction: orders.filter((o) => o.status === 'In Production').length,
    ready: orders.filter((o) => o.status === 'Ready for Delivery').length,
    overdue: orders.filter((o) => o.due_date < today && !['Delivered', 'Completed', 'Cancelled'].includes(o.status)).length,
  }), [orders, today]);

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

  function showToast(msg) {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2800);
  }

  function applyFilters() {
    setApplied(filters);
    setPage(1);
    loadOrders(filters);
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
    loadOrders(EMPTY_FILTERS);
  }

  function selectStatusPill(st) {
    const next = { ...filters, status: st };
    setFilters(next);
    setApplied(next);
    setPage(1);
    loadOrders(next);
  }

  function toggleSort(col) {
    if (sortBy === col) setSortAsc(!sortAsc);
    else {
      setSortBy(col);
      setSortAsc(true);
    }
  }

  function toggleAll(checked) {
    setSelectedIds(checked ? pageRows.map((r) => r.id) : []);
  }

  function toggleOne(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function runBulkStatus() {
    if (selectedIds.length === 0) return;
    await api.patch('/api/orders/bulk-status', { orderIds: selectedIds, status: bulkStatus });
    setSelectedIds([]);
    showToast(`Updated ${selectedIds.length} orders to ${bulkStatus}.`);
    loadOrders();
  }

  async function saveQuickStatus() {
    if (!statusModal) return;
    try {
      await api.patch(`/api/orders/${statusModal.id}/status`, { status: newStatus, note: statusNote });
      setStatusModal(null);
      setStatusNote('');
      showToast(`Order ${statusModal.order_no} updated to ${newStatus}.`);
      loadOrders();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function archiveOrder(order) {
    await api.patch(`/api/orders/${order.id}/archive`, { reason: 'Archived from All Orders' });
    showToast(`Order ${order.order_no} moved to Archived Orders.`);
    loadOrders();
  }

  return (
    <div>
      <PageHeader
        title="All Orders"
        subtitle="Manage tailoring orders, priorities, production assignments, and balances"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-all-orders.csv', sorted)}>
              <Download size={15} /> Export
            </button>
            <button type="button" className="btn-outline" onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
            <button type="button" className="btn-gold" onClick={() => navigate('/orders/create')}>
              <PlusCircle size={15} /> New Order
            </button>
          </div>
        }
      />

      <OrderNav activeStatus={applied.status} onSelectStatus={selectStatusPill} />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      {/* 5 Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.8rem', marginBottom: '1rem' }}>
        <div className="hot-card"><div className="om-kpi-label">Total Orders</div><div className="om-kpi-value">{summary.total}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Pending</div><div className="om-kpi-value">{summary.pending}</div></div>
        <div className="hot-card"><div className="om-kpi-label">In Production</div><div className="om-kpi-value">{summary.inProduction}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Ready for Delivery</div><div className="om-kpi-value">{summary.ready}</div></div>
        <div className="hot-card" style={{ background: '#FEF2F2', borderColor: '#FECACA' }}>
          <div className="om-kpi-label" style={{ color: '#991B1B' }}>Overdue</div>
          <div className="om-kpi-value" style={{ color: '#991B1B' }}>{summary.overdue}</div>
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="hot-card no-print" style={{ marginBottom: '1rem' }}>
        <div className="om-filter-grid">
          <input placeholder="Search order no, customer, phone..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All Statuses</option>
            {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All Priorities</option>
            <option value="Low">Low</option>
            <option value="Normal">Normal</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
          <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
            <option value="">All Categories</option>
            <option value="For Him">Men (For Him)</option>
            <option value="For Her">Women (For Her)</option>
          </select>
          <input placeholder="Garment type (Suit, Shirt...)" value={filters.garmentType} onChange={(e) => setFilters({ ...filters, garmentType: e.target.value })} />
          <select value={filters.tailorId} onChange={(e) => setFilters({ ...filters, tailorId: e.target.value })}>
            <option value="">All Tailors</option>
            {tailors.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
          </select>
          <input type="date" title="Order Date From" value={filters.orderDateFrom} onChange={(e) => setFilters({ ...filters, orderDateFrom: e.target.value })} />
          <input type="date" title="Delivery Date To" value={filters.dueDateTo} onChange={(e) => setFilters({ ...filters, dueDateTo: e.target.value })} />
          <select value={filters.paymentStatus} onChange={(e) => setFilters({ ...filters, paymentStatus: e.target.value })}>
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
          <select value={filters.branch} onChange={(e) => setFilters({ ...filters, branch: e.target.value })}>
            <option value="">All Branches</option>
            <option value="Colombo 07 - Flagship">Colombo 07 - Flagship</option>
            <option value="Colombo 03 - Liberty">Colombo 03 - Liberty</option>
          </select>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-gold btn-sm" onClick={applyFilters}>Apply Filters</button>
            <button type="button" className="btn-outline btn-sm" onClick={clearFilters}>Clear Filters</button>
          </div>
          {selectedIds.length > 0 && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{selectedIds.length} selected:</span>
              <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} style={{ height: 32, borderRadius: 6, border: '1px solid #E8E5DE' }}>
                {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" className="btn-dark btn-sm" onClick={runBulkStatus}>Bulk Update Status</button>
            </div>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="hot-card">
        <div className="hot-table-wrap">
          <table className="hot-table">
            <thead>
              <tr>
                <th><input type="checkbox" checked={pageRows.length > 0 && selectedIds.length === pageRows.length} onChange={(e) => toggleAll(e.target.checked)} /></th>
                <th onClick={() => toggleSort('order_no')}>Order No.</th>
                <th onClick={() => toggleSort('customer_name')}>Customer</th>
                <th>Garment</th>
                <th>Qty</th>
                <th onClick={() => toggleSort('order_date')}>Order Date</th>
                <th onClick={() => toggleSort('due_date')}>Due Date</th>
                <th>Assigned Tailor</th>
                <th onClick={() => toggleSort('priority')}>Priority</th>
                <th onClick={() => toggleSort('status')}>Status</th>
                <th onClick={() => toggleSort('total_amount')}>Total</th>
                <th>Balance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={13} style={{ textAlign: 'center', padding: '2rem', color: '#6B6A65' }}>No orders match the current filters.</td></tr>
              ) : (
                pageRows.map((o) => (
                  <tr key={o.id}>
                    <td><input type="checkbox" checked={selectedIds.includes(o.id)} onChange={() => toggleOne(o.id)} /></td>
                    <td><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button></td>
                    <td><button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/customers/${o.customer_id}`)}>{o.customer_name}</button></td>
                    <td>{o.garment_type}</td>
                    <td>{o.quantity}</td>
                    <td>{o.order_date}</td>
                    <td><button type="button" className="om-link" style={{ color: o.due_date < today && !['Completed', 'Delivered', 'Cancelled'].includes(o.status) ? '#991B1B' : '#252525' }} onClick={() => navigate('/orders/due')}>{o.due_date}</button></td>
                    <td>
                      {o.tailor_name ? (
                        <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate('/employees')}>{o.tailor_name}</button>
                      ) : (
                        <button type="button" className="om-link" onClick={() => navigate('/production/assign')}>Assign</button>
                      )}
                    </td>
                    <td><StatusBadge status={o.priority} /></td>
                    <td>
                      <button
                        type="button"
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                        onClick={() => { setStatusModal(o); setNewStatus(o.status); }}
                        title="Click to update status"
                      >
                        <StatusBadge status={o.status} />
                      </button>
                    </td>
                    <td>{formatLKR(o.total_amount)}</td>
                    <td>
                      <button type="button" className="om-link" style={{ color: o.balance > 0 ? '#991B1B' : '#166534' }} onClick={() => navigate('/payments/pending')}>
                        {formatLKR(o.balance)}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 3 }}>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${o.id}`)} title="View Order"><Eye size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${o.id}/edit`)} title="Edit Order"><Edit size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/assign`)} title="Assign Tailor"><UserCheck size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/new')} title="View/Record Payment"><CreditCard size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${o.id}/print`)} title="Print Order"><Printer size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => { setStatusModal(o); setNewStatus('Cancelled'); }} title="Cancel Order"><XCircle size={13} /></button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => archiveOrder(o)} title="Archive Order"><Archive size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="hot-pagination no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>Showing {pageRows.length} of {sorted.length}</span>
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

      {/* Quick Status Modal */}
      {statusModal && (
        <div className="hot-modal-backdrop">
          <div className="hot-modal">
            <h3 style={{ marginTop: 0 }}>Update Status — {statusModal.order_no}</h3>
            <div className="hot-field" style={{ marginBottom: 10 }}>
              <label>New Status</label>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                {ORDER_STATUS_FILTERS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="hot-field" style={{ marginBottom: 14 }}>
              <label>Note / Reason</label>
              <textarea rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Optional status change note..." />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setStatusModal(null)}>Close</button>
              <button type="button" className="btn-gold" onClick={saveQuickStatus}>Save Status</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
