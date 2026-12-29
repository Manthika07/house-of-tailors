import { useEffect, useState } from 'react';
import { Calendar, PlusCircle, Printer, RotateCcw } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatCard, StatusBadge } from '../../components/ui';
import CustomerNav from './CustomerNav';

// SCREEN 05: CUSTOMER MEASUREMENTS
export function CustomerMeasurementsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/customers/measurements').then((d) => setRows(d.measurements || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function setDefault(id) {
    await api.patch(`/api/customers/measurements/${id}/default`, {});
    load();
  }

  return (
    <div>
      <PageHeader title="Customer Measurements" subtitle="Reusable body measurement profiles linked to central customer records" actions={<button type="button" className="btn-gold" onClick={() => navigate('/measurements/new')}><PlusCircle size={15} /> Add Measurement</button>} />
      <CustomerNav />
      <DataTable
        rows={rows}
        exportName="customer-measurements.csv"
        columns={[
          { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
          { header: 'Profile Name', accessor: 'profile_name', render: (r) => <strong>{r.profile_name}</strong> },
          { header: 'Category', accessor: 'gender' },
          { header: 'Garment Type', accessor: 'garment_type' },
          { header: 'Unit', accessor: 'unit' },
          { header: 'Chest / Waist / Hip', render: (r) => `${r.chest ?? '-'} / ${r.waist ?? '-'} / ${r.hip ?? '-'}` },
          { header: 'Default', render: (r) => r.is_default ? <span className="badge badge-green">Default</span> : <button type="button" className="btn-outline btn-sm" onClick={() => setDefault(r.id)}>Set Default</button> },
          { header: 'Actions', render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}/print`)}><Printer size={13} /> Sheet</button> },
        ]}
      />
    </div>
  );
}

// SCREEN 06: CUSTOMER ORDERS
export function CustomerOrdersScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/customers/orders').then((d) => setRows(d.orders || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Customer Orders" subtitle="All orders linked to customer profiles with repeat order & invoice access" actions={<button type="button" className="btn-gold" onClick={() => navigate('/orders/create')}><PlusCircle size={15} /> New Customer Order</button>} />
      <CustomerNav />
      <DataTable
        rows={rows}
        exportName="customer-orders.csv"
        columns={[
          { header: 'Order No.', accessor: 'order_no', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/orders/${r.id}`)}>{r.order_no}</button> },
          { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Qty', accessor: 'quantity' },
          { header: 'Tailor', accessor: 'tailor_name' },
          { header: 'Due Date', accessor: 'due_date' },
          { header: 'Total', accessor: 'total_amount', render: (r) => formatLKR(r.total_amount) },
          { header: 'Balance', render: (r) => formatLKR(Math.max(0, r.total_amount - r.advance_paid)) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          { header: 'Actions', render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/orders/${r.id}/invoice`)}>Invoice</button> },
        ]}
      />
    </div>
  );
}

// SCREEN 07: CUSTOMER PAYMENTS
export function CustomerPaymentsScreen() {
  const { navigate } = useRouter();
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    api.get('/api/customers/payments').then((d) => setPayments(d.payments || []));
    api.get('/api/customers/orders').then((d) => setOrders(d.orders || []));
  }, []);

  const totalPurchase = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const totalPaid = payments.filter((p) => p.payment_type !== 'Refund').reduce((s, p) => s + Number(p.amount || 0), 0);
  const refunds = payments.filter((p) => p.payment_type === 'Refund').reduce((s, p) => s + Number(p.amount || 0), 0);
  const outstanding = Math.max(0, totalPurchase - totalPaid);

  return (
    <div>
      <PageHeader title="Customer Payments" subtitle="Customer financial ledger, receipts, and outstanding balances" actions={<button type="button" className="btn-gold" onClick={() => navigate('/payments/new')}><PlusCircle size={15} /> Record Payment</button>} />
      <CustomerNav />
      <div className="hot-grid-4">
        <StatCard label="Total Purchase Value" value={formatLKR(totalPurchase)} />
        <StatCard label="Total Paid" value={formatLKR(totalPaid)} />
        <StatCard label="Outstanding Balance" value={formatLKR(outstanding)} />
        <StatCard label="Total Refunds" value={formatLKR(refunds)} />
      </div>
      <DataTable
        rows={payments}
        exportName="customer-payments.csv"
        columns={[
          { header: 'Receipt No.', accessor: 'receipt_no', render: (r) => <strong>{r.receipt_no}</strong> },
          { header: 'Customer', accessor: 'customer_name', render: (r) => r.customer_id ? <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> : '—' },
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

// SCREEN 08: CUSTOMER ALTERATIONS
export function CustomerAlterationsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/customers/alterations').then((d) => setRows(d.alterations || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Customer Alterations" subtitle="Alteration requests linked to customers and original orders" actions={<button type="button" className="btn-gold" onClick={() => navigate('/alterations/new')}><PlusCircle size={15} /> Create Alteration</button>} />
      <CustomerNav />
      <DataTable
        rows={rows}
        exportName="customer-alterations.csv"
        columns={[
          { header: 'Alt No.', accessor: 'alteration_no', render: (r) => <strong>{r.alteration_no}</strong> },
          { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
          { header: 'Order No.', accessor: 'order_no' },
          { header: 'Garment', accessor: 'garment' },
          { header: 'Description', accessor: 'requirements' },
          { header: 'Tailor', accessor: 'tailor_name' },
          { header: 'Charge', accessor: 'charge', render: (r) => formatLKR(r.charge) },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}

// SCREEN 09: CUSTOMER APPOINTMENTS
export function CustomerAppointmentsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [view, setView] = useState('list');
  useEffect(() => {
    api.get('/api/customers/appointments').then((d) => setRows(d.appointments || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="Customer Appointments"
        subtitle="New measurements, design consultations, fittings & garment collections"
        actions={
          <div className="hot-actions-row">
            <button type="button" className={`btn-sm ${view === 'list' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('list')}>List View</button>
            <button type="button" className={`btn-sm ${view === 'calendar' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('calendar')}>Calendar View</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/appointments/new')}><PlusCircle size={15} /> Book Appointment</button>
          </div>
        }
      />
      <CustomerNav />
      {view === 'calendar' ? (
        <div className="hot-grid-3">
          {rows.map((a) => (
            <div key={a.id} className="hot-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <strong style={{ color: '#9B7520' }}><Calendar size={14} style={{ verticalAlign: 'middle' }} /> {a.appointment_date} · {a.appointment_time}</strong>
                <StatusBadge status={a.status} />
              </div>
              <button type="button" className="om-link" onClick={() => navigate(`/customers/${a.customer_id}`)}>{a.customer_name}</button>
              <div style={{ fontSize: '0.82rem', color: '#6B6A65', marginTop: 4 }}>{a.appointment_type} · {a.assigned_staff}</div>
            </div>
          ))}
        </div>
      ) : (
        <DataTable
          rows={rows}
          exportName="customer-appointments.csv"
          columns={[
            { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
            { header: 'Type', accessor: 'appointment_type' },
            { header: 'Date', accessor: 'appointment_date' },
            { header: 'Time', accessor: 'appointment_time' },
            { header: 'Staff', accessor: 'assigned_staff' },
            { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}
    </div>
  );
}

// SCREEN 10: CUSTOMER HISTORY
export function CustomerHistoryScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/customers/history').then((d) => setRows(d.activities || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title="Customer Activity History" subtitle="Chronological log of registrations, measurements, orders, payments & notes" />
      <CustomerNav />
      <DataTable
        rows={rows}
        exportName="customer-activity-history.csv"
        columns={[
          { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
          { header: 'Activity', accessor: 'activity_type', render: (r) => <StatusBadge status={r.activity_type} /> },
          { header: 'Description', accessor: 'description' },
          { header: 'Reference', accessor: 'ref_no' },
          { header: 'By User', accessor: 'actor' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}

// SCREEN 12: ARCHIVED CUSTOMERS
export function ArchivedCustomersScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [feedback, setFeedback] = useState('');
  const load = () => api.get('/api/customers/archived').then((d) => setRows(d.customers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function restore(c) {
    await api.patch(`/api/customers/${c.id}/restore`, {});
    setFeedback(`${c.full_name} restored to active customers.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  return (
    <div>
      <PageHeader title="Archived Customers" subtitle="Historical records preserved — orders & payments remain intact" />
      <CustomerNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <DataTable
        rows={rows}
        exportName="archived-customers.csv"
        emptyText="No archived customers."
        columns={[
          { header: 'Customer ID', accessor: 'customer_code', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/customers/${r.id}`)}>{r.customer_code}</button> },
          { header: 'Name', accessor: 'full_name' },
          { header: 'Phone', accessor: 'phone' },
          { header: 'Archive Date', accessor: 'archived_at' },
          { header: 'Archived By', accessor: 'archived_by' },
          { header: 'Reason', accessor: 'archive_reason' },
          { header: 'Orders Kept', accessor: 'total_orders' },
          { header: 'Action', render: (r) => <button type="button" className="btn-gold btn-sm" onClick={() => restore(r)}><RotateCcw size={13} /> Restore</button> },
        ]}
      />
    </div>
  );
}
