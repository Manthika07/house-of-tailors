import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, DollarSign, MapPin, UserCheck, XCircle } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import DeliveryNav from './DeliveryNav';

// SCREEN 04: SCHEDULE
export function DeliveryScheduleScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/deliveries').then((d) => setRows(d.deliveries || []));
  }, []);
  return (
    <div>
      <PageHeader title="Delivery Schedule" subtitle="Planned branch pickups and doorstep delivery time slots" />
      <DeliveryNav />
      <div className="hot-grid-3">
        {rows.map((d) => (
          <div key={d.id} className="hot-card" style={d.is_overdue ? { borderColor: '#FECACA' } : undefined}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}><Calendar size={14} style={{ verticalAlign: 'middle' }} /> {d.scheduled_date} · {d.scheduled_time}</strong>
              <StatusBadge status={d.status} />
            </div>
            <button type="button" className="om-link" onClick={() => navigate(`/deliveries/${d.id}`)}>{d.delivery_no}</button>
            <div style={{ fontWeight: 600, marginTop: 4 }}>{d.customer_name} ({d.delivery_type})</div>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{d.address || d.branch} · {d.delivery_person || 'Unassigned'}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// SCREEN 05: ASSIGN STAFF
export function AssignDeliveryStaffScreen() {
  const [deliveries, setDeliveries] = useState([]);
  const [staff, setStaff] = useState([]);
  const [delId, setDelId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [vehicle, setVehicle] = useState('Delivery Van - WP-KA-1977');
  const [feedback, setFeedback] = useState('');

  const load = () => {
    api.get('/api/deliveries').then((d) => {
      setDeliveries(d.deliveries || []);
      if (!delId && d.deliveries?.[0]) setDelId(d.deliveries[0].id);
    });
    api.get('/api/employees').then((d) => {
      const list = (d.employees || []).filter((e) => e.role === 'Delivery Staff' || e.role === 'Manager' || e.role === 'Administrator');
      setStaff(list);
      if (!staffId && list[0]) setStaffId(list[0].id);
    });
  };
  useEffect(() => { load(); }, []);

  async function assign(e) {
    e.preventDefault();
    const s = staff.find((x) => x.id === staffId);
    await api.post(`/api/deliveries/${delId}/assign`, { staffId, staffName: s?.full_name || 'Staff', vehicle });
    setFeedback(`Assigned ${s?.full_name} to delivery.`);
    load();
  }

  return (
    <div>
      <PageHeader title="Assign Delivery Staff" subtitle="Allocate drivers and collection staff with preserved assignment history" />
      <DeliveryNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        {staff.map((s) => (
          <div key={s.id} className="hot-card" onClick={() => setStaffId(s.id)} style={{ cursor: 'pointer', borderColor: staffId === s.id ? '#C49A3A' : undefined, background: staffId === s.id ? '#FAF5E8' : undefined }}>
            <strong style={{ color: '#9B7520' }}>{s.emp_code}</strong>
            <h3 style={{ margin: '0.2rem 0', fontSize: '1rem' }}>{s.full_name}</h3>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65' }}>{s.role} · {s.phone}</div>
          </div>
        ))}
      </div>
      <form className="hot-card" onSubmit={assign}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Delivery Job</label><select value={delId} onChange={(e) => setDelId(e.target.value)}>{deliveries.map((d) => <option key={d.id} value={d.id}>{d.delivery_no} · {d.customer_name} ({d.delivery_type})</option>)}</select></div>
          <div className="hot-field"><label>Vehicle / Route</label><input value={vehicle} onChange={(e) => setVehicle(e.target.value)} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: 12 }}><UserCheck size={15} /> Assign Staff</button>
      </form>
    </div>
  );
}

// SCREEN 06: MANUAL DELIVERY TRACKING (NO FAKE GPS)
export function DeliveryTrackingScreen({ deliveryId = null }) {
  const [rows, setRows] = useState([]);
  const [selId, setSelId] = useState(deliveryId || '');
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({ status: 'Out for Delivery', locationNote: '', eta: '', notes: '' });
  const [feedback, setFeedback] = useState('');

  const loadList = () => {
    api.get('/api/deliveries').then((d) => {
      setRows(d.deliveries || []);
      if (!selId && d.deliveries?.[0]) setSelId(deliveryId || d.deliveries[0].id);
    });
  };
  const loadDetail = (id) => {
    if (!id) return;
    api.get(`/api/deliveries/${id}`).then(setDetail);
  };
  useEffect(() => { loadList(); }, [deliveryId]);
  useEffect(() => { loadDetail(selId); }, [selId]);

  async function updateTrack(e) {
    e.preventDefault();
    await api.post(`/api/deliveries/${selId}/track`, form);
    setFeedback('Manual tracking update recorded.');
    setForm({ ...form, locationNote: '', notes: '' });
    loadDetail(selId);
    loadList();
  }

  return (
    <div>
      <PageHeader title="Delivery Tracking" subtitle="Manual status & location tracking log (live GPS integration is optional and not active)" />
      <DeliveryNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <div className="hot-card" style={{ marginBottom: '1rem' }}>
        <label style={{ fontWeight: 600, fontSize: '0.84rem', marginRight: 10 }}>Select Delivery:</label>
        <select value={selId} onChange={(e) => setSelId(e.target.value)} style={{ height: 36, minWidth: 300, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.7rem' }}>
          {rows.map((d) => <option key={d.id} value={d.id}>{d.delivery_no} · {d.customer_name} ({d.status})</option>)}
        </select>
      </div>

      {detail && (
        <div className="hot-grid-2">
          <form className="hot-card" onSubmit={updateTrack}>
            <h3 style={{ marginTop: 0 }}>Post Tracking Update</h3>
            <div className="hot-field" style={{ marginBottom: 8 }}>
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {['Scheduled', 'Assigned', 'Ready for Dispatch', 'Out for Delivery', 'Arrived', 'Ready for Pickup', 'Rescheduled', 'Returned to Branch'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Current Location / Checkpoint</label><input value={form.locationNote} onChange={(e) => setForm({ ...form, locationNote: e.target.value })} placeholder="e.g. Ward Place / Flagship Desk" /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Estimated Arrival (ETA)</label><input value={form.eta} onChange={(e) => setForm({ ...form, eta: e.target.value })} placeholder="e.g. 16:15" /></div>
            <div className="hot-field" style={{ marginBottom: 12 }}><label>Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <button type="submit" className="btn-gold"><MapPin size={15} /> Update Tracking</button>
          </form>

          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Tracking Timeline — {detail.delivery.delivery_no}</h3>
            {detail.events.map((ev) => (
              <div key={ev.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
                <StatusBadge status={ev.status} /> <strong style={{ marginLeft: 8 }}>{ev.location_note}</strong>
                <div>{ev.notes}</div>
                <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{ev.recorded_by} · {ev.created_at}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// SCREEN 07: PICKUP MANAGEMENT
export function PickupManagementScreen() {
  const [rows, setRows] = useState([]);
  const [modal, setModal] = useState(null);
  const [receivedBy, setReceivedBy] = useState('');
  const [feedback, setFeedback] = useState('');
  const load = () => api.get('/api/deliveries?type=Customer%20Pickup').then((d) => setRows(d.deliveries || []));
  useEffect(() => { load(); }, []);

  async function confirm(e) {
    e.preventDefault();
    await api.post(`/api/deliveries/${modal.id}/confirm`, { receivedBy, verificationMethod: 'Branch ID / Phone Verification' });
    setModal(null);
    setReceivedBy('');
    setFeedback('Customer collection confirmed.');
    load();
  }

  return (
    <div>
      <PageHeader title="Pickup Management" subtitle="Manage branch garment collections and customer handover acknowledgements" />
      <DeliveryNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <DataTable
        rows={rows}
        exportName="pickups.csv"
        columns={[
          { header: 'Pickup ID', accessor: 'delivery_no', render: (r) => <strong>{r.delivery_no}</strong> },
          { header: 'Order ID', accessor: 'order_no' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Scheduled', accessor: 'scheduled_date' },
          { header: 'Order Balance', render: (r) => formatLKR(r.order_balance) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          { header: 'Action', render: (r) => r.status !== 'Collected' ? <button type="button" className="btn-gold btn-sm" onClick={() => { setModal(r); setReceivedBy(r.customer_name); }}>Confirm Collection</button> : 'Collected' },
        ]}
      />
      {modal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" onSubmit={confirm}>
            <h3 style={{ marginTop: 0 }}>Confirm Collection — {modal.delivery_no}</h3>
            <div className="hot-field" style={{ marginBottom: 12 }}><label>Collected By *</label><input required value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} /></div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn-gold">Confirm Handover</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// SCREEN 08: DOORSTEP DELIVERY
export function DoorstepDeliveryScreen() {
  const [rows, setRows] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null);
  const [failModal, setFailModal] = useState(null);
  const [receivedBy, setReceivedBy] = useState('');
  const [failReason, setFailReason] = useState('Customer Not Available');
  const [failNotes, setFailNotes] = useState('');
  const [feedback, setFeedback] = useState('');
  const load = () => api.get('/api/deliveries?type=Doorstep%20Delivery').then((d) => setRows(d.deliveries || []));
  useEffect(() => { load(); }, []);

  async function confirm(e) {
    e.preventDefault();
    await api.post(`/api/deliveries/${confirmModal.id}/confirm`, { receivedBy, verificationMethod: 'Proof of Delivery' });
    setConfirmModal(null);
    setFeedback('Doorstep delivery confirmed with proof of delivery.');
    load();
  }

  async function markFailed(e) {
    e.preventDefault();
    await api.post(`/api/deliveries/${failModal.id}/fail`, { failureReason: failReason, notes: failNotes });
    setFailModal(null);
    setFailNotes('');
    setFeedback('Failed delivery attempt recorded.');
    load();
  }

  return (
    <div>
      <PageHeader title="Doorstep Delivery" subtitle="Dispatch, proof of delivery confirmation, and failed delivery handling" />
      <DeliveryNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <DataTable
        rows={rows}
        exportName="doorstep-deliveries.csv"
        columns={[
          { header: 'Delivery ID', accessor: 'delivery_no', render: (r) => <strong>{r.delivery_no}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Address', accessor: 'address' },
          { header: 'Driver', accessor: 'delivery_person' },
          { header: 'Date', accessor: 'scheduled_date' },
          { header: 'Fee', accessor: 'total_charge', render: (r) => formatLKR(r.total_charge) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            render: (r) => r.status !== 'Delivered' && (
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn-gold btn-sm" onClick={() => { setConfirmModal(r); setReceivedBy(r.customer_name); }}><CheckCircle2 size={13} /> Proof</button>
                <button type="button" className="btn-outline btn-sm" style={{ color: '#991B1B' }} onClick={() => setFailModal(r)}><XCircle size={13} /> Fail</button>
              </div>
            ),
          },
        ]}
      />
      {confirmModal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" onSubmit={confirm}>
            <h3 style={{ marginTop: 0 }}>Proof of Delivery — {confirmModal.delivery_no}</h3>
            <div className="hot-field" style={{ marginBottom: 12 }}><label>Received By *</label><input required value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} /></div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setConfirmModal(null)}>Cancel</button>
              <button type="submit" className="btn-gold">Confirm Delivered</button>
            </div>
          </form>
        </div>
      )}
      {failModal && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" onSubmit={markFailed}>
            <h3 style={{ marginTop: 0, color: '#991B1B' }}>Mark Delivery Failed — {failModal.delivery_no}</h3>
            <div className="hot-field" style={{ marginBottom: 8 }}>
              <label>Failure Reason *</label>
              <select value={failReason} onChange={(e) => setFailReason(e.target.value)}>
                <option>Customer Not Available</option><option>Incorrect Address</option><option>Customer Refused Delivery</option><option>Unable to Contact Customer</option><option>Vehicle / Transport Issue</option><option>Other</option>
              </select>
            </div>
            <div className="hot-field" style={{ marginBottom: 12 }}><label>Notes</label><textarea rows={2} value={failNotes} onChange={(e) => setFailNotes(e.target.value)} /></div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setFailModal(null)}>Cancel</button>
              <button type="submit" className="btn-dark">Record Failure</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// SCREEN 09: CHARGES
export function DeliveryChargesScreen() {
  const [rows, setRows] = useState([]);
  const [selId, setSelId] = useState('');
  const [form, setForm] = useState({ baseCharge: 0, distanceCharge: 0, additionalCharge: 0, discount: 0, tax: 0, paidAmount: 0, paymentStatus: 'Unpaid' });
  const [feedback, setFeedback] = useState('');
  const load = () => {
    api.get('/api/deliveries').then((d) => {
      const list = d.deliveries || [];
      setRows(list);
      const cur = list.find((x) => x.id === selId) || list[0];
      if (cur) {
        setSelId(cur.id);
        setForm({ baseCharge: cur.base_charge || 0, distanceCharge: cur.distance_charge || 0, additionalCharge: cur.additional_charge || 0, discount: cur.discount || 0, tax: cur.tax || 0, paidAmount: cur.paid_amount || 0, paymentStatus: cur.payment_status || 'Unpaid' });
      }
    });
  };
  useEffect(() => { load(); }, []);

  const total = Math.max(0, Number(form.baseCharge) + Number(form.distanceCharge) + Number(form.additionalCharge) - Number(form.discount) + Number(form.tax));

  async function save(e) {
    e.preventDefault();
    await api.put(`/api/deliveries/${selId}/charges`, form);
    setFeedback(`Delivery charges saved (${formatLKR(total)}).`);
    load();
  }

  return (
    <div>
      <PageHeader title="Delivery Charges" subtitle="Base + Distance + Additional − Discount + Tax (independent payment status)" />
      <DeliveryNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <form className="hot-card" onSubmit={save}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Delivery</label>
            <select value={selId} onChange={(e) => {
              setSelId(e.target.value);
              const cur = rows.find((x) => x.id === e.target.value);
              if (cur) setForm({ baseCharge: cur.base_charge || 0, distanceCharge: cur.distance_charge || 0, additionalCharge: cur.additional_charge || 0, discount: cur.discount || 0, tax: cur.tax || 0, paidAmount: cur.paid_amount || 0, paymentStatus: cur.payment_status || 'Unpaid' });
            }}>
              {rows.map((r) => <option key={r.id} value={r.id}>{r.delivery_no} · {r.customer_name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Payment Status</label><select value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}><option>Unpaid</option><option>Partially Paid</option><option>Paid</option><option>Waived</option><option>Refunded</option></select></div>
          <div className="hot-field"><label>Base Charge</label><input type="number" value={form.baseCharge} onChange={(e) => setForm({ ...form, baseCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Distance Charge</label><input type="number" value={form.distanceCharge} onChange={(e) => setForm({ ...form, distanceCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Additional Charge</label><input type="number" value={form.additionalCharge} onChange={(e) => setForm({ ...form, additionalCharge: e.target.value })} /></div>
          <div className="hot-field"><label>Discount</label><input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
          <div className="hot-field"><label>Tax</label><input type="number" value={form.tax} onChange={(e) => setForm({ ...form, tax: e.target.value })} /></div>
          <div className="hot-field"><label>Paid Amount</label><input type="number" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} /></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 12, borderTop: '1px solid #E8E5DE' }}>
          <div style={{ fontSize: '1.1rem' }}>Total Delivery Fee: <strong>{formatLKR(total)}</strong></div>
          <button type="submit" className="btn-gold"><DollarSign size={15} /> Save Fee</button>
        </div>
      </form>
    </div>
  );
}

// SCREEN 10: HISTORY
export function DeliveryHistoryScreen() {
  const [data, setData] = useState({ deliveries: [], events: [] });
  useEffect(() => {
    api.get('/api/deliveries/history').then(setData).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Delivery History" subtitle="Complete fulfilment records and tracking event audit log" />
      <DeliveryNav />
      <DataTable
        rows={data.events}
        exportName="delivery-history.csv"
        columns={[
          { header: 'Delivery ID', accessor: 'delivery_no', render: (r) => <strong>{r.delivery_no}</strong> },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          { header: 'Location', accessor: 'location_note' },
          { header: 'Notes', accessor: 'notes' },
          { header: 'By', accessor: 'recorded_by' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}
