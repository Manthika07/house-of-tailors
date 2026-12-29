import { useEffect, useState } from 'react';
import { DollarSign, PlusCircle, Store, UserCog } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';

// ---------------- SUPPLIERS ----------------
const SUP_TABS = [
  { label: 'Supplier List', path: '/suppliers' },
  { label: 'Add Supplier', path: '/suppliers/new' },
  { label: 'Purchase Orders', path: '/suppliers/purchases' },
  { label: 'Supplier Payments', path: '/suppliers/payments' },
];

export function SupplierListScreen({ mode = 'list' }) {
  const { navigate } = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  useEffect(() => {
    api.get('/api/suppliers').then((d) => setSuppliers(d.suppliers || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title={mode === 'purchases' ? 'Supplier Purchase Orders' : mode === 'payments' ? 'Supplier Payments' : 'Supplier Management'}
        subtitle="Manage fabric mills, trim vendors, and purchase balances"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/suppliers/new')}><PlusCircle size={15} /> Add Supplier</button>}
      />
      <SubNavTabs items={SUP_TABS} />
      <DataTable
        rows={suppliers}
        exportName="suppliers.csv"
        columns={[
          { header: 'Code', accessor: 'supplier_code', render: (r) => <strong>{r.supplier_code}</strong> },
          { header: 'Supplier Name', accessor: 'name' },
          { header: 'Contact Person', accessor: 'contact_person' },
          { header: 'Phone', accessor: 'phone' },
          { header: 'Category', accessor: 'category' },
          { header: 'Balance Due', accessor: 'balance_due', render: (r) => formatLKR(r.balance_due) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function SupplierFormScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ name: '', contactPerson: '', phone: '', email: '', address: '', category: 'Fabrics', balanceDue: 0 });
  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/suppliers', form);
    navigate('/suppliers');
  }
  return (
    <div>
      <PageHeader title="Add New Supplier" subtitle="Register fabric or accessory vendor" />
      <SubNavTabs items={SUP_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Supplier Name *</label><input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="hot-field"><label>Contact Person</label><input type="text" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
          <div className="hot-field"><label>Phone *</label><input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
          <div className="hot-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field"><label>Category</label><input type="text" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          <div className="hot-field"><label>Address</label><input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold"><Store size={15} /> Save Supplier</button></div>
      </form>
    </div>
  );
}

// ---------------- EMPLOYEES ----------------
const EMP_TABS = [
  { label: 'Employee List', path: '/employees' },
  { label: 'Add Employee', path: '/employees/new' },
  { label: 'Attendance & Leave', path: '/employees/attendance' },
  { label: 'Salary Records', path: '/employees/salaries' },
  { label: 'Tailor Performance', path: '/employees/performance' },
];

export function EmployeeListScreen({ mode = 'list' }) {
  const { navigate } = useRouter();
  const [employees, setEmployees] = useState([]);
  useEffect(() => {
    api.get('/api/employees').then((d) => setEmployees(d.employees || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title={mode === 'attendance' ? 'Employee Attendance & Leave' : mode === 'salaries' ? 'Salary Records' : mode === 'performance' ? 'Tailor Performance' : 'Employee Management'}
        subtitle="Manage tailors, production staff, cashiers, and delivery personnel"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/employees/new')}><PlusCircle size={15} /> Add Employee</button>}
      />
      <SubNavTabs items={EMP_TABS} />
      <DataTable
        rows={employees}
        exportName="employees.csv"
        columns={[
          { header: 'Emp Code', accessor: 'emp_code', render: (r) => <strong>{r.emp_code}</strong> },
          { header: 'Full Name', accessor: 'full_name' },
          { header: 'Role', accessor: 'role', render: (r) => <StatusBadge status={r.role} /> },
          { header: 'Branch', accessor: 'branch' },
          { header: 'Phone', accessor: 'phone' },
          ...(mode === 'salaries' ? [{ header: 'Monthly Salary', accessor: 'salary', render: (r) => formatLKR(r.salary) }] : []),
          ...(mode === 'attendance' ? [{ header: 'Attendance Rate', accessor: 'attendance_rate', render: (r) => `${r.attendance_rate}%` }] : []),
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

export function EmployeeFormScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ fullName: '', role: 'Tailor', phone: '', email: '', branch: 'Colombo 07 - Flagship', salary: 95000 });
  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/employees', form);
    navigate('/employees');
  }
  return (
    <div>
      <PageHeader title="Add New Employee" subtitle="Register staff member and assign role" />
      <SubNavTabs items={EMP_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Full Name *</label><input type="text" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="Administrator">Administrator</option>
              <option value="Manager">Manager</option>
              <option value="Tailor">Tailor</option>
              <option value="Production Staff">Production Staff</option>
              <option value="Cashier">Cashier</option>
              <option value="Delivery Staff">Delivery Staff</option>
            </select>
          </div>
          <div className="hot-field"><label>Phone *</label><input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
          <div className="hot-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field"><label>Branch</label><input type="text" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} /></div>
          <div className="hot-field"><label>Base Salary (LKR)</label><input type="number" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold"><UserCog size={15} /> Save Employee</button></div>
      </form>
    </div>
  );
}

// ---------------- EXPENSES ----------------
const EXP_TABS = [
  { label: 'Expense Dashboard', path: '/expenses/overview' },
  { label: 'Expense List', path: '/expenses' },
  { label: 'Add Expense', path: '/expenses/new' },
  { label: 'Expense Categories', path: '/expenses/categories' },
];

export function ExpenseDashboardScreen() {
  const [expenses, setExpenses] = useState([]);
  useEffect(() => {
    api.get('/api/expenses').then((d) => setExpenses(d.expenses || [])).catch(() => {});
  }, []);
  const total = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div>
      <PageHeader title="Expense Dashboard" subtitle="Track operating, fabric, utility, and equipment expenses" />
      <SubNavTabs items={EXP_TABS} />
      <div className="hot-grid-3">
        <StatCard label="Total Expenses" value={formatLKR(total)} icon={DollarSign} />
        <StatCard label="Expense Entries" value={expenses.length} />
        <StatCard label="Categories" value={new Set(expenses.map((e) => e.category)).size} />
      </div>
    </div>
  );
}

export function ExpenseListScreen() {
  const { navigate } = useRouter();
  const [expenses, setExpenses] = useState([]);
  useEffect(() => {
    api.get('/api/expenses').then((d) => setExpenses(d.expenses || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Expense List" subtitle="Recorded business expenses and receipts" actions={<button type="button" className="btn-gold" onClick={() => navigate('/expenses/new')}><PlusCircle size={15} /> Add Expense</button>} />
      <SubNavTabs items={EXP_TABS} />
      <DataTable
        rows={expenses}
        exportName="expenses.csv"
        columns={[
          { header: 'Date', accessor: 'expense_date' },
          { header: 'Category', accessor: 'category', render: (r) => <StatusBadge status={r.category} /> },
          { header: 'Description', accessor: 'description' },
          { header: 'Method', accessor: 'payment_method' },
          { header: 'Receipt Ref', accessor: 'receipt_ref' },
          { header: 'Amount', accessor: 'amount', render: (r) => <strong>{formatLKR(r.amount)}</strong> },
        ]}
      />
    </div>
  );
}

export function ExpenseFormScreen() {
  const { navigate } = useRouter();
  const [form, setForm] = useState({ expenseDate: '2026-12-30', category: 'Utilities', description: '', amount: 5000, paymentMethod: 'Cash', receiptRef: '' });
  async function handleSubmit(e) {
    e.preventDefault();
    await api.post('/api/expenses', form);
    navigate('/expenses');
  }
  return (
    <div>
      <PageHeader title="Add Business Expense" subtitle="Record shop, utility, or maintenance expense" />
      <SubNavTabs items={EXP_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Date</label><input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} /></div>
          <div className="hot-field">
            <label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="Utilities">Utilities</option>
              <option value="Fabric Purchase">Fabric Purchase</option>
              <option value="Equipment Maintenance">Equipment Maintenance</option>
              <option value="Rent">Showroom Rent</option>
              <option value="Marketing">Marketing</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="hot-field"><label>Amount (LKR)</label><input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Payment Method</label>
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div className="hot-field"><label>Receipt Reference</label><input type="text" value={form.receiptRef} onChange={(e) => setForm({ ...form, receiptRef: e.target.value })} /></div>
          <div className="hot-field full"><label>Description *</label><input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></div>
        </div>
        <div style={{ marginTop: '1.2rem' }}><button type="submit" className="btn-gold">Save Expense</button></div>
      </form>
    </div>
  );
}
