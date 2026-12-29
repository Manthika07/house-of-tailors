import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  DollarSign,
  Factory,
  PlusCircle,
  Receipt,
  Ruler,
  Scissors,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { MODULE_SCREENS } from '../routes/screenInventory';
import { PageHeader, StatCard, StatusBadge } from '../components/ui';
import tailorBg from '../assets/tailor-bg.jpg';

export function DashboardOverviewScreen({ user }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="hot-card">Loading House of Tailors business overview...</div>;
  }

  const { stats, orderStatus, monthlyOrders, recentOrders, upcomingDeliveries, lowStockItems, recentActivities } = data;
  const maxMonth = Math.max(...monthlyOrders.map((m) => m.count), 250);

  return (
    <div>
      {/* Hero Banner */}
      <div
        style={{
          position: 'relative',
          borderRadius: 14,
          overflow: 'hidden',
          minHeight: 110,
          background: '#171717',
          padding: '1.4rem 1.75rem',
          marginBottom: '1.1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <img
          src={tailorBg}
          alt=""
          style={{ position: 'absolute', right: 0, top: 0, width: '48%', height: '100%', objectFit: 'cover', objectPosition: '20% 25%', opacity: 0.7 }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(90deg, #171717 0%, #1F1B14 52%, rgba(23,23,23,0.35) 100%)',
          }}
        />
        <div style={{ position: 'relative', zIndex: 2, color: '#FFFFFF' }}>
          <h1 style={{ margin: '0 0 0.25rem', fontFamily: "'Montserrat', sans-serif", fontSize: '1.45rem', fontWeight: 700 }}>
            Welcome Back, {user?.firstName || 'Sinethyaa'}!
          </h1>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#D4D1C8' }}>
            House of Tailors · Sri Lanka (Since 1977) — Enterprise Tailoring Management System
          </p>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="hot-grid-4">
        <StatCard label="Total Orders" value={stats.totalOrders} hint={stats.monthlyGrowth} icon={ClipboardList} />
        <StatCard label="Orders in Production" value={stats.inProduction} icon={Factory} />
        <StatCard label="Ready for Delivery" value={stats.readyForDelivery} icon={Truck} />
        <StatCard label="Completed Orders" value={stats.completedOrders} icon={CheckCircle2} />
        <StatCard label="Total Customers" value={stats.totalCustomers} icon={Users} />
        <StatCard label="Total Revenue" value={formatLKR(stats.totalRevenue)} icon={DollarSign} />
        <StatCard label="Pending Payments" value={formatLKR(stats.pendingPayments)} icon={CreditCard} />
        <StatCard label="Monthly Sales" value={formatLKR(stats.monthlySales)} icon={TrendingUp} />
      </div>

      {/* Charts + Quick Actions */}
      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.9rem', fontSize: '0.98rem' }}>Order Status Distribution</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {orderStatus.map((s) => (
              <div key={s.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                  <span>{s.label}</span>
                  <strong>{s.count} ({s.percentage}%)</strong>
                </div>
                <div style={{ height: 8, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${s.percentage}%`, height: '100%', background: s.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.9rem', fontSize: '0.98rem' }}>Monthly Orders & Revenue</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.7rem', height: 140, paddingTop: 12 }}>
            {monthlyOrders.map((m) => (
              <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <div
                  title={`${m.month}: ${m.count} orders · ${formatLKR(m.revenue)}`}
                  style={{
                    width: '75%',
                    height: `${Math.max(12, (m.count / maxMonth) * 110)}px`,
                    background: 'linear-gradient(180deg, #C49A3A 0%, #9B7520 100%)',
                    borderRadius: '5px 5px 0 0',
                  }}
                />
                <span style={{ fontSize: '0.74rem', marginTop: 6, color: '#6B6A65' }}>{m.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.9rem', fontSize: '0.98rem' }}>Quick Actions</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button type="button" className="btn-outline" onClick={() => navigate('/orders/new')}>
              <PlusCircle size={15} color="#C49A3A" /> New Order
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/customers/new')}>
              <UserPlus size={15} color="#C49A3A" /> Add Customer
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/measurements/new')}>
              <Ruler size={15} color="#C49A3A" /> Measurement
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/new')}>
              <Receipt size={15} color="#C49A3A" /> Create Invoice
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/payments/new')}>
              <CreditCard size={15} color="#C49A3A" /> Payment
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/alterations/new')}>
              <Scissors size={15} color="#C49A3A" /> Alteration
            </button>
          </div>
        </div>
      </div>

      {/* Recent Orders + Upcoming Deliveries */}
      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Recent Orders</h3>
            <button type="button" className="hot-crumb-link" onClick={() => navigate('/orders')}>
              View All Orders →
            </button>
          </div>
          <div className="hot-table-wrap">
            <table className="hot-table">
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Customer</th>
                  <th>Garment</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.id}`)}>
                    <td><strong>{o.orderNo}</strong></td>
                    <td>{o.customer}</td>
                    <td>{o.item}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td>{o.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Upcoming Deliveries</h3>
            <button type="button" className="hot-crumb-link" onClick={() => navigate('/deliveries')}>
              Manage Deliveries →
            </button>
          </div>
          {upcomingDeliveries.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No upcoming deliveries scheduled.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {upcomingDeliveries.map((d) => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.7rem', border: '1px solid #E8E5DE', borderRadius: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{d.orderNo} · {d.customer}</div>
                    <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{d.deliveryType} · {d.scheduledDate}</div>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Low Stock Alerts + Recent Activities */}
      <div className="hot-grid-2">
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={16} color="#991B1B" /> Low Stock Alerts
            </h3>
            <button type="button" className="hot-crumb-link" onClick={() => navigate('/materials/low-stock')}>
              View Stock →
            </button>
          </div>
          {lowStockItems.length === 0 ? (
            <p style={{ color: '#1F7A2B', fontSize: '0.84rem' }}>All materials are above minimum stock levels.</p>
          ) : (
            lowStockItems.map((m) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.84rem' }}>
                <span><strong>{m.materialCode}</strong> · {m.name}</span>
                <span className="badge badge-red">{m.quantity} / {m.reorderLevel} {m.unit}</span>
              </div>
            ))
          )}
        </div>

        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Recent Activities</h3>
            <button type="button" className="hot-crumb-link" onClick={() => navigate('/settings/audit')}>
              Audit Logs →
            </button>
          </div>
          {recentActivities.map((a) => (
            <div key={a.id} style={{ padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.82rem' }}>
              <strong>{a.actor}</strong> · {a.action} <span style={{ color: '#9B7520' }}>({a.module})</span>
              {a.details && <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{a.details}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ScreenInventoryScreen() {
  const { navigate } = useRouter();
  return (
    <div>
      <PageHeader
        title="System Screen Inventory"
        subtitle="Complete directory of all 17 modules and their dedicated screens"
      />
      <div className="hot-grid-3">
        {MODULE_SCREENS.map((mod) => (
          <div key={mod.module} className="hot-card">
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '1rem', color: '#171717', borderBottom: '1px solid #E8E5DE', paddingBottom: '0.45rem' }}>
              {mod.module}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {mod.screens.map((scr) => {
                const clickable = !scr.path.includes(':');
                return (
                  <button
                    key={scr.path}
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && navigate(scr.path)}
                    style={{
                      textAlign: 'left',
                      background: clickable ? '#FAF5E8' : '#F4F3EE',
                      border: '1px solid #E8E5DE',
                      borderRadius: 6,
                      padding: '0.38rem 0.6rem',
                      fontSize: '0.8rem',
                      cursor: clickable ? 'pointer' : 'default',
                      color: clickable ? '#252525' : '#6B6A65',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>{scr.title}</span>
                    <span style={{ fontSize: '0.7rem', color: '#9B7520' }}>{scr.path}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
