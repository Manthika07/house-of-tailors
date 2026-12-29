import { useEffect, useState } from 'react';
import { Edit, Eye, PlusCircle, Printer, Workflow } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import ProductionNav from './ProductionNav';

export function ProductionOrdersScreen() {
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState([]);
  useEffect(() => {
    api.get('/api/production').then((d) => setTasks(d.tasks || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="Production Orders"
        subtitle="All workshop jobs linked to confirmed customer orders, measurements, designs & materials"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/production/orders/create')}><PlusCircle size={15} /> Create Production Order</button>}
      />
      <ProductionNav />
      <DataTable
        rows={tasks}
        exportName="production-orders.csv"
        columns={[
          { header: 'Prod ID', accessor: 'production_code', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/production/orders/${r.id}`)}>{r.production_code}</button> },
          { header: 'Order ID', accessor: 'order_no', render: (r) => <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/orders/${r.order_id}`)}>{r.order_no}</button> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment_name' },
          { header: 'Qty', accessor: 'quantity' },
          { header: 'Tailor', accessor: 'tailor_name', render: (r) => r.tailor_name || <button type="button" className="om-link" onClick={() => navigate('/production/assign-tailor')}>Assign</button> },
          { header: 'Stage', accessor: 'current_stage', render: (r) => <StatusBadge status={r.current_stage} /> },
          { header: 'Due Date', accessor: 'expected_date' },
          { header: 'Progress', accessor: 'progress_pct', render: (r) => <strong>{r.progress_pct}%</strong> },
          { header: 'Priority', accessor: 'priority', render: (r) => <StatusBadge status={r.priority} /> },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 3 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/orders/${r.id}`)} title="Details"><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/production/orders/${r.id}/edit`)} title="Edit"><Edit size={13} /></button>
                <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/production/tracking/${r.id}`)} title="7-Stage Tracking"><Workflow size={13} /></button>
              </div>
            ),
          },
        ]}
      />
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
