import { useEffect, useState } from 'react';
import { CreditCard, PlusCircle, Printer, Receipt, Trash2 } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';
import BrandLogo from '../components/BrandLogo';

const POS_TABS = [
  { label: 'POS Terminal', path: '/pos' },
  { label: 'Create Invoice', path: '/pos/new' },
  { label: 'Invoice List', path: '/pos/invoices' },
  { label: 'Refunds', path: '/pos/refunds' },
  { label: 'Billing History', path: '/pos/history' },
];

const PAY_TABS = [
  { label: 'Payment Dashboard', path: '/payments/overview' },
  { label: 'Payment List', path: '/payments' },
  { label: 'Record Payment', path: '/payments/new' },
  { label: 'Pending Payments', path: '/payments/pending' },
  { label: 'Payment History', path: '/payments/history' },
  { label: 'Refunds', path: '/payments/refunds' },
];

export function PosTerminalScreen({ title = 'POS Terminal & Create Invoice' }) {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [items, setItems] = useState([{ name: 'Formal Suit (2-Piece)', qty: 1, price: 45000 }]);
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [paidAmount, setPaidAmount] = useState(45000);
  const [method, setMethod] = useState('Cash');

  useEffect(() => {
    api.get('/api/customers').then((d) => {
      setCustomers(d.customers || []);
      if (d.customers?.[0]) setCustomerId(d.customers[0].id);
    });
    api.get('/api/designs').then((d) => setDesigns(d.designs || []));
  }, []);

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0);
  const grandTotal = Math.max(0, subtotal - Number(discount || 0) + Number(tax || 0));
  const balance = Math.max(0, grandTotal - Number(paidAmount || 0));

  async function handleCreateInvoice(e) {
    e.preventDefault();
    const res = await api.post('/api/invoices', { customerId, items, discount, tax, paidAmount, method });
    navigate(`/pos/invoices/${res.invoice.id}`);
  }

  return (
    <div>
      <PageHeader title={title} subtitle="Generate customer invoices, apply discounts & tax, and accept payments" />
      <SubNavTabs items={POS_TABS} />
      <div className="hot-grid-2">
        <form className="hot-card" onSubmit={handleCreateInvoice}>
          <h3 style={{ marginTop: 0 }}>Billing Details</h3>
          <div className="hot-field" style={{ marginBottom: '0.85rem' }}>
            <label>Customer</label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
            </select>
          </div>

          <div style={{ marginBottom: '0.85rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Quick Add Design / Service</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {designs.slice(0, 5).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setItems((prev) => [...prev, { name: d.name, qty: 1, price: d.base_price }])}
                >
                  + {d.name}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
            {items.map((it, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 70px 110px 36px', gap: 6, alignItems: 'center' }}>
                <input value={it.name} onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} placeholder="Item / Service" style={{ padding: '0.45rem', borderRadius: 6, border: '1px solid #E8E5DE' }} />
                <input type="number" min="1" value={it.qty} onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, qty: e.target.value } : x))} style={{ padding: '0.45rem', borderRadius: 6, border: '1px solid #E8E5DE' }} />
                <input type="number" value={it.price} onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, price: e.target.value } : x))} style={{ padding: '0.45rem', borderRadius: 6, border: '1px solid #E8E5DE' }} />
                <button type="button" className="btn-outline btn-sm" onClick={() => setItems(items.filter((_, i) => i !== idx))}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>

          <div className="hot-form-grid">
            <div className="hot-field"><label>Discount (LKR)</label><input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
            <div className="hot-field"><label>Tax (LKR)</label><input type="number" value={tax} onChange={(e) => setTax(e.target.value)} /></div>
            <div className="hot-field"><label>Paid Now (LKR)</label><input type="number" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} /></div>
            <div className="hot-field">
              <label>Payment Method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-gold" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center' }}>
            <Receipt size={16} /> Generate Invoice & Record Payment
          </button>
        </form>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Bill Summary</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #E8E5DE' }}><span>Subtotal</span><strong>{formatLKR(subtotal)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #E8E5DE' }}><span>Discount</span><span>- {formatLKR(discount)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #E8E5DE' }}><span>Tax</span><span>+ {formatLKR(tax)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.75rem 0', fontSize: '1.15rem' }}><strong>Grand Total</strong><strong>{formatLKR(grandTotal)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', color: '#1F7A2B' }}><span>Paid Amount</span><strong>{formatLKR(paidAmount)}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', color: '#991B1B' }}><span>Outstanding Balance</span><strong>{formatLKR(balance)}</strong></div>
        </div>
      </div>
    </div>
  );
}

