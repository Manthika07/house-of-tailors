import { useEffect, useState } from 'react';
import { BarChart3, Calendar, Download, PlusCircle, Printer, Shield } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';

// ---------------- REPORTS & ANALYTICS ----------------
const REPORT_TABS = [
  { label: 'Reports Hub (All 20)', path: '/reports' },
  { label: 'Sales & Revenue', path: '/reports/sales' },
  { label: 'Profit & Loss', path: '/reports/profit-loss' },
  { label: 'Production & Tailor', path: '/reports/production' },
  { label: 'Inventory & Stock', path: '/reports/inventory' },
];

const ALL_20_REPORTS = [
  { name: 'Daily Sales Report', category: 'Sales', path: '/reports/sales' },
  { name: 'Monthly Sales Report', category: 'Sales', path: '/reports/sales' },
  { name: 'Annual Sales Report', category: 'Sales', path: '/reports/sales' },
  { name: 'Revenue Report', category: 'Finance', path: '/reports/sales' },
  { name: 'Profit & Loss Report', category: 'Finance', path: '/reports/profit-loss' },
  { name: 'Order Summary', category: 'Orders', path: '/orders/overview' },
  { name: 'Order Status Report', category: 'Orders', path: '/orders/tracking' },
  { name: 'Customer Report', category: 'Customers', path: '/customers' },
  { name: 'Customer Growth Report', category: 'Customers', path: '/customers/overview' },
  { name: 'Production Report', category: 'Production', path: '/reports/production' },
  { name: 'Tailor Performance Report', category: 'Production', path: '/employees/performance' },
  { name: 'Material Consumption Report', category: 'Inventory', path: '/materials/history' },
  { name: 'Inventory Report', category: 'Inventory', path: '/reports/inventory' },
  { name: 'Low Stock Report', category: 'Inventory', path: '/materials/low-stock' },
  { name: 'Alteration Report', category: 'Alterations', path: '/alterations' },
  { name: 'Delivery Report', category: 'Deliveries', path: '/deliveries' },
  { name: 'Payment Collection Report', category: 'Finance', path: '/payments' },
  { name: 'Outstanding Payment Report', category: 'Finance', path: '/payments/pending' },
  { name: 'Expense Report', category: 'Finance', path: '/expenses' },
  { name: 'Supplier Purchase Report', category: 'Suppliers', path: '/suppliers/purchases' },
];

