import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  Download,
  Eye,
  Filter,
  Landmark,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Smartphone,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav from './PaymentNav';

function payTypeStyle(type = '') {
  const t = String(type).toLowerCase();
  if (t.includes('advance') || t.includes('deposit')) return { color: '#D9AC3E', bg: '#F1ECFB', text: '#6D28D9' };
  if (t.includes('final') || t.includes('full')) return { color: '#C49A3A', bg: '#E8F0FE', text: '#1D4ED8' };
  if (t.includes('partial')) return { color: '#9AA3AE', bg: '#FEF6E5', text: '#A16207' };
  if (t.includes('refund') || t.includes('revers')) return { color: '#B42318', bg: '#FDECEC', text: '#B42318' };
  return { color: '#171717', bg: '#F4F1E9', text: '#4E4A42' };
}

function methodIcon(method = '') {
  const m = String(method).toLowerCase();
  if (m.includes('bank')) return Landmark;
  if (m.includes('cash')) return Banknote;
  if (m.includes('wallet') || m.includes('digital')) return Smartphone;
  return CreditCard;
}

function PaymentFlowChart({ transactions = [] }) {
  const map = {};
  for (const tx of transactions) {
    const d = String(tx.paid_at || '').slice(0, 10);
    if (!d) continue;
    if (!map[d]) map[d] = { inAmt: 0, outAmt: 0 };
    const isOut = tx.direction === 'Outgoing' || tx.payment_type === 'Refund';
    if (isOut) map[d].outAmt += Number(tx.amount || 0);
    else map[d].inAmt += Number(tx.amount || 0);
  }
  const series = Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({ label: date.slice(5), ...v }));
  if (series.length === 0) return <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.82rem' }}>No payment transactions yet.</div>;

  const W = 420;
  const H = 165;
  const PAD_L = 48;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 26;
  const maxVal = Math.max(1000, ...series.map((s) => Math.max(s.inAmt, s.outAmt)));
  const xAt = (i) => (series.length > 1 ? PAD_L + (i * (W - PAD_L - PAD_R)) / (series.length - 1) : (W + PAD_L - PAD_R) / 2);
  const yScale = (v) => PAD_T + (1 - v / maxVal) * (H - PAD_T - PAD_B);
  const inPts = series.map((s, i) => `${xAt(i)},${yScale(s.inAmt)}`).join(' ');
  const outPts = series.map((s, i) => `${xAt(i)},${yScale(s.outAmt)}`).join(' ');
  const areaPts = `${xAt(0)},${H - PAD_B} ${inPts} ${xAt(series.length - 1)},${H - PAD_B}`;
  const ticks = [0, Math.round(maxVal / 2), Math.round(maxVal)];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="payGoldArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C49A3A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C49A3A" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {ticks.map((tk) => (
        <g key={tk}>
          <line x1={PAD_L} x2={W - PAD_R} y1={yScale(tk)} y2={yScale(tk)} stroke="#EEEAE0" strokeDasharray="3 3" />
          <text x={PAD_L - 6} y={yScale(tk) + 3} fontSize="9" fill="#8A857B" textAnchor="end">{tk >= 1000 ? `${Math.round(tk / 1000)}K` : tk}</text>
        </g>
      ))}
      {series.length > 1 && <polygon points={areaPts} fill="url(#payGoldArea)" />}
      {series.length > 1 && <polyline points={inPts} fill="none" stroke="#C49A3A" strokeWidth="2.4" strokeLinejoin="round" />}
      {series.length > 1 && <polyline points={outPts} fill="none" stroke="#2C2A25" strokeWidth="2" strokeLinejoin="round" />}
      {series.map((s, i) => (
        <g key={s.label}>
          <circle cx={xAt(i)} cy={yScale(s.inAmt)} r="3.8" fill="#FFFFFF" stroke="#C49A3A" strokeWidth="2.2" />
          <circle cx={xAt(i)} cy={yScale(s.outAmt)} r="2.8" fill="#2C2A25" />
          <text x={xAt(i)} y={H - 8} fontSize="9" fill="#6B6A65" textAnchor="middle">{s.label}</text>
        </g>
      ))}
    </svg>
  );
}

