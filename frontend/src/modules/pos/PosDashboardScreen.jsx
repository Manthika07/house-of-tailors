import { useEffect, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Percent,
  Receipt,
  RefreshCcw,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

export default function PosDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [arch, setArch] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/pos/dashboard').then(setData).catch((e) => setError(e.message));
    api.get('/api/pos/architecture-health').then(setArch).catch(() => {});
  }, []);

  if (error) return <div className="hot-alert-error">{error}</div>;
  if (!data) return <div className="hot-card">Loading POS Dashboard...</div>;

  const { kpis, charts, recentInvoices, topOutstanding, openShift } = data;
  const maxMethod = Math.max(1, ...(charts.byMethod || []).map((x) => x.amount));
  const maxCat = Math.max(1, ...(charts.byCategory || []).map((x) => x.amount));

  const kpiCards = [
    { label: "Today's Sales", value: formatLKR(kpis.todaysSales), icon: TrendingUp, path: '/pos/history' },
    { label: 'Total Invoices', value: kpis.totalInvoices, icon: FileText, path: '/pos/invoices' },
    { label: 'Paid Invoices', value: kpis.paidInvoices, icon: CheckCircle2, path: '/pos/invoices?paymentStatus=Paid' },
    { label: 'Unpaid Invoices', value: kpis.unpaidInvoices, icon: Clock, path: '/pos/invoices?paymentStatus=Unpaid' },
    { label: 'Partial Payments', value: kpis.partialInvoices, icon: CreditCard, path: '/pos/invoices?paymentStatus=Partial' },
    { label: 'Advance Deposits', value: formatLKR(kpis.advancePayments), icon: Wallet, path: '/pos/payments' },
    { label: 'Refunds Today', value: formatLKR(kpis.refundsToday), icon: RefreshCcw, path: '/pos/refunds' },
    { label: 'Discounts Given', value: formatLKR(kpis.discountsGiven), icon: Percent, path: '/pos/discounts' },
    { label: 'Tax Collected', value: formatLKR(kpis.taxCollected), icon: Receipt, path: '/pos/taxes' },
    { label: 'Cash in Register', value: formatLKR(kpis.cashInRegister), icon: Banknote, path: '/pos/register', hint: openShift ? openShift.shift_no : 'Shift closed' },
  ];

  return (
    <div>
      <PosNav />
      <PageHeader
        title="POS Dashboard"
        subtitle="Daily sales, invoicing, collections, tax summaries and cash register overview — House of Tailors"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/pos/terminal')}>
              <ShoppingCart size={15} /> Open POS Terminal
            </button>
            <button type="button" className="btn-dark" onClick={() => navigate('/pos/payments')}>
              <CreditCard size={15} /> Receive Payment
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/register')}>
              <Banknote size={15} /> Cash Register
            </button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', marginBottom: '1rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              className="om-kpi-card"
              style={{ textAlign: 'left', cursor: 'pointer' }}
              onClick={() => navigate(c.path)}
            >
              <div className="om-kpi-icon"><Icon size={18} /></div>
              <div>
                <div className="om-kpi-label">{c.label}</div>
                <div className="om-kpi-value" style={{ fontSize: '1.12rem' }}>{c.value}</div>
                {c.hint && <div style={{ fontSize: '0.7rem', color: '#9B7520' }}>{c.hint}</div>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick actions bar */}
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Quick Cashier Actions</div>
        <div className="hot-actions-row">
          <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/pos/terminal')}>Create Invoice</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/invoices')}>View Invoices</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/refunds/create')}>Process Refund</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/discounts')}>Discounts</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/receipts')}>Reprint Receipt</button>
        </div>
      </div>

      {/* Live 3-Layer Enterprise POS Architecture Console */}
      {arch && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
          <div className="hot-card" style={{ borderTop: '3px solid #C49A3A' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <strong style={{ fontSize: '0.9rem', color: '#171717' }}>1. POS & Sales Layer</strong>
              <span className="badge badge-green">Connected</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.78rem' }}>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/pos/invoices')}><span>Issued Invoices</span><strong>{arch.salesLayer.issuedInvoices}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/pos/held-sales')}><span>Held Sales</span><strong>{arch.salesLayer.heldSales}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/promotions/active')}><span>Active Promos</span><strong>{arch.salesLayer.activePromotions}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/pos/taxes')}><span>Tax Rules</span><strong>{arch.salesLayer.activeTaxRules}</strong></button>
            </div>
          </div>

          <div className="hot-card" style={{ borderTop: '3px solid #171717' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <strong style={{ fontSize: '0.9rem', color: '#171717' }}>2. Central Transaction Layer</strong>
              <span className="badge badge-green">Single Ledger</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.78rem' }}>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/payments/ledger')}><span>Ledger TXNs</span><strong>{arch.transactionLayer.totalTransactions}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/pos/register')}><span>Open Shifts</span><strong>{arch.transactionLayer.openShifts}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/payments/advance')}><span>Advances</span><strong>{formatLKR(arch.transactionLayer.availableAdvancesLkr)}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/payments/reconciliation')}><span>Unreconciled</span><strong>{arch.transactionLayer.unreconciledCount}</strong></button>
            </div>
          </div>

          <div className="hot-card" style={{ borderTop: '3px solid #1F7A2B' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <strong style={{ fontSize: '0.9rem', color: '#171717' }}>3. Business Operations Layer</strong>
              <span className="badge badge-green">Auto-Synced</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', fontSize: '0.78rem' }}>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/materials')}><span>Stock / OUT</span><strong>{arch.operationsLayer.materialsCount} / {arch.operationsLayer.stockOutMoves}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/production/orders')}><span>Production</span><strong>{arch.operationsLayer.productionTasks}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/loyalty/members')}><span>Loyalty Mbrs</span><strong>{arch.operationsLayer.loyaltyMembers}</strong></button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => navigate('/membership/members')}><span>Memberships</span><strong>{arch.operationsLayer.activeMemberships}</strong></button>
            </div>
          </div>
        </div>
      )}

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Collections by Payment Method</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byMethod || []).length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.85rem' }}>No payment records yet.</div>
            ) : charts.byMethod.map((row) => (
              <div key={row.method} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{row.method}</span>
                <div className="pos-chart-track">
                  <div className="pos-chart-fill" style={{ width: `${Math.max(4, (row.amount / maxMethod) * 100)}%` }} />
                </div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatLKR(row.amount)}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #ECEAE3', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '0.5rem' }}>
            {(charts.advanceVsFinal || []).map((item) => (
              <div key={item.label} style={{ background: '#FAF8F2', padding: '0.55rem', borderRadius: 8 }}>
                <div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{item.label}</div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{formatLKR(item.amount)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Sales by Garment / Service Category</h3>
          <div className="pos-chart-bar-wrap">
            {(charts.byCategory || []).length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.85rem' }}>No categorized sales yet.</div>
            ) : charts.byCategory.map((row) => (
              <div key={row.category} className="pos-chart-bar-row">
                <span style={{ fontWeight: 600 }}>{row.category}</span>
                <div className="pos-chart-track">
                  <div className="pos-chart-fill" style={{ width: `${Math.max(4, (row.amount / maxCat) * 100)}%` }} />
                </div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{formatLKR(row.amount)}</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #ECEAE3', display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
            <span>Total Revenue (Issued)</span>
            <strong style={{ color: '#9B7520' }}>{formatLKR(kpis.totalSales)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginTop: 4 }}>
            <span>Outstanding Balances</span>
            <strong style={{ color: '#B42318' }}>{formatLKR(kpis.outstandingTotal)}</strong>
          </div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recent Invoices</h3>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/invoices')}>View All</button>
          </div>
          <table className="hot-table">
            <thead>
              <tr>
                <th>Invoice No</th>
                <th>Customer</th>
                <th>Grand Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentInvoices.map((inv) => {
                const bal = Math.max(0, Number(inv.grand_total || 0) - Number(inv.credit_total || 0) - Number(inv.paid_amount || 0));
                return (
                  <tr key={inv.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/invoices/${inv.id}`)}>
                    <td><span className="om-link">{inv.invoice_no}</span></td>
                    <td>{inv.customer_name || 'Customer'}</td>
                    <td>{formatLKR(inv.grand_total)}</td>
                    <td>{formatLKR(inv.paid_amount)}</td>
                    <td style={{ color: bal > 0 ? '#B42318' : '#1F7A2B', fontWeight: 600 }}>{formatLKR(bal)}</td>
                    <td><StatusBadge status={inv.payment_status || inv.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Outstanding Customer Balances</h3>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pos/payments')}>Collect</button>
          </div>
          {(topOutstanding || []).length === 0 ? (
            <div style={{ color: '#1F7A2B', fontSize: '0.88rem' }}>All issued invoices are settled!</div>
          ) : (
            <table className="hot-table">
              <thead>
                <tr><th>Customer</th><th style={{ textAlign: 'right' }}>Balance Due</th></tr>
              </thead>
              <tbody>
                {topOutstanding.map((row) => (
                  <tr key={row.customer}>
                    <td style={{ fontWeight: 600 }}>{row.customer}</td>
                    <td style={{ textAlign: 'right', color: '#B42318', fontWeight: 700 }}>{formatLKR(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #ECEAE3' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.4rem' }}>Sales by Cashier</div>
            {(charts.byCashier || []).map((c) => (
              <div key={c.cashier} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', padding: '0.2rem 0' }}>
                <span>{c.cashier}</span>
                <strong>{formatLKR(c.amount)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
