import { useEffect, useState } from 'react';
import { Download, Edit, Printer, XCircle } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import OrderNav from './OrderNav';
import './orders.css';

const DETAIL_TABS = [
  'Overview',
  'Customer',
  'Garments',
  'Measurements',
  'Designs',
  'Materials',
  'Production',
  'Payments',
  'Alterations',
  'Delivery',
  'Activity',
];

export default function OrderDetailsScreen({ orderId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('Overview');

  const load = () => api.get(`/api/orders/${orderId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [orderId]);

  if (!data) return <div className="hot-card">Loading order details...</div>;
  const { order, items, payments, production, alterations, deliveries, measurements, designs, materials, statusHistory } = data;
  const balance = Math.max(0, Number(order.total_amount || 0) - Number(order.advance_paid || 0));

  async function cancelOrder() {
    await api.patch(`/api/orders/${order.id}/status`, { status: 'Cancelled', note: 'Cancelled from Order Details' });
    load();
  }

  return (
    <div>
      <PageHeader
        title={`Order ${order.order_no}`}
        subtitle={`${order.customer_name} · ${order.order_date} → Due ${order.due_date}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={order.priority} />
            <StatusBadge status={order.status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${order.id}/edit`)}><Edit size={14} /> Edit</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${order.id}/print`)}><Printer size={14} /> Print</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => exportCSV(`${order.order_no}.csv`, [order])}><Download size={14} /> Download</button>
            {order.status !== 'Cancelled' && (
              <button type="button" className="btn-outline btn-sm" onClick={cancelOrder}><XCircle size={14} /> Cancel</button>
            )}
          </div>
        }
      />
      <OrderNav />

      {/* 11 Detail Tabs */}
      <div className="hot-subnav">
        {DETAIL_TABS.map((t) => (
          <button key={t} type="button" className={`hot-subnav-btn ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {activeTab === 'Overview' && (
        <div className="hot-grid-3">
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Order Summary</h3>
            <p><strong>Type:</strong> {order.order_type || 'Custom Tailoring'}</p>
            <p><strong>Branch:</strong> {order.branch || 'Colombo 07 - Flagship'}</p>
            <p><strong>Source:</strong> {order.order_source || 'Walk-in'}</p>
            <p><strong>Workflow Stage:</strong> {order.workflow_stage || 'Order Created'}</p>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Garment & Tailor</h3>
            <p><strong>Garment:</strong> {order.garment_type} ({order.garment_category})</p>
            <p><strong>Fabric / Colour:</strong> {order.fabric || '—'} / {order.color || '—'}</p>
            <p><strong>Quantity:</strong> {order.quantity}</p>
            <p><strong>Assigned Tailor:</strong> {order.tailor_name || 'Unassigned'}</p>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Financial Summary</h3>
            <p><strong>Total Amount:</strong> {formatLKR(order.total_amount)}</p>
            <p><strong>Advance / Paid:</strong> {formatLKR(order.advance_paid)}</p>
            <p><strong>Balance Due:</strong> <strong style={{ color: balance > 0 ? '#991B1B' : '#166534' }}>{formatLKR(balance)}</strong></p>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/orders/${order.id}/invoice`)}>View Tax Invoice</button>
          </div>
        </div>
      )}

      {activeTab === 'Customer' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Customer Details</h3>
          <p><strong>Customer:</strong> <button type="button" className="om-link" onClick={() => navigate(`/customers/${order.customer_id}`)}>{order.customer_name}</button></p>
          <p><strong>Code:</strong> {order.customer_code || order.customer_id}</p>
          <p><strong>Phone:</strong> {order.customer_phone}</p>
          <p><strong>Email:</strong> {order.customer_email || '—'}</p>
          <p><strong>Address:</strong> {order.customer_address || '—'}</p>
        </div>
      )}

      {activeTab === 'Garments' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Garment Items</h3>
          <table className="hot-table">
            <thead><tr><th>Garment</th><th>Category</th><th>Fabric</th><th>Colour</th><th>Qty</th><th>Unit Price</th><th>Notes</th></tr></thead>
            <tbody>
              {(items.length ? items : [{ id: 'primary', garment_name: order.garment_type, garment_category: order.garment_category, fabric: order.fabric, color: order.color, quantity: order.quantity, unit_price: order.total_amount, notes: order.notes }]).map((it) => (
                <tr key={it.id}>
                  <td><strong>{it.garment_name}</strong></td>
                  <td>{it.garment_category}</td>
                  <td>{it.fabric || '—'}</td>
                  <td>{it.color || '—'}</td>
                  <td>{it.quantity}</td>
                  <td>{formatLKR(it.unit_price)}</td>
                  <td>{it.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'Measurements' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Customer Measurements</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/measurements/new')}>+ Add Measurement</button>
          </div>
          {measurements.length === 0 ? <p style={{ color: '#6B6A65' }}>No measurement records found.</p> : measurements.map((m) => (
            <div key={m.id} style={{ padding: '0.65rem', border: '1px solid #E8E5DE', borderRadius: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span><strong>{m.profile_name}</strong> ({m.garment_type}) · Chest {m.chest ?? '-'} / Waist {m.waist ?? '-'} / Hip {m.hip ?? '-'} {m.unit}</span>
              <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${m.id}/print`)}>Print Sheet</button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Designs' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Selected Designs & References</h3>
          {designs.length === 0 ? <p style={{ color: '#6B6A65' }}>Custom design specified on order.</p> : designs.map((d) => (
            <div key={d.id}><p><strong>{d.design_code} · {d.name}</strong> ({d.category})</p><p>{d.description}</p></div>
          ))}
        </div>
      )}

      {activeTab === 'Materials' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Required & Available Materials</h3>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Material</th><th>Available</th><th>Unit Cost</th></tr></thead>
            <tbody>{materials.map((m) => <tr key={m.id}><td>{m.material_code}</td><td>{m.name}</td><td>{m.quantity} {m.unit}</td><td>{formatLKR(m.unit_cost)}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      {activeTab === 'Production' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3 style={{ marginTop: 0 }}>Production Tracking</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/orders/tracking')}>Open Workflow Tracking</button>
          </div>
          {production ? (
            <>
              <p><strong>Production Code:</strong> {production.production_code}</p>
              <p><strong>Stage:</strong> <StatusBadge status={production.stage} /> ({production.progress_pct}%)</p>
              <p><strong>Assigned Tailor:</strong> {order.tailor_name || 'Unassigned'}</p>
              <p><strong>Notes:</strong> {production.notes || '—'}</p>
            </>
          ) : <p style={{ color: '#6B6A65' }}>Not yet queued in production.</p>}
        </div>
      )}

      {activeTab === 'Payments' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Payment History</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/payments/new')}>+ Record Payment</button>
          </div>
          {payments.length === 0 ? <p style={{ color: '#6B6A65' }}>No payments recorded yet.</p> : (
            <table className="hot-table">
              <thead><tr><th>Receipt</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead>
              <tbody>{payments.map((p) => <tr key={p.id}><td><strong>{p.receipt_no}</strong></td><td>{p.payment_type}</td><td>{p.method}</td><td>{formatLKR(p.amount)}</td><td>{p.paid_at}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'Alterations' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Related Alterations</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/alterations/new')}>+ Create Alteration</button>
          </div>
          {alterations.length === 0 ? <p style={{ color: '#6B6A65' }}>No alterations linked to this order.</p> : alterations.map((a) => (
            <div key={a.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{a.alteration_no}</strong> · {a.requirements} · <StatusBadge status={a.status} />
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Delivery' && (
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Delivery Arrangements</h3>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/deliveries/new')}>+ Schedule Delivery</button>
          </div>
          {deliveries.length === 0 ? <p style={{ color: '#6B6A65' }}>No delivery scheduled yet.</p> : deliveries.map((d) => (
            <div key={d.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6' }}>
              <strong>{d.delivery_no}</strong> · {d.delivery_type} · {d.scheduled_date} · <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      )}

      {activeTab === 'Activity' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Order Activity & Status Timeline</h3>
          {statusHistory.length === 0 ? <p style={{ color: '#6B6A65' }}>No status changes recorded.</p> : statusHistory.map((h) => (
            <div key={h.id} style={{ padding: '0.55rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
              <strong>{h.from_status ? `${h.from_status} → ` : ''}{h.to_status}</strong>
              <div style={{ fontSize: '0.76rem', color: '#6B6A65' }}>{h.changed_by} · {h.created_at} · {h.note}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
