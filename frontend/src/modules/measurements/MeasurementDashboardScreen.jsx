import { useEffect, useState } from 'react';
import { FileEdit, Layers, PlusCircle, Printer, Ruler, User, Users } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import MeasurementNav from './MeasurementNav';

export default function MeasurementDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/api/measurements/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="hot-card">Loading Measurement Dashboard...</div>;
  const { summary, byGarment, monthlyStats, templatesCount, recentProfiles } = data;
  const maxMonth = Math.max(...monthlyStats.map((m) => m.count), 50);
  const totalGender = Math.max(1, summary.mensProfiles + summary.womensProfiles);

  const kpis = [
    { label: 'Total Profiles', val: summary.totalProfiles, icon: Ruler, to: '/measurements' },
    { label: "Men's Profiles", val: summary.mensProfiles, icon: User, to: '/measurements/men' },
    { label: "Women's Profiles", val: summary.womensProfiles, icon: Users, to: '/measurements/women' },
    { label: 'Active Templates', val: templatesCount, icon: Layers, to: '/measurements/templates' },
    { label: 'Updated Profiles', val: summary.updatedProfiles, icon: FileEdit, to: '/measurements/history' },
    { label: 'Draft / Pending', val: summary.pendingMeasurements, icon: PlusCircle, to: '/measurements' },
  ];

  return (
    <div>
      <PageHeader
        title="Measurement Dashboard"
        subtitle="Overview of body measurement profiles, garment templates, and version history"
        actions={
          <div className="hot-actions-row">
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/men')}>+ Men&apos;s</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/women')}>+ Women&apos;s</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/sheets')}><Printer size={14} /> Sheets</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/measurements/new')}><PlusCircle size={15} /> Create Measurement</button>
          </div>
        }
      />
      <MeasurementNav />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button key={k.label} type="button" className="om-kpi-card" onClick={() => navigate(k.to)}>
              <div className="om-kpi-icon"><Icon size={20} /></div>
              <div>
                <div className="om-kpi-label">{k.label}</div>
                <div className="om-kpi-value">{k.val}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-3">
        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Measurements Recorded Monthly</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.6rem', height: 140 }}>
            {monthlyStats.map((m) => (
              <div key={m.month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: '0.7rem', color: '#6B6A65', marginBottom: 3 }}>{m.count}</span>
                <div style={{ width: '72%', height: `${Math.max(12, (m.count / maxMonth) * 100)}px`, background: 'linear-gradient(180deg, #C49A3A 0%, #9B7520 100%)', borderRadius: '5px 5px 0 0' }} />
                <span style={{ fontSize: '0.72rem', marginTop: 4, color: '#6B6A65' }}>{m.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Men&apos;s vs Women&apos;s Profiles</h3>
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 4 }}>
              <span>Men&apos;s Garments</span><strong>{summary.mensProfiles} ({Math.round((summary.mensProfiles / totalGender) * 100)}%)</strong>
            </div>
            <div style={{ height: 10, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(summary.mensProfiles / totalGender) * 100}%`, height: '100%', background: '#171717' }} />
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: 4 }}>
              <span>Women&apos;s Garments</span><strong>{summary.womensProfiles} ({Math.round((summary.womensProfiles / totalGender) * 100)}%)</strong>
            </div>
            <div style={{ height: 10, background: '#F0EDE6', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${(summary.womensProfiles / totalGender) * 100}%`, height: '100%', background: '#C49A3A' }} />
            </div>
          </div>
        </div>

        <div className="hot-card">
          <h3 style={{ margin: '0 0 0.85rem', fontSize: '0.96rem' }}>Profiles by Garment Category</h3>
          {byGarment.map((g) => (
            <div key={g.garment} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid #F0EDE6', fontSize: '0.83rem' }}>
              <span>{g.garment}</span>
              <strong>{g.count}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="hot-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontSize: '0.96rem' }}>Recently Updated Measurement Profiles</h3>
          <button type="button" className="om-link" onClick={() => navigate('/measurements')}>View All →</button>
        </div>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Customer</th><th>Profile</th><th>Garment</th><th>Unit</th><th>Version</th><th>Recorded By</th><th>Updated</th></tr></thead>
          <tbody>
            {recentProfiles.map((m) => (
              <tr key={m.id}>
                <td><button type="button" className="om-link" onClick={() => navigate(`/measurements/${m.id}`)}>{m.measurement_code}</button></td>
                <td><button type="button" className="om-link" style={{ color: '#252525' }} onClick={() => navigate(`/customers/${m.customer_id}`)}>{m.customer_name}</button></td>
                <td>{m.profile_name}</td>
                <td>{m.garment_type}</td>
                <td>{m.unit}</td>
                <td><StatusBadge status={`V${m.current_version || 1}`} /></td>
                <td>{m.recorded_by}</td>
                <td>{String(m.updated_at).slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
