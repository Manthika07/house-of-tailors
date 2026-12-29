import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import OrderNav from './OrderNav';
import './orders.css';

const WORKFLOW_STAGES = [
  'Order Created',
  'Order Confirmation',
  'Material Preparation',
  'Fabric Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Ready for Delivery',
  'Delivered',
  'Completed',
];

// ---------------- SCREEN 05: WORKFLOW & TRACKING ----------------
export function OrderTrackingScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [tailors, setTailors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const today = new Date().toISOString().slice(0, 10);

  const load = () => {
    api.get('/api/orders').then((d) => setOrders((d.orders || []).filter((o) => o.status !== 'Cancelled'))).catch(() => {});
    api.get('/api/employees').then((d) => setTailors((d.employees || []).filter((e) => e.role === 'Tailor' || e.role === 'Production Staff')));
  };
  useEffect(() => { load(); }, []);

  async function moveStage(order, stage, tailorId = undefined) {
    await api.patch(`/api/orders/${order.id}/workflow`, { stage, tailorId });
    setFeedback(`${order.order_no} moved to "${stage}".`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  return (
    <div>
      <PageHeader
        title="Order Workflow & Tracking"
        subtitle="10-stage visual production pipeline from Order Created to Completed"
      />
      <OrderNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {orders.map((o) => {
          const curIdx = Math.max(0, WORKFLOW_STAGES.indexOf(o.workflow_stage || 'Order Created'));
          const isDelayed = o.due_date < today && !['Delivered', 'Completed'].includes(o.status);

          return (
            <div key={o.id} className="hot-card" style={isDelayed ? { borderColor: '#FECACA' } : undefined}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: '0.85rem' }}>
                <div>
                  <button type="button" className="om-link" style={{ fontSize: '1rem' }} onClick={() => navigate(`/orders/${o.id}`)}>
                    {o.order_no}
                  </button>
                  <span style={{ marginLeft: 10, fontWeight: 600 }}>{o.customer_name}</span>
                  <span style={{ marginLeft: 8, color: '#6B6A65', fontSize: '0.84rem' }}>· {o.garment_type}</span>
                  {isDelayed && (
                    <span className="badge badge-red" style={{ marginLeft: 8 }}>
                      <AlertTriangle size={12} style={{ marginRight: 4 }} /> Delayed (Due {o.due_date})
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    value={o.assigned_tailor_id || ''}
                    onChange={(e) => moveStage(o, o.workflow_stage || 'Order Created', e.target.value)}
                    style={{ height: 32, borderRadius: 6, border: '1px solid #E8E5DE', fontSize: '0.78rem' }}
                  >
                    <option value="">-- Assign Tailor --</option>
                    {tailors.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                  </select>
                  <StatusBadge status={o.status} />
                </div>
              </div>

              <div className="om-workflow-track">
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const cls = idx < curIdx ? 'done' : idx === curIdx ? 'current' : '';
                  return (
                    <button
                      key={stage}
                      type="button"
                      className={`om-stage-node ${cls}`}
                      onClick={() => moveStage(o, stage)}
                      title={`Move ${o.order_no} to ${stage}`}
                    >
                      <span className="om-stage-dot">{idx < curIdx ? '✓' : idx + 1}</span>
                      <span>{stage}</span>
                    </button>
                  );
                })}
              </div>
              <div style={{ marginTop: 8, fontSize: '0.76rem', color: '#6B6A65', display: 'flex', justifyContent: 'space-between' }}>
                <span>Current Stage: <strong>{o.workflow_stage || 'Order Created'}</strong> · Progress: <strong>{Math.round(((curIdx + 1) / WORKFLOW_STAGES.length) * 100)}%</strong></span>
                <span>Due: <strong>{o.due_date}</strong> · Tailor: <strong>{o.tailor_name || 'Unassigned'}</strong></span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- SCREEN 06: DUE & OVERDUE ORDERS ----------------
export function DueOrdersScreen({ overdueOnly = false }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [newDue, setNewDue] = useState('');
  const [delayReason, setDelayReason] = useState('');

  const load = () => api.get('/api/orders/due').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  async function saveDeadline() {
    if (!editing) return;
    await api.put(`/api/orders/${editing.id}`, { dueDate: newDue, delayReason });
    setEditing(null);
    load();
  }

  if (!data) return <div className="hot-card">Loading delivery deadlines...</div>;

  const sections = overdueOnly
    ? [{ title: 'Overdue Orders', list: data.overdue, danger: true }]
    : [
        { title: 'Overdue Orders', list: data.overdue, danger: true },
        { title: 'Due Today', list: data.dueToday },
        { title: 'Due Tomorrow', list: data.dueTomorrow },
        { title: 'Due This Week', list: data.dueThisWeek },
        { title: 'Upcoming Orders', list: data.upcoming },
      ];

  return (
    <div>
      <PageHeader
        title={overdueOnly ? 'Overdue Orders' : 'Due & Overdue Orders'}
        subtitle={`Deadline monitoring as of ${data.today} — update deadlines and record delay reasons`}
      />
      <OrderNav />

      {sections.map((sec) => (
        <div key={sec.title} className="hot-card" style={{ marginBottom: '1rem', ...(sec.danger ? { borderColor: '#FECACA', background: '#FFFAFA' } : {}) }}>
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.98rem', color: sec.danger ? '#991B1B' : '#171717' }}>
            {sec.title} ({sec.list.length})
          </h3>
          {sec.list.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.83rem', margin: 0 }}>No orders in this deadline window.</p>
          ) : (
            <div className="hot-table-wrap">
              <table className="hot-table">
                <thead><tr><th>Order No.</th><th>Customer</th><th>Garment</th><th>Tailor</th><th>Due Date</th><th>Delay</th><th>Status</th><th>Reason</th><th>Action</th></tr></thead>
                <tbody>
                  {sec.list.map((o) => (
                    <tr key={o.id}>
                      <td><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button></td>
                      <td>{o.customer_name}</td>
                      <td>{o.garment_type}</td>
                      <td>{o.tailor_name || 'Unassigned'}</td>
                      <td><strong>{o.due_date}</strong></td>
                      <td>{o.delay_days > 0 ? <span className="badge badge-red">{o.delay_days} days late</span> : 'On Track'}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{o.delay_reason || '—'}</td>
                      <td>
                        <button type="button" className="btn-outline btn-sm" onClick={() => { setEditing(o); setNewDue(o.due_date); setDelayReason(o.delay_reason || ''); }}>
                          Update Deadline
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}

      {editing && (
        <div className="hot-modal-backdrop">
          <div className="hot-modal">
            <h3 style={{ marginTop: 0 }}>Update Deadline — {editing.order_no}</h3>
            <div className="hot-field" style={{ marginBottom: 10 }}>
              <label>New Expected Delivery Date</label>
              <input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
            </div>
            <div className="hot-field" style={{ marginBottom: 14 }}>
              <label>Delay Reason / Note</label>
              <textarea rows={3} value={delayReason} onChange={(e) => setDelayReason(e.target.value)} placeholder="Explain reason for reschedule or delay..." />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setEditing(null)}>Cancel</button>
              <button type="button" className="btn-gold" onClick={saveDeadline}>Save Deadline</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- SCREEN 07: ORDER HISTORY ----------------
export function OrderHistoryScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ orders: [], statusHistory: [] });
  useEffect(() => {
    api.get('/api/orders/history').then(setData).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Order History" subtitle="Completed, delivered, cancelled orders and historical status changes" />
      <OrderNav />

      <div style={{ marginBottom: '1rem' }}>
        <DataTable
          rows={data.orders}
          exportName="order-history.csv"
          columns={[
            { header: 'Order No.', accessor: 'order_no', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/orders/${r.id}`)}>{r.order_no}</button> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Garment', accessor: 'garment_type' },
            { header: 'Order Date', accessor: 'order_date' },
            { header: 'Due Date', accessor: 'due_date' },
            { header: 'Total', accessor: 'total_amount', render: (r) => formatLKR(r.total_amount) },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Status Change Audit Timeline</h3>
        <DataTable
          rows={data.statusHistory}
          exportName="order-status-history.csv"
          columns={[
            { header: 'Order No.', accessor: 'order_no' },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'From', accessor: 'from_status' },
            { header: 'To', accessor: 'to_status', render: (r) => <StatusBadge status={r.to_status} /> },
            { header: 'Changed By', accessor: 'changed_by' },
            { header: 'Note', accessor: 'note' },
            { header: 'Timestamp', accessor: 'created_at' },
          ]}
        />
      </div>
    </div>
  );
}

// ---------------- SCREEN 08: ARCHIVED ORDERS ----------------
export function ArchivedOrdersScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [feedback, setFeedback] = useState('');

  const load = () => api.get('/api/orders/archived').then((d) => setOrders(d.orders || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function restore(order) {
    await api.patch(`/api/orders/${order.id}/restore`, {});
    setFeedback(`Order ${order.order_no} restored to All Orders.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  return (
    <div>
      <PageHeader
        title="Archived Orders"
        subtitle="Retained historical orders — archived orders cannot be permanently deleted by ordinary users"
      />
      <OrderNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <DataTable
        rows={orders}
        exportName="archived-orders.csv"
        emptyText="No archived orders found."
        columns={[
          { header: 'Order No.', accessor: 'order_no', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/orders/${r.id}`)}>{r.order_no}</button> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Original Status', accessor: 'original_status', render: (r) => <StatusBadge status={r.original_status || r.status} /> },
          { header: 'Archive Date', accessor: 'archived_at' },
          { header: 'Archived By', accessor: 'archived_by' },
          { header: 'Archive Reason', accessor: 'archive_reason' },
          {
            header: 'Action',
            render: (r) => (
              <button type="button" className="btn-gold btn-sm" onClick={() => restore(r)}>
                <RotateCcw size={13} /> Restore
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
