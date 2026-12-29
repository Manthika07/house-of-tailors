import { useEffect, useState } from 'react';
import { Edit, Eye, MapPin, PlusCircle, Truck } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import DeliveryNav from './DeliveryNav';

export function AllDeliveriesScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');

  const load = () => {
    const q = typeFilter ? `?type=${encodeURIComponent(typeFilter)}` : '';
    api.get(`/api/deliveries${q}`).then((d) => setRows(d.deliveries || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [typeFilter]);

  return (
    <div>
      <PageHeader title="All Deliveries" subtitle="Manage branch pickups and doorstep deliveries with independent payment status" actions={<button type="button" className="btn-gold" onClick={() => navigate('/deliveries/create')}><PlusCircle size={15} /> Create Delivery</button>} />
      <DeliveryNav />
      <DataTable
        rows={rows}
        exportName="deliveries.csv"
        filterSlot={
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
            <option value="">All Methods</option>
            <option value="Customer Pickup">Customer Pickup</option>
            <option value="Doorstep Delivery">Doorstep Delivery</option>
          </select>
        }
        columns={[
          { header: 'Delivery ID', accessor: 'delivery_no', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/deliveries/${r.id}`)}>{r.delivery_no}</button> },
          { header: 'Order ID', accessor: 'order_no', render: (r) => <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/orders/${r.order_id}`)}>{r.order_no}</button> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Method', accessor: 'delivery_type' },
          { header: 'Destination', render: (r) => r.address || r.branch },
          { header: 'Scheduled', accessor: 'scheduled_date' },
          { header: 'Staff', accessor: 'delivery_person', render: (r) => r.delivery_person || 'Unassigned' },
          { header: 'Fee', accessor: 'total_charge', render: (r) => formatLKR(r.total_charge) },
          { header: 'Payment', accessor: 'payment_status', render: (r) => <StatusBadge status={r.payment_status} /> },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 3 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/deliveries/${r.id}`)}><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/deliveries/${r.id}/edit`)}><Edit size={13} /></button>
                <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/deliveries/tracking/${r.id}`)}><MapPin size={13} /></button>
              </div>
            ),
          },
        ]}
      />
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
