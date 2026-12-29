import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import ReportsNav from './ReportsNav';

export function CustomReportBuilderScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', dataSource: 'invoices', groupBy: 'payment_status', aggregation: 'sum', chartType: 'bar' });
  const [msg, setMsg] = useState('');

  async function save(e) {
    e.preventDefault();
    await api.post('/api/reports-mgmt/saved', form);
    setMsg('Custom report saved! Redirecting to Saved Reports...');
    setTimeout(() => navigate('/reports/saved'), 400);
  }

  return (
    <div>
      <ReportsNav />
      <PageHeader title="Custom Report Builder" subtitle="Build & save reusable report definitions from central module data sources" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 640 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Report Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Q1 Bespoke Suit Revenue" /></div>
          <div className="hot-field"><label>Data Source</label><select value={form.dataSource} onChange={(e) => setForm({ ...form, dataSource: e.target.value })}><option value="invoices">Invoices / Sales</option><option value="orders">Orders</option><option value="payments">Payments Ledger</option><option value="expenses">Expenses</option><option value="materials">Materials & Stock</option><option value="production_tasks">Production Jobs</option></select></div>
          <div className="hot-field"><label>Group By</label><input value={form.groupBy} onChange={(e) => setForm({ ...form, groupBy: e.target.value })} /></div>
          <div className="hot-field"><label>Aggregation</label><select value={form.aggregation} onChange={(e) => setForm({ ...form, aggregation: e.target.value })}><option value="sum">Sum</option><option value="count">Count</option><option value="avg">Average</option><option value="min">Minimum</option><option value="max">Maximum</option></select></div>
          <div className="hot-field"><label>Chart Type</label><select value={form.chartType} onChange={(e) => setForm({ ...form, chartType: e.target.value })}><option value="bar">Bar Chart</option><option value="line">Line Chart</option><option value="table">Table Only</option></select></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}><Plus size={14} /> Save Report Configuration</button>
      </form>
    </div>
  );
}