export function InvoiceListScreen({ refundsOnly = false, title = 'Invoice List' }) {
  const { navigate } = useRouter();
  const [invoices, setInvoices] = useState([]);
  useEffect(() => {
    api.get('/api/invoices').then((d) => setInvoices(d.invoices || [])).catch(() => {});
  }, []);
  const rows = refundsOnly ? invoices.filter((i) => i.status === 'Refunded') : invoices;

  return (
    <div>
      <PageHeader title={title} subtitle="All generated customer invoices and billing history" actions={<button type="button" className="btn-gold" onClick={() => navigate('/pos/new')}><PlusCircle size={15} /> Create Invoice</button>} />
      <SubNavTabs items={POS_TABS} />
      <DataTable
        rows={rows}
        exportName="invoices.csv"
        columns={[
          { header: 'Invoice No.', accessor: 'invoice_no', render: (r) => <strong>{r.invoice_no}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Grand Total', accessor: 'grand_total', render: (r) => formatLKR(r.grand_total) },
          { header: 'Paid', accessor: 'paid_amount', render: (r) => formatLKR(r.paid_amount) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          { header: 'Issued', accessor: 'issued_at' },
          { header: 'Print', render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/pos/invoices/${r.id}`)}><Printer size={13} /> View / Print</button> },
        ]}
      />
    </div>
  );
}

export function InvoiceDetailScreen({ invoiceId }) {
  const [inv, setInv] = useState(null);
  useEffect(() => {
    api.get('/api/invoices').then((d) => setInv((d.invoices || []).find((x) => x.id === invoiceId) || null));
  }, [invoiceId]);
  if (!inv) return <div className="hot-card">Loading invoice...</div>;
  const items = JSON.parse(inv.items_json || '[]');

  return (
    <div>
      <PageHeader title={`Invoice ${inv.invoice_no}`} actions={<button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print Invoice</button>} />
      <div className="print-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #C49A3A', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <div><BrandLogo variant="full" size={46} /><div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: 4 }}>77 Rosmead Place, Colombo 07, Sri Lanka</div></div>
          <div style={{ textAlign: 'right' }}><strong>{inv.invoice_no}</strong><div>Status: {inv.status}</div></div>
        </div>
        <p><strong>Billed To:</strong> {inv.customer_name} ({inv.customer_phone})</p>
        <table className="hot-table">
          <thead><tr><th>Item / Service</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}><td>{it.name}</td><td>{it.qty}</td><td>{formatLKR(it.price)}</td><td>{formatLKR(it.qty * it.price)}</td></tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: '1rem', textAlign: 'right' }}>
          <div>Grand Total: <strong>{formatLKR(inv.grand_total)}</strong></div>
          <div>Paid: <strong>{formatLKR(inv.paid_amount)}</strong></div>
          <div>Balance: <strong>{formatLKR(Math.max(0, inv.grand_total - inv.paid_amount))}</strong></div>
        </div>
      </div>
    </div>
  );
}

// ---------------- PAYMENTS ----------------
export function PaymentDashboardScreen() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    api.get('/api/payments').then((d) => setPayments(d.payments || []));
    api.get('/api/orders').then((d) => setOrders(d.orders || []));
  }, []);
  const collected = payments.filter((p) => p.payment_type !== 'Refund').reduce((s, p) => s + Number(p.amount), 0);
  const pending = orders.reduce((s, o) => s + Math.max(0, Number(o.total_amount) - Number(o.advance_paid)), 0);

  return (
    <div>
      <PageHeader title="Payment Dashboard" subtitle="Advance, partial, final payments and outstanding balances" />
      <SubNavTabs items={PAY_TABS} />
      <div className="hot-grid-3">
        <StatCard label="Total Collected" value={formatLKR(collected)} icon={CreditCard} />
        <StatCard label="Pending Balances" value={formatLKR(pending)} />
        <StatCard label="Total Transactions" value={payments.length} />
      </div>
    </div>
  );
}

export function PaymentListScreen({ mode = 'all' }) {
  const { navigate } = useRouter();
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    api.get('/api/payments').then((d) => setPayments(d.payments || []));
    api.get('/api/orders').then((d) => setOrders(d.orders || []));
  }, []);

  if (mode === 'pending') {
    const pendingOrders = orders.filter((o) => Number(o.total_amount) - Number(o.advance_paid) > 0);
    return (
      <div>
        <PageHeader title="Pending Payments" subtitle="Orders with outstanding customer balances" actions={<button type="button" className="btn-gold" onClick={() => navigate('/payments/new')}><PlusCircle size={15} /> Record Payment</button>} />
        <SubNavTabs items={PAY_TABS} />
        <DataTable
          rows={pendingOrders}
          columns={[
            { header: 'Order No.', accessor: 'order_no', render: (r) => <strong>{r.order_no}</strong> },
            { header: 'Customer', accessor: 'customer_name' },
            { header: 'Total', accessor: 'total_amount', render: (r) => formatLKR(r.total_amount) },
            { header: 'Paid', accessor: 'advance_paid', render: (r) => formatLKR(r.advance_paid) },
            { header: 'Outstanding', render: (r) => <strong style={{ color: '#991B1B' }}>{formatLKR(Number(r.total_amount) - Number(r.advance_paid))}</strong> },
            { header: 'Action', render: () => <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/payments/new')}>Collect</button> },
          ]}
        />
      </div>
    );
  }

  const rows = mode === 'refunds' ? payments.filter((p) => p.payment_type === 'Refund') : payments;
  return (
    <div>
      <PageHeader title={mode === 'refunds' ? 'Refund Management' : 'Payments & Receipts'} subtitle="Complete payment ledger" actions={<button type="button" className="btn-gold" onClick={() => navigate('/payments/new')}><PlusCircle size={15} /> Record Payment</button>} />
      <SubNavTabs items={PAY_TABS} />
      <DataTable
        rows={rows}
        exportName="payments.csv"
        columns={[
          { header: 'Receipt No.', accessor: 'receipt_no', render: (r) => <strong>{r.receipt_no}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Type', accessor: 'payment_type', render: (r) => <StatusBadge status={r.payment_type} /> },
          { header: 'Method', accessor: 'method' },
          { header: 'Amount', accessor: 'amount', render: (r) => formatLKR(r.amount) },
          { header: 'Date', accessor: 'paid_at' },
        ]}
      />
    </div>
  );
}

export function PaymentFormScreen() {
  const { navigate } = useRouter();
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ orderId: '', customerId: '', amount: 5000, paymentType: 'Partial', method: 'Cash', notes: '' });

  useEffect(() => {
    api.get('/api/orders').then((d) => {
      setOrders(d.orders || []);
      if (d.orders?.[0]) setForm((f) => ({ ...f, orderId: d.orders[0].id, customerId: d.orders[0].customer_id }));
    });
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/payments', form);
    navigate('/payments');
  }

  return (
    <div>
      <PageHeader title="Record Payment" subtitle="Record advance, partial, final payment or refund" />
      <SubNavTabs items={PAY_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Order</label>
            <select value={form.orderId} onChange={(e) => {
              const o = orders.find((x) => x.id === e.target.value);
              setForm({ ...form, orderId: e.target.value, customerId: o ? o.customer_id : '' });
            }}>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.order_no} · {o.customer_name} (Bal: {formatLKR(o.total_amount - o.advance_paid)})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Amount (LKR)</label><input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Payment Type</label>
            <select value={form.paymentType} onChange={(e) => setForm({ ...form, paymentType: e.target.value })}>
              <option value="Advance">Advance</option>
              <option value="Partial">Partial</option>
              <option value="Final">Final</option>
              <option value="Refund">Refund</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Payment Method</label>
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="hot-field full"><label>Notes</label><input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold">Save Payment Receipt</button></div>
      </form>
    </div>
  );
}
