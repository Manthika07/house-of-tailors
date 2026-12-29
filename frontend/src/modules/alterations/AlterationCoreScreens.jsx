import { useEffect, useState } from 'react';
import { ClipboardCheck, DollarSign, Edit, Eye, PlusCircle, Scissors } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import AlterationNav from './AlterationNav';

const ALT_TYPES = [
  'Trouser Length Adjustment', 'Waist Adjustment', 'Trouser Tapering', 'Shirt Sleeve Adjustment',
  'Suit Jacket Adjustment', 'Shoulder Adjustment', 'Dress Length Adjustment', 'Bust Adjustment',
  'Blouse Adjustment', 'Skirt Length Adjustment', 'Fitting Correction', 'Button Replacement',
  'Zip Replacement', 'Stitching Repair', 'Fabric Repair', 'Custom Modification',
];

export function AllAlterationsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');

  const load = () => {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    api.get(`/api/alterations${q}`).then((d) => setRows(d.alterations || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [statusFilter]);

  return (
    <div>
      <PageHeader title="All Alterations" subtitle="Central register of all garment corrections with separate alteration & payment statuses" actions={<button type="button" className="btn-gold" onClick={() => navigate('/alterations/create')}><PlusCircle size={15} /> Create Alteration</button>} />
      <AlterationNav />
      <DataTable
        rows={rows}
        exportName="alterations.csv"
        filterSlot={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.6rem' }}>
            <option value="">All Statuses</option>
            {['Draft', 'Requested', 'Under Assessment', 'Awaiting Customer Approval', 'Approved', 'Assigned', 'In Progress', 'Quality Inspection', 'Rework Required', 'Ready for Collection', 'Delivered / Collected', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
        columns={[
          { header: 'Alt ID', accessor: 'alteration_no', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/alterations/${r.id}`)}>{r.alteration_no}</button> },
          { header: 'Order ID', accessor: 'order_no', render: (r) => <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/orders/${r.order_id}`)}>{r.order_no}</button> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Garment', accessor: 'garment' },
          { header: 'Type', accessor: 'alteration_type' },
          { header: 'Tailor', accessor: 'tailor_name', render: (r) => r.tailor_name || 'Unassigned' },
          { header: 'Due Date', accessor: 'deadline' },
          { header: 'Charges', accessor: 'charge', render: (r) => formatLKR(r.charge) },
          { header: 'Payment', accessor: 'payment_status', render: (r) => <StatusBadge status={r.payment_status} /> },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 3 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/alterations/${r.id}`)} title="View"><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/alterations/${r.id}/edit`)} title="Edit"><Edit size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/alterations/assessment')} title="Assess"><ClipboardCheck size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/alterations/charges')} title="Charges"><DollarSign size={13} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AlterationFormScreen({ altId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(altId);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({
    orderId: '',
    garment: '',
    alterationType: 'Fitting Correction',
    reason: '',
    requirements: '',
    urgency: 'Normal',
    garmentCondition: 'Good',
    chargeType: 'Chargeable',
    charge: 1500,
    deadline: '2027-01-08',
    appointmentDate: '2027-01-03',
    appointmentTime: '11:00',
  });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (!isEdit && d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id, garment: d.orders[0].garment_type }));
    });
    if (isEdit) {
      api.get(`/api/alterations/${altId}`).then(({ alteration: a }) => {
        setForm({
          orderId: a.order_id,
          garment: a.garment,
          alterationType: a.alteration_type || 'Fitting Correction',
          reason: a.reason || '',
          requirements: a.requirements || '',
          urgency: a.urgency || 'Normal',
          garmentCondition: a.garment_condition || 'Good',
          chargeType: a.charge_type || 'Chargeable',
          charge: a.charge || 0,
          deadline: a.deadline || '',
          appointmentDate: a.appointment_date || '',
          appointmentTime: a.appointment_time || '',
        });
      });
    }
  }, [altId, isEdit]);

  async function save(status = 'Requested') {
    if (isEdit) {
      await api.put(`/api/alterations/${altId}`, { ...form, status });
      navigate(`/alterations/${altId}`);
    } else {
      const res = await api.post('/api/alterations', { ...form, status });
      navigate(status === 'Under Assessment' ? '/alterations/assessment' : `/alterations/${res.alteration.id}`);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Alteration Request' : 'Create Alteration Request'} subtitle="Linked to original customer & order without overwriting original production history" />
      <AlterationNav />
      <div className="hot-card">
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Original Customer Order *</label>
            <select value={form.orderId} disabled={isEdit} onChange={(e) => {
              const o = orders.find((x) => x.id === e.target.value);
              setForm({ ...form, orderId: e.target.value, garment: o?.garment_type || '' });
            }}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name} ({o.garment_type})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Garment</label><input value={form.garment} onChange={(e) => setForm({ ...form, garment: e.target.value })} /></div>
          <div className="hot-field">
            <label>Alteration Type</label>
            <select value={form.alterationType} onChange={(e) => setForm({ ...form, alterationType: e.target.value })}>
              {ALT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Charge Type</label>
            <select value={form.chargeType} onChange={(e) => setForm({ ...form, chargeType: e.target.value })}>
              <option value="Chargeable">Chargeable</option>
              <option value="Warranty / Free">Warranty / Free</option>
            </select>
          </div>
          <div className="hot-field"><label>Estimated Charge (LKR)</label><input type="number" disabled={form.chargeType === 'Warranty / Free'} value={form.chargeType === 'Warranty / Free' ? 0 : form.charge} onChange={(e) => setForm({ ...form, charge: e.target.value })} /></div>
          <div className="hot-field"><label>Urgency</label><select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}><option>Normal</option><option>High</option><option>Urgent</option></select></div>
          <div className="hot-field"><label>Expected Completion</label><input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></div>
          <div className="hot-field"><label>Garment Condition</label><input value={form.garmentCondition} onChange={(e) => setForm({ ...form, garmentCondition: e.target.value })} /></div>
          <div className="hot-field full"><label>Requested Changes / Description *</label><textarea rows={3} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} required /></div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!isEdit && <button type="button" className="btn-outline" onClick={() => save('Draft')}>Save as Draft</button>}
          <button type="button" className="btn-gold" onClick={() => save('Requested')}><Scissors size={15} /> Submit Request</button>
          {!isEdit && <button type="button" className="btn-dark" onClick={() => save('Under Assessment')}>Submit & Assess</button>}
        </div>
      </div>
    </div>
  );
}

