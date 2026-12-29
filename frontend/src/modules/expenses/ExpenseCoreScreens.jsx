import { useEffect, useState } from 'react';
import { Archive, CreditCard, Edit3, Plus, RotateCcw, X } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import ExpenseNav from './ExpenseNav';

// ---------------- EXPENSE LIST ----------------
export function ExpenseListScreen() {
  const { navigate } = useRouter();
  const [expenses, setExpenses] = useState([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [payStatus, setPayStatus] = useState('');

  const load = () => api.get('/api/expenses-mgmt/expenses').then((d) => setExpenses(d.expenses || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const filtered = expenses.filter((e) => {
    if (search.trim() && !`${e.expense_no || ''} ${e.title || e.description} ${e.payee_name || ''} ${e.invoice_no || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (cat && e.category !== cat) return false;
    if (payStatus && e.payment_status !== payStatus) return false;
    return true;
  });

  async function archive(e) {
    if (!window.confirm(`Archive expense ${e.expense_no}? Records remain preserved for reports.`)) return;
    await api.post(`/api/expenses-mgmt/expenses/${e.id}/archive`, { reason: 'Archived via list' });
    load();
  }

  return (
    <div>
      <ExpenseNav />
      <PageHeader
        title="Expense List"
        subtitle="Approval status and payment status are tracked independently"
        actions={<><button type="button" className="btn-outline" onClick={() => exportCSV('hot-expenses.csv', filtered)}>Export CSV</button><button type="button" className="btn-gold" onClick={() => navigate('/expenses/create')}><Plus size={14} /> Add Expense</button></>}
      />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, title, payee, bill #..." style={{ flex: '1 1 240px', padding: '0.45rem 0.7rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }}><option value="">All Categories</option><option>Rent & Property</option><option>Utilities</option><option>Equipment Maintenance</option><option>Fabric Purchase</option><option>Transportation</option><option>Marketing</option></select>
        <select value={payStatus} onChange={(e) => setPayStatus(e.target.value)} style={{ padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }}><option value="">All Payment</option><option>Unpaid</option><option>Partial</option><option>Paid</option></select>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Date</th><th>Title</th><th>Category</th><th>Payee</th><th>Amount</th><th>Method</th><th>Approval</th><th>Payment</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((e) => (
              <tr key={e.id}>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/expenses/${e.id}`)}>{e.expense_no || e.id}</button></td>
                <td>{e.expense_date}</td><td><strong>{e.title || e.description}</strong></td><td>{e.category}</td><td>{e.payee_name || '—'}</td><td><strong>{formatLKR(e.total_amount || e.amount)}</strong></td><td>{e.payment_method}</td>
                <td><StatusBadge status={e.approval_status === 'Approved' ? 'Completed' : e.approval_status === 'Rejected' ? 'Cancelled' : 'Pending'} /> {e.approval_status}</td>
                <td><StatusBadge status={e.payment_status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/expenses/${e.id}`)}>View</button>
                  {e.approval_status !== 'Approved' && <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/expenses/${e.id}/edit`)}><Edit3 size={12} /></button>}
                  <button type="button" className="btn-outline btn-sm" onClick={() => archive(e)}><Archive size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- ADD / EDIT EXPENSE ----------------
export function ExpenseFormScreen({ expenseId }) {
  const { navigate } = useRouter();
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({
    title: '', category: 'Utilities', subcategory: '', description: '', expenseDate: new Date().toISOString().slice(0, 10),
    branch: 'Colombo 07 - Flagship', payeeType: 'Service Provider', payeeName: '', invoiceNo: '',
    amount: '', discount: 0, tax: 0, additionalCharges: 0, paymentMethod: 'Bank Transfer', isRecurring: false, recurrenceFrequency: 'Monthly',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/api/expenses-mgmt/categories').then((d) => setCats(d.categories || [])).catch(() => {});
    if (expenseId) {
      api.get(`/api/expenses-mgmt/expenses/${expenseId}`).then((d) => {
        const e = d.expense;
        setForm({
          title: e.title || e.description, category: e.category, subcategory: e.subcategory || '', description: e.description || '', expenseDate: e.expense_date,
          branch: e.branch || 'Colombo 07 - Flagship', payeeType: e.payee_type || 'Service Provider', payeeName: e.payee_name || '', invoiceNo: e.invoice_no || '',
          amount: e.amount, discount: e.discount || 0, tax: e.tax || 0, additionalCharges: e.additional_charges || 0, paymentMethod: e.payment_method || 'Cash', isRecurring: Boolean(e.is_recurring), recurrenceFrequency: e.recurrence_frequency || 'Monthly',
        });
      }).catch((ex) => setErr(ex.message));
    }
  }, [expenseId]);

  async function save(saveAsDraft = false) {
    setErr('');
    try {
      if (expenseId) {
        await api.put(`/api/expenses-mgmt/expenses/${expenseId}`, { ...form, amount: Number(form.amount), submitForApproval: !saveAsDraft });
        navigate(`/expenses/${expenseId}`);
      } else {
        const res = await api.post('/api/expenses-mgmt/expenses', { ...form, amount: Number(form.amount), saveAsDraft });
        navigate(`/expenses/${res.expense.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title={expenseId ? 'Edit Expense' : 'Add New Expense'} subtitle="Record a business cost separately from financial payment execution" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-card">
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field" style={{ gridColumn: '1 / 3' }}><label>Expense Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Showroom Electricity Bill — Dec" /></div>
          <div className="hot-field"><label>Date *</label><input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} /></div>
          <div className="hot-field"><label>Category *</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{cats.map((c) => <option key={c.id}>{c.name}</option>)}</select></div>
          <div className="hot-field"><label>Payee Type</label><select value={form.payeeType} onChange={(e) => setForm({ ...form, payeeType: e.target.value })}><option>Service Provider</option><option>Supplier</option><option>Employee</option><option>Other</option></select></div>
          <div className="hot-field"><label>Payee Name</label><input value={form.payeeName} onChange={(e) => setForm({ ...form, payeeName: e.target.value })} /></div>
          <div className="hot-field"><label>Bill / Invoice #</label><input value={form.invoiceNo} onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })} placeholder="CEB-2026-12" /></div>
          <div className="hot-field"><label>Amount (LKR) *</label><input type="number" required min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="hot-field"><label>Payment Method</label><select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}><option>Bank Transfer</option><option>Cash</option><option>Card</option><option>Other</option></select></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/expenses')}>Cancel</button>
          <button type="button" className="btn-outline" onClick={() => save(true)}>Save Draft</button>
          <button type="button" className="btn-gold" onClick={() => save(false)}>Submit for Approval</button>
        </div>
      </div>
    </div>
  );
}

// ---------------- EXPENSE DETAIL ----------------
export function ExpenseDetailScreen({ expenseId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Bank Transfer', transactionRef: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get(`/api/expenses-mgmt/expenses/${expenseId}`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [expenseId]);

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading expense...</div>;

  const { expense: e, attachments, approvals, payments, activities } = data;
  const total = Number(e.total_amount || e.amount || 0);
  const outstanding = Math.max(0, total - Number(e.paid_amount || 0));

  async function decide(decision) {
    setErr('');
    await api.post(`/api/expenses-mgmt/expenses/${e.id}/decision`, { decision });
    setMsg(`Expense ${decision === 'approve' ? 'approved' : 'updated'}.`);
    load();
  }

  async function pay(ev) {
    ev.preventDefault();
    setErr('');
    try {
      await api.post(`/api/expenses-mgmt/expenses/${e.id}/pay`, { ...payForm, amount: Number(payForm.amount) });
      setPayOpen(false);
      setMsg('Payment recorded via central Payments ledger (no double-counting).');
      load();
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <ExpenseNav />
      <PageHeader
        title={`${e.expense_no} — ${e.title || e.description}`}
        subtitle={`${e.category} • ${e.payee_name || 'General'} • ${e.expense_date}`}
        actions={
          <>
            {e.approval_status !== 'Approved' && (
              <>
                <button type="button" className="btn-gold" onClick={() => decide('approve')}>Approve</button>
                <button type="button" className="btn-outline" onClick={() => decide('reject')}>Reject</button>
              </>
            )}
            {e.approval_status === 'Approved' && outstanding > 0 && (
              <button type="button" className="btn-gold" onClick={() => { setPayForm({ ...payForm, amount: String(outstanding) }); setPayOpen(true); }}><CreditCard size={14} /> Record Payment</button>
            )}
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Approval</div><StatusBadge status={e.approval_status === 'Approved' ? 'Completed' : 'Pending'} /> {e.approval_status}</div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Payment Status</div><StatusBadge status={e.payment_status} /></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Cost</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(total)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: outstanding > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(outstanding)}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Linked Central Payments ({payments.length})</h3>
          {payments.length === 0 ? <p style={{ color: '#6B6A65' }}>No linked payments recorded yet.</p> : payments.map((p) => (
            <div key={p.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.85rem', cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${p.payment_id}`)}>
              <span className="om-link">{p.receipt_no}</span> — <strong>{formatLKR(p.amount)}</strong> ({p.method})
            </div>
          ))}
          <h3 style={{ marginTop: '1rem' }}>Receipts & Evidence ({attachments.length})</h3>
          {attachments.length === 0 ? <p style={{ color: '#6B6A65' }}>No receipts attached yet.</p> : attachments.map((a) => <div key={a.id}>{a.attachment_no}: {a.file_name} ({a.doc_type})</div>)}
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Approvals & Audit History</h3>
          {approvals.map((ap) => <div key={ap.id} style={{ fontSize: '0.83rem', padding: '0.3rem 0' }}><strong>{ap.decision}</strong> by {ap.decided_by}</div>)}
          <hr style={{ border: 0, borderTop: '1px solid #ECEAE3', margin: '0.7rem 0' }} />
          {activities.map((a) => <div key={a.id} style={{ fontSize: '0.8rem', padding: '0.3rem 0' }}><strong>{a.action}</strong> — {a.old_value ? `${a.old_value} → ` : ''}{a.new_value} ({a.actor})</div>)}
        </div>
      </div>

      {payOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={pay}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Pay Expense (Central Ledger)</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setPayOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Amount (max {formatLKR(outstanding)}) *</label><input type="number" required min={1} max={outstanding} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} /></div>
              <div className="hot-field"><label>Method</label><select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}><option>Bank Transfer</option><option>Cash</option><option>Card</option></select></div>
              <div className="hot-field"><label>Reference #</label><input value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setPayOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Record Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- ARCHIVED EXPENSES ----------------
export function ArchivedExpensesScreen() {
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/expenses-mgmt/expenses?archived=1').then((d) => setRows(d.expenses || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function restore(id) { await api.post(`/api/expenses-mgmt/expenses/${id}/restore`, {}); load(); }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Archived Expenses" subtitle="Financial history is permanently preserved — never deleted" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Amount</th><th>Archived Date</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No archived expenses.</td></tr> : rows.map((e) => (
              <tr key={e.id}><td>{e.expense_no}</td><td>{e.title || e.description}</td><td>{e.category}</td><td>{formatLKR(e.total_amount || e.amount)}</td><td>{String(e.archived_at || '').slice(0, 10)}</td><td>{e.archive_reason}</td><td><button type="button" className="btn-gold btn-sm" onClick={() => restore(e.id)}><RotateCcw size={12} /> Restore</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
