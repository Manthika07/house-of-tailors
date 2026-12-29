import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Edit, Eye, FileText, PlusCircle, Printer } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';
import BrandLogo from '../components/BrandLogo';

const ORDER_TABS = [
  { label: 'Order Dashboard', path: '/orders/overview' },
  { label: 'All Orders', path: '/orders' },
  { label: 'New Order', path: '/orders/new' },
  { label: 'Order Tracking', path: '/orders/tracking' },
  { label: 'Pending', path: '/orders/pending' },
  { label: 'Confirmed', path: '/orders/confirmed' },
  { label: 'In Production', path: '/orders/production' },
  { label: 'Completed', path: '/orders/completed' },
  { label: 'Cancelled', path: '/orders/cancelled' },
  { label: 'Order History', path: '/orders/history' },
];

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'In Production',
  'Quality Checking',
  'Ready for Delivery',
  'Delivered',
  'Completed',
  'Alteration',
  'Cancelled',
];

export function OrderDashboardScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    api.get('/api/orders').then((d) => setOrders(d.orders || [])).catch(() => {});
  }, []);

  const countBy = (s) => orders.filter((o) => o.status === s).length;
  const totalValue = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);

  return (
    <div>
      <PageHeader
        title="Order Management Dashboard"
        subtitle="Overview of all tailoring orders, status distribution, and order value"
        actions={
          <button type="button" className="btn-gold" onClick={() => navigate('/orders/new')}>
            <PlusCircle size={16} /> Create New Order
          </button>
        }
      />
      <SubNavTabs items={ORDER_TABS} />
      <div className="hot-grid-4">
        <StatCard label="Total Orders" value={orders.length} icon={ClipboardList} />
        <StatCard label="In Production" value={countBy('In Production')} />
        <StatCard label="Ready for Delivery" value={countBy('Ready for Delivery')} />
        <StatCard label="Total Order Value" value={formatLKR(totalValue)} />
      </div>
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Status Breakdown</h3>
        <div className="hot-grid-4">
          {ORDER_STATUSES.map((st) => (
            <div key={st} style={{ padding: '0.75rem', border: '1px solid #E8E5DE', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <StatusBadge status={st} />
              <strong>{countBy(st)}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function OrderListScreen({ statusFilter = null, title = 'All Orders', isTracking = false }) {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  const load = () => api.get('/api/orders').then((d) => setOrders(d.orders || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const rows = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && o.priority !== priorityFilter) return false;
      return true;
    });
  }, [orders, statusFilter, priorityFilter]);

  async function updateStatus(id, status) {
    await api.put(`/api/orders/${id}`, { status });
    load();
  }

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={isTracking ? 'Live order tracking and status management across stages' : 'Manage tailoring orders, priorities, and balances'}
        actions={
          <button type="button" className="btn-gold" onClick={() => navigate('/orders/new')}>
            <PlusCircle size={16} /> New Order
          </button>
        }
      />
      <SubNavTabs items={ORDER_TABS} />
      <DataTable
        rows={rows}
        exportName="house-of-tailors-orders.csv"
        searchPlaceholder="Search order no, customer, garment..."
        filterSlot={
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.65rem', fontSize: '0.82rem' }}
          >
            <option value="ALL">All Priorities</option>
            <option value="Normal">Normal</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        }
        columns={[
          { header: 'Order No.', accessor: 'order_no', render: (r) => <strong>{r.order_no}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Tailor', accessor: 'tailor_name' },
          { header: 'Due Date', accessor: 'due_date' },
          { header: 'Priority', accessor: 'priority', render: (r) => <StatusBadge status={r.priority} /> },
          {
            header: 'Status',
            accessor: 'status',
            render: (r) =>
              isTracking ? (
                <select
                  value={r.status}
                  onChange={(e) => updateStatus(r.id, e.target.value)}
                  style={{ padding: '0.25rem 0.5rem', borderRadius: 6, border: '1px solid #E8E5DE', fontSize: '0.78rem' }}
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <StatusBadge status={r.status} />
              ),
          },
          {
            header: 'Balance',
            accessor: 'total_amount',
            render: (r) => formatLKR(Number(r.total_amount || 0) - Number(r.advance_paid || 0)),
          },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}`)} title="View Details"><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}/edit`)} title="Edit"><Edit size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}/invoice`)} title="Invoice"><FileText size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}/print`)} title="Print"><Printer size={13} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function OrderFormScreen({ orderId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(orderId);
  const [customers, setCustomers] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [measurements, setMeasurements] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    customerId: '',
    garmentCategory: 'For Him',
    garmentType: 'Formal Suit (2-Piece)',
    designId: '',
    fabric: 'Super 120s Wool',
    color: 'Midnight Navy',
    quantity: 1,
    measurementId: '',
    assignedTailorId: '',
    dueDate: '2027-01-10',
    priority: 'Normal',
    status: 'Confirmed',
    totalAmount: 45000,
    advancePaid: 20000,
    notes: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/api/customers'),
      api.get('/api/designs'),
      api.get('/api/measurements'),
      api.get('/api/employees'),
    ]).then(([c, d, m, e]) => {
      setCustomers(c.customers || []);
      setDesigns(d.designs || []);
      setMeasurements(m.measurements || []);
      setEmployees((e.employees || []).filter((x) => x.role === 'Tailor' || x.role === 'Production Staff'));
      if (!isEdit && c.customers?.[0]) {
        setForm((f) => ({ ...f, customerId: c.customers[0].id }));
      }
    });

    if (isEdit) {
      api.get(`/api/orders/${orderId}`).then(({ order }) => {
        setForm({
          customerId: order.customer_id,
          garmentCategory: order.garment_category || 'For Him',
          garmentType: order.garment_type || '',
          designId: order.design_id || '',
          fabric: order.fabric || '',
          color: order.color || '',
          quantity: order.quantity || 1,
          measurementId: order.measurement_id || '',
          assignedTailorId: order.assigned_tailor_id || '',
          dueDate: order.due_date || '',
          priority: order.priority || 'Normal',
          status: order.status || 'Confirmed',
          totalAmount: order.total_amount || 0,
          advancePaid: order.advance_paid || 0,
          notes: order.notes || '',
        });
      });
    }
  }, [orderId, isEdit]);

  const customerMeasurements = measurements.filter((m) => !form.customerId || m.customer_id === form.customerId);
  const selectedCustomer = customers.find((c) => c.id === form.customerId);
  const remaining = Math.max(0, Number(form.totalAmount || 0) - Number(form.advancePaid || 0));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isEdit) {
        await api.put(`/api/orders/${orderId}`, form);
        navigate(`/orders/${orderId}`);
      } else {
        const res = await api.post('/api/orders', form);
        navigate(`/orders/${res.order.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Tailoring Order' : 'Create New Order'}
        subtitle="Integrated order form linked to Customers, Measurements, Designs, Production & Billing"
      />
      <SubNavTabs items={ORDER_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        {error && <div className="hot-alert-error">{error}</div>}
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Customer *</label>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} disabled={isEdit}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>
              ))}
            </select>
            {selectedCustomer && (
              <span style={{ fontSize: '0.75rem', color: '#6B6A65' }}>
                Contact: {selectedCustomer.phone} · {selectedCustomer.address}
              </span>
            )}
          </div>

          <div className="hot-field">
            <label>Design Selection</label>
            <select
              value={form.designId}
              onChange={(e) => {
                const des = designs.find((d) => d.id === e.target.value);
                setForm({
                  ...form,
                  designId: e.target.value,
                  garmentType: des ? des.name : form.garmentType,
                  garmentCategory: des ? des.audience : form.garmentCategory,
                  fabric: des ? des.default_fabric : form.fabric,
                  totalAmount: des ? des.base_price * Number(form.quantity || 1) : form.totalAmount,
                });
              }}
            >
              <option value="">-- Custom / Manual --</option>
              {designs.map((d) => (
                <option key={d.id} value={d.id}>{d.design_code} · {d.name} ({formatLKR(d.base_price)})</option>
              ))}
            </select>
          </div>

          <div className="hot-field">
            <label>Garment Category</label>
            <select value={form.garmentCategory} onChange={(e) => setForm({ ...form, garmentCategory: e.target.value })}>
              <option value="For Him">For Him</option>
              <option value="For Her">For Her</option>
            </select>
          </div>

          <div className="hot-field">
            <label>Garment Type *</label>
            <input type="text" value={form.garmentType} onChange={(e) => setForm({ ...form, garmentType: e.target.value })} required />
          </div>

          <div className="hot-field">
            <label>Measurement Profile</label>
            <select value={form.measurementId} onChange={(e) => setForm({ ...form, measurementId: e.target.value })}>
              <option value="">-- Select Measurement --</option>
              {customerMeasurements.map((m) => (
                <option key={m.id} value={m.id}>{m.profile_name} ({m.garment_type})</option>
              ))}
            </select>
          </div>

          <div className="hot-field">
            <label>Assigned Tailor</label>
            <select value={form.assignedTailorId} onChange={(e) => setForm({ ...form, assignedTailorId: e.target.value })}>
              <option value="">-- Assign Later --</option>
              {employees.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name} ({t.role})</option>
              ))}
            </select>
          </div>

          <div className="hot-field">
            <label>Fabric Selection</label>
            <input type="text" value={form.fabric} onChange={(e) => setForm({ ...form, fabric: e.target.value })} />
          </div>

          <div className="hot-field">
            <label>Colour</label>
            <input type="text" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
          </div>

          <div className="hot-field">
            <label>Quantity</label>
            <input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </div>

          <div className="hot-field">
            <label>Expected Delivery Date *</label>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required />
          </div>

          <div className="hot-field">
            <label>Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>

          <div className="hot-field">
            <label>Order Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="hot-field">
            <label>Total Amount (LKR)</label>
            <input type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} />
          </div>

          <div className="hot-field">
            <label>Advance Payment (LKR)</label>
            <input type="number" value={form.advancePaid} onChange={(e) => setForm({ ...form, advancePaid: e.target.value })} disabled={isEdit} />
            <span style={{ fontSize: '0.76rem', color: '#9B7520', fontWeight: 600 }}>
              Remaining Balance: {formatLKR(remaining)}
            </span>
          </div>

          <div className="hot-field full">
            <label>Special Instructions</label>
            <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>

        <div style={{ marginTop: '1.2rem', display: 'flex', gap: '0.65rem' }}>
          <button type="submit" className="btn-gold">{isEdit ? 'Save Order Changes' : 'Create Order & Generate Invoice'}</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/orders')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function OrderDetailScreen({ orderId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  const load = () => api.get(`/api/orders/${orderId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [orderId]);

  if (!data) return <div className="hot-card">Loading order details...</div>;
  const { order, payments, production } = data;
  const balance = Math.max(0, Number(order.total_amount) - Number(order.advance_paid));

  return (
    <div>
      <PageHeader
        title={`Order ${order.order_no}`}
        subtitle={`${order.garment_type} · Customer: ${order.customer_name}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/orders/${orderId}/edit`)}><Edit size={15} /> Edit</button>
            <button type="button" className="btn-outline" onClick={() => navigate(`/orders/${orderId}/invoice`)}><FileText size={15} /> Invoice</button>
            <button type="button" className="btn-gold" onClick={() => navigate(`/orders/${orderId}/print`)}><Printer size={15} /> Print View</button>
          </>
        }
      />
      <SubNavTabs items={ORDER_TABS} />

      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Information</h3>
          <p><strong>Name:</strong> {order.customer_name}</p>
          <p><strong>Phone:</strong> {order.customer_phone}</p>
          <p><strong>Email:</strong> {order.customer_email || '—'}</p>
          <p><strong>Address:</strong> {order.customer_address || '—'}</p>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Garment & Tailoring</h3>
          <p><strong>Garment:</strong> {order.garment_type} ({order.garment_category})</p>
          <p><strong>Fabric & Colour:</strong> {order.fabric || '—'} · {order.color || '—'}</p>
          <p><strong>Quantity:</strong> {order.quantity}</p>
          <p><strong>Tailor:</strong> {order.tailor_name || 'Unassigned'}</p>
          <p><strong>Status:</strong> <StatusBadge status={order.status} /></p>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Billing & Production</h3>
          <p><strong>Total Amount:</strong> {formatLKR(order.total_amount)}</p>
          <p><strong>Paid:</strong> {formatLKR(order.advance_paid)}</p>
          <p><strong>Remaining Balance:</strong> <strong style={{ color: '#991B1B' }}>{formatLKR(balance)}</strong></p>
          <p><strong>Due Date:</strong> {order.due_date}</p>
          {production && <p><strong>Production Stage:</strong> <StatusBadge status={production.stage} /> ({production.progress_pct}%)</p>}
        </div>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Payment History for {order.order_no}</h3>
        {payments.length === 0 ? (
          <p style={{ color: '#6B6A65' }}>No payments recorded yet.</p>
        ) : (
          <table className="hot-table">
            <thead>
              <tr><th>Receipt</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.receipt_no}</strong></td>
                  <td>{p.payment_type}</td>
                  <td>{p.method}</td>
                  <td>{formatLKR(p.amount)}</td>
                  <td>{p.paid_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function OrderPrintScreen({ orderId, mode = 'print' }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/api/orders/${orderId}`).then(setData).catch(() => {});
  }, [orderId]);

  if (!data) return <div className="hot-card">Loading printable view...</div>;
  const { order } = data;
  const balance = Math.max(0, Number(order.total_amount) - Number(order.advance_paid));

  return (
    <div>
      <PageHeader
        title={mode === 'invoice' ? `Order Invoice — ${order.order_no}` : `Order Work Sheet — ${order.order_no}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/orders/${orderId}`)}>Back to Details</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print Now</button>
          </>
        }
      />
      <div className="print-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #C49A3A', paddingBottom: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <BrandLogo variant="full" size={48} />
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: 4 }}>77 Rosmead Place, Colombo 07, Sri Lanka</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{mode === 'invoice' ? 'TAX INVOICE' : 'TAILORING ORDER SHEET'}</div>
            <div style={{ fontSize: '0.85rem' }}>Order No: <strong>{order.order_no}</strong></div>
            <div style={{ fontSize: '0.82rem' }}>Date: {order.order_date} · Due: {order.due_date}</div>
          </div>
        </div>

        <div style={{ marginBottom: '1.25rem', fontSize: '0.9rem' }}>
          <strong>Customer:</strong> {order.customer_name} · {order.customer_phone}
          <br />
          <strong>Address:</strong> {order.customer_address || '—'}
        </div>

        <table className="hot-table" style={{ marginBottom: '1.5rem' }}>
          <thead>
            <tr><th>Garment</th><th>Fabric & Colour</th><th>Qty</th><th>Total</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>{order.garment_type}</td>
              <td>{order.fabric} ({order.color})</td>
              <td>{order.quantity}</td>
              <td>{formatLKR(order.total_amount)}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ width: 260, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0' }}>
              <span>Grand Total:</span><strong>{formatLKR(order.total_amount)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.3rem 0' }}>
              <span>Advance Paid:</span><span>{formatLKR(order.advance_paid)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderTop: '1px solid #252525', fontSize: '1rem' }}>
              <strong>Balance Due:</strong><strong>{formatLKR(balance)}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