export function SavedReportsScreen() {
  const { navigate } = useRouter();
  const [saved, setSaved] = useState([]);
  useEffect(() => { api.get('/api/reports-mgmt/saved').then((d) => setSaved(d.saved || [])).catch(() => {}); }, []);
  return (
    <div>
      <ReportsNav />
      <PageHeader title="Saved Reports" subtitle="Reusable custom report definitions" actions={<button type="button" className="btn-gold" onClick={() => navigate('/reports/custom')}>+ New Custom Report</button>} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Report Name</th><th>Data Source</th><th>Group By</th><th>Aggregation</th><th>Owner</th><th>Created</th></tr></thead>
          <tbody>{saved.map((s) => <tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.data_source}</td><td>{s.group_by || '—'}</td><td>{s.aggregation}</td><td>{s.owner}</td><td>{String(s.created_at).slice(0, 10)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function ScheduledReportsScreen() {
  const [schedules, setSchedules] = useState([]);
  const [form, setForm] = useState({ reportName: '', frequency: 'Monthly', format: 'CSV', nextRunDate: '2027-01-31' });
  const load = () => api.get('/api/reports-mgmt/scheduled').then((d) => setSchedules(d.schedules || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/reports-mgmt/scheduled', form); setForm({ ...form, reportName: '' }); load(); }

  return (
    <div>
      <ReportsNav />
      <PageHeader title="Scheduled Reports" subtitle="Recurring report generation (email delivery activates only when SMTP integration is configured)" />
      <form className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }} onSubmit={save}>
        <div className="hot-field" style={{ flex: '1 1 220px' }}><label>Report Name *</label><input required value={form.reportName} onChange={(e) => setForm({ ...form, reportName: e.target.value })} placeholder="Weekly Collection Summary" /></div>
        <div className="hot-field"><label>Frequency</label><select value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}><option>Daily</option><option>Weekly</option><option>Monthly</option><option>Quarterly</option></select></div>
        <div className="hot-field"><label>Next Run</label><input type="date" value={form.nextRunDate} onChange={(e) => setForm({ ...form, nextRunDate: e.target.value })} /></div>
        <button type="submit" className="btn-gold btn-sm">Add Schedule</button>
      </form>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Report</th><th>Frequency</th><th>Format</th><th>Delivery</th><th>Next Run</th><th>Status</th></tr></thead>
          <tbody>{schedules.map((s) => <tr key={s.id}><td><strong>{s.report_name}</strong></td><td>{s.frequency}</td><td>{s.format}</td><td>{s.delivery_method}</td><td>{s.next_run_date}</td><td><StatusBadge status={s.is_active ? 'Active' : 'Inactive'} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function ExportHistoryScreen() {
  const [exports, setExports] = useState([]);
  useEffect(() => { api.get('/api/reports-mgmt/exports').then((d) => setExports(d.exports || [])).catch(() => {}); }, []);
  return (
    <div>
      <ReportsNav />
      <PageHeader title="Export History" subtitle="Audit log of generated CSV, Excel, PDF and Print report exports" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Export ID</th><th>Report Name</th><th>Format</th><th>Range</th><th>Rows</th><th>Requested By</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>{exports.length === 0 ? <tr><td colSpan={8} style={{ textAlign: 'center', color: '#6B6A65' }}>No exports recorded yet.</td></tr> : exports.map((e) => <tr key={e.id}><td>{e.export_no}</td><td><strong>{e.report_name}</strong></td><td>{e.file_format}</td><td>{e.date_range}</td><td>{e.row_count}</td><td>{e.requested_by}</td><td>{String(e.created_at).slice(0, 16)}</td><td><StatusBadge status={e.status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportComparisonScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/reports-mgmt/comparison').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Comparing periods...</div>;
  return (
    <div>
      <ReportsNav />
      <PageHeader title="Period Comparison" subtitle={`${data.period1} vs ${data.period2}`} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Metric</th><th>Current Period</th><th>Previous Period</th><th>Difference</th><th>% Change</th></tr></thead>
          <tbody>
            {data.metrics.map((m) => (
              <tr key={m.metric}>
                <td><strong>{m.metric.replace(/([A-Z])/g, ' $1')}</strong></td>
                <td>{formatLKR(m.current)}</td><td>{formatLKR(m.previous)}</td>
                <td style={{ fontWeight: 700, color: m.difference >= 0 ? '#1F7A2B' : '#B42318' }}>{formatLKR(m.difference)}</td>
                <td>{m.pctChange === null ? 'No baseline' : `${m.pctChange}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FinancialSummaryScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/reports-mgmt/financial-summary').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Financial Summary...</div>;
  return (
    <div>
      <ReportsNav />
      <PageHeader title="Financial Summary" subtitle="Clearly separated P&L, Balance-Sheet & Cash-Flow figures (Management Estimate)" />
      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Profit & Loss</h3>
          <div className="pos-summary-line"><span>Net Sales</span><strong>{formatLKR(data.pnl.netSales)}</strong></div>
          <div className="pos-summary-line"><span>COGS (Est.)</span><span>{formatLKR(data.pnl.cogs)}</span></div>
          <div className="pos-summary-line"><span>Operating Expenses</span><span>{formatLKR(data.pnl.operatingExpenses)}</span></div>
          <div className="pos-summary-total"><span>Net Profit (Est.)</span><span>{formatLKR(data.pnl.netProfit)}</span></div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Balance Sheet Items</h3>
          <div className="pos-summary-line"><span>Customer Receivables</span><strong>{formatLKR(data.balanceSheet.receivables)}</strong></div>
          <div className="pos-summary-line"><span>Inventory Value</span><strong>{formatLKR(data.balanceSheet.inventoryValue)}</strong></div>
          <div className="pos-summary-line"><span>Supplier Payables</span><strong style={{ color: '#B42318' }}>{formatLKR(data.balanceSheet.payables)}</strong></div>
          <div className="pos-summary-line"><span>Customer Advances</span><strong>{formatLKR(data.balanceSheet.customerAdvances)}</strong></div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Cash Flow Collections</h3>
          <div className="pos-summary-line"><span>Cash Collections</span><strong style={{ color: '#1F7A2B' }}>{formatLKR(data.cashFlow.cashCollections)}</strong></div>
          <div className="pos-summary-line"><span>Bank / Card Collections</span><strong style={{ color: '#1F7A2B' }}>{formatLKR(data.cashFlow.bankCardCollections)}</strong></div>
        </div>
      </div>
    </div>
  );
}
