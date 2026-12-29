import { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

// ---------------- DISCOUNTS ----------------
export function DiscountsScreen({ createMode = false }) {
  const { navigate } = useRouter();
  const [discounts, setDiscounts] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', discountType: 'Percentage', value: 5, maxDiscountAmount: 5000, minOrderAmount: 0, appliesTo: 'All', requiresApproval: false, cashierLimitPct: 10, description: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/api/pos/discounts').then((d) => setDiscounts(d.discounts || [])).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/discounts', form);
      setMsg('Discount rule created.');
      navigate('/pos/discounts');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function toggleStatus(rule) {
    const next = rule.status === 'Active' ? 'Inactive' : 'Active';
    await api.put(`/api/pos/discounts/${rule.id}`, { status: next });
    load();
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title={createMode ? 'Create Discount Rule' : 'Discount Management'}
        subtitle="Promotional codes, cashier limits & manager-approval thresholds"
        actions={createMode
          ? <button type="button" className="btn-outline" onClick={() => navigate('/pos/discounts')}>Back to List</button>
          : <button type="button" className="btn-gold" onClick={() => navigate('/pos/discounts/create')}><Plus size={14} /> New Discount</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {createMode ? (
        <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={submit}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="SEASON10" /></div>
            <div className="hot-field"><label>Rule Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Seasonal Suit Offer" /></div>
            <div className="hot-field"><label>Type</label><select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}><option>Percentage</option><option>Fixed</option></select></div>
            <div className="hot-field"><label>Value</label><input type="number" min={0} step="0.1" value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Max Discount Cap (LKR)</label><input type="number" min={0} value={form.maxDiscountAmount} onChange={(e) => setForm({ ...form, maxDiscountAmount: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Min Order Amount (LKR)</label><input type="number" min={0} value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Applies To</label><select value={form.appliesTo} onChange={(e) => setForm({ ...form, appliesTo: e.target.value })}><option>All</option><option>Bespoke</option><option>Ready-Made</option><option>Services</option></select></div>
            <div className="hot-field"><label>Cashier Limit (%)</label><input type="number" min={0} max={100} value={form.cashierLimitPct} onChange={(e) => setForm({ ...form, cashierLimitPct: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={form.requiresApproval} onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })} />
                Requires Manager Approval
              </label>
            </div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: '1rem' }}><button type="submit" className="btn-gold">Save Discount Rule</button></div>
        </form>
      ) : (
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Name</th><th>Value</th><th>Min Order</th><th>Approval</th><th>Uses</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {discounts.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.code}</strong></td>
                  <td>{d.name}<div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>{d.description}</div></td>
                  <td>{d.discount_type === 'Percentage' ? `${d.value}%` : formatLKR(d.value)}</td>
                  <td>{formatLKR(d.min_order_amount)}</td>
                  <td>{d.requires_approval ? <span className="badge badge-gold">Manager Approval</span> : <span className="badge badge-green">Cashier Allowed</span>}</td>
                  <td>{d.usage_count}</td>
                  <td><StatusBadge status={d.status} /></td>
                  <td><button type="button" className="btn-outline btn-sm" onClick={() => toggleStatus(d)}>{d.status === 'Active' ? 'Disable' : 'Enable'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- TAXES ----------------
export function TaxesScreen({ createMode = false }) {
  const { navigate } = useRouter();
  const [taxes, setTaxes] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', rate: 0, isInclusive: false, appliesTo: 'All', isDefault: false, description: '' });
  const [err, setErr] = useState('');

  const load = () => api.get('/api/pos/taxes').then((d) => setTaxes(d.taxes || [])).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/taxes', form);
      navigate('/pos/taxes');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function setDefault(tax) {
    await api.put(`/api/pos/taxes/${tax.id}`, { isDefault: true, status: 'Active' });
    load();
  }

  async function toggleStatus(tax) {
    await api.put(`/api/pos/taxes/${tax.id}`, { status: tax.status === 'Active' ? 'Inactive' : 'Active' });
    load();
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title={createMode ? 'Add Tax Rule' : 'Tax Configuration'}
        subtitle="Tax rates are fully configurable — historical issued invoices retain their original applied tax snapshot"
        actions={createMode
          ? <button type="button" className="btn-outline" onClick={() => navigate('/pos/taxes')}>Back</button>
          : <button type="button" className="btn-gold" onClick={() => navigate('/pos/taxes/create')}><Plus size={14} /> New Tax Rule</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}

      {createMode ? (
        <form className="hot-card" style={{ maxWidth: 620 }} onSubmit={submit}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Tax Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VAT-18" /></div>
            <div className="hot-field"><label>Tax Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Standard VAT" /></div>
            <div className="hot-field"><label>Rate (%)</label><input type="number" min={0} max={100} step="0.1" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Applies To</label><select value={form.appliesTo} onChange={(e) => setForm({ ...form, appliesTo: e.target.value })}><option>All</option><option>Garments</option><option>Services</option></select></div>
            <div className="hot-field"><label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.isInclusive} onChange={(e) => setForm({ ...form, isInclusive: e.target.checked })} /> Tax Inclusive Pricing</label></div>
            <div className="hot-field"><label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Set as Default</label></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <div style={{ marginTop: '1rem' }}><button type="submit" className="btn-gold">Save Tax Rule</button></div>
        </form>
      ) : (
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Tax Rule</th><th>Rate</th><th>Mode</th><th>Default</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {taxes.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.code}</strong></td>
                  <td>{t.name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{t.description}</div></td>
                  <td style={{ fontWeight: 700 }}>{t.rate}%</td>
                  <td>{t.is_inclusive ? 'Inclusive' : 'Exclusive'}</td>
                  <td>{t.is_default ? <span className="badge badge-gold">Default</span> : '—'}</td>
                  <td><StatusBadge status={t.status} /></td>
                  <td style={{ display: 'flex', gap: '0.35rem' }}>
                    {!t.is_default && <button type="button" className="btn-outline btn-sm" onClick={() => setDefault(t)}>Make Default</button>}
                    <button type="button" className="btn-outline btn-sm" onClick={() => toggleStatus(t)}>{t.status === 'Active' ? 'Disable' : 'Enable'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------- REFUNDS & CREDIT NOTES ----------------
export function RefundsScreen({ createMode = false }) {
  const { navigate } = useRouter();
  const [data, setData] = useState({ refunds: [], creditNotes: [] });
  const [invoices, setInvoices] = useState([]);
  const [form, setForm] = useState({ invoiceId: '', refundType: 'Partial Refund', amount: '', method: 'Cash', reason: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    Promise.all([api.get('/api/pos/refunds'), api.get('/api/pos/invoices')])
      .then(([r, i]) => {
        setData(r);
        setInvoices((i.invoices || []).filter((inv) => inv.invoice_status !== 'Draft'));
      })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/api/pos/refunds', { ...form, amount: Number(form.amount) });
      setMsg('Refund request submitted for approval.');
      navigate('/pos/refunds');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  async function decide(id, decision) {
    setErr('');
    try {
      await api.post(`/api/pos/refunds/${id}/decision`, { decision });
      setMsg(`Refund ${decision === 'reject' ? 'rejected' : 'approved & completed with credit note'}.`);
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title={createMode ? 'Request Refund / Return' : 'Refunds & Credit Notes'}
        subtitle="Approval-based refund workflow that preserves original issued invoices and generates auditable credit notes"
        actions={createMode
          ? <button type="button" className="btn-outline" onClick={() => navigate('/pos/refunds')}>Back</button>
          : <button type="button" className="btn-gold" onClick={() => navigate('/pos/refunds/create')}><Plus size={14} /> Request Refund</button>}
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {createMode ? (
        <form className="hot-card" style={{ maxWidth: 620 }} onSubmit={submit}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Original Invoice *</label>
              <select required value={form.invoiceId} onChange={(e) => setForm({ ...form, invoiceId: e.target.value })}>
                <option value="">Select invoice...</option>
                {invoices.map((inv) => <option key={inv.id} value={inv.id}>{inv.invoice_no} — {inv.customer_name} ({formatLKR(inv.grand_total)})</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Refund Type</label><select value={form.refundType} onChange={(e) => setForm({ ...form, refundType: e.target.value })}><option>Partial Refund</option><option>Full Refund</option><option>Return & Credit</option></select></div>
            <div className="hot-field"><label>Method</label><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>Cash</option><option>Bank Transfer</option><option>Card</option><option>Store Credit</option></select></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Reason *</label><textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Document reason for return or refund..." /></div>
          </div>
          <div style={{ marginTop: '1rem' }}><button type="submit" className="btn-gold">Submit for Approval</button></div>
        </form>
      ) : (
        <div className="hot-grid-2">
          <div className="hot-card" style={{ overflowX: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Refund Requests</h3>
            <table className="hot-table">
              <thead><tr><th>Refund #</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {data.refunds.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65' }}>No refund requests yet.</td></tr> : data.refunds.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.refund_no}</strong><div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{r.reason}</div></td>
                    <td>{r.invoice_no}</td>
                    <td style={{ fontWeight: 700 }}>{formatLKR(r.amount)}</td>
                    <td>{r.method}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      {r.status === 'Pending Approval' ? (
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" className="btn-gold btn-sm" onClick={() => decide(r.id, 'approve')}><Check size={12} /> Approve</button>
                          <button type="button" className="btn-outline btn-sm" onClick={() => decide(r.id, 'reject')}><X size={12} /></button>
                        </div>
                      ) : r.credit_note_no || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hot-card" style={{ overflowX: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Issued Credit Notes</h3>
            <table className="hot-table">
              <thead><tr><th>Credit Note #</th><th>Invoice</th><th>Customer</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {data.creditNotes.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65' }}>No credit notes issued yet.</td></tr> : data.creditNotes.map((cn) => (
                  <tr key={cn.id}>
                    <td><strong>{cn.credit_note_no}</strong></td>
                    <td>{cn.invoice_no}</td>
                    <td>{cn.customer_name}</td>
                    <td style={{ fontWeight: 700 }}>{formatLKR(cn.amount)}</td>
                    <td><StatusBadge status={cn.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
