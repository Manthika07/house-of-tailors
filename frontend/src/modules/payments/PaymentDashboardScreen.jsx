import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Receipt,
  RefreshCcw,
  Wallet,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav from './PaymentNav';

export default function PaymentDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/payments-ledger/dashboard').then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading Payment Dashboard...</div>;

  const { kpis, charts, alerts, accounts, recentTransactions } = data;
  const maxMethod = Math.max(1, ...(charts.byMethod || []).map((x) => x.amount));
  const maxFlow = Math.max(1, ...(charts.inVsOut || []).map((x) => x.amount));

  const kpiCards = [
    { label: 'Total Payments Received', value: formatLKR(kpis.totalReceived), icon: ArrowDownLeft, path: '/payments/ledger' },
    { label: 'Received Today', value: formatLKR(kpis.receivedToday), icon: Banknote, path: '/payments/ledger' },
    { label: 'Customer Advances', value: formatLKR(kpis.totalAdvances), icon: Wallet, path: '/payments/advance', hint: `Avail: ${formatLKR(kpis.unallocatedAdvances)}` },
    { label: 'Fully Paid Invoices', value: kpis.fullyPaidInvoices, icon: CheckCircle2, path: '/pos/invoices' },
    { label: 'Partially Paid Invoices', value: kpis.partiallyPaidInvoices, icon: Clock, path: '/payments/outstanding' },
    { label: 'Outstanding Receivables', value: formatLKR(kpis.outstandingReceivables), icon: Receipt, path: '/payments/outstanding' },
    { label: 'Supplier Payments', value: formatLKR(kpis.supplierPayments), icon: ArrowUpRight, path: '/payments/supplier-payments' },
    { label: 'Total Refunds', value: formatLKR(kpis.totalRefunds), icon: RefreshCcw, path: '/payments/refunds' },
    { label: 'Cash Received', value: formatLKR(kpis.cashReceived), icon: Banknote, path: '/payments/reports' },
    { label: 'Bank & Card Payments', value: formatLKR(kpis.bankCardReceived), icon: CreditCard, path: '/payments/reconciliation' },
  ];

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Payment Dashboard"
        subtitle="Central financial transaction ledger — real-time collections, separate account balances & alerts"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}>+ Receive Payment</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/payments/supplier-payments')}>Supplier Payment</button>
            <button type="button" className="btn-outline" onClick={() => navigate('/payments/ledger')}>Open Ledger</button>
          </>
        }
      />

      {/* Separate Financial Account Balances (Never one merged bank balance!) */}
      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        {(accounts || []).map((acc) => (
          <div key={acc.id} className="hot-card" style={{ borderLeft: '4px solid #C49A3A' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.73rem', color: '#6B6A65', fontWeight: 700 }}>{acc.account_type.toUpperCase()}</span>
              <Building2 size={14} color="#9B7520" />
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: 2 }}>{acc.name}</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#171717', marginTop: 4 }}>{formatLKR(acc.current_balance)}</div>
            <div style={{ fontSize: '0.7rem', color: '#6B6A65', marginTop: 3 }}>
              In {formatLKR(acc.incoming)} • Out {formatLKR(acc.outgoing + acc.refunds)}
            </div>
          </div>
        ))}
      </div>

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={18} /></div>
              <div>
                <div className="om-kpi-label">{c.label}</div>
                <div className="om-kpi-value" style={{ fontSize: '1.1rem' }}>{c.value}</div>
                {c.hint && <div style={{ fontSize: '0.7rem', color: '#9B7520' }}>{c.hint}</div>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Financial Alerts */}
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6, marginRight: '0.5rem' }}>
          <AlertTriangle size={15} color="#B54708" /> Financial Alerts
        </div>
        <button type="button" className="badge badge-red" style={{ border: 0, cursor: 'pointer' }} onClick={() => navigate('/payments/outstanding')}>
          {alerts.overdueInvoices} Overdue Balances
        </button>
        <button type="button" className="badge badge-gold" style={{ border: 0, cursor: 'pointer' }} onClick={() => navigate('/payments/refunds')}>
          {alerts.pendingRefunds} Refunds Awaiting Approval
        </button>
        <button type="button" className="badge badge-blue" style={{ border: 0, cursor: 'pointer' }} onClick={() => navigate('/payments/reconciliation')}>
          {alerts.unreconciledItems} Unreconciled Bank Items
        </button>
        <button type="button" className="badge badge-gray" style={{ border: 0, cursor: 'pointer' }} onClick={() => navigate('/payments/advance')}>
          {alerts.unallocatedAdvancesCount} Unallocated Advances
        </button>
      </div>

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Collections by Payment Method</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byMethod || []).map((m) => (
              <div key={m.method} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{m.method}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(4, (m.amount / maxMethod) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatLKR(m.amount)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Incoming vs Outgoing Payments</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.inVsOut || []).map((row) => (
              <div key={row.label} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{row.label}</span>
                <div className="pos-chart-track"><div className="pos-chart-fill" style={{ width: `${Math.max(4, (row.amount / maxFlow) * 100)}%` }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatLKR(row.amount)}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '0.9rem', paddingTop: '0.7rem', borderTop: '1px solid #ECEAE3', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/advance')}>Record Advance</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/refunds')}>Process Refund</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/receipts')}>Generate Receipt</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/payments/reports')}>Payment Reports</button>
          </div>
        </div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Recent Central Ledger Transactions</h3>
        <table className="hot-table">
          <thead><tr><th>Transaction ID</th><th>Receipt #</th><th>Customer / Supplier</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th><th>Recorded By</th><th>Status</th></tr></thead>
          <tbody>
            {recentTransactions.map((tx) => (
              <tr key={tx.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${tx.id}`)}>
                <td><span className="om-link">{tx.tx_code || tx.id}</span></td>
                <td>{tx.receipt_no || '—'}</td>
                <td>{tx.customer_name || tx.supplier_name || '—'}</td>
                <td>{tx.payment_type}</td>
                <td>{tx.method}</td>
                <td style={{ fontWeight: 700, color: tx.direction === 'Outgoing' || tx.payment_type === 'Refund' ? '#B42318' : '#1F7A2B' }}>
                  {tx.direction === 'Outgoing' || tx.payment_type === 'Refund' ? '− ' : '+ '}{formatLKR(tx.amount)}
                </td>
                <td>{String(tx.paid_at || '').slice(0, 10)}</td>
                <td>{tx.recorded_by || 'Sinethyaa K.'}</td>
                <td><StatusBadge status={tx.status || 'Confirmed'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