function PaymentsByTypeDonut({ rows = [], total = 0 }) {
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="134" height="134" viewBox="0 0 134 134">
        <circle cx="67" cy="67" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {rows.filter((r) => r.amount > 0).map((b) => {
          const frac = b.amount / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.type}
              cx="67"
              cy="67"
              r={R}
              fill="none"
              stroke={payTypeStyle(b.type).color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 67 67)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="67" y="61" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#171717">{formatLKR(total).replace('LKR ', '')}</text>
        <text x="67" y="76" textAnchor="middle" fontSize="9" fill="#7D786E">Total Vol.</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.75rem', minWidth: 165 }}>
        {rows.map((b) => {
          const pct = total > 0 ? Math.round((b.amount / total) * 100) : 0;
          return (
            <div key={b.type} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: payTypeStyle(b.type).color, flexShrink: 0 }} />
                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.type}</strong>
              </span>
              <span style={{ color: '#5D5A52', whiteSpace: 'nowrap' }}>{pct}% · {formatLKR(b.amount)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PaymentLedgerScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ transactions: [], summary: {}, accounts: [] });
  const [filters, setFilters] = useState({ search: '', direction: '', method: '', status: '', reconciliationStatus: '' });
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [err, setErr] = useState('');

  const load = (ov = filters) => {
    const qs = new URLSearchParams(Object.entries(ov).filter(([, v]) => v)).toString();
    api.get(`/api/payments-ledger/ledger${qs ? `?${qs}` : ''}`).then((d) => { setData(d); setPage(1); }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, [filters.direction, filters.method, filters.status, filters.reconciliationStatus]);

  const txs = data.transactions || [];
  const totalIn = Number(data.summary.totalIncoming || 0);
  const totalOut = Number(data.summary.totalOutgoing || 0);
  const netFlow = totalIn - totalOut;

  const byType = useMemo(() => {
    const m = {};
    for (const tx of txs) {
      const k = tx.payment_type || 'Other';
      m[k] = (m[k] || 0) + Number(tx.amount || 0);
    }
    return Object.entries(m).map(([type, amount]) => ({ type, amount })).sort((a, b) => b.amount - a.amount);
  }, [txs]);
  const typeTotal = byType.reduce((s, r) => s + r.amount, 0);

  const byMethod = useMemo(() => {
    const m = {};
    for (const tx of txs) {
      const k = tx.method || 'Other';
      m[k] = (m[k] || 0) + Number(tx.amount || 0);
    }
    return Object.entries(m).map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
  }, [txs]);
  const methodTotal = Math.max(1, byMethod.reduce((s, r) => s + r.amount, 0));

  const totalPages = Math.max(1, Math.ceil(txs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = txs.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function resetFilters() {
    const cleared = { search: '', direction: '', method: '', status: '', reconciliationStatus: '' };
    setFilters(cleared);
    load(cleared);
  }

  const kpiCards = [
    { label: 'Total Incoming (Credit)', value: formatLKR(totalIn), sub: 'Collected inflow', icon: ArrowDown, cls: 'green', tint: 'tint-green', valColor: '#1B7A2C' },
    { label: 'Total Outgoing (Debit)', value: formatLKR(totalOut), sub: 'Supplier & refunds', icon: ArrowUp, cls: 'red', tint: 'tint-red', valColor: totalOut > 0 ? '#B42318' : '#171717' },
    { label: 'Customer Receivables', value: formatLKR(data.summary.customerReceivables || 0), sub: 'Pending invoices', icon: Users, cls: 'gold', tint: 'tint-cream' },
    { label: 'Supplier Payables', value: formatLKR(data.summary.supplierPayables || 0), sub: 'Vendor balances', icon: Truck, cls: 'amber', tint: 'tint-yellow' },
    { label: 'Net Cash Flow', value: formatLKR(netFlow), sub: 'Inflow − Outflow', icon: Coins, cls: 'gold', tint: 'tint-warm', valColor: netFlow >= 0 ? '#1B7A2C' : '#B42318' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/payments/dashboard')}>Payments</span>
        <span>›</span>
        <strong>Payment Ledger</strong>
      </div>

      {/* Horizontal Nav */}
      <PaymentNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">Complete Payment Ledger</h1>
          <div className="mbd-subtitle">Single source of truth for all incoming collections, outgoing supplier payments, refunds, reversals & allocations</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => exportCSV('hot-payment-ledger.csv', txs)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}><Plus size={14} /> Receive Payment</button>
        </div>
      </div>

      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}

      {/* 5 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.7rem', marginBottom: '0.95rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={18} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: '1.12rem', color: c.valColor || '#171717' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Payment Flow</h3>
            <div style={{ display: 'flex', gap: '0.65rem', fontSize: '0.7rem', fontWeight: 600, color: '#5D5A52' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#C49A3A' }} /> Incoming</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2C2A25' }} /> Outgoing</span>
            </div>
          </div>
          <PaymentFlowChart transactions={txs} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Payments by Type</h3></div>
          <PaymentsByTypeDonut rows={byType} total={typeTotal} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Payment Methods</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', justifyContent: 'center', flex: 1 }}>
            {byMethod.length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>No payment methods recorded yet.</div>
            ) : byMethod.map((b, idx) => {
              const MIcon = methodIcon(b.method);
              const pct = Math.round((b.amount / methodTotal) * 100);
              const fills = ['#C49A3A', '#D9AC3E', '#E4C776', '#EDE0B5'];
              return (
                <div key={b.method} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 38px', alignItems: 'center', gap: '0.5rem', fontSize: '0.76rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#2E2C27', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <MIcon size={14} color="#9B7520" />
                    <span>{b.method}</span>
                  </span>
                  <div style={{ height: 10, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(8, pct)}%`, height: '100%', borderRadius: 99, background: fills[idx % fills.length] }} />
                  </div>
                  <strong style={{ textAlign: 'right', color: '#171717' }}>{pct}%</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input
              className="mbm-search-input"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search TXN ID, receipt, invoice, party..."
            />
          </div>
          <select className="mbm-filter-select" value={filters.direction} onChange={(e) => setFilters({ ...filters, direction: e.target.value })}>
            <option value="">Flow: All</option><option>Incoming</option><option>Outgoing</option>
          </select>
          <select className="mbm-filter-select" value={filters.method} onChange={(e) => setFilters({ ...filters, method: e.target.value })}>
            <option value="">Method: All</option><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Card</option><option>Bank Transfer</option><option>Digital Wallet</option><option>Other</option>
          </select>
          <select className="mbm-filter-select" value={filters.reconciliationStatus} onChange={(e) => setFilters({ ...filters, reconciliationStatus: e.target.value })}>
            <option value="">Recon Status: All</option><option>Unreconciled</option><option>Matched</option><option>Adjusted</option>
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={() => load()}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Luxury Ledger Table */}
      <div className="mbm-table-card">
        <div className="mbm-table-wrap">
          <table className="mbm-table">
            <thead>
              <tr>
                <th style={{ width: 34 }} className="no-print">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() => setSelectedIds(allVisibleSelected ? [] : pageRows.map((r) => r.id))}
                    style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                  />
                </th>
                <th>TXN ID</th>
                <th>Date</th>
                <th>Type</th>
                <th>Reference</th>
                <th>Customer / Supplier</th>
                <th>Method</th>
                <th style={{ textAlign: 'right', color: '#B42318' }}>↓ Debit (Out)</th>
                <th style={{ textAlign: 'right', color: '#1B7A2C' }}>↑ Credit (In)</th>
                <th>Reconciliation</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }} className="no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={12} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No transactions matching current filters.</td></tr>
              ) : pageRows.map((tx) => {
                const isOut = tx.direction === 'Outgoing' || tx.payment_type === 'Refund';
                const ts = payTypeStyle(tx.payment_type);
                const MIcon = methodIcon(tx.method);
                const recon = tx.reconciliation_status || 'Unreconciled';
                const reconCls = recon === 'Matched' ? 'active' : recon === 'Adjusted' ? 'suspended' : 'pending';
                const stText = tx.status === 'Confirmed' || tx.status === 'Completed' ? 'Paid' : tx.status === 'Reversed' ? 'Reversed' : 'Pending';
                const stCls = stText === 'Paid' ? 'active' : stText === 'Reversed' ? 'cancelled' : 'pending';
                return (
                  <tr key={tx.id} className={selectedIds.includes(tx.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(tx.id)}
                        onChange={() => setSelectedIds((p) => (p.includes(tx.id) ? p.filter((x) => x !== tx.id) : [...p, tx.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${tx.id}`)}>
                        {tx.tx_code || tx.receipt_no}
                      </button>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem' }}>
                        <Calendar size={12} color="#7D786E" /> {String(tx.paid_at || '').slice(0, 10)}
                      </span>
                    </td>
                    <td>
                      <span style={{ padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, background: ts.bg, color: ts.text, whiteSpace: 'nowrap' }}>
                        {tx.payment_type}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.76rem', color: '#4E4A42' }}>{tx.invoice_no || tx.order_no || tx.receipt_no || '—'}</td>
                    <td><strong>{tx.customer_name || tx.supplier_name || '—'}</strong></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', fontWeight: 600 }}>
                        <MIcon size={13} color="#5D5A52" /> {tx.method}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', color: isOut ? '#B42318' : '#A09C92', fontWeight: isOut ? 800 : 400, whiteSpace: 'nowrap' }}>{isOut ? formatLKR(tx.amount) : '—'}</td>
                    <td style={{ textAlign: 'right', color: !isOut ? '#1B7A2C' : '#A09C92', fontWeight: !isOut ? 800 : 400, whiteSpace: 'nowrap' }}>{!isOut ? formatLKR(tx.amount) : '—'}</td>
                    <td>
                      <span className={`mbm-status-pill ${reconCls}`}>
                        <span className="mbm-status-dot" />
                        <span>{recon}</span>
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${stCls}`}>
                        <span className="mbm-status-dot" />
                        <span>{stText}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <button type="button" className="mbm-icon-btn" title="View Transaction" onClick={() => navigate(`/payments/transactions/${tx.id}`)}>
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="mbm-footer no-print">
          <div>
            Showing <strong>{txs.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, txs.length)}</strong> of <strong>{txs.length}</strong> transaction{txs.length === 1 ? '' : 's'}
          </div>
          <div className="mbm-pager">
            <span>Rows per page:</span>
            <select className="mbm-filter-select" style={{ height: 30, fontSize: '0.74rem' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button type="button" className="mbm-page-btn" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={14} /></button>
            <button type="button" className="mbm-page-btn active">{safePage}</button>
            <button type="button" className="mbm-page-btn" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}><ChevronRight size={14} /></button>
          </div>
        </div>
      </div>

      <div style={{ fontSize: '0.74rem', color: '#6B6A65', marginTop: '0.6rem' }}>
        Accounting control: Cash, Bank, Card, and Digital balances are tracked separately on the Payment Dashboard rather than as a single combined running ledger balance.
      </div>
    </div>
  );
}

export function TransactionDetailScreen({ transactionId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [revOpen, setRevOpen] = useState(false);
  const [revReason, setRevReason] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get(`/api/payments-ledger/transactions/${transactionId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [transactionId]);

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading transaction...</div>;

  const { transaction: tx, allocations, supplierAllocations, reconItems, auditLogs, receipt } = data;

  async function submitReverse(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.post(`/api/payments-ledger/transactions/${tx.id}/reverse`, { reason: revReason });
      setRevOpen(false);
      setRevReason('');
      setMsg(`Immutable reversal recorded: ${res.reversal.tx_code}. Original transaction preserved for audit.`);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title={`Transaction ${tx.tx_code || tx.receipt_no}`}
        subtitle={`${tx.payment_type} • ${tx.direction || 'Incoming'} • ${tx.method}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/payments/ledger')}>Back to Ledger</button>
            {receipt && <button type="button" className="btn-gold" onClick={() => navigate(`/payments/receipts/${receipt.id}`)}><Printer size={14} /> View Receipt</button>}
            {tx.status !== 'Reversed' && tx.payment_type !== 'Reversal' && (
              <button type="button" className="btn-dark" style={{ background: '#B42318' }} onClick={() => setRevOpen(true)}><RotateCcw size={14} /> Reverse Transaction</button>
            )}
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Payment Overview</h3>
          <div style={{ lineHeight: 1.85, fontSize: '0.88rem' }}>
            <div><strong>Transaction ID:</strong> {tx.tx_code}</div>
            <div><strong>Receipt / Voucher #:</strong> {tx.receipt_no || '—'}</div>
            <div><strong>Amount:</strong> <strong style={{ fontSize: '1.05rem', color: tx.direction === 'Outgoing' ? '#B42318' : '#1F7A2B' }}>{formatLKR(tx.amount)}</strong></div>
            <div><strong>Method / Account:</strong> {tx.method} ({tx.account_name || 'Standard'})</div>
            <div><strong>External Reference:</strong> {tx.transaction_ref || '—'}</div>
            <div><strong>Status:</strong> <StatusBadge status={tx.status === 'Confirmed' || tx.status === 'Completed' ? 'Paid' : tx.status === 'Reversed' ? 'Cancelled' : 'Pending'} /></div>
            <div><strong>Reconciliation:</strong> {tx.reconciliation_status || 'Unreconciled'}</div>
            <div><strong>Recorded By:</strong> {tx.recorded_by || 'Sinethyaa K.'}</div>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Related Party & Document</h3>
          <div style={{ lineHeight: 1.85, fontSize: '0.88rem' }}>
            {tx.customer_name && <div><strong>Customer:</strong> <button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/payments/customer-payments/${tx.customer_id}`)}>{tx.customer_name}</button> ({tx.customer_phone})</div>}
            {tx.supplier_name && <div><strong>Supplier:</strong> {tx.supplier_name} ({tx.supplier_code})</div>}
            {tx.invoice_no && <div><strong>Invoice:</strong> <button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/pos/invoices/${tx.invoice_id}`)}>{tx.invoice_no}</button></div>}
            {tx.order_no && <div><strong>Order:</strong> <button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/orders/${tx.order_id}`)}>{tx.order_no}</button></div>}
            <div><strong>Description:</strong> {tx.description || tx.notes || '—'}</div>
            <div><strong>Allocated:</strong> {formatLKR(tx.allocated_amount || 0)} • <strong>Unallocated:</strong> {formatLKR(tx.unallocated_amount || 0)}</div>
          </div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Allocations & Reconciliation</h3>
          {allocations.length === 0 && supplierAllocations.length === 0 ? (
            <p style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No split allocations linked.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.84rem' }}>
              {allocations.map((a) => <li key={a.id}>{a.invoice_no || a.order_no || a.target_type}: <strong>{formatLKR(a.amount)}</strong> ({a.notes})</li>)}
              {supplierAllocations.map((sa) => <li key={sa.id}>{sa.supplier_name} {sa.po_number ? `/ ${sa.po_number}` : ''}: <strong>{formatLKR(sa.amount)}</strong></li>)}
            </ul>
          )}
          {reconItems.length > 0 && (
            <div style={{ marginTop: '0.8rem', borderTop: '1px solid #ECEAE3', paddingTop: '0.6rem', fontSize: '0.82rem' }}>
              <strong>Bank Statement Matches:</strong>
              {reconItems.map((ri) => <div key={ri.id}>{ri.session_no} — {ri.statement_tx_id} ({ri.matching_status})</div>)}
            </div>
          )}
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Immutable Audit History</h3>
          {auditLogs.length === 0 ? <p style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No audit entries yet.</p> : auditLogs.map((l) => (
            <div key={l.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.82rem' }}>
              <strong>{l.action}</strong> — {l.details}
              <div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{l.actor} • {String(l.created_at).slice(0, 16)}</div>
            </div>
          ))}
        </div>
      </div>

      {revOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 440 }} onSubmit={submitReverse}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Reverse Transaction</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setRevOpen(false)}><X size={14} /></button>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#6B6A65' }}>Confirmed payments are never deleted. This creates a separate offsetting reversal record and restores invoice/supplier balances.</p>
            <div className="hot-field"><label>Authorized Reversal Reason *</label><textarea required rows={3} value={revReason} onChange={(e) => setRevReason(e.target.value)} /></div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setRevOpen(false)}>Cancel</button>
              <button type="submit" className="btn-dark" style={{ background: '#B42318' }}>Confirm Reversal</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