export function AlterationDetailScreen({ altId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get(`/api/alterations/${altId}`).then(setData).catch(() => {});
  }, [altId]);
  if (!data) return <div className="hot-card">Loading alteration details...</div>;
  const { alteration: a, assignments, history } = data;

  return (
    <div>
      <PageHeader
        title={`${a.alteration_no} — ${a.garment}`}
        subtitle={`Order ${a.order_no} · Customer: ${a.customer_name} · ${a.alteration_type}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={a.status} />
            <StatusBadge status={a.payment_status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/alterations/${a.id}/edit`)}>Edit</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/alterations/assessment')}>Assess</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/alterations/charges')}>Charges</button>
          </div>
        }
      />
      <AlterationNav />
      <div className="hot-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><p><strong>Customer:</strong> {a.customer_name}</p><p><strong>Phone:</strong> {a.customer_phone}</p><p><strong>Original Order:</strong> {a.order_no}</p></div>
        <div className="hot-card"><p><strong>Tailor:</strong> {a.tailor_name || 'Unassigned'}</p><p><strong>Deadline:</strong> {a.deadline}</p><p><strong>QC Status:</strong> <StatusBadge status={a.qc_status} /></p></div>
        <div className="hot-card"><p><strong>Charge Type:</strong> {a.charge_type}</p><p><strong>Total:</strong> {formatLKR(a.charge)}</p><p><strong>Paid:</strong> {formatLKR(a.paid_amount)}</p></div>
      </div>
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Requested Corrections</h3>
          <p>{a.requirements}</p>
          {a.assessment_notes && <p><strong>Assessment Notes:</strong> {a.assessment_notes}</p>}
          {assignments.length > 0 && (
            <>
              <h4>Assignment History</h4>
              {assignments.map((x) => <div key={x.id} style={{ fontSize: '0.82rem', padding: '0.3rem 0', borderBottom: '1px solid #F0EDE6' }}><strong>{x.tailor_name}</strong> · {x.assigned_at}</div>)}
            </>
          )}
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Activity Timeline</h3>
          {history.map((h) => (
            <div key={h.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <strong>{h.action}</strong> · {h.note}
              <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{h.actor} · {h.created_at}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