export function ReportsHubScreen({ section = 'hub' }) {
  const { navigate } = useRouter();
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [materials, setMaterials] = useState([]);

  useEffect(() => {
    api.get('/api/payments').then((d) => setPayments(d.payments || []));
    api.get('/api/expenses').then((d) => setExpenses(d.expenses || []));
    api.get('/api/orders').then((d) => setOrders(d.orders || []));
    api.get('/api/materials').then((d) => setMaterials(d.materials || []));
  }, []);

  const revenue = payments.filter((p) => p.payment_type !== 'Refund').reduce((s, p) => s + Number(p.amount), 0);
  const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const netProfit = revenue - expenseTotal;

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Business intelligence, financial statements, and operational exports"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => exportCSV('house-of-tailors-summary.csv', orders)}><Download size={15} /> Export Excel/CSV</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print / PDF</button>
          </>
        }
      />
      <SubNavTabs items={REPORT_TABS} />

      <div className="hot-grid-4">
        <StatCard label="Total Revenue" value={formatLKR(revenue)} icon={BarChart3} />
        <StatCard label="Total Expenses" value={formatLKR(expenseTotal)} />
        <StatCard label="Net Profit" value={formatLKR(netProfit)} />
        <StatCard label="Active Orders" value={orders.length} />
      </div>

      {section === 'hub' && (
        <div className="hot-grid-3">
          {ALL_20_REPORTS.map((rep) => (
            <div key={rep.name} className="hot-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{rep.name}</div>
                <div style={{ fontSize: '0.75rem', color: '#9B7520' }}>{rep.category}</div>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => navigate(rep.path)}>Open</button>
            </div>
          ))}
        </div>
      )}

      {section === 'sales' && (
        <DataTable rows={payments} exportName="sales-revenue-report.csv" columns={[
          { header: 'Receipt', accessor: 'receipt_no' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Type', accessor: 'payment_type' },
          { header: 'Method', accessor: 'method' },
          { header: 'Amount', accessor: 'amount', render: (r) => formatLKR(r.amount) },
          { header: 'Date', accessor: 'paid_at' },
        ]} />
      )}

      {section === 'profit-loss' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Profit & Loss Statement</h3>
          <p><strong>Gross Collected Revenue:</strong> {formatLKR(revenue)}</p>
          <p><strong>Operating Expenses:</strong> {formatLKR(expenseTotal)}</p>
          <hr style={{ borderColor: '#E8E5DE' }} />
          <p style={{ fontSize: '1.15rem' }}><strong>Net Operating Profit:</strong> {formatLKR(netProfit)}</p>
        </div>
      )}

      {section === 'production' && (
        <DataTable rows={orders} exportName="production-report.csv" columns={[
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Tailor', accessor: 'tailor_name' },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          { header: 'Due Date', accessor: 'due_date' },
        ]} />
      )}

      {section === 'inventory' && (
        <DataTable rows={materials} exportName="inventory-report.csv" columns={[
          { header: 'Code', accessor: 'material_code' },
          { header: 'Material', accessor: 'name' },
          { header: 'Category', accessor: 'category' },
          { header: 'Qty', accessor: 'quantity', render: (r) => `${r.quantity} ${r.unit}` },
          { header: 'Valuation', render: (r) => formatLKR(Number(r.quantity) * Number(r.unit_cost)) },
        ]} />
      )}
    </div>
  );
}

// ---------------- APPOINTMENTS ----------------
const APP_TABS = [
  { label: 'Appointment Calendar', path: '/appointments/calendar' },
  { label: 'Appointment List', path: '/appointments' },
  { label: 'Create Appointment', path: '/appointments/new' },
];

export function AppointmentListScreen({ isCalendar = false }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/appointments').then((d) => setRows(d.appointments || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function updateStatus(id, status) {
    await api.put(`/api/appointments/${id}`, { status });
    load();
  }

  return (
    <div>
      <PageHeader title={isCalendar ? 'Appointment Calendar' : 'Appointment Management'} subtitle="Measurements, design consultations, fittings & collections" actions={<button type="button" className="btn-gold" onClick={() => navigate('/appointments/new')}><PlusCircle size={15} /> Create Appointment</button>} />
      <SubNavTabs items={APP_TABS} />
      {isCalendar ? (
        <div className="hot-grid-3">
          {rows.map((a) => (
            <div key={a.id} className="hot-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <strong style={{ color: '#9B7520' }}><Calendar size={14} style={{ verticalAlign: 'middle' }} /> {a.appointment_date} · {a.appointment_time}</strong>
                <StatusBadge status={a.status} />
              </div>
              <div style={{ fontWeight: 700 }}>{a.customer_name}</div>
              <div style={{ fontSize: '0.82rem', color: '#6B6A65' }}>{a.appointment_type} · {a.assigned_staff}</div>
              <div style={{ fontSize: '0.8rem', marginTop: 6 }}>{a.notes}</div>
            </div>
          ))}
        </div>
      ) : (
        <DataTable rows={rows} exportName="appointments.csv" columns={[
          { header: 'Customer', accessor: 'customer_name', render: (r) => <strong>{r.customer_name}</strong> },
          { header: 'Type', accessor: 'appointment_type' },
          { header: 'Date', accessor: 'appointment_date' },
          { header: 'Time', accessor: 'appointment_time' },
          { header: 'Staff', accessor: 'assigned_staff' },
          {
            header: 'Status',
            accessor: 'status',
            render: (r) => (
              <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} style={{ padding: '0.25rem', borderRadius: 6, border: '1px solid #E8E5DE' }}>
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
                <option value="Rescheduled">Rescheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            ),
          },
        ]} />
      )}
    </div>
  );
}

