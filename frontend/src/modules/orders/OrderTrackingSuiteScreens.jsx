import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Copy, ExternalLink, Printer, Scissors, Search, Truck } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import OrderNav from './OrderNav';

const TRACK_TABS = [
  { label: 'Tracking Dashboard', path: '/orders/tracking/dashboard' },
  { label: 'All Tracking', path: '/orders/tracking' },
  { label: 'Pending', path: '/orders/tracking/pending' },
  { label: 'Production', path: '/orders/tracking/production' },
  { label: 'Quality Check', path: '/orders/tracking/quality' },
  { label: 'Fitting & Rework', path: '/orders/tracking/fitting' },
  { label: 'Ready / Collection', path: '/orders/tracking/collection' },
  { label: 'Delivery', path: '/orders/tracking/delivery' },
  { label: 'Delayed', path: '/orders/tracking/delayed' },
  { label: 'Overdue', path: '/orders/tracking/overdue' },
  { label: 'Completed', path: '/orders/tracking/completed' },
  { label: 'Cancelled', path: '/orders/tracking/cancelled' },
];

export function TrackingSubNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <OrderNav />
      <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {TRACK_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#171717' : 'transparent', color: path === t.path ? '#C49A3A' : '#4E4B43', padding: '0.26rem 0.56rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 1. ORDER TRACKING DASHBOARD ----------------
export function OrderTrackingDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/order-tracking/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Order Tracking Dashboard...</div>;
  const k = data.kpis;
  const maxStage = Math.max(1, ...data.stageDistribution.map((s) => s.count));

  return (
    <div>
      <TrackingSubNav />
      <PageHeader title="Order Tracking Dashboard" subtitle="End-to-end tailoring workflow from confirmation through 7-stage production, fittings, QC & delivery" actions={<button type="button" className="btn-gold" onClick={() => navigate('/orders/tracking')}>All Order Tracking</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold" onClick={() => navigate('/orders/tracking')}><div className="om-kpi-label">Total Orders</div><div className="om-kpi-val">{k.total}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/orders/tracking/pending')}><div className="om-kpi-label">Pending</div><div className="om-kpi-val">{k.pending}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Confirmed</div><div className="om-kpi-val">{k.confirmed}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Material Pending</div><div className="om-kpi-val">{k.materialPending}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/orders/tracking/production')}><div className="om-kpi-label"><Scissors size={12} /> In Production</div><div className="om-kpi-val">{k.inProduction}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/orders/tracking/quality')}><div className="om-kpi-label">QC Inspection</div><div className="om-kpi-val">{k.qualityInspection}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/orders/tracking/fitting')}><div className="om-kpi-label">Fitting / Rework</div><div className="om-kpi-val">{k.fittingRework}</div></div>
        <div className="om-kpi-card green" onClick={() => navigate('/orders/tracking/collection')}><div className="om-kpi-label">Ready</div><div className="om-kpi-val">{k.ready}</div></div>
        <div className="om-kpi-card green" onClick={() => navigate('/orders/tracking/completed')}><div className="om-kpi-label">Delivered</div><div className="om-kpi-val">{k.delivered}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/orders/tracking/delayed')}><div className="om-kpi-label"><AlertTriangle size={12} /> Delayed</div><div className="om-kpi-val">{k.delayed}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/orders/tracking/overdue')}><div className="om-kpi-label"><Clock size={12} /> Overdue</div><div className="om-kpi-val">{k.overdue}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/orders/tracking/cancelled')}><div className="om-kpi-label">Cancelled</div><div className="om-kpi-val">{k.cancelled}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>7-Stage Production Distribution</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {data.stageDistribution.map((s) => (
              <div key={s.stage} style={{ display: 'grid', gridTemplateColumns: '155px 1fr 38px', gap: '0.6rem', alignItems: 'center', fontSize: '0.82rem' }}>
                <strong>{s.stage}</strong>
                <div style={{ height: 11, background: '#F1EFE8', borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(s.count / maxStage) * 100}%`, background: 'linear-gradient(90deg, #C49A3A, #171717)', borderRadius: 99 }} />
                </div>
                <strong style={{ textAlign: 'right' }}>{s.count}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Delayed & Overdue Attention</h3>
          <table className="hot-table">
            <thead><tr><th>Order #</th><th>Customer</th><th>Stage</th><th>Due Date</th><th></th></tr></thead>
            <tbody>
              {data.recentDelayed.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1rem' }}><CheckCircle2 size={14} /> All active orders on schedule.</td></tr> : data.recentDelayed.map((o) => (
                <tr key={o.id}><td><strong>{o.order_no}</strong></td><td>{o.customer_name}</td><td>{o.currentStage}</td><td style={{ color: '#B42318', fontWeight: 700 }}>{o.due_date}</td><td><button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/orders/tracking/${o.id}`)}>Track</button></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- 2. ALL ORDER TRACKING (Filterable Register) ----------------
