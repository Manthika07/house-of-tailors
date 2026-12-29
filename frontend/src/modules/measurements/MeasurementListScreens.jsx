import { useEffect, useState } from 'react';
import { Archive, Copy, Edit, Eye, PlusCircle, Printer } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import MeasurementNav from './MeasurementNav';

export function AllMeasurementsScreen({ genderFilter = '' }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [feedback, setFeedback] = useState('');

  const load = () => {
    const q = genderFilter ? `?gender=${encodeURIComponent(genderFilter)}` : '';
    api.get(`/api/measurements${q}`).then((d) => setRows(d.measurements || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [genderFilter]);

  async function duplicate(m) {
    await api.post(`/api/measurements/${m.id}/duplicate`, {});
    setFeedback(`Duplicated ${m.profile_name}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  async function archive(m) {
    await api.patch(`/api/measurements/${m.id}/archive`, { reason: 'Archived from list' });
    setFeedback(`Archived ${m.measurement_code}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  const title = genderFilter === 'Men' ? "Men's Garment Measurements" : genderFilter === 'Women' ? "Women's Garment Measurements" : 'All Measurements';

  return (
    <div>
      <PageHeader
        title={title}
        subtitle="Central register of customer body measurement profiles"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/measurements/new')}><PlusCircle size={15} /> Create Measurement Profile</button>}
      />
      <MeasurementNav />
      {feedback && <div className="hot-alert-success">{feedback}</div>}
      <DataTable
        rows={rows}
        exportName="measurements-register.csv"
        columns={[
          { header: 'ID', accessor: 'measurement_code', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/measurements/${r.id}`)}>{r.measurement_code || r.id}</button> },
          { header: 'Customer', accessor: 'customer_name', render: (r) => <button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/customers/${r.customer_id}`)}>{r.customer_name}</button> },
          { header: 'Gender', accessor: 'gender' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Profile Name', accessor: 'profile_name' },
          { header: 'Unit', accessor: 'unit' },
          { header: 'Ver.', accessor: 'current_version', render: (r) => `V${r.current_version || 1}` },
          { header: 'Recorded By', accessor: 'recorded_by' },
          { header: 'Date', accessor: 'measured_date' },
          { header: 'Status', accessor: 'status', render: (r) => <StatusBadge status={r.status || 'Active'} /> },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 3 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}`)} title="View"><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}/edit`)} title="Edit"><Edit size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => duplicate(r)} title="Duplicate"><Copy size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}/print`)} title="Print Sheet"><Printer size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => archive(r)} title="Archive"><Archive size={13} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function CustomerMeasurementProfilesScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [profiles, setProfiles] = useState([]);

  useEffect(() => {
    api.get('/api/customers').then((d) => {
      setCustomers(d.customers || []);
      if (d.customers?.[0]) setSelectedId(d.customers[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.get(`/api/measurements?customerId=${selectedId}`).then((d) => setProfiles(d.measurements || []));
  }, [selectedId]);

  return (
    <div>
      <PageHeader title="Customer Measurement Profiles" subtitle="Select a customer to view and reuse all their garment-specific measurement profiles" />
      <MeasurementNav />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ fontWeight: 600, fontSize: '0.86rem' }}>Select Customer:</label>
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} style={{ height: 38, minWidth: 280, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E8E5DE' }}>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} · {c.full_name} ({c.phone})</option>)}
        </select>
        <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/measurements/new')}>+ Add Profile</button>
      </div>

      <div className="hot-grid-3">
        {profiles.length === 0 ? (
          <div className="hot-card">No measurement profiles saved for this customer yet.</div>
        ) : profiles.map((p) => (
          <div key={p.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}>{p.measurement_code}</strong>
              <StatusBadge status={`V${p.current_version || 1}`} />
            </div>
            <h3 style={{ margin: '0 0 0.3rem', fontSize: '1rem' }}>{p.profile_name}</h3>
            <div style={{ fontSize: '0.82rem', color: '#6B6A65', marginBottom: 10 }}>{p.gender} · {p.garment_type} · {p.unit}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/measurements/${p.id}`)}>Open</button>
              <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${p.id}/print`)}>Print</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
