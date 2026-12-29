import { useEffect, useState } from 'react';
import { Edit, Eye, UserPlus, Users } from 'lucide-react';
import { api, formatLKR } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, StatCard, StatusBadge, SubNavTabs } from '../components/ui';

const CUSTOMER_TABS = [
  { label: 'Customer Dashboard', path: '/customers/overview' },
  { label: 'Customer List', path: '/customers' },
  { label: 'Add New Customer', path: '/customers/new' },
];

export function CustomerDashboardScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  useEffect(() => {
    api.get('/api/customers').then((d) => setCustomers(d.customers || [])).catch(() => {});
  }, []);

  const men = customers.filter((c) => c.gender === 'Men').length;
  const women = customers.filter((c) => c.gender === 'Women').length;

  return (
    <div>
      <PageHeader
        title="Customer Dashboard"
        subtitle="Customer insights, loyalty summary, and quick registration"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Add Customer</button>}
      />
      <SubNavTabs items={CUSTOMER_TABS} />
      <div className="hot-grid-4">
        <StatCard label="Total Customers" value={customers.length} icon={Users} />
        <StatCard label="Men Clients" value={men} />
        <StatCard label="Women Clients" value={women} />
        <StatCard label="Active Profiles" value={customers.filter((c) => c.status !== 'Inactive').length} />
      </div>
    </div>
  );
}

