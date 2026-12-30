import { useEffect, useMemo, useState } from 'react';
import { Banknote, Calculator, CheckCircle2, PlayCircle, Plus, Printer, Trash2 } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav, { POS_ADDRESS } from './PosNav';
import { PosNumpad } from './PosTouchInput';

// ---------------- HELD SALES (/pos/held-sales) ----------------
export function PosHeldSalesScreen() {
  const { navigate } = useRouter();
  const [held, setHeld] = useState([]);
  const [msg, setMsg] = useState('');

  const load = () => api.get('/api/pos/held-sales').then((d) => setHeld(d.heldSales || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function discard(id) {
    await api.del(`/api/pos/held-sales/${id}`);
    setMsg('Held sale removed.');
    load();
  }

  async function convertToInvoice(h) {
    let items = [];
    let billing = {};
    try { items = JSON.parse(h.cart_json || '[]'); } catch { items = []; }
    try { billing = JSON.parse(h.billing_json || '{}'); } catch { billing = {}; }
    if (!h.customer_id) {
      setMsg('Resumed without customer — please re-open POS Terminal to assign customer.');
      return;
    }
    const res = await api.post('/api/pos/invoices', {
      customerId: h.customer_id,
      items,
      taxRuleId: billing.taxRuleId || 'none',
      deliveryCharge: billing.deliveryCharge || 0,
      notes: billing.notes || '',
      saveAsDraft: true,
    });
    await api.del(`/api/pos/held-sales/${h.id}`);
    navigate(`/pos/checkout/${res.invoice.id}`);
  }

  return (
    <div>
      <PosNav />
      <PageHeader title="Held Sales" subtitle="Parked transactions awaiting customer confirmation or checkout" actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/terminal')}>Back to POS Terminal</button>} />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Hold #</th><th>Customer</th><th>Summary</th><th>Held By</th><th>Held At</th><th>Actions</th></tr></thead>
          <tbody>
            {held.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65', padding: '1.5rem' }}>No held sales waiting. Press F8 in POS Terminal to park a cart.</td></tr> : held.map((h) => (
              <tr key={h.id}>
                <td><strong>{h.hold_no}</strong></td>
                <td>{h.customer_name || 'Walk-in'}</td>
                <td>{h.notes}</td>
                <td>{h.held_by}</td>
                <td>{String(h.created_at).slice(0, 16)}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn-gold btn-sm" onClick={() => convertToInvoice(h)}><PlayCircle size={13} /> Resume to Checkout</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => discard(h.id)}><Trash2 size={13} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- SPLIT-PAYMENT CHECKOUT (/pos/checkout/:id) ----------------
export function PosSplitCheckoutScreen({ invoiceId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [advances, setAdvances] = useState([]);
  const [selectedAdvId, setSelectedAdvId] = useState('');
  const [advAmount, setAdvAmount] = useState(0);
  const [legs, setLegs] = useState([{ method: 'Cash', amount: '', transactionRef: '', cardLast4: '' }]);
  const [cashTendered, setCashTendered] = useState('');
  const [showNumpad, setShowNumpad] = useState(true);
  const [padTarget, setPadTarget] = useState('leg-0'); // leg-0, leg-1..., cash, advance
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const load = () => {
    api.get(`/api/pos/invoices/${invoiceId}`).then((d) => {
      setData(d);
      const bal = Math.max(0, Number(d.invoice.grand_total || 0) - Number(d.invoice.credit_total || 0) - Number(d.invoice.paid_amount || 0));
      setLegs([{ method: 'Cash', amount: String(bal), transactionRef: '', cardLast4: '' }]);
      if (d.invoice.customer_id) {
        api.get(`/api/pos/customer-preview/${d.invoice.customer_id}`).then((cp) => setAdvances(cp.availableAdvances || [])).catch(() => {});
      }
    }).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, [invoiceId]);

  const inv = data?.invoice;
  const dueBefore = inv ? Math.max(0, Number(inv.grand_total || 0) - Number(inv.credit_total || 0) - Number(inv.paid_amount || 0)) : 0;
  const totalLegs = useMemo(() => legs.reduce((s, l) => s + Number(l.amount || 0), 0), [legs]);
  const totalPaying = totalLegs + Number(advAmount || 0);
  const remaining = Math.max(0, dueBefore - totalPaying);
  const cashLegSum = legs.filter((l) => l.method === 'Cash').reduce((s, l) => s + Number(l.amount || 0), 0);
  const change = cashTendered !== '' ? Math.max(0, Number(cashTendered) - cashLegSum) : 0;

  async function completeCheckout(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post(`/api/pos/invoices/${inv.id}/checkout-split`, {
        payments: legs.filter((l) => Number(l.amount) > 0).map((l) => ({ ...l, amount: Number(l.amount) })),
        applyAdvance: selectedAdvId && Number(advAmount) > 0 ? { advanceId: selectedAdvId, amount: Number(advAmount) } : null,
      });
      setDone(true);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  if (err && !inv) return <div className="hot-alert-error">{err}</div>;
  if (!inv) return <div className="hot-card">Loading checkout...</div>;

  return (
    <div>
      <PosNav />
      <PageHeader
        title={`Split Checkout — ${inv.invoice_no}`}
        subtitle={`${inv.customer_name} • ${inv.invoice_type || 'POS Sale'}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/pos/invoices/${inv.id}`)}>Invoice Details</button>
            <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {done && (
        <div className="hot-alert-success" style={{ marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={16} /> Payment recorded into the central ledger! Status: <strong>{inv.payment_status}</strong>.
        </div>
      )}

      <div className="hot-grid-2">
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <BrandLogo variant="full" size={32} />
            <StatusBadge status={inv.payment_status || inv.status} />
          </div>
          <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: '0.8rem' }}>{POS_ADDRESS}</div>
          <table className="hot-table" style={{ marginBottom: '1rem' }}>
            <thead><tr><th>Item</th><th>Qty</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead>
            <tbody>
              {(inv.items || []).map((it, idx) => (
                <tr key={idx}><td>{it.name}</td><td>{it.qty || 1}</td><td style={{ textAlign: 'right' }}>{formatLKR(it.total ?? Number(it.qty || 1) * Number(it.price || 0))}</td></tr>
              ))}
            </tbody>
          </table>
          <div className="pos-summary-line"><span>Subtotal</span><span>{formatLKR(inv.subtotal)}</span></div>
          <div className="pos-summary-line"><span>Discounts</span><span>− {formatLKR(inv.discount)}</span></div>
          <div className="pos-summary-line"><span>Tax ({inv.tax_rate_snapshot || 0}%)</span><span>{formatLKR(inv.tax)}</span></div>
          <div className="pos-summary-total"><span>Grand Total</span><span>{formatLKR(inv.grand_total)}</span></div>
          <div className="pos-summary-line"><span>Previously Paid</span><strong>{formatLKR(inv.paid_amount)}</strong></div>
          <div className="pos-summary-line"><span>Balance Due Now</span><strong style={{ color: dueBefore > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(dueBefore)}</strong></div>
        </div>

        <form className="hot-card" onSubmit={completeCheckout}>
          <h3 style={{ marginTop: 0 }}>Split Payment Methods</h3>

          {advances.length > 0 && (
            <div style={{ background: '#FAF5E8', padding: '0.65rem', borderRadius: 9, marginBottom: '0.9rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#9B7520', marginBottom: '0.35rem' }}>Apply Available Customer Advance</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: '0.4rem' }}>
                <select value={selectedAdvId} onChange={(e) => { setSelectedAdvId(e.target.value); const a = advances.find((x) => x.id === e.target.value); setAdvAmount(a ? Math.min(dueBefore, a.available_amount) : 0); }} style={{ padding: '0.35rem', borderRadius: 7, border: '1px solid #E2D5B0' }}>
                  <option value="">None</option>
                  {advances.map((a) => <option key={a.id} value={a.id}>{a.advance_no} (Avail: {formatLKR(a.available_amount)})</option>)}
                </select>
                <input type="number" min={0} value={advAmount} onFocus={() => setPadTarget('advance')} onChange={(e) => setAdvAmount(Number(e.target.value || 0))} style={{ padding: '0.35rem', borderRadius: 7, border: padTarget === 'advance' && showNumpad ? '1.5px solid #C49A3A' : '1px solid #E2D5B0' }} />
              </div>
            </div>
          )}

          {legs.map((leg, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '135px 1fr 1fr auto', gap: '0.4rem', marginBottom: '0.5rem', alignItems: 'center' }}>
              <select value={leg.method} onChange={(e) => setLegs((p) => p.map((r, i) => (i === idx ? { ...r, method: e.target.value } : r)))} style={{ padding: '0.4rem', borderRadius: 7, border: '1px solid #DDD8CE' }}>
                <option>Cash</option><option>Credit Card</option><option>Debit Card</option><option>Bank Transfer</option><option>Digital Payment</option>
              </select>
              <input type="number" min={0} placeholder="Amount" value={leg.amount} onFocus={() => setPadTarget(`leg-${idx}`)} onChange={(e) => setLegs((p) => p.map((r, i) => (i === idx ? { ...r, amount: e.target.value } : r)))} style={{ padding: '0.4rem', borderRadius: 7, border: padTarget === `leg-${idx}` && showNumpad ? '1.5px solid #C49A3A' : '1px solid #DDD8CE' }} />
              <input placeholder={leg.method.includes('Card') ? 'Last 4 digits' : 'Ref # (unique)'} value={leg.method.includes('Card') ? leg.cardLast4 : leg.transactionRef} onChange={(e) => setLegs((p) => p.map((r, i) => (i === idx ? (leg.method.includes('Card') ? { ...r, cardLast4: e.target.value } : { ...r, transactionRef: e.target.value }) : r)))} style={{ padding: '0.4rem', borderRadius: 7, border: '1px solid #DDD8CE' }} />
              {legs.length > 1 && <button type="button" className="btn-outline btn-sm" onClick={() => setLegs((p) => p.filter((_, i) => i !== idx))}><Trash2 size={13} /></button>}
            </div>
          ))}

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setLegs((p) => [...p, { method: 'Credit Card', amount: String(Math.max(0, remaining)), transactionRef: '', cardLast4: '' }])}>
              <Plus size={13} /> Add Split Payment Method
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={() => setShowNumpad((v) => !v)}>
              <Calculator size={13} /> {showNumpad ? 'Hide Numpad' : 'Show Numpad'}
            </button>
          </div>

          {cashLegSum > 0 && (
            <div style={{ background: '#F7F5EF', padding: '0.65rem', borderRadius: 9, marginBottom: '0.9rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', alignItems: 'center' }}>
              <div className="hot-field"><label><Banknote size={13} /> Cash Tendered (LKR)</label><input type="number" min={0} value={cashTendered} onFocus={() => setPadTarget('cash')} onChange={(e) => setCashTendered(e.target.value)} placeholder={String(cashLegSum)} style={{ borderColor: padTarget === 'cash' && showNumpad ? '#C49A3A' : undefined }} /></div>
              <div><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Change to Return</div><strong style={{ fontSize: '1.15rem', color: '#1F7A2B' }}>{formatLKR(change)}</strong></div>
            </div>
          )}

          <div className="apos-totals-box" style={{ marginBottom: '0.9rem' }}>
            <div className="pos-summary-line"><span>Applying Now</span><strong style={{ color: '#1F7A2B' }}>{formatLKR(totalPaying)}</strong></div>
            <div className="pos-summary-line"><span>Remaining Balance</span><strong style={{ color: remaining > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(remaining)}</strong></div>
          </div>

          <button type="submit" className="btn-gold" style={{ width: '100%', justifyContent: 'center', padding: '0.75rem' }} disabled={dueBefore <= 0 && done}>
            Complete Checkout & Record Payments
          </button>

          {showNumpad && (() => {
            const legMatch = padTarget.startsWith('leg-') ? Number(padTarget.slice(4)) : -1;
            const validLegIdx = legMatch >= 0 && legMatch < legs.length ? legMatch : -1;
            const target = padTarget === 'cash' && cashLegSum > 0
              ? 'cash'
              : padTarget === 'advance' && advances.length > 0
                ? 'advance'
                : validLegIdx >= 0
                  ? `leg-${validLegIdx}`
                  : 'leg-0';
            const padValue = target === 'cash'
              ? cashTendered
              : target === 'advance'
                ? String(advAmount || '')
                : String(legs[Number(target.slice(4))]?.amount ?? '');
            const setPadValue = (next) => {
              if (target === 'cash') setCashTendered(next);
              else if (target === 'advance') setAdvAmount(next === '' ? 0 : Number(next));
              else {
                const idx = Number(target.slice(4));
                setLegs((p) => p.map((r, i) => (i === idx ? { ...r, amount: next } : r)));
              }
            };
            const targets = [
              ...legs.map((l, i) => ({ id: `leg-${i}`, label: `${l.method} #${i + 1}` })),
              ...(cashLegSum > 0 ? [{ id: 'cash', label: 'Cash Tendered' }] : []),
              ...(advances.length > 0 ? [{ id: 'advance', label: 'Advance' }] : []),
            ];
            const exactValue = target === 'cash' ? cashLegSum : dueBefore;
            const presets = [
              { label: 'Exact', value: exactValue },
              { label: '+500', value: 500, additive: true },
              { label: '+1K', value: 1000, additive: true },
              { label: '+2K', value: 2000, additive: true },
              { label: '+5K', value: 5000, additive: true },
            ];
            return (
              <PosNumpad
                embedded
                label={target === 'cash' ? 'Cash Tendered (LKR)' : target === 'advance' ? 'Advance Amount (LKR)' : `${legs[Number(target.slice(4))]?.method || 'Payment'} Amount (LKR)`}
                value={padValue}
                onChange={setPadValue}
                targets={targets}
                activeTarget={target}
                onSelectTarget={setPadTarget}
                presets={presets}
                onEnter={() => {}}
              />
            );
          })()}
        </form>
      </div>
    </div>
  );
}

// ---------------- SHIFT MANAGEMENT (/pos/shifts) ----------------
export function PosShiftsScreen() {
  const { navigate } = useRouter();
  const [shifts, setShifts] = useState([]);
  useEffect(() => { api.get('/api/pos/register').then((d) => setShifts(d.shifts || [])).catch(() => {}); }, []);

  return (
    <div>
      <PosNav />
      <PageHeader
        title="Shift Management"
        subtitle="Audit all cashier register shifts with separate Cash, Card, Bank & Digital totals"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/register')}>Open Cash Register</button>}
      />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Shift #</th><th>Register</th><th>Cashier</th><th>Opened</th><th>Opening Float</th><th>Cash Sales</th><th>Card</th><th>Bank</th><th>Expected Cash</th><th>Actual Cash</th><th>Variance</th><th>Status</th></tr></thead>
          <tbody>
            {shifts.map((s) => (
              <tr key={s.id}>
                <td><strong>{s.shift_no}</strong></td>
                <td>{s.register_name}</td>
                <td>{s.opened_by}</td>
                <td>{String(s.opened_at).slice(0, 16)}</td>
                <td>{formatLKR(s.opening_float)}</td>
                <td>{formatLKR(s.cash_sales)}</td>
                <td>{formatLKR(s.card_sales)}</td>
                <td>{formatLKR(s.bank_sales)}</td>
                <td><strong>{formatLKR(s.expected_cash)}</strong></td>
                <td>{s.actual_cash !== null && s.actual_cash !== undefined ? formatLKR(s.actual_cash) : '—'}</td>
                <td style={{ fontWeight: 700, color: s.variance ? (s.variance === 0 ? '#1F7A2B' : '#B42318') : '#6B6A65' }}>{s.variance !== null && s.variance !== undefined ? formatLKR(s.variance) : '—'}</td>
                <td><StatusBadge status={s.status === 'Open' ? 'Active' : 'Completed'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
