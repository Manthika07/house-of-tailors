import { useEffect, useState } from 'react';
import { Printer, RotateCcw, X } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PaymentNav from './PaymentNav';

export function PaymentLedgerScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ transactions: [], summary: {}, accounts: [] });
  const [filters, setFilters] = useState({ search: '', direction: '', method: '', status: '', reconciliationStatus: '' });
  const [err, setErr] = useState('');

  const load = () => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    api.get(`/api/payments-ledger/ledger${qs ? `?${qs}` : ''}`).then(setData).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, [filters.direction, filters.method, filters.status, filters.reconciliationStatus]);

  return (
    <div>
      <PaymentNav />
      <PageHeader
        title="Complete Payment Ledger"
        subtitle="Single source of truth for all incoming collections, outgoing supplier payments, refunds, reversals & allocations"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-payment-ledger.csv', data.transactions)}>Export CSV</button>
            <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/payments/receive')}>+ Receive Payment</button>
          </>
        }
      />
      {err && <div className="hot-alert-error">{err}</div>}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Incoming (Credit)</div><div style={{ fontWeight: 800, color: '#1F7A2B', fontSize: '1.1rem' }}>{formatLKR(data.summary.totalIncoming)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Outgoing (Debit)</div><div style={{ fontWeight: 800, color: '#B42318', fontSize: '1.1rem' }}>{formatLKR(data.summary.totalOutgoing)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Customer Receivables</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.customerReceivables)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Supplier Payables</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(data.summary.supplierPayables)}</div></div>
      </div>

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 220px' }}>
          <label>Search</label>
          <input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && load()} placeholder="TXN ID, receipt, invoice, party, ref..." />
        </div>
        <div className="hot-field" style={{ width: 135 }}>
          <label>Flow</label>
          <select value={filters.direction} onChange={(e) => setFilters({ ...filters, direction: e.target.value })}>
            <option value="">All</option><option>Incoming</option><option>Outgoing</option>
          </select>
        </div>
        <div className="hot-field" style={{ width: 150 }}>
          <label>Method</label>
          <select value={filters.method} onChange={(e) => setFilters({ ...filters, method: e.target.value })}>
            <option value="">All</option><option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Card</option><option>Bank Transfer</option><option>Digital Wallet</option><option>Other</option>
          </select>
        </div>
        <div className="hot-field" style={{ width: 140 }}>
          <label>Recon Status</label>
          <select value={filters.reconciliationStatus} onChange={(e) => setFilters({ ...filters, reconciliationStatus: e.target.value })}>
            <option value="">All</option><option>Unreconciled</option><option>Matched</option><option>Adjusted</option>
          </select>
        </div>
        <button type="button" className="btn-dark btn-sm" onClick={load}>Apply</button>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead>
            <tr>
              <th>TXN ID</th>
              <th>Date</th>
              <th>Type</th>
              <th>Reference</th>
              <th>Customer / Supplier</th>
              <th>Method</th>
              <th style={{ textAlign: 'right' }}>Debit (Out)</th>
              <th style={{ textAlign: 'right' }}>Credit (In)</th>
              <th>Reconciliation</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {data.transactions.map((tx) => {
              const isOut = tx.direction === 'Outgoing' || tx.payment_type === 'Refund';
              return (
                <tr key={tx.id}>
                  <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/payments/transactions/${tx.id}`)}>{tx.tx_code || tx.receipt_no}</button></td>
                  <td>{String(tx.paid_at || '').slice(0, 10)}</td>
                  <td>{tx.payment_type}</td>
                  <td>{tx.invoice_no || tx.order_no || tx.receipt_no || '—'}</td>
                  <td><strong>{tx.customer_name || tx.supplier_name || '—'}</strong></td>
                  <td>{tx.method}</td>
                  <td style={{ textAlign: 'right', color: isOut ? '#B42318' : '#A09C92', fontWeight: isOut ? 700 : 400 }}>{isOut ? formatLKR(tx.amount) : '—'}</td>
                  <td style={{ textAlign: 'right', color: !isOut ? '#1F7A2B' : '#A09C92', fontWeight: !isOut ? 700 : 400 }}>{!isOut ? formatLKR(tx.amount) : '—'}</td>
                  <td><StatusBadge status={tx.reconciliation_status === 'Matched' ? 'Completed' : 'Pending'} /> <span style={{ fontSize: '0.7rem' }}>{tx.reconciliation_status || 'Unreconciled'}</span></td>
                  <td><StatusBadge status={tx.status === 'Confirmed' || tx.status === 'Completed' ? 'Paid' : tx.status === 'Reversed' ? 'Cancelled' : 'Pending'} /></td>
                  <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/payments/transactions/${tx.id}`)}>View</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