export function AllOrderTrackingScreen({ view = '', title = 'All Order Tracking' }) {
  const { navigate } = useRouter();
  const [data, setData] = useState({ orders: [], stages: [] });
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');

  const load = () => {
    const q = new URLSearchParams({ view, search, stage }).toString();
    api.get(`/api/order-tracking/orders?${q}`).then(setData).catch(() => {});
  };
  useEffect(() => { load(); }, [view]);

  return (
    <div>
      <TrackingSubNav />
      <PageHeader
        title={title}
        subtitle="Track every order's current production stage, completion %, due date, payment balance & delivery status"
        actions={
          <>
            <button type="button" className="btn-outline no-print" onClick={() => window.print()}><Printer size={14} /> Print</button>
            <a className="btn-gold no-print" href="/api/order-tracking/export-csv" target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Export CSV</a>
          </>
        }
      />
      <div className="hot-card no-print" style={{ marginBottom: '0.85rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        <input className="hot-input" style={{ maxWidth: 280 }} placeholder="Search order #, customer, garment, tailor..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="hot-input" style={{ maxWidth: 200 }} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All 7 Stages</option>
          {(data.stages || []).map((s) => <option key={s.stage} value={s.stage}>{s.stage}</option>)}
        </select>
        <button type="button" className="btn-dark btn-sm" onClick={load}><Search size={13} /> Filter</button>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Order #</th><th>Customer</th><th>Garment</th><th>Stage</th><th>Progress</th><th>Due Date</th><th>Payment</th><th>Delivery</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {data.orders.length === 0 ? <tr><td colSpan={10} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.2rem' }}>No orders match this tracking filter.</td></tr> : data.orders.map((o) => (
              <tr key={o.id}>
                <td><strong>{o.order_no}</strong>{o.isOverdue && <div style={{ fontSize: '0.65rem', color: '#B42318', fontWeight: 700 }}>OVERDUE</div>}</td>
                <td>{o.customer_name}</td>
                <td>{o.quantity}× {o.garment_type}</td>
                <td>{o.currentStage}</td>
                <td>
                  <div style={{ width: 90, height: 8, background: '#EEEAE0', borderRadius: 99, overflow: 'hidden', display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }}>
                    <div style={{ width: `${o.progressPct}%`, height: '100%', background: '#C49A3A' }} />
                  </div>
                  <strong style={{ fontSize: '0.74rem' }}>{o.progressPct}%</strong>
                </td>
                <td style={{ color: o.isOverdue ? '#B42318' : undefined, fontWeight: o.isOverdue ? 700 : 400 }}>{o.due_date}</td>
                <td><StatusBadge status={o.paymentStatus === 'Paid' ? 'Active' : 'Pending'} /></td>
                <td>{o.deliveryStatus}</td>
                <td><StatusBadge status={o.status} /></td>
                <td><button type="button" className="btn-gold btn-sm no-print" onClick={() => navigate(`/orders/tracking/${o.id}`)}>Track</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 3. INDIVIDUAL ORDER TRACKING DETAILS (CENTERPIECE!) ----------------
export function OrderTrackingDetailScreen({ orderId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [delayForm, setDelayForm] = useState({ delayCategory: 'Material shortage', daysDelayed: 2, revisedDueDate: '', notes: '', escalated: false });
  const [msg, setMsg] = useState('');

  const load = () => api.get(`/api/order-tracking/orders/${orderId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [orderId]);

  async function moveStage(stage) {
    await api.post(`/api/order-tracking/orders/${data.order.id}/stage`, { stage, notes: `Updated from Order Tracking Detail` });
    setMsg(`Order moved to "${stage}".`); load();
  }

  async function logDelay(e) {
    e.preventDefault();
    await api.post(`/api/order-tracking/orders/${data.order.id}/delays`, delayForm);
    setMsg('Delay recorded & timeline updated.'); setDelayForm({ ...delayForm, notes: '' }); load();
  }

  if (!data) return <div className="hot-card">Loading order tracking...</div>;
  const o = data.order;
  const curIdx = (data.stages || []).findIndex((s) => s.stage === o.currentStage);
  const shareUrl = `${window.location.origin}/track/${o.tracking_token}`;

  return (
    <div>
      <TrackingSubNav />
      <PageHeader
        title={`Order Tracking — ${o.order_no}`}
        subtitle={`${o.customer_name} (${o.customer_phone}) • ${o.quantity}× ${o.garment_type} • Due: ${o.due_date}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => { navigator.clipboard?.writeText(shareUrl); setMsg('Customer-safe tracking link copied!'); }}><Copy size={14} /> Copy Customer Link</button>
            <button type="button" className="btn-dark" onClick={() => navigate(`/track/${o.tracking_token}`)}><ExternalLink size={14} /> Customer View</button>
          </>
        }
      />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.75rem' }}>{msg}</div>}

      {/* Overview KPI Strip */}
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Progress</div><div className="om-kpi-val">{o.progressPct}%</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label">Current Stage</div><div className="om-kpi-val" style={{ fontSize: '0.95rem' }}>{o.currentStage}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Order Total</div><div className="om-kpi-val" style={{ fontSize: '1.08rem' }}>{formatLKR(o.total_amount)}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label">Balance Due</div><div className="om-kpi-val" style={{ fontSize: '1.08rem' }}>{formatLKR(o.balance)}</div></div>
        <div className="om-kpi-card gold"><div className="om-kpi-label">Tailor</div><div className="om-kpi-val" style={{ fontSize: '0.95rem' }}>{o.tailor_name || 'Unassigned'}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label"><Truck size={12} /> Delivery</div><div className="om-kpi-val" style={{ fontSize: '0.95rem' }}>{o.deliveryStatus}</div></div>
      </div>

      {/* 7-Stage Interactive Production Timeline */}
      <div className="hot-card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginTop: 0 }}>7-Stage Production Timeline (Click any stage to transition)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '0.5rem' }}>
          {(data.stages || []).map((s, idx) => {
            const done = idx < curIdx || ['Completed', 'Delivered'].includes(o.status);
            const active = idx === curIdx && !['Completed', 'Delivered'].includes(o.status);
            return (
              <button
                key={s.stage}
                type="button"
                onClick={() => moveStage(s.stage)}
                style={{
                  padding: '0.7rem 0.6rem',
                  borderRadius: 10,
                  border: active ? '2px solid #C49A3A' : done ? '1px solid #1F7A2B' : '1px solid #E5E0D5',
                  background: active ? '#171717' : done ? '#EAF6EC' : '#FAF8F2',
                  color: active ? '#C49A3A' : done ? '#1F7A2B' : '#5D5A52',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontSize: '0.66rem', fontWeight: 800 }}>STEP {idx + 1} • {s.pct}%</div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, marginTop: 2 }}>{s.stage}</div>
                <div style={{ fontSize: '0.64rem', marginTop: 3 }}>{done ? '✓ Completed' : active ? '● In Progress' : 'Pending'}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="hot-grid-2">
        <form className="hot-card" onSubmit={logDelay}>
          <h3 style={{ marginTop: 0 }}>Log Delay & Revise Schedule</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Delay Category</label><select value={delayForm.delayCategory} onChange={(e) => setDelayForm({ ...delayForm, delayCategory: e.target.value })}>{(data.delayCategories || []).map((c) => <option key={c}>{c}</option>)}</select></div>
            <div className="hot-field"><label>Days Delayed</label><input type="number" min={1} value={delayForm.daysDelayed} onChange={(e) => setDelayForm({ ...delayForm, daysDelayed: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Revised Due Date</label><input type="date" value={delayForm.revisedDueDate} onChange={(e) => setDelayForm({ ...delayForm, revisedDueDate: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><textarea rows={2} value={delayForm.notes} onChange={(e) => setDelayForm({ ...delayForm, notes: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Record Delay</button>
        </form>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Delay Log & Tracking Activity</h3>
          <table className="hot-table">
            <thead><tr><th>Type</th><th>Detail</th><th>Date</th></tr></thead>
            <tbody>
              {data.delays.map((d) => <tr key={d.id}><td><strong style={{ color: '#B42318' }}>{d.delay_category}</strong></td><td>{d.notes || `${d.days_delayed}d`}</td><td>{String(d.created_at).slice(0, 10)}</td></tr>)}
              {data.events.map((e) => <tr key={e.id}><td><strong>{e.event_type}</strong></td><td>{e.description}</td><td>{String(e.created_at).slice(0, 10)}</td></tr>)}
              {data.delays.length === 0 && data.events.length === 0 && <tr><td colSpan={3} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No tracking events recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- 4. PUBLIC CUSTOMER-FACING TRACKER (/track/:token) ----------------
export function PublicCustomerTrackerScreen({ token }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    fetch(`/api/order-tracking/public/${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : r.json().then((j) => { throw new Error(j.message || 'Not found'); })))
      .then(setData)
      .catch((e) => setErr(e.message));
  }, [token]);

  return (
    <div style={{ minHeight: '100vh', background: '#F8F7F3', padding: '2rem 1rem', fontFamily: "'Montserrat', sans-serif" }}>
      <div style={{ maxWidth: 680, margin: '0 auto', background: '#FFFFFF', borderRadius: 16, border: '1px solid #E8E4DA', padding: '1.8rem', boxShadow: '0 14px 36px rgba(0,0,0,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.2rem', borderBottom: '1px solid #EEEAE0', paddingBottom: '1rem' }}>
          <BrandLogo size={42} />
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#171717', letterSpacing: '0.06em' }}>HOUSE OF TAILORS</div>
            <div style={{ fontSize: '0.72rem', color: '#9B7520', fontWeight: 700 }}>Order Progress Tracker • Since 1977</div>
          </div>
        </div>
        {err ? (
          <div className="hot-alert-error">{err}</div>
        ) : !data ? (
          <div>Loading your order status...</div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: '1rem' }}>
              <div><div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>Order Number</div><h2 style={{ margin: 0 }}>{data.orderNo}</h2></div>
              <StatusBadge status={data.status} />
            </div>
            <div style={{ background: '#FAF8F2', borderRadius: 10, padding: '0.85rem', marginBottom: '1rem', fontSize: '0.84rem' }}>
              <div className="pos-summary-line"><span>Garment</span><strong>{data.garment}</strong></div>
              <div className="pos-summary-line"><span>Current Stage</span><strong style={{ color: '#9B7520' }}>{data.currentStage} ({data.progressPct}%)</strong></div>
              <div className="pos-summary-line"><span>Expected Completion</span><strong>{data.expectedCompletion}</strong></div>
              <div className="pos-summary-line"><span>Payment Balance</span><strong>{formatLKR(data.paymentBalance)}</strong></div>
            </div>
            <div style={{ height: 10, background: '#EEEAE0', borderRadius: 99, overflow: 'hidden', marginBottom: '1rem' }}>
              <div style={{ width: `${data.progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #C49A3A, #171717)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {data.stages.map((s, idx) => (
                <div key={s.stage} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0.7rem', borderRadius: 8, background: s.state === 'Completed' ? '#EAF6EC' : s.state === 'In Progress' ? '#FDF8EC' : '#F8F7F3', fontSize: '0.82rem' }}>
                  <span><strong>{idx + 1}. {s.stage}</strong></span>
                  <span style={{ fontWeight: 700, color: s.state === 'Completed' ? '#1F7A2B' : s.state === 'In Progress' ? '#9B7520' : '#8C887E' }}>{s.state}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
