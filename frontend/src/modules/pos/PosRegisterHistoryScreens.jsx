import { useEffect, useState } from 'react';
import { Banknote, Lock, Mail, Printer, Unlock } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav, { POS_ADDRESS } from './PosNav';

// ---------------- CASH REGISTER ----------------
export function CashRegisterScreen({ mode = 'overview' }) {
  const { navigate } = useRouter();
  const [data, setData] = useState({ registers: [], openShift: null, movements: [], shifts: [] });
  const [openForm, setOpenForm] = useState({ registerId: '', openingFloat: 25000, notes: '' });
  const [moveForm, setMoveForm] = useState({ movementType: 'Cash Out', amount: '', reason: '' });
  const [actualCash, setActualCash] = useState('');
  const [closeNotes, setCloseNotes] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get('/api/pos/register').then((d) => {
      setData(d);
      if (!openForm.registerId && d.registers?.[0]?.id) setOpenForm((f) => ({ ...f, registerId: d.registers[0].id }));
    }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  const shift = data.openShift;

  async function handleOpen(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/register/open', { ...openForm, openingFloat: Number(openForm.openingFloat) });
      setMsg('Cash register shift opened.');
      navigate('/pos/register');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function handleMovement(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/register/movement', { ...moveForm, amount: Number(moveForm.amount) });
      setMoveForm({ movementType: 'Cash Out', amount: '', reason: '' });
      setMsg('Cash movement recorded and drawer balance recalculated.');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function handleClose(e) {
    e.preventDefault();
    setErr('');
    try {
      const res = await api.post('/api/pos/register/close', { actualCash: Number(actualCash), notes: closeNotes });
      setMsg(`Shift ${res.shift.shift_no} closed. Variance: ${formatLKR(res.shift.variance)}`);
      setActualCash('');
      setCloseNotes('');
      navigate('/pos/register');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title={mode === 'open' ? 'Open Cash Register Shift' : mode === 'close' ? 'Close & Reconcile Shift' : 'Cash Register'}
        subtitle="Formula: Expected Cash = Opening Float + Cash Sales + Cash In − Cash Refunds − Cash Out (card & bank excluded)"
        actions={
          shift
            ? <button type="button" className="btn-dark" onClick={() => navigate('/pos/register/close')}><Lock size={14} /> Close Shift</button>
            : <button type="button" className="btn-gold" onClick={() => navigate('/pos/register/open')}><Unlock size={14} /> Open Shift</button>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {mode === 'open' && (
        <form className="hot-card" style={{ maxWidth: 480 }} onSubmit={handleOpen}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="hot-field"><label>Register</label><select value={openForm.registerId} onChange={(e) => setOpenForm({ ...openForm, registerId: e.target.value })}>{data.registers.map((r) => <option key={r.id} value={r.id}>{r.register_code} — {r.name}</option>)}</select></div>
            <div className="hot-field"><label>Opening Float (LKR) *</label><input type="number" min={0} required value={openForm.openingFloat} onChange={(e) => setOpenForm({ ...openForm, openingFloat: e.target.value })} /></div>
            <div className="hot-field"><label>Notes</label><textarea rows={2} value={openForm.notes} onChange={(e) => setOpenForm({ ...openForm, notes: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/register')}>Cancel</button>
            <button type="submit" className="btn-gold">Open Register Shift</button>
          </div>
        </form>
      )}

      {mode === 'close' && shift && (
        <form className="hot-card" style={{ maxWidth: 540 }} onSubmit={handleClose}>
          <h3 style={{ marginTop: 0 }}>Reconcile {shift.shift_no}</h3>
          <div className="pos-summary-line"><span>Opening Float</span><span>{formatLKR(shift.opening_float)}</span></div>
          <div className="pos-summary-line"><span>+ Cash Sales</span><span>{formatLKR(shift.cash_sales)}</span></div>
          <div className="pos-summary-line"><span>+ Cash In</span><span>{formatLKR(shift.cash_in_total)}</span></div>
          <div className="pos-summary-line"><span>− Cash Refunds</span><span>{formatLKR(shift.cash_refunds)}</span></div>
          <div className="pos-summary-line"><span>− Cash Out</span><span>{formatLKR(shift.cash_out_total)}</span></div>
          <div className="pos-summary-total"><span>Expected Cash in Drawer</span><span>{formatLKR(shift.expected_cash)}</span></div>
          <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: '0.8rem' }}>
            Non-cash excluded from physical drawer: Card {formatLKR(shift.card_sales)} • Bank {formatLKR(shift.bank_sales)} • Digital {formatLKR(shift.digital_sales)}
          </div>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div className="hot-field"><label>Actual Counted Cash (LKR) *</label><input type="number" min={0} required value={actualCash} onChange={(e) => setActualCash(e.target.value)} /></div>
            {actualCash !== '' && (
              <div style={{ fontWeight: 700, color: Number(actualCash) - shift.expected_cash === 0 ? '#1F7A2B' : '#B42318' }}>
                Variance: {formatLKR(Number(actualCash) - shift.expected_cash)}
              </div>
            )}
            <div className="hot-field"><label>Closing Notes</label><textarea rows={2} value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} /></div>
          </div>
          <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn-outline" onClick={() => navigate('/pos/register')}>Cancel</button>
            <button type="submit" className="btn-dark">Confirm Close Shift</button>
          </div>
        </form>
      )}

      {mode === 'overview' && (
        <>
          {shift ? (
            <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
              <div className="hot-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><Banknote size={17} /> {shift.shift_no} ({shift.register_name})</h3>
                  <StatusBadge status="Active" />
                </div>
                <div className="pos-summary-line"><span>Opening Float</span><strong>{formatLKR(shift.opening_float)}</strong></div>
                <div className="pos-summary-line"><span>+ Cash Sales</span><span>{formatLKR(shift.cash_sales)}</span></div>
                <div className="pos-summary-line"><span>+ Cash In</span><span>{formatLKR(shift.cash_in_total)}</span></div>
                <div className="pos-summary-line"><span>− Cash Refunds</span><span>{formatLKR(shift.cash_refunds)}</span></div>
                <div className="pos-summary-line"><span>− Cash Out</span><span>{formatLKR(shift.cash_out_total)}</span></div>
                <div className="pos-summary-total"><span>Expected Cash</span><span>{formatLKR(shift.expected_cash)}</span></div>
                <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: '0.4rem' }}>
                  Non-cash totals (excluded from drawer): Card {formatLKR(shift.card_sales)} • Bank {formatLKR(shift.bank_sales)} • Digital {formatLKR(shift.digital_sales)}
                </div>
              </div>

              <div className="hot-card">
                <h3 style={{ marginTop: 0 }}>Record Cash Movement</h3>
                <form onSubmit={handleMovement} className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: '0.9rem' }}>
                  <div className="hot-field"><label>Type</label><select value={moveForm.movementType} onChange={(e) => setMoveForm({ ...moveForm, movementType: e.target.value })}><option>Cash In</option><option>Cash Out</option><option>Cash Drop</option></select></div>
                  <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={moveForm.amount} onChange={(e) => setMoveForm({ ...moveForm, amount: e.target.value })} /></div>
                  <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Reason *</label><input required value={moveForm.reason} onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })} placeholder="Petty cash, courier tip, safe drop..." /></div>
                  <div style={{ gridColumn: '1 / -1' }}><button type="submit" className="btn-gold btn-sm">Record Movement</button></div>
                </form>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.3rem' }}>Shift Cash Movements</div>
                {data.movements.length === 0 ? <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>No cash movements yet.</div> : data.movements.map((mv) => (
                  <div key={mv.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', padding: '0.25rem 0', borderBottom: '1px solid #ECEAE3' }}>
                    <span><strong>{mv.movement_type}</strong> — {mv.reason}</span>
                    <strong>{formatLKR(mv.amount)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="hot-card" style={{ marginBottom: '1rem', textAlign: 'center', padding: '2rem' }}>
              <p>No active cash register shift is open.</p>
              <button type="button" className="btn-gold" onClick={() => navigate('/pos/register/open')}>Open Shift Now</button>
            </div>
          )}

          <div className="hot-card" style={{ overflowX: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Shift History</h3>
            <table className="hot-table">
              <thead><tr><th>Shift #</th><th>Register</th><th>Opened By</th><th>Opening</th><th>Expected Cash</th><th>Actual Cash</th><th>Variance</th><th>Status</th></tr></thead>
              <tbody>
                {data.shifts.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.shift_no}</strong></td>
                    <td>{s.register_name}</td>
                    <td>{s.opened_by}</td>
                    <td>{formatLKR(s.opening_float)}</td>
                    <td>{formatLKR(s.expected_cash)}</td>
                    <td>{s.actual_cash !== null && s.actual_cash !== undefined ? formatLKR(s.actual_cash) : '—'}</td>
                    <td style={{ fontWeight: 700, color: s.variance ? (s.variance === 0 ? '#1F7A2B' : '#B42318') : '#6B6A65' }}>{s.variance !== null && s.variance !== undefined ? formatLKR(s.variance) : '—'}</td>
                    <td><StatusBadge status={s.status === 'Open' ? 'Active' : 'Completed'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ---------------- SALES HISTORY ----------------
export function SalesHistoryScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ invoices: [], payments: [], activity: [] });
  const [tab, setTab] = useState('invoices');

  useEffect(() => {
    api.get('/api/pos/history').then(setData).catch(() => {});
  }, []);

  return (
    <div>
      <PosNav />
      <PageHeader
        title="Sales History"
        subtitle="Complete ledger of issued invoices, collected payments, refunds and cashier audit trail"
        actions={<button type="button" className="btn-outline" onClick={() => exportCSV(`hot-pos-${tab}.csv`, data[tab])}>Export CSV</button>}
      />
      <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
        <button type="button" className={`hot-subnav-btn ${tab === 'invoices' ? 'active' : ''}`} onClick={() => setTab('invoices')}>Invoices ({data.invoices.length})</button>
        <button type="button" className={`hot-subnav-btn ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>Payments & Refunds ({data.payments.length})</button>
        <button type="button" className={`hot-subnav-btn ${tab === 'activity' ? 'active' : ''}`} onClick={() => setTab('activity')}>POS Audit Trail ({data.activity.length})</button>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {tab === 'invoices' && (
          <table className="hot-table">
            <thead><tr><th>Invoice #</th><th>Customer</th><th>Total</th><th>Paid</th><th>Invoice Status</th><th>Payment</th><th>Cashier</th><th>Date</th></tr></thead>
            <tbody>
              {data.invoices.map((r) => (
                <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/invoices/${r.id}`)}>
                  <td><span className="om-link">{r.ref_no}</span></td>
                  <td>{r.customer_name}</td>
                  <td><strong>{formatLKR(r.amount)}</strong></td>
                  <td>{formatLKR(r.paid_amount)}</td>
                  <td><StatusBadge status={r.invoice_status || 'Issued'} /></td>
                  <td><StatusBadge status={r.payment_status || 'Unpaid'} /></td>
                  <td>{r.actor}</td>
                  <td>{String(r.timestamp || '').slice(0, 16)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'payments' && (
          <table className="hot-table">
            <thead><tr><th>Receipt #</th><th>Type</th><th>Customer</th><th>Method</th><th>Amount</th><th>Status</th><th>Cashier</th><th>Date</th></tr></thead>
            <tbody>
              {data.payments.map((r) => (
                <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/pos/payments/${r.id}`)}>
                  <td><span className="om-link">{r.ref_no}</span></td>
                  <td>{r.entry_type}</td>
                  <td>{r.customer_name}</td>
                  <td>{r.method}</td>
                  <td style={{ fontWeight: 700, color: r.entry_type === 'Refund' ? '#B42318' : '#1F7A2B' }}>{formatLKR(r.amount)}</td>
                  <td><StatusBadge status={r.status || 'Completed'} /></td>
                  <td>{r.actor}</td>
                  <td>{String(r.timestamp || '').slice(0, 16)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'activity' && (
          <table className="hot-table">
            <thead><tr><th>Action</th><th>Entity</th><th>Details</th><th>Actor</th><th>Time</th></tr></thead>
            <tbody>
              {data.activity.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.action}</strong></td>
                  <td>{a.entity_type}</td>
                  <td>{a.details}</td>
                  <td>{a.actor}</td>
                  <td>{String(a.created_at || '').slice(0, 16)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ---------------- RECEIPTS ----------------
export function ReceiptsScreen() {
  const [receipts, setReceipts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [printMode, setPrintMode] = useState('compact');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/api/pos/receipts').then((d) => setReceipts(d.receipts || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function printSelected() {
    if (!selected) return;
    await api.post(`/api/pos/receipts/${selected.id}/mark-printed`, {});
    window.print();
    load();
  }

  async function resendSelected() {
    if (!selected) return;
    const to = selected.customer_email || selected.customer_phone || selected.customer_name;
    await api.post(`/api/pos/receipts/${selected.id}/mark-sent`, { sentTo: to });
    setMsg(`Logged resend to ${to} (connect SMTP/WhatsApp gateway to dispatch automatically).`);
    load();
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title="Receipt Management"
        subtitle="Preview, reprint, and track A4 and compact thermal receipts — House of Tailors, Nugegoda"
      />
      {msg && <div className="hot-alert-success no-print" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-2">
        <div className="hot-card no-print" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Receipt #</th><th>Type</th><th>Customer</th><th>Amount</th><th>Reprints</th></tr></thead>
            <tbody>
              {receipts.map((r) => (
                <tr key={r.id} style={{ cursor: 'pointer', background: selected?.id === r.id ? '#FAF5E8' : undefined }} onClick={() => setSelected(r)}>
                  <td><strong>{r.receipt_no}</strong></td>
                  <td>{r.receipt_type}</td>
                  <td>{r.customer_name || '—'}</td>
                  <td><strong>{formatLKR(r.amount)}</strong></td>
                  <td>{r.reprint_count || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="hot-card">
          {!selected ? (
            <div style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>Select a receipt to preview and print.</div>
          ) : (
            <>
              <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button type="button" className={printMode === 'compact' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setPrintMode('compact')}>Compact Thermal</button>
                  <button type="button" className={printMode === 'a4' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setPrintMode('a4')}>A4 Format</button>
                </div>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button type="button" className="btn-outline btn-sm" onClick={resendSelected}><Mail size={13} /> Log Resend</button>
                  <button type="button" className="btn-gold btn-sm" onClick={printSelected}><Printer size={13} /> Print</button>
                </div>
              </div>

              {printMode === 'compact' ? (
                <div className="pos-thermal-receipt">
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <BrandLogo variant="full" size={28} />
                    <div style={{ textAlign: 'center', fontSize: '0.68rem', marginTop: 4 }}>{POS_ADDRESS}</div>
                  </div>
                  <div style={{ borderTop: '1px dashed #999', borderBottom: '1px dashed #999', padding: '0.4rem 0', margin: '0.5rem 0' }}>
                    <div><strong>RECEIPT:</strong> {selected.receipt_no}</div>
                    <div><strong>TYPE:</strong> {selected.receipt_type}</div>
                    <div><strong>DATE:</strong> {String(selected.created_at || '').slice(0, 16)}</div>
                    <div><strong>CUSTOMER:</strong> {selected.customer_name || 'Walk-in'}</div>
                    {selected.invoice_no && <div><strong>INVOICE:</strong> {selected.invoice_no}</div>}
                    {selected.payment_method && <div><strong>METHOD:</strong> {selected.payment_method}</div>}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '0.9rem' }}>
                    <span>TOTAL</span>
                    <span>{formatLKR(selected.amount)}</span>
                  </div>
                  <div style={{ textAlign: 'center', marginTop: '0.8rem', fontSize: '0.68rem' }}>
                    Thank you for choosing<br />HOUSE OF TAILORS — Since 1977
                  </div>
                </div>
              ) : (
                <div className="pos-a4-receipt">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #171717', paddingBottom: '0.8rem', marginBottom: '0.8rem' }}>
                    <div>
                      <BrandLogo variant="full" size={36} />
                      <div style={{ fontSize: '0.75rem', marginTop: 4 }}>{POS_ADDRESS}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <h3 style={{ margin: 0 }}>{selected.receipt_type.toUpperCase()}</h3>
                      <strong>{selected.receipt_no}</strong>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.86rem', lineHeight: 1.7 }}>
                    <div><strong>Customer:</strong> {selected.customer_name || 'Walk-in'} ({selected.customer_phone || '—'})</div>
                    <div><strong>Invoice Reference:</strong> {selected.invoice_no || '—'}</div>
                    <div><strong>Date:</strong> {String(selected.created_at || '').slice(0, 16)}</div>
                    <div><strong>Payment Method:</strong> {selected.payment_method || '—'}</div>
                  </div>
                  <div className="pos-summary-total" style={{ marginTop: '1rem' }}>
                    <span>Total Amount</span>
                    <span>{formatLKR(selected.amount)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
