import { useEffect, useState } from 'react';
import { Calendar, CreditCard, Edit, PlusCircle, Printer, Ruler } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import CustomerNav from './CustomerNav';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'personal', label: 'Personal Information' },
  { id: 'contact', label: 'Contact & Address' },
  { id: 'measurements', label: 'Measurements' },
  { id: 'orders', label: 'Orders' },
  { id: 'preferences', label: 'Designs & Preferences' },
  { id: 'payments', label: 'Payments' },
  { id: 'alterations', label: 'Alterations' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'deliveries', label: 'Delivery History' },
  { id: 'notes', label: 'Customer Notes' },
  { id: 'activity', label: 'Activity Timeline' },
];

export default function CustomerProfileScreen({ customerId, initialTab = 'overview' }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(initialTab);
  const [noteText, setNoteText] = useState('');

  const load = () => api.get(`/api/customers/${customerId}`).then(setData).catch(() => {});
  useEffect(() => { setTab(initialTab); load(); }, [customerId, initialTab]);

  if (!data) return <div className="hot-card">Loading central customer profile...</div>;
  const { customer: c, orders, measurements, payments, alterations, appointments, deliveries, activities } = data;
  const initials = String(c.full_name || 'C').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  async function addNote(e) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await api.post(`/api/customers/${customerId}/notes`, { note: noteText });
    setNoteText('');
    load();
  }

  async function setDefaultMeasurement(meaId) {
    await api.patch(`/api/customers/measurements/${meaId}/default`, {});
    load();
  }

  return (
    <div>
      <PageHeader title="Customer Profile" subtitle="Central 360° CRM record linking orders, measurements, payments, alterations & appointments" />
      <CustomerNav />

      {/* Profile Header Card */}
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #171717, #3A2E14)', color: '#C49A3A', fontSize: '1.35rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {initials}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontFamily: "'Montserrat', sans-serif", fontSize: '1.25rem' }}>{c.full_name}</h2>
              <StatusBadge status={c.status} />
              <StatusBadge status={c.customer_type} />
            </div>
            <div style={{ fontSize: '0.84rem', color: '#6B6A65', marginTop: 4 }}>
              <strong>{c.customer_code}</strong> · {c.phone} · {c.email || 'No email'} · Customer since {String(c.created_at).slice(0, 10)}
            </div>
          </div>
        </div>

        <div className="hot-actions-row">
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}/edit`)}><Edit size={14} /> Edit Profile</button>
          <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/orders/create')}><PlusCircle size={14} /> Create Order</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/new')}><Ruler size={14} /> Add Measurement</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/new')}><CreditCard size={14} /> Record Payment</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/appointments/new')}><Calendar size={14} /> Book Appointment</button>
        </div>
      </div>

      {/* 6 Profile KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '0.7rem', marginBottom: '1rem' }}>
        <div className="hot-card"><div className="om-kpi-label">Total Orders</div><div className="om-kpi-value">{c.total_orders}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Completed</div><div className="om-kpi-value">{c.completed_orders}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Active Orders</div><div className="om-kpi-value">{c.active_orders}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Purchase Value</div><div className="om-kpi-value" style={{ fontSize: '1.05rem' }}>{formatLKR(c.total_spent)}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Outstanding</div><div className="om-kpi-value" style={{ fontSize: '1.05rem', color: c.outstanding_balance > 0 ? '#991B1B' : '#166534' }}>{formatLKR(c.outstanding_balance)}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Last Order</div><div className="om-kpi-value" style={{ fontSize: '0.95rem' }}>{c.last_order_date || '—'}</div></div>
      </div>

      {/* 12 Tabs */}
      <div className="hot-subnav">
        {PROFILE_TABS.map((t) => (
          <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="hot-grid-2">
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Account Summary</h3>
            <p><strong>Assigned Staff:</strong> {c.assigned_staff || 'Sinethyaa K.'}</p>
            <p><strong>Source:</strong> {c.source || 'Walk-in'}</p>
            <p><strong>Preferred Contact:</strong> {c.preferred_contact || 'Phone'}</p>
            <p><strong>Loyalty Points:</strong> {c.loyalty_points || 0} pts</p>
            <p><strong>City / District:</strong> {c.city || '—'}, {c.district || '—'}</p>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Recent Activity</h3>
            {activities.slice(0, 5).map((a) => (
              <div key={a.id} style={{ padding: '0.4rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
                <strong>{a.activity_type}</strong> · {a.description}
                <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{a.created_at} by {a.actor}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'personal' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Personal Information</h3>
          <p><strong>Customer ID:</strong> {c.customer_code}</p>
          <p><strong>First Name:</strong> {c.first_name || '—'} · <strong>Last Name:</strong> {c.last_name || '—'}</p>
          <p><strong>Full Name:</strong> {c.full_name}</p>
          <p><strong>Gender:</strong> {c.gender}</p>
          <p><strong>Date of Birth:</strong> {c.dob || '—'}</p>
          <p><strong>Customer Type:</strong> <StatusBadge status={c.customer_type} /></p>
        </div>
      )}

      {tab === 'contact' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Contact & Address</h3>
          <p><strong>Primary Phone:</strong> {c.phone}</p>
          <p><strong>Secondary Phone:</strong> {c.secondary_phone || '—'}</p>
          <p><strong>WhatsApp:</strong> {c.whatsapp || '—'}</p>
          <p><strong>Email:</strong> {c.email || '—'}</p>
          <p><strong>Address:</strong> {[c.address, c.address_line2, c.city, c.district, c.province, c.postal_code, c.country].filter(Boolean).join(', ')}</p>
        </div>
      )}

      {tab === 'measurements' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Saved Measurement Profiles ({measurements.length})</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/measurements/new')}>+ Add Measurement</button>
          </div>
          {measurements.length === 0 ? <p style={{ color: '#6B6A65' }}>No measurement profiles saved yet.</p> : (
            <table className="hot-table">
              <thead><tr><th>Profile Name</th><th>Garment</th><th>Unit</th><th>Chest / Waist / Hip</th><th>Default</th><th>Actions</th></tr></thead>
              <tbody>
                {measurements.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.profile_name}</strong></td>
                    <td>{m.garment_type}</td>
                    <td>{m.unit}</td>
                    <td>{m.chest ?? '-'} / {m.waist ?? '-'} / {m.hip ?? '-'}</td>
                    <td>{m.is_default ? <span className="badge badge-green">Default</span> : <button type="button" className="btn-outline btn-sm" onClick={() => setDefaultMeasurement(m.id)}>Set Default</button>}</td>
                    <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${m.id}/print`)}><Printer size={13} /> Print</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Order History ({orders.length})</h3>
          <table className="hot-table">
            <thead><tr><th>Order No.</th><th>Garment</th><th>Tailor</th><th>Order Date</th><th>Due Date</th><th>Total</th><th>Balance</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><button type="button" className="om-link" onClick={() => navigate(`/orders/${o.id}`)}>{o.order_no}</button></td>
                  <td>{o.garment_type}</td>
                  <td>{o.tailor_name || 'Unassigned'}</td>
                  <td>{o.order_date}</td>
                  <td>{o.due_date}</td>
                  <td>{formatLKR(o.total_amount)}</td>
                  <td>{formatLKR(Math.max(0, o.total_amount - o.advance_paid))}</td>
                  <td><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'preferences' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Designs & Tailoring Preferences</h3>
          <p><strong>Preferred Categories:</strong> {c.preferred_categories || '—'}</p>
          <p><strong>Preferred Styles:</strong> {c.preferred_styles || c.preferences || '—'}</p>
          <p><strong>Preferred Fabric:</strong> {c.preferred_fabric || '—'}</p>
          <p><strong>Preferred Colours:</strong> {c.preferred_colors || '—'}</p>
          <p><strong>Measurement Unit:</strong> {c.preferred_unit || 'inches'}</p>
          <p><strong>Special Requirements:</strong> {c.special_requirements || '—'}</p>
        </div>
      )}

      {tab === 'payments' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Payments ({payments.length})</h3>
          <table className="hot-table">
            <thead><tr><th>Receipt</th><th>Order No.</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.receipt_no}</strong></td>
                  <td>{p.order_no || '—'}</td>
                  <td>{p.payment_type}</td>
                  <td>{p.method}</td>
                  <td>{formatLKR(p.amount)}</td>
                  <td>{p.paid_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'alterations' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Alterations ({alterations.length})</h3>
          {alterations.length === 0 ? <p style={{ color: '#6B6A65' }}>No alterations recorded.</p> : alterations.map((a) => (
            <div key={a.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{a.alteration_no}</strong> ({a.order_no}) · {a.requirements} · <StatusBadge status={a.status} />
            </div>
          ))}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Appointments ({appointments.length})</h3>
          {appointments.length === 0 ? <p style={{ color: '#6B6A65' }}>No appointments scheduled.</p> : appointments.map((a) => (
            <div key={a.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{a.appointment_type}</strong> · {a.appointment_date} at {a.appointment_time} · <StatusBadge status={a.status} />
            </div>
          ))}
        </div>
      )}

      {tab === 'deliveries' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Delivery & Collection History ({deliveries.length})</h3>
          {deliveries.length === 0 ? <p style={{ color: '#6B6A65' }}>No deliveries yet.</p> : deliveries.map((d) => (
            <div key={d.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{d.delivery_no}</strong> ({d.order_no}) · {d.delivery_type} · {d.scheduled_date} · <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      )}

      {tab === 'notes' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Notes</h3>
          <p>{c.notes || 'No persistent profile notes saved.'}</p>
          <form onSubmit={addNote} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a staff note to timeline..." style={{ flex: 1, height: 38, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E8E5DE' }} />
            <button type="submit" className="btn-gold">Add Note</button>
          </form>
        </div>
      )}

      {tab === 'activity' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Chronological Activity Timeline</h3>
          {activities.map((a) => (
            <div key={a.id} style={{ padding: '0.55rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <span className="badge badge-gold" style={{ marginRight: 8 }}>{a.activity_type}</span>
              <strong>{a.description}</strong>
              <div style={{ fontSize: '0.74rem', color: '#6B6A65', marginTop: 2 }}>{a.created_at} · By {a.actor} {a.ref_no ? `· Ref: ${a.ref_no}` : ''}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
