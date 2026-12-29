import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, ClipboardList, Clock, DollarSign, Layers, TrendingUp, Users, Wallet } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader } from '../../components/ui';
import { useRouter } from '../../router';
import ReportsNav from './ReportsNav';

export default function ReportsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/reports-mgmt/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Reports Dashboard...</div>;

  const { kpis, charts } = data;
  const maxStatus = Math.max(1, ...(charts.orderStatus || []).map((x) => x.count));
  const cards = [
    { label: 'Net Sales Revenue', value: formatLKR(kpis.totalRevenue), icon: TrendingUp, path: '/reports/sales' },
    { label: 'Operating Expenses', value: formatLKR(kpis.totalExpenses), icon: DollarSign, path: '/reports/expenses' },
    { label: 'Est. Gross Profit', value: formatLKR(kpis.grossProfit), icon: BarChart3, path: '/reports/profit-loss' },
    { label: 'Est. Net Profit', value: formatLKR(kpis.netProfit), icon: Wallet, path: '/reports/profit-loss' },
    { label: 'Total Orders', value: kpis.totalOrders, icon: ClipboardList, path: '/reports/orders' },
    { label: 'Completed Orders', value: kpis.completedOrders, icon: CheckCircle2, path: '/reports/orders' },
    { label: 'Pending Orders', value: kpis.pendingOrders, icon: Clock, path: '/reports/orders' },
    { label: 'Outstanding Balances', value: formatLKR(kpis.outstandingPayments), icon: Wallet, path: '/reports/outstanding-payments' },
    { label: 'Inventory Value', value: formatLKR(kpis.inventoryValue), icon: Layers, path: '/reports/inventory' },
    { label: 'Total Customers', value: kpis.customerCount, icon: Users, path: '/reports/customers' },
  ];

  return (
    <div>
      <ReportsNav />
      <PageHeader
        title="Reports & Analytics Dashboard"
        subtitle="Central business intelligence reading live operational records from every House of Tailors module"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/reports')}>Browse All 20 Reports</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/reports/custom')}>Custom Builder</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={17} /></div>
              <div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value" style={{ fontSize: '1.08rem' }}>{c.value}</div></div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Sales vs Expenses vs Profit (Management Estimate)</h3>
          <div className="pos-summary-line"><span>Net Sales (Issued Invoices)</span><strong style={{ color: '#1F7A2B' }}>{formatLKR(kpis.totalRevenue)}</strong></div>
          <div className="pos-summary-line"><span>Operating Expenses</span><strong style={{ color: '#B42318' }}>{formatLKR(kpis.totalExpenses)}</strong></div>
          <div className="pos-summary-line"><span>Gross Profit</span><strong>{formatLKR(kpis.grossProfit)}</strong></div>
          <div className="pos-summary-total"><span>Estimated Net Profit</span><span>{formatLKR(kpis.netProfit)}</span></div>
          <div style={{ fontSize: '0.73rem', color: '#6B6A65', marginTop: '0.4rem' }}>Note: Management estimate based on operational tables; not an audited statutory statement.</div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Order Status Distribution</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.orderStatus || []).map((s) => (
              <div key={s.status} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{s.status}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(8, (s.count / maxStatus) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 700 }}>{s.count} order(s)</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '0.8rem', fontSize: '0.8rem', color: '#B54708' }}>Low-stock alerts: <strong>{charts.lowStockCount}</strong> material(s) at or below reorder level.</div>
        </div>
      </div>
    </div>
  );
}
