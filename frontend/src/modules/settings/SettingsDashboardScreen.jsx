import { useEffect, useState } from 'react';
import { Building2, Database, KeyRound, ShieldCheck, Store, UserCheck, UserX, Users } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SettingsNav from './SettingsNav';

export default function SettingsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/settings-mgmt/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Administration Dashboard...</div>;

  const { kpis, settings, branches, recentLogs } = data;
  const cards = [
    { label: 'Total Users', value: kpis.totalUsers, icon: Users, path: '/settings/users' },
    { label: 'Active Users', value: kpis.activeUsers, icon: UserCheck, path: '/settings/users' },
    { label: 'Inactive / Locked', value: kpis.inactiveUsers, icon: UserX, path: '/settings/users' },
    { label: 'RBAC Roles', value: kpis.totalRoles, icon: ShieldCheck, path: '/settings/roles' },
    { label: 'Branches', value: `${kpis.activeBranches}/${kpis.totalBranches}`, icon: Store, path: '/settings/branches' },
    { label: 'Recent Logins', value: kpis.recentLogins, icon: KeyRound, path: '/settings/audit-logs' },
    { label: 'Last Backup', value: kpis.lastBackupStatus, icon: Database, path: '/settings/backup-restore' },
  ];

  return (
    <div>
      <SettingsNav />
      <PageHeader
        title="Administration Dashboard"
        subtitle="Central control centre — House of Tailors, Since 1977"
        actions={
          <>
            <button type="button" className="btn-gold" onClick={() => navigate('/settings/backup-restore')}><Database size={14} /> Run Backup</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/settings/users')}>Manage Users</button>
          </>
        }
      />

      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className="om-kpi-card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => navigate(c.path)}>
              <div className="om-kpi-icon"><Icon size={17} /></div>
              <div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value" style={{ fontSize: '1.08rem' }}>{c.value}</div></div>
            </button>
          );
        })}
      </div>

      <div className="hot-grid-2">
        <div className="hot-card" style={{ lineHeight: 1.85, fontSize: '0.88rem' }}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 6 }}><Building2 size={16} /> Company Information</h3>
          <div><strong>{settings.company_name}</strong> (Est. {settings.established})</div>
          <div>{settings.company_address}</div>
          <div>{settings.company_phone} • {settings.company_email}</div>
          <div><strong>Currency:</strong> {settings.default_currency} • <strong>Timezone:</strong> {settings.timezone}</div>
          <div style={{ marginTop: '0.8rem', fontWeight: 700 }}>Active Branches ({branches.length})</div>
          {branches.map((b) => <div key={b.id} style={{ fontSize: '0.82rem' }}>• {b.branch_code || b.id} — {b.name} ({b.city}) <StatusBadge status={b.status || 'Active'} /></div>)}
        </div>

        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recent Audit Activities</h3>
          {recentLogs.map((l) => (
            <div key={l.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.4rem 0', fontSize: '0.81rem' }}>
              <strong>{l.action}</strong> ({l.module}) — {l.details}
              <div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{l.actor} • {String(l.created_at).slice(0, 16)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
