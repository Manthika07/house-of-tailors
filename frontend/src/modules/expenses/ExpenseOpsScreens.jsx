import { useEffect, useState } from 'react';
import { Check, Plus, Printer, X } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import ExpenseNav from './ExpenseNav';

export function ExpenseCategoriesScreen() {
  const [cats, setCats] = useState([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', monthlyBudget: 25000, description: '' });
  const load = () => api.get('/api/expenses-mgmt/categories').then((d) => setCats(d.categories || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/expenses-mgmt/categories', form); setAdding(false); load(); }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense Categories" subtitle="Configurable expense classification & monthly budgets" actions={<button type="button" className="btn-gold" onClick={() => setAdding((a) => !a)}><Plus size={14} /> Add Category</button>} />
      {adding && (
        <form className="hot-card" style={{ marginBottom: '1rem', maxWidth: 620 }} onSubmit={save}>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Monthly Budget (LKR)</label><input type="number" value={form.monthlyBudget} onChange={(e) => setForm({ ...form, monthlyBudget: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold btn-sm" style={{ marginTop: '0.8rem' }}>Save</button>
        </form>
      )}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Code</th><th>Category</th><th>Subcategories</th><th>Monthly Budget</th><th>Status</th></tr></thead>
          <tbody>
            {cats.map((c) => {
              let subs = [];
              try { subs = JSON.parse(c.subcategories_json || '[]'); } catch { subs = []; }
              return <tr key={c.id}><td><strong>{c.code}</strong></td><td>{c.name}</td><td style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{subs.join(', ') || '—'}</td><td>{formatLKR(c.monthly_budget)}</td><td><StatusBadge status={c.status} /></td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpenseReceiptsScreen() {
  const [attachments, setAttachments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState({ expenseId: '', docType: 'Receipt', fileName: '', referenceNo: '' });
  const load = () => Promise.all([api.get('/api/expenses-mgmt/receipts'), api.get('/api/expenses-mgmt/expenses')]).then(([r, e]) => { setAttachments(r.attachments || []); setExpenses(e.expenses || []); if (!form.expenseId && e.expenses?.[0]?.id) setForm((f) => ({ ...f, expenseId: e.expenses[0].id })); });
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/expenses-mgmt/receipts', form); setForm({ ...form, fileName: '', referenceNo: '' }); load(); }

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense Receipts" subtitle="Register & audit supporting bills, invoices and receipt references" />
      <form className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }} onSubmit={save}>
        <div className="hot-field" style={{ flex: '1 1 220px' }}><label>Expense *</label><select value={form.expenseId} onChange={(e) => setForm({ ...form, expenseId: e.target.value })}>{expenses.map((x) => <option key={x.id} value={x.id}>{x.expense_no} — {x.title || x.description}</option>)}</select></div>
        <div className="hot-field" style={{ width: 130 }}><label>Type</label><select value={form.docType} onChange={(e) => setForm({ ...form, docType: e.target.value })}><option>Receipt</option><option>Invoice</option><option>Bill</option></select></div>
        <div className="hot-field" style={{ flex: '1 1 180px' }}><label>File Name (JPG/PNG/PDF) *</label><input required value={form.fileName} onChange={(e) => setForm({ ...form, fileName: e.target.value })} placeholder="ceb-dec-2026.pdf" /></div>
        <button type="submit" className="btn-gold btn-sm">Attach Receipt</button>
      </form>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Attachment #</th><th>Expense #</th><th>Type</th><th>File</th><th>Uploaded By</th><th>Status</th></tr></thead>
          <tbody>{attachments.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', color: '#6B6A65' }}>No receipts attached yet.</td></tr> : attachments.map((a) => <tr key={a.id}><td>{a.attachment_no}</td><td>{a.expense_no}</td><td>{a.doc_type}</td><td>{a.file_name}</td><td>{a.uploaded_by}</td><td><StatusBadge status={a.verification_status} /></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpenseApprovalsScreen() {
  const [expenses, setExpenses] = useState([]);
  const load = () => api.get('/api/expenses-mgmt/expenses').then((d) => setExpenses(d.expenses || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function decide(id, decision) { await api.post(`/api/expenses-mgmt/expenses/${id}/decision`, { decision }); load(); }
  const pending = expenses.filter((e) => e.approval_status === 'Pending Approval' || e.approval_status === 'Correction Requested');

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense Approvals" subtitle="Review submitted expenses before they become eligible for payment" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Amount</th><th>Submitted By</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {pending.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1.2rem' }}>All submitted expenses are reviewed!</td></tr> : pending.map((e) => (
              <tr key={e.id}>
                <td><strong>{e.expense_no}</strong></td><td>{e.title || e.description}</td><td>{e.category}</td><td><strong>{formatLKR(e.total_amount || e.amount)}</strong></td><td>{e.recorded_by}</td><td><StatusBadge status="Pending" /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-gold btn-sm" onClick={() => decide(e.id, 'approve')}><Check size={12} /> Approve</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => decide(e.id, 'reject')}><X size={12} /> Reject</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpensePaymentsScreen() {
  const { navigate } = useRouter();
  const [payments, setPayments] = useState([]);
  useEffect(() => { api.get('/api/expenses-mgmt/payments').then((d) => setPayments(d.payments || [])).catch(() => {}); }, []);

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense Payments" subtitle="Linked outgoing transactions recorded in the central Payments ledger" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Voucher #</th><th>TXN ID</th><th>Expense #</th><th>Payee</th><th>Method</th><th>Amount Paid</th><th>Date</th></tr></thead>
          <tbody>
            {payments.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No linked expense payments recorded yet. Open an Approved expense to pay it.</td></tr> : payments.map((p) => (
              <tr key={p.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/payments/transactions/${p.payment_id}`)}>
                <td><span className="om-link">{p.receipt_no}</span></td><td>{p.tx_code}</td><td>{p.expense_no}</td><td>{p.payee_name || '—'}</td><td>{p.method}</td><td><strong>{formatLKR(p.amount)}</strong></td><td>{p.payment_date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpenseReportsScreen() {
  const [type, setType] = useState('category');
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get(`/api/expenses-mgmt/reports?type=${type}`).then((d) => setRows(d.rows || [])).catch(() => {}); }, [type]);
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense Reports" subtitle="Actual recorded business expenditure analytics" actions={<><button type="button" className="btn-outline" onClick={() => exportCSV(`hot-expense-${type}.csv`, rows)}>Export CSV</button><button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={14} /> Print</button></>} />
      <div className="hot-card no-print" style={{ marginBottom: '1rem' }}>
        <select value={type} onChange={(e) => setType(e.target.value)} style={{ padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }}>
          <option value="category">Category-wise Expense Report</option>
          <option value="budget">Budget vs Actual Report</option>
          <option value="method">Payment Method Report</option>
          <option value="payee">Payee Expense Report</option>
        </select>
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, ' ').toUpperCase()}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{typeof r[c] === 'number' ? formatLKR(r[c]) : r[c]}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpenseHistoryScreen() {
  const [activities, setActivities] = useState([]);
  useEffect(() => { api.get('/api/expenses-mgmt/history').then((d) => setActivities(d.activities || [])).catch(() => {}); }, []);
  return (
    <div>
      <ExpenseNav />
      <PageHeader title="Expense History" subtitle="Complete immutable audit log of expense creates, updates, approvals, payments & archives" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Expense #</th><th>Action</th><th>Old Value</th><th>New Value</th><th>Reason / Note</th><th>Actor</th><th>Time</th></tr></thead>
          <tbody>{activities.map((a) => <tr key={a.id}><td>{a.expense_no || '—'}</td><td><strong>{a.action}</strong></td><td>{a.old_value || '—'}</td><td>{a.new_value || '—'}</td><td>{a.reason || '—'}</td><td>{a.actor}</td><td>{String(a.created_at).slice(0, 16)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