export function AppointmentFormScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({ customerId: '', appointmentType: 'Measurement Appointment', appointmentDate: '2027-01-04', appointmentTime: '11:00', assignedStaff: 'Kamal Perera', notes: '' });
  useEffect(() => {
    api.get('/api/customers').then((d) => {
      setCustomers(d.customers || []);
      if (d.customers?.[0]) setForm((f) => ({ ...f, customerId: d.customers[0].id }));
    });
  }, []);
  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/appointments', form);
    navigate('/appointments');
  }
  return (
    <div>
      <PageHeader title="Create Appointment" subtitle="Schedule client fitting, consultation, or measurement" />
      <SubNavTabs items={APP_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Customer</label>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Appointment Type</label>
            <select value={form.appointmentType} onChange={(e) => setForm({ ...form, appointmentType: e.target.value })}>
              <option value="Measurement Appointment">Measurement Appointment</option>
              <option value="Design Consultation">Design Consultation</option>
              <option value="Customer Fitting">Customer Fitting</option>
              <option value="Collection Appointment">Collection Appointment</option>
            </select>
          </div>
          <div className="hot-field"><label>Date</label><input type="date" value={form.appointmentDate} onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })} /></div>
          <div className="hot-field"><label>Time</label><input type="time" value={form.appointmentTime} onChange={(e) => setForm({ ...form, appointmentTime: e.target.value })} /></div>
          <div className="hot-field"><label>Assigned Staff</label><input type="text" value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} /></div>
          <div className="hot-field full"><label>Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold">Schedule Appointment</button></div>
      </form>
    </div>
  );
}

// ---------------- SETTINGS & RBAC ----------------
const SET_TABS = [
  { label: 'Company Profile', path: '/settings' },
  { label: 'User Management', path: '/settings/users' },
  { label: 'Roles & RBAC', path: '/settings/roles' },
  { label: 'Branches', path: '/settings/branches' },
  { label: 'Invoice & Payment', path: '/settings/billing' },
  { label: 'Audit Logs', path: '/settings/audit' },
  { label: 'Backup & Restore', path: '/settings/backup' },
];

