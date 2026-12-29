import { useEffect, useState } from 'react';
import { Archive, Edit3, Lock, Plus, RotateCcw } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SupplierNav from './SupplierNav';

// ---------------- ALL SUPPLIERS ----------------
export function AllSuppliersScreen() {
  const { navigate } = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const load = () => api.get('/api/suppliers-mgmt/suppliers').then((d) => setSuppliers(d.suppliers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const filtered = suppliers.filter((s) => {
    if (search.trim() && !`${s.supplier_code} ${s.name} ${s.contact_person || ''} ${s.phone} ${s.email || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && s.category !== catFilter) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    return true;
  });

  async function archive(s) {
    if (!window.confirm(`Archive supplier "${s.name}"? Historical purchases & payments are preserved.`)) return;
    await api.post(`/api/suppliers-mgmt/suppliers/${s.id}/archive`, { reason: 'Archived from directory' });
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader
        title="All Suppliers"
        subtitle="Manage approved fabric mills, thread, button, zipper, lining & accessory vendors"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('hot-suppliers.csv', filtered)}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/suppliers/create')}><Plus size={14} /> Add New Supplier</button>
          </>
        }
      />

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 240px' }}><label>Search</label><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ID, name, contact, phone, email..." /></div>
        <div className="hot-field" style={{ width: 170 }}><label>Category</label><select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}><option value="">All</option><option>Fabrics</option><option>Accessories</option><option>Threads</option><option>Buttons</option><option>Zippers</option><option>Linings</option></select></div>
        <div className="hot-field" style={{ width: 140 }}><label>Status</label><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All</option><option>Active</option><option>Inactive</option></select></div>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Supplier</th><th>Contact Person</th><th>Category</th><th>Phone</th><th>Location</th><th>Purchases</th><th>Outstanding</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s.id}>
                <td>{s.supplier_code}</td>
                <td><button type="button" className="om-link" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => navigate(`/suppliers/${s.id}`)}>{s.name}</button>{s.is_preferred ? <div style={{ fontSize: '0.68rem', color: '#9B7520', fontWeight: 700 }}>★ Preferred</div> : null}</td>
                <td>{s.contact_person || '—'}</td>
                <td>{s.category}</td>
                <td>{s.phone}</td>
                <td>{s.city || s.address || '—'}</td>
                <td>{formatLKR(s.total_purchases)}</td>
                <td style={{ fontWeight: 700, color: s.balance_due > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(s.balance_due)}</td>
                <td><StatusBadge status={s.status} /></td>
                <td style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/suppliers/${s.id}`)}>View</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/suppliers/${s.id}/edit`)}><Edit3 size={12} /></button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => archive(s)}><Archive size={12} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- ADD / EDIT SUPPLIER ----------------
export function SupplierFormScreen({ supplierId }) {
  const { navigate } = useRouter();
  const [form, setForm] = useState({
    name: '', tradingName: '', supplierType: 'Company', brNumber: '', category: 'Fabrics', website: '',
    contactPerson: '', designation: '', phone: '', landline: '', whatsapp: '', email: '',
    address: '', city: 'Colombo', district: 'Colombo', province: 'Western', country: 'Sri Lanka',
    materialTypes: '', minOrderQty: 0, leadTimeDays: 7, paymentTerms: 'Net 30', creditPeriodDays: 30, creditLimit: 250000,
    bankName: '', bankBranch: '', bankAccountHolder: '', bankAccountNumber: '', isPreferred: false, notes: '',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!supplierId) return;
    api.get(`/api/suppliers-mgmt/suppliers/${supplierId}`).then((d) => {
      const s = d.supplier;
      setForm({
        name: s.name || '', tradingName: s.trading_name || '', supplierType: s.supplier_type || 'Company', brNumber: s.br_number || '', category: s.category || 'Fabrics', website: s.website || '',
        contactPerson: s.contact_person || '', designation: s.designation || '', phone: s.phone || '', landline: s.landline || '', whatsapp: s.whatsapp || '', email: s.email || '',
        address: s.address || '', city: s.city || 'Colombo', district: s.district || 'Colombo', province: s.province || 'Western', country: s.country || 'Sri Lanka',
        materialTypes: s.material_types || '', minOrderQty: s.min_order_qty || 0, leadTimeDays: s.lead_time_days || 7, paymentTerms: s.payment_terms || 'Net 30', creditPeriodDays: s.credit_period_days || 30, creditLimit: s.credit_limit || 250000,
        bankName: s.bank_name === 'Restricted' ? '' : (s.bank_name || ''), bankBranch: s.bank_branch === 'Restricted' ? '' : (s.bank_branch || ''), bankAccountHolder: s.bank_account_holder === 'Restricted' ? '' : (s.bank_account_holder || ''), bankAccountNumber: '', isPreferred: Boolean(s.is_preferred), notes: s.notes || '',
      });
    }).catch((e) => setErr(e.message));
  }, [supplierId]);

  async function submit(saveDraft = false) {
    setErr('');
    try {
      if (supplierId) {
        await api.put(`/api/suppliers-mgmt/suppliers/${supplierId}`, form);
        navigate(`/suppliers/${supplierId}`);
      } else {
        const res = await api.post('/api/suppliers-mgmt/suppliers', { ...form, saveDraft });
        navigate(`/suppliers/${res.supplier.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title={supplierId ? 'Edit Supplier' : 'Add New Supplier'} subtitle="Complete vendor registration including business, contact, financial & restricted bank details" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>A. Basic & Business Information</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Company / Business Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Trading Name</label><input value={form.tradingName} onChange={(e) => setForm({ ...form, tradingName: e.target.value })} /></div>
          <div className="hot-field"><label>Supplier Type</label><select value={form.supplierType} onChange={(e) => setForm({ ...form, supplierType: e.target.value })}><option>Company</option><option>Mill / Manufacturer</option><option>Distributor</option><option>Individual Artisan</option></select></div>
          <div className="hot-field"><label>Business Reg. No (BR)</label><input value={form.brNumber} onChange={(e) => setForm({ ...form, brNumber: e.target.value })} /></div>
          <div className="hot-field"><label>Primary Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Fabrics</option><option>Threads</option><option>Buttons</option><option>Zippers</option><option>Linings</option><option>Accessories</option><option>Packaging</option><option>Equipment</option></select></div>
          <div className="hot-field"><label>Website</label><input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
        </div>

        <h3>B. Contact & Address</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Primary Contact Person</label><input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
          <div className="hot-field"><label>Mobile Phone *</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="hot-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / 3' }}><label>Street Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="hot-field"><label>City / District</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value, district: e.target.value })} /></div>
        </div>

        <h3>C. Terms, Credit & Bank Details (Restricted)</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Payment Terms</label><select value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}><option>Cash on Delivery</option><option>Net 15</option><option>Net 30</option><option>Net 45</option><option>Net 60</option></select></div>
          <div className="hot-field"><label>Credit Limit (LKR)</label><input type="number" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Lead Time (Days)</label><input type="number" value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Bank Name</label><input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
          <div className="hot-field"><label>Bank Branch</label><input value={form.bankBranch} onChange={(e) => setForm({ ...form, bankBranch: e.target.value })} /></div>
          <div className="hot-field"><label>Account Number (stored masked)</label><input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} placeholder="Only last 4 digits stored" /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.isPreferred} onChange={(e) => setForm({ ...form, isPreferred: e.target.checked })} /> Mark as Preferred Supplier</label></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Internal Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/suppliers')}>Cancel</button>
          {!supplierId && <button type="button" className="btn-outline" onClick={() => submit(true)}>Save Draft</button>}
          <button type="button" className="btn-gold" onClick={() => submit(false)}>{supplierId ? 'Save Changes' : 'Submit for Approval'}</button>
        </div>
      </div>
    </div>
  );
}

