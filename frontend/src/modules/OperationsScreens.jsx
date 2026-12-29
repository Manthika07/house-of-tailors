import { useEffect, useState } from 'react';
import { Factory, PlusCircle, Scissors, Truck } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';

const PRODUCTION_TABS = [
  { label: 'Production Dashboard', path: '/production/overview' },
  { label: 'Production Orders', path: '/production' },
  { label: 'Production Schedule', path: '/production/schedule' },
  { label: 'Assign Tailor', path: '/production/assign' },
  { label: '7-Stage Tracking', path: '/production/tracking' },
  { label: 'Tailor Workload', path: '/production/workload' },
];

const STAGES = [
  'Order Confirmation',
  'Material Preparation',
  'Fabric Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Ready for Delivery',
];

export function ProductionDashboardScreen() {
  const [tasks, setTasks] = useState([]);
  useEffect(() => {
    api.get('/api/production').then((d) => setTasks(d.tasks || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Production Dashboard" subtitle="7-stage workshop pipeline and tailor progress" />
      <SubNavTabs items={PRODUCTION_TABS} />
      <div className="hot-grid-4">
        <StatCard label="Active Production Jobs" value={tasks.length} icon={Factory} />
        <StatCard label="In Stitching" value={tasks.filter((t) => t.stage === 'Stitching').length} />
        <StatCard label="Quality Inspection" value={tasks.filter((t) => t.stage === 'Quality Inspection').length} />
        <StatCard label="Ready for Delivery" value={tasks.filter((t) => t.stage === 'Ready for Delivery').length} />
      </div>
    </div>
  );
}

export function ProductionListScreen({ mode = 'list' }) {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  const [tailors, setTailors] = useState([]);

  const load = () => {
    api.get('/api/production').then((d) => setTasks(d.tasks || [])).catch(() => {});
    api.get('/api/employees').then((d) => setTailors((d.employees || []).filter((e) => e.role === 'Tailor' || e.role === 'Production Staff')));
  };
  useEffect(() => { load(); }, []);

  async function updateStage(task, stage) {
    const idx = STAGES.indexOf(stage);
    const progressPct = Math.round(((idx + 1) / STAGES.length) * 100);
    await api.put(`/api/production/${task.id}`, { stage, progressPct });
    load();
  }

  async function assignTailor(task, tailorId) {
    await api.put(`/api/production/${task.id}`, { tailorId });
    load();
  }

  if (mode === 'workload') {
    return (
      <div>
        <PageHeader title="Tailor Workload" subtitle="Active garments assigned per tailor" />
        <SubNavTabs items={PRODUCTION_TABS} />
        <div className="hot-grid-3">
          {tailors.map((t) => {
            const assigned = tasks.filter((x) => x.tailor_id === t.id);
            return (
              <div key={t.id} className="hot-card">
                <h3 style={{ marginTop: 0 }}>{t.full_name}</h3>
                <p style={{ fontSize: '0.82rem', color: '#6B6A65' }}>{t.role} · {t.branch}</p>
                <strong>{assigned.length} active jobs</strong>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={mode === 'tracking' ? 'Production 7-Stage Tracking' : mode === 'schedule' ? 'Production Schedule' : mode === 'assign' ? 'Assign Tailor' : 'Production Orders'}
        subtitle="Manage cutting, stitching, finishing, and quality inspection stages"
      />
      <SubNavTabs items={PRODUCTION_TABS} />
      <DataTable
        rows={tasks}
        exportName="production-orders.csv"
        columns={[
          { header: 'Prod ID', accessor: 'production_code', render: (r) => <strong>{r.production_code}</strong> },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment_type' },
          {
            header: 'Assigned Tailor',
            accessor: 'tailor_name',
            render: (r) =>
              mode === 'assign' ? (
                <select value={r.tailor_id || ''} onChange={(e) => assignTailor(r, e.target.value)} style={{ padding: '0.25rem', borderRadius: 6, border: '1px solid #E8E5DE' }}>
                  <option value="">-- Select --</option>
                  {tailors.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                </select>
              ) : (
                r.tailor_name || 'Unassigned'
              ),
          },
          { header: 'Expected', accessor: 'expected_date' },
          {
            header: 'Stage',
            accessor: 'stage',
            render: (r) => (
              <select value={r.stage} onChange={(e) => updateStage(r, e.target.value)} style={{ padding: '0.25rem 0.45rem', borderRadius: 6, border: '1px solid #E8E5DE', fontSize: '0.78rem' }}>
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            ),
          },
          { header: 'Progress', accessor: 'progress_pct', render: (r) => <strong>{r.progress_pct}%</strong> },
          { header: 'Details', render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/${r.id}`)}>Open</button> },
        ]}
      />
    </div>
  );
}

export function ProductionDetailScreen({ productionId }) {
  const [task, setTask] = useState(null);
  useEffect(() => {
    api.get('/api/production').then((d) => setTask((d.tasks || []).find((x) => x.id === productionId) || null));
  }, [productionId]);
  if (!task) return <div className="hot-card">Loading production details...</div>;

  return (
    <div>
      <PageHeader title={`Production ${task.production_code}`} subtitle={`Order ${task.order_no} · ${task.garment_type}`} />
      <SubNavTabs items={PRODUCTION_TABS} />
      <div className="hot-card">
        <p><strong>Customer:</strong> {task.customer_name}</p>
        <p><strong>Assigned Tailor:</strong> {task.tailor_name || 'Unassigned'}</p>
        <p><strong>Current Stage:</strong> <StatusBadge status={task.stage} /> ({task.progress_pct}%)</p>
        <p><strong>Start Date:</strong> {task.start_date} · <strong>Expected:</strong> {task.expected_date}</p>
        <p><strong>Notes:</strong> {task.notes || '—'}</p>
      </div>
    </div>
  );
}

// ---------------- ALTERATIONS ----------------
const ALT_TABS = [
  { label: 'Alteration List', path: '/alterations' },
  { label: 'Create Alteration', path: '/alterations/new' },
  { label: 'Alteration Tracking', path: '/alterations/tracking' },
  { label: 'Alteration History', path: '/alterations/history' },
];

export function AlterationListScreen({ title = 'Alteration Management' }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/alterations').then((d) => setRows(d.alterations || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function updateStatus(id, status) {
    await api.put(`/api/alterations/${id}`, { status });
    load();
  }

  return (
    <div>
      <PageHeader title={title} subtitle="Post-order alterations, charges, and tailor assignment" actions={<button type="button" className="btn-gold" onClick={() => navigate('/alterations/new')}><PlusCircle size={15} /> Create Alteration</button>} />
      <SubNavTabs items={ALT_TABS} />
      <DataTable
        rows={rows}
        exportName="alterations.csv"
        columns={[
          { header: 'Alt No.', accessor: 'alteration_no', render: (r) => <strong>{r.alteration_no}</strong> },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment' },
          { header: 'Requirements', accessor: 'requirements' },
          { header: 'Charge', accessor: 'charge', render: (r) => formatLKR(r.charge) },
          { header: 'Deadline', accessor: 'deadline' },
          {
            header: 'Status',
            accessor: 'status',
            render: (r) => (
              <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} style={{ padding: '0.25rem', borderRadius: 6, border: '1px solid #E8E5DE' }}>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AlterationFormScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ orderId: '', garment: '', requirements: '', charge: 0, deadline: '2027-01-05' });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id, garment: d.orders[0].garment_type }));
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/alterations', form);
    navigate('/alterations');
  }

  return (
    <div>
      <PageHeader title="Create Alteration Request" subtitle="Link alteration to an existing order" />
      <SubNavTabs items={ALT_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Original Order</label>
            <select value={form.orderId} onChange={(e) => {
              const o = orders.find((x) => x.id === e.target.value);
              setForm({ ...form, orderId: e.target.value, garment: o ? o.garment_type : '' });
            }}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Garment</label><input type="text" value={form.garment} onChange={(e) => setForm({ ...form, garment: e.target.value })} required /></div>
          <div className="hot-field"><label>Alteration Charge (LKR)</label><input type="number" value={form.charge} onChange={(e) => setForm({ ...form, charge: e.target.value })} /></div>
          <div className="hot-field"><label>Expected Completion</label><input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
          <div className="hot-field full"><label>Alteration Description *</label><textarea rows={3} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} required /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold"><Scissors size={15} /> Create Alteration</button></div>
      </form>
    </div>
  );
}

// ---------------- DELIVERIES ----------------
const DEL_TABS = [
  { label: 'Delivery Dashboard', path: '/deliveries/overview' },
  { label: 'Delivery List', path: '/deliveries' },
  { label: 'Schedule Delivery', path: '/deliveries/new' },
  { label: 'Delivery Tracking', path: '/deliveries/tracking' },
  { label: 'Delivery History', path: '/deliveries/history' },
];

export function DeliveryDashboardScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/deliveries').then((d) => setRows(d.deliveries || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Delivery Dashboard" subtitle="Customer pickups and doorstep deliveries" />
      <SubNavTabs items={DEL_TABS} />
      <div className="hot-grid-3">
        <StatCard label="Total Deliveries" value={rows.length} icon={Truck} />
        <StatCard label="Scheduled" value={rows.filter((r) => r.status === 'Scheduled').length} />
        <StatCard label="Delivered" value={rows.filter((r) => r.status === 'Delivered').length} />
      </div>
    </div>
  );
}

export function DeliveryListScreen({ title = 'Delivery Management' }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/deliveries').then((d) => setRows(d.deliveries || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function updateStatus(id, status) {
    await api.put(`/api/deliveries/${id}`, { status });
    load();
  }

  return (
    <div>
      <PageHeader title={title} subtitle="Track pickups and doorstep deliveries" actions={<button type="button" className="btn-gold" onClick={() => navigate('/deliveries/new')}><PlusCircle size={15} /> Schedule Delivery</button>} />
      <SubNavTabs items={DEL_TABS} />
      <DataTable
        rows={rows}
        exportName="deliveries.csv"
        columns={[
          { header: 'Delivery No.', accessor: 'delivery_no', render: (r) => <strong>{r.delivery_no}</strong> },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Method', accessor: 'delivery_type' },
          { header: 'Address', accessor: 'address' },
          { header: 'Delivery Person', accessor: 'delivery_person' },
          { header: 'Scheduled Date', accessor: 'scheduled_date' },
          {
            header: 'Status',
            accessor: 'status',
            render: (r) => (
              <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} style={{ padding: '0.25rem', borderRadius: 6, border: '1px solid #E8E5DE' }}>
                <option value="Scheduled">Scheduled</option>
                <option value="Out for Delivery">Out for Delivery</option>
                <option value="Delivered">Delivered</option>
              </select>
            ),
          },
        ]}
      />
    </div>
  );
}

export function DeliveryFormScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ orderId: '', deliveryType: 'Customer Pickup', address: 'Colombo 07 - Flagship', deliveryPerson: 'Kasun Silva', scheduledDate: '2027-01-05' });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id }));
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/deliveries', form);
    navigate('/deliveries');
  }

  return (
    <div>
      <PageHeader title="Schedule Delivery" subtitle="Arrange customer pickup or doorstep delivery" />
      <SubNavTabs items={DEL_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Order</label>
            <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name}</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Delivery Method</label>
            <select value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value })}>
              <option value="Customer Pickup">Customer Pickup</option>
              <option value="Doorstep Delivery">Doorstep Delivery</option>
            </select>
          </div>
          <div className="hot-field"><label>Delivery Address / Branch</label><input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="hot-field"><label>Delivery Person</label><input type="text" value={form.deliveryPerson} onChange={(e) => setForm({ ...form, deliveryPerson: e.target.value })} /></div>
          <div className="hot-field"><label>Scheduled Date</label><input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} required /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold">Schedule Delivery</button></div>
      </form>
    </div>
  );
}