export function SettingsScreen({ section = 'company' }) {
  const [data, setData] = useState({ settings: {}, users: [], branches: [], auditLogs: [] });
  const [saved, setSaved] = useState('');
  const [newUser, setNewUser] = useState({ username: '', email: '', fullName: '', role: 'Tailor', branch: 'Colombo 07 - Flagship' });

  const load = () => api.get('/api/settings').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  async function saveSettings(e) {
    e.preventDefault();
    await api.put('/api/settings', data.settings);
    setSaved('Settings saved successfully.');
    setTimeout(() => setSaved(''), 2500);
  }

  async function createUser(e) {
    e.preventDefault();
    await api.post('/api/settings/users', newUser);
    setNewUser({ username: '', email: '', fullName: '', role: 'Tailor', branch: 'Colombo 07 - Flagship' });
    load();
  }

  return (
    <div>
      <PageHeader title="Settings & Administration" subtitle="Company configuration, RBAC, branches, and system audit logs" />
      <SubNavTabs items={SET_TABS} />
      {saved && <div className="hot-alert-success">{saved}</div>}

      {(section === 'company' || section === 'billing') && (
        <form className="hot-card" onSubmit={saveSettings}>
          <h3 style={{ marginTop: 0 }}>{section === 'billing' ? 'Invoice & Payment Configuration' : 'Company Profile & Preferences'}</h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Company Name</label><input value={data.settings.company_name || ''} onChange={(e) => setData({ ...data, settings: { ...data.settings, company_name: e.target.value } })} /></div>
            <div className="hot-field"><label>Established Year</label><input value={data.settings.established || ''} onChange={(e) => setData({ ...data, settings: { ...data.settings, established: e.target.value } })} /></div>
            <div className="hot-field"><label>Currency</label><input value={data.settings.currency || 'LKR'} onChange={(e) => setData({ ...data, settings: { ...data.settings, currency: e.target.value } })} /></div>
            <div className="hot-field"><label>Default Tax Rate (%)</label><input value={data.settings.tax_rate || '0'} onChange={(e) => setData({ ...data, settings: { ...data.settings, tax_rate: e.target.value } })} /></div>
            <div className="hot-field"><label>Order Prefix</label><input value={data.settings.order_prefix || 'HOT-2026-'} onChange={(e) => setData({ ...data, settings: { ...data.settings, order_prefix: e.target.value } })} /></div>
            <div className="hot-field"><label>Invoice Prefix</label><input value={data.settings.invoice_prefix || 'INV-2026-'} onChange={(e) => setData({ ...data, settings: { ...data.settings, invoice_prefix: e.target.value } })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save Configuration</button>
        </form>
      )}

      {section === 'users' && (
        <div className="hot-grid-2">
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>System Users</h3>
            <table className="hot-table">
              <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Branch</th></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}><td><strong>{u.username}</strong></td><td>{u.full_name}</td><td><StatusBadge status={u.role} /></td><td>{u.branch}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <form className="hot-card" onSubmit={createUser}>
            <h3 style={{ marginTop: 0 }}>Add System User</h3>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Full Name</label><input value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} required /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Username</label><input value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} required /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Email</label><input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} required /></div>
            <div className="hot-field" style={{ marginBottom: 12 }}>
              <label>Role</label>
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                <option value="Admin">Admin</option>
                <option value="Manager">Manager</option>
                <option value="Tailor">Tailor</option>
                <option value="Cashier">Cashier</option>
              </select>
            </div>
            <button type="submit" className="btn-gold">Create User</button>
          </form>
        </div>
      )}

      {section === 'roles' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Shield size={18} color="#C49A3A" /> Role-Based Access Control (RBAC)</h3>
          <table className="hot-table">
            <thead><tr><th>Role</th><th>Orders & Customers</th><th>Measurements & Production</th><th>POS & Payments</th><th>Settings & Audit</th></tr></thead>
            <tbody>
              <tr><td><strong>Admin</strong></td><td>Full Access</td><td>Full Access</td><td>Full Access</td><td>Full Access</td></tr>
              <tr><td><strong>Manager</strong></td><td>Full Access</td><td>Full Access</td><td>Full Access</td><td>View Only</td></tr>
              <tr><td><strong>Tailor</strong></td><td>View Assigned</td><td>Full Update</td><td>No Access</td><td>No Access</td></tr>
              <tr><td><strong>Cashier</strong></td><td>View & Create</td><td>View Only</td><td>Full Access</td><td>No Access</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {section === 'branches' && (
        <div className="hot-grid-2">
          {data.branches.map((b) => (
            <div key={b.id} className="hot-card">
              <h3 style={{ marginTop: 0 }}>{b.name}</h3>
              <p><strong>City:</strong> {b.city} · <strong>Phone:</strong> {b.phone}</p>
              <p><strong>Address:</strong> {b.address}</p>
              {b.is_main ? <StatusBadge status="Active" /> : null}
            </div>
          ))}
        </div>
      )}

      {section === 'audit' && (
        <DataTable rows={data.auditLogs} exportName="audit-logs.csv" columns={[
          { header: 'Actor', accessor: 'actor' },
          { header: 'Action', accessor: 'action' },
          { header: 'Module', accessor: 'module' },
          { header: 'Details', accessor: 'details' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]} />
      )}

      {section === 'backup' && (
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Database Backup & Export</h3>
          <p style={{ color: '#6B6A65' }}>Export a snapshot of system audit logs and configuration, or manage SQLite/PostgreSQL backups.</p>
          <button type="button" className="btn-gold" onClick={() => exportCSV('house-of-tailors-audit-backup.csv', data.auditLogs)}>
            <Download size={15} /> Download System Snapshot
          </button>
        </div>
      )}
    </div>
  );
}
