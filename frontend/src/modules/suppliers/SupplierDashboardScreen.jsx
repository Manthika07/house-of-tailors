import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Layers,
  Package,
  ShoppingBag,
  Store,
  Wallet,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SupplierNav from './SupplierNav';

export default function SupplierDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/suppliers-mgmt/dashboard').then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading Supplier Dashboard...</div>;

  const { kpis, charts, alerts, topSuppliers, recentActivities } = data;
  const maxCat = Math.max(1, ...(charts.byCategory || []).map((x) => x.count));

  const kpiCards = [
    { label: 'Total Suppliers', value: kpis.totalSuppliers, icon: Store, path: '/suppliers' },
    { label: 'Active Suppliers', value: kpis.activeSuppliers, icon: CheckCircle2, path: '/suppliers' },
    { label: 'Fabric Suppliers', value: kpis.fabricSuppliers, icon: Layers, path: '/suppliers' },
    { label: 'Accessories Vendors', value: kpis.accessoriesSuppliers, icon: Package, path: '/suppliers' },
    { label: 'Pending Approvals', value: kpis.pendingApprovals, icon: Clock, path: '/suppliers' },
    { label: 'Active Purchase Orders', value: kpis.activePOs, icon: ShoppingBag, path: '/suppliers/purchase-orders' },
    { label: 'Pending Deliveries', value: kpis.pendingDeliveries, icon: ClipboardCheck, path: '/suppliers/goods-received' },
    { label: 'Total Purchase Value', value: formatLKR(kpis.totalPurchaseValue), icon: Wallet, path: '/suppliers/purchase-orders' },
    { label: 'Outstanding Payables', value: formatLKR(kpis.outstandingPayables), icon: Wallet, path: '/suppliers/invoices' },
    { label: 'Overdue Payments', value: formatLKR(kpis.overduePayments), icon: AlertTriangle, path: '/suppliers/invoices' },
  ];

  return (
    <div>
      <SupplierNav />
      <PageHeader
        title="Supplier Dashboard"
        subtitle="Vendor relationships, procurement volume, goods received, payables & quality overview"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/suppliers/create')}>+ Add Supplier</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/materials/purchases/new')}>Create PO</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/suppliers/payments')}>Pay Supplier</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={18} /></div>
              <div>
                <div className="om-kpi-label">{c.label}</div>
                <div className="om-kpi-value" style={{ fontSize: '1.1rem' }}>{c.value}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
        <span style={{ fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 5 }}><AlertTriangle size={15} color="#B54708" /> Procurement Alerts</span>
        <span className="badge badge-gold">{alerts.pendingApprovals} Pending Approvals</span>
        <span className="badge badge-red">{alerts.overdueInvoices} Overdue Supplier Invoices</span>
        <span className="badge badge-blue">{alerts.pendingGrns} Draft GRNs Awaiting Confirmation</span>
        <span className="badge badge-gray">{alerts.expiredDocs} Expired Documents</span>
      </div>

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Top Suppliers</h3>
          <table className="hot-table">
            <thead><tr><th>ID</th><th>Supplier</th><th>Category</th><th>Materials</th><th>Purchases</th><th>Balance</th><th>Status</th></tr></thead>
            <tbody>
              {topSuppliers.map((s) => (
                <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/suppliers/${s.id}`)}>
                  <td>{s.supplier_code}</td>
                  <td><span className="om-link">{s.name}</span></td>
                  <td>{s.category}</td>
                  <td>{s.materials_count}</td>
                  <td>{formatLKR(s.total_purchases)}</td>
                  <td style={{ color: s.balance_due > 0 ? '#B42318' : '#1F7A2B', fontWeight: 700 }}>{formatLKR(s.balance_due)}</td>
                  <td><StatusBadge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Suppliers by Category</h3>
          <div className="pos-chart-bar-wrap" style={{ marginBottom: '1rem' }}>
            {(charts.byCategory || []).map((c) => (
              <div key={c.category} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{c.category}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(8, (c.count / maxCat) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>{c.count} vendor(s)</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.6rem', borderTop: '1px solid #ECEAE3' }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/suppliers/invoices')}>Supplier Invoices</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/suppliers/performance')}><Award size={13} /> Performance</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/suppliers/materials')}>Materials Catalogue</button>
          </div>
        </div>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Recent Supplier Activities</h3>
        {recentActivities.map((a) => (
          <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
            <span><strong>{a.supplier_name || 'Supplier'}</strong> — {a.action}: {a.details}</span>
            <span style={{ color: '#6B6A65', fontSize: '0.74rem' }}>{String(a.created_at).slice(0, 16)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
