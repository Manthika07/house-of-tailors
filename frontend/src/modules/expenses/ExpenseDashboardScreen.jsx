import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, CreditCard, DollarSign, FileText, Wallet, XCircle } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import ExpenseNav from './ExpenseNav';

export default function ExpenseDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/expenses-mgmt/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Expense Dashboard...</div>;

  const { kpis, charts, recentExpenses, pendingList, upcomingPayments } = data;
  const maxCat = Math.max(1, ...(charts.byCategory || []).map((c) => c.amount));
  const kpiCards = [
    { label: 'Total Expenses', value: formatLKR(kpis.totalExpenses), icon: DollarSign, path: '/expenses' },
    { label: 'This Month', value: formatLKR(kpis.monthExpenses), icon: FileText, path: '/expenses' },
    { label: 'Today', value: formatLKR(kpis.todayExpenses), icon: FileText, path: '/expenses' },
    { label: 'Pending Approvals', value: kpis.pendingApprovals, icon: Clock, path: '/expenses/approvals' },
    { label: 'Approved', value: kpis.approvedCount, icon: CheckCircle2, path: '/expenses' },
    { label: 'Rejected', value: kpis.rejectedCount, icon: XCircle, path: '/expenses/approvals' },
    { label: 'Unpaid Balance', value: formatLKR(kpis.unpaidAmount), icon: Wallet, path: '/expenses/payments' },
    { label: 'Paid Total', value: formatLKR(kpis.paidAmount), icon: CreditCard, path: '/expenses/payments' },
  ];

  return (
    <div>
      <ExpenseNav />
      <PageHeader
        title="Expense Dashboard"
        subtitle="Business operating costs separated from financial payment transactions (zero double-counting)"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/expenses/create')}>+ Add Expense</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/expenses/approvals')}>Approvals</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/expenses/receipts')}>Upload Receipt</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={17} /></div>
              <div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value" style={{ fontSize: '1.1rem' }}>{c.value}</div></div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Expense Category Breakdown</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byCategory || []).map((c) => (
              <div key={c.category} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{c.category}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(6, (c.amount / maxCat) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatLKR(c.amount)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Payment Method Breakdown</h3>
          {(charts.byMethod || []).map((m) => (
            <div key={m.method} className="pos-summary-line"><span>{m.method}</span><strong>{formatLKR(m.amount)}</strong></div>
          ))}
          <div style={{ marginTop: '0.9rem', paddingTop: '0.7rem', borderTop: '1px solid #ECEAE3', fontSize: '0.84rem' }}>
            <strong>Pending Approval Queue:</strong> {pendingList.length} item(s) • <strong>Approved Unpaid:</strong> {upcomingPayments.length} item(s)
          </div>
        </div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Recent Expenses</h3>
        <table className="hot-table">
          <thead><tr><th>Expense #</th><th>Date</th><th>Title</th><th>Category</th><th>Payee</th><th>Total</th><th>Approval</th><th>Payment</th></tr></thead>
          <tbody>
            {recentExpenses.map((e) => (
              <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/expenses/${e.id}`)}>
                <td><span className="om-link">{e.expense_no || e.id}</span></td><td>{e.expense_date}</td><td>{e.title || e.description}</td><td>{e.category}</td><td>{e.payee_name || '—'}</td><td><strong>{formatLKR(e.total_amount || e.amount)}</strong></td><td><StatusBadge status={e.approval_status === 'Approved' ? 'Completed' : e.approval_status === 'Rejected' ? 'Cancelled' : 'Pending'} /></td><td><StatusBadge status={e.payment_status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