export function CustomerListScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [genderFilter, setGenderFilter] = useState('ALL');

  useEffect(() => {
    api.get('/api/customers').then((d) => setCustomers(d.customers || [])).catch(() => {});
  }, []);

  const rows = customers.filter((c) => genderFilter === 'ALL' || c.gender === genderFilter);

  return (
    <div>
      <PageHeader
        title="Customer List"
        subtitle="Registered House of Tailors clientele"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Add New Customer</button>}
      />
      <SubNavTabs items={CUSTOMER_TABS} />
      <DataTable
        rows={rows}
        exportName="house-of-tailors-customers.csv"
        searchPlaceholder="Search customer name, phone, email..."
        filterSlot={
          <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.65rem' }}>
            <option value="ALL">All Genders</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
          </select>
        }
        columns={[
          { header: 'Code', accessor: 'customer_code', render: (r) => <strong>{r.customer_code || r.id}</strong> },
          { header: 'Full Name', accessor: 'full_name' },
          { header: 'Gender', accessor: 'gender' },
          { header: 'Contact', accessor: 'phone' },
          { header: 'Email', accessor: 'email' },
          { header: 'Loyalty', accessor: 'loyalty_points', render: (r) => `${r.loyalty_points || 0} pts` },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status || 'Active'} /> },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${r.id}`)}><Eye size={13} /> Profile</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${r.id}/edit`)}><Edit size={13} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function CustomerFormScreen({ customerId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(customerId);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    gender: 'Men',
    phone: '',
    email: '',
    address: '',
    dob: '',
    preferences: '',
    status: 'Active',
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/api/customers/${customerId}`).then(({ customer }) => {
        setForm({
          fullName: customer.full_name || '',
          gender: customer.gender || 'Men',
          phone: customer.phone || '',
          email: customer.email || '',
          address: customer.address || '',
          dob: customer.dob || '',
          preferences: customer.preferences || '',
          status: customer.status || 'Active',
        });
      });
    }
  }, [customerId, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isEdit) {
        await api.put(`/api/customers/${customerId}`, form);
        navigate(`/customers/${customerId}`);
      } else {
        const res = await api.post('/api/customers', form);
        navigate(`/customers/${res.customer.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Customer' : 'Add New Customer'} subtitle="Customer profile and contact details" />
      <SubNavTabs items={CUSTOMER_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        {error && <div className="hot-alert-error">{error}</div>}
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Full Name *</label>
            <input type="text" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </div>
          <div className="hot-field">
            <label>Gender</label>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Contact Number *</label>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div className="hot-field">
            <label>Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="hot-field">
            <label>Address</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="hot-field">
            <label>Date of Birth (Optional)</label>
            <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
          </div>
          <div className="hot-field">
            <label>Customer Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Active">Active</option>
              <option value="VIP">VIP</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="hot-field full">
            <label>Customer Notes & Tailoring Preferences</label>
            <textarea rows={3} value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} />
          </div>
        </div>
        <div style={{ marginTop: '1.2rem', display: 'flex', gap: '0.65rem' }}>
          <button type="submit" className="btn-gold">{isEdit ? 'Save Customer' : 'Register Customer'}</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/customers')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function CustomerProfileScreen({ customerId, activeTab = 'overview' }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/api/customers/${customerId}`).then(setData).catch(() => {});
  }, [customerId]);

  if (!data) return <div className="hot-card">Loading customer profile...</div>;
  const { customer, orders, measurements, payments, alterations } = data;

  const tabs = [
    { label: 'Overview', path: `/customers/${customerId}` },
    { label: `Orders (${orders.length})`, path: `/customers/${customerId}/orders` },
    { label: `Measurements (${measurements.length})`, path: `/customers/${customerId}/measurements` },
    { label: `Payments (${payments.length})`, path: `/customers/${customerId}/payments` },
    { label: `Alterations (${alterations.length})`, path: `/customers/${customerId}/alterations` },
  ];

  return (
    <div>
      <PageHeader
        title={customer.full_name}
        subtitle={`${customer.customer_code || customer.id} · ${customer.phone} · ${customer.gender}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/customers/${customerId}/edit`)}><Edit size={15} /> Edit Customer</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/orders/new')}>New Order for Customer</button>
          </>
        }
      />
      <SubNavTabs items={tabs} />

      {activeTab === 'overview' && (
        <div className="hot-grid-2">
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Customer Details</h3>
            <p><strong>Email:</strong> {customer.email || '—'}</p>
            <p><strong>Address:</strong> {customer.address || '—'}</p>
            <p><strong>Date of Birth:</strong> {customer.dob || '—'}</p>
            <p><strong>Registered:</strong> {customer.created_at}</p>
            <p><strong>Loyalty Points:</strong> {customer.loyalty_points} pts</p>
            <p><strong>Status:</strong> <StatusBadge status={customer.status || 'Active'} /></p>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Tailoring Preferences & Notes</h3>
            <p>{customer.preferences || 'No special preferences recorded yet.'}</p>
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <DataTable
          rows={orders}
          columns={[
            { header: 'Order No.', accessor: 'order_no' },
            { header: 'Garment', accessor: 'garment_type' },
            { header: 'Due Date', accessor: 'due_date' },
            { header: 'Total', accessor: 'total_amount', render: (r) => formatLKR(r.total_amount) },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
            { header: 'View', render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}`)}>Open</button> },
          ]}
        />
      )}

      {activeTab === 'measurements' && (
        <DataTable
          rows={measurements}
          columns={[
            { header: 'Profile', accessor: 'profile_name' },
            { header: 'Garment', accessor: 'garment_type' },
            { header: 'Unit', accessor: 'unit' },
            { header: 'Chest / Waist / Hip', render: (r) => `${r.chest ?? '-'} / ${r.waist ?? '-'} / ${r.hip ?? '-'}` },
            { header: 'Date', accessor: 'measured_date' },
          ]}
        />
      )}

      {activeTab === 'payments' && (
        <DataTable
          rows={payments}
          columns={[
            { header: 'Receipt No.', accessor: 'receipt_no' },
            { header: 'Type', accessor: 'payment_type' },
            { header: 'Method', accessor: 'method' },
            { header: 'Amount', accessor: 'amount', render: (r) => formatLKR(r.amount) },
            { header: 'Date', accessor: 'paid_at' },
          ]}
        />
      )}

      {activeTab === 'alterations' && (
        <DataTable
          rows={alterations}
          columns={[
            { header: 'Alteration No.', accessor: 'alteration_no' },
            { header: 'Order No.', accessor: 'order_no' },
            { header: 'Garment', accessor: 'garment' },
            { header: 'Requirements', accessor: 'requirements' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
}