// ---------------- SUPPLIER PROFILE (12 Tabs) ----------------
const SUP_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'materials', label: 'Materials' },
  { id: 'pos', label: 'Purchase Orders' },
  { id: 'grns', label: 'Goods Received' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'payments', label: 'Payments' },
  { id: 'returns', label: 'Returns' },
  { id: 'performance', label: 'Performance' },
  { id: 'documents', label: 'Documents' },
  { id: 'bank', label: 'Bank Details' },
  { id: 'activity', label: 'Activity Log' },
];

export function SupplierProfileScreen({ supplierId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');

  const load = () => api.get(`/api/suppliers-mgmt/suppliers/${supplierId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [supplierId]);

  if (!data) return <div className="hot-card">Loading supplier profile...</div>;
  const { supplier: s, canViewBank, summary, materials, purchaseOrders, goodsReceipts, invoices, payments, returns, evaluations, documents, activities } = data;

  async function approveSupplier() {
    await api.put(`/api/suppliers-mgmt/suppliers/${s.id}`, { approvalStatus: 'Approved', status: 'Active' });
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader
        title={`${s.name} (${s.supplier_code})`}
        subtitle={`${s.category} • ${s.contact_person || 'No primary contact'} • ${s.phone}`}
        actions={
          <>
            {s.approval_status !== 'Approved' && <button type="button" className="btn-gold" onClick={approveSupplier}>Approve Supplier</button>}
            <button type="button" className="btn-outline" onClick={() => navigate(`/suppliers/${s.id}/edit`)}><Edit3 size={14} /> Edit</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/suppliers/payments')}>Record Payment</button>
          </>
        }
      />

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Purchases</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(summary.totalPurchases)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Invoiced</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(summary.totalInvoiced)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding Balance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: summary.outstandingBalance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(summary.outstandingBalance)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Available Credit</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#9B7520' }}>{formatLKR(summary.availableCredit)}</div></div>
      </div>

      <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
        {SUP_TABS.map((t) => <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {tab === 'overview' && (
          <div style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
            <div><strong>Status:</strong> <StatusBadge status={s.status} /> • <strong>Approval:</strong> <StatusBadge status={s.approval_status} /></div>
            <div><strong>Business Reg:</strong> {s.br_number || '—'} • <strong>Type:</strong> {s.supplier_type}</div>
            <div><strong>Email:</strong> {s.email || '—'} • <strong>Address:</strong> {s.address || '—'}</div>
            <div><strong>Payment Terms:</strong> {s.payment_terms} • <strong>Lead Time:</strong> {s.lead_time_days} days</div>
          </div>
        )}
        {tab === 'materials' && (
          <table className="hot-table">
            <thead><tr><th>Vendor Code</th><th>Material</th><th>Master Stock</th><th>Unit Price</th><th>MOQ</th><th>Lead Time</th></tr></thead>
            <tbody>{materials.map((m) => <tr key={m.id}><td>{m.supplier_product_code}</td><td><strong>{m.product_name}</strong></td><td>{m.master_code ? `${m.master_code} (${m.stock_qty} ${m.unit})` : 'Not linked'}</td><td>{formatLKR(m.unit_price)}</td><td>{m.min_order_qty}</td><td>{m.lead_time_days} days</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'pos' && (
          <table className="hot-table">
            <thead><tr><th>PO #</th><th>Date</th><th>Expected</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{purchaseOrders.map((p) => <tr key={p.id}><td><strong>{p.po_number}</strong></td><td>{p.order_date}</td><td>{p.expected_date || '—'}</td><td>{formatLKR(p.total_amount)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'grns' && (
          <table className="hot-table">
            <thead><tr><th>GRN #</th><th>Date</th><th>Location</th><th>Inspection</th><th>Status</th></tr></thead>
            <tbody>{goodsReceipts.map((g) => <tr key={g.id}><td><strong>{g.grn_no}</strong></td><td>{g.received_date}</td><td>{g.location}</td><td>{g.inspection_status}</td><td><StatusBadge status={g.status === 'Confirmed' ? 'Completed' : 'Pending'} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'invoices' && (
          <table className="hot-table">
            <thead><tr><th>Internal #</th><th>Supplier Inv #</th><th>Date</th><th>Due</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{invoices.map((i) => <tr key={i.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/suppliers/invoices/${i.id}`)}><td><span className="om-link">{i.internal_inv_no}</span></td><td>{i.supplier_invoice_no}</td><td>{i.invoice_date}</td><td>{i.due_date || '—'}</td><td>{formatLKR(i.total_amount)}</td><td><StatusBadge status={i.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'payments' && (
          <table className="hot-table">
            <thead><tr><th>Voucher #</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>{payments.length === 0 ? <tr><td colSpan={5} style={{ color: '#6B6A65' }}>No supplier payments recorded yet.</td></tr> : payments.map((p) => <tr key={p.id}><td>{p.receipt_no}</td><td>{p.method}</td><td>{formatLKR(p.amount)}</td><td>{String(p.paid_at).slice(0, 10)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'returns' && (returns.length === 0 ? <p style={{ color: '#6B6A65' }}>No material returns recorded.</p> : returns.map((r) => <div key={r.id}>{r.return_no} — {r.material_name} ({r.quantity} {r.unit})</div>))}
        {tab === 'performance' && (evaluations.length === 0 ? <p style={{ color: '#6B6A65' }}>No evaluations recorded yet (scores are never invented without evidence).</p> : evaluations.map((e) => <div key={e.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0' }}><strong>{e.overall_score}/5.0</strong> — {e.notes} ({e.evaluated_date} by {e.evaluated_by})</div>))}
        {tab === 'documents' && (documents.length === 0 ? <p style={{ color: '#6B6A65' }}>No compliance documents attached.</p> : documents.map((d) => <div key={d.id}>{d.doc_type}: {d.doc_name} ({d.status})</div>))}
        {tab === 'bank' && (
          <div style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9B7520', fontWeight: 700, marginBottom: '0.4rem' }}><Lock size={14} /> Restricted Finance Information {canViewBank ? '(Authorized Access)' : '(Masked)'}</div>
            <div><strong>Bank:</strong> {s.bank_name || '—'}</div>
            <div><strong>Branch:</strong> {s.bank_branch || '—'}</div>
            <div><strong>Account Holder:</strong> {s.bank_account_holder || '—'}</div>
            <div><strong>Account Number:</strong> {s.bank_account_masked || '—'}</div>
          </div>
        )}
        {tab === 'activity' && activities.map((a) => <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.84rem' }}><strong>{a.action}</strong> — {a.details} <span style={{ color: '#6B6A65', fontSize: '0.73rem' }}>({String(a.created_at).slice(0, 16)})</span></div>)}
      </div>
    </div>
  );
}

// ---------------- ARCHIVED SUPPLIERS ----------------
export function ArchivedSuppliersScreen() {
  const [suppliers, setSuppliers] = useState([]);
  const load = () => api.get('/api/suppliers-mgmt/suppliers?archived=1').then((d) => setSuppliers(d.suppliers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function restore(id) {
    await api.post(`/api/suppliers-mgmt/suppliers/${id}/restore`, {});
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Archived Suppliers" subtitle="Historical purchase and payment records are permanently preserved — never deleted" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Supplier</th><th>Category</th><th>Outstanding</th><th>Archive Date</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>
            {suppliers.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No archived suppliers.</td></tr> : suppliers.map((s) => (
              <tr key={s.id}>
                <td>{s.supplier_code}</td><td><strong>{s.name}</strong></td><td>{s.category}</td><td>{formatLKR(s.balance_due)}</td><td>{String(s.archived_at || '').slice(0, 10)}</td><td>{s.archive_reason}</td>
                <td><button type="button" className="btn-gold btn-sm" onClick={() => restore(s.id)}><RotateCcw size={12} /> Restore</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
