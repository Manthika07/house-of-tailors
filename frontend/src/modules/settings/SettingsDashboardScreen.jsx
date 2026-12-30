import { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Database,
  Edit3,
  FileText,
  Globe,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Settings,
  ShieldCheck,
  Store,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Zap,
} from 'lucide-react';
import { api } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import tailorBg from '../../assets/tailor-bg.jpg';
import { useRouter } from '../../router';
import SettingsNav from './SettingsNav';

function auditBadgeMeta(module = '', action = '') {
  const s = `${module} ${action}`.toLowerCase();
  if (s.includes('backup')) return { label: 'Backup', bg: '#EAF7EC', color: '#1B7A2C', icon: Database, iconCls: 'green' };
  if (s.includes('invoice') || s.includes('pos')) return { label: 'Invoice', bg: '#EAF2FF', color: '#1D4ED8', icon: FileText, iconCls: 'gold' };
  if (s.includes('payment')) return { label: 'Payment', bg: '#FEF6E5', color: '#A16207', icon: CreditCard, iconCls: 'amber' };
  if (s.includes('user') || s.includes('login') || s.includes('role')) return { label: 'User', bg: '#F2EEFA', color: '#5B3FA0', icon: UserCheck, iconCls: 'purple' };
  if (s.includes('member') || s.includes('card')) return { label: 'Member', bg: '#FAF2DC', color: '#9B7520', icon: ShieldCheck, iconCls: 'gold' };
  return { label: module || 'System', bg: '#F4F2ED', color: '#4E4A42', icon: Activity, iconCls: 'gold' };
}

function formatUptime(sec = 0) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `Up ${h}h ${m}m`;
  if (m > 0) return `Up ${m}m`;
  return `Up ${sec}s`;
}

function formatBackupTime(dt) {
  if (!dt) return 'None Yet';
  const s = String(dt).replace('T', ' ').slice(0, 16);
  const today = new Date().toISOString().slice(0, 10);
  if (s.startsWith(today)) return `Today, ${s.slice(11, 16)}`;
  return s.slice(5, 16);
}

export default function SettingsDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/settings-mgmt/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Administration Dashboard...</div>;

  const { kpis, settings, branches = [], recentLogs = [] } = data;
  const isHealthy = !kpis.maintenanceMode;

  const kpiCards = [
    { label: 'Total Users', value: kpis.totalUsers, sub: 'System accounts', icon: Users, cls: 'gold', tint: 'tint-cream', path: '/settings/users' },
    { label: 'Active Users', value: kpis.activeUsers, sub: 'Enabled logins', icon: UserCheck, cls: 'green', tint: 'tint-green', path: '/settings/users' },
    { label: 'Inactive / Locked', value: kpis.inactiveUsers, sub: 'Restricted', icon: UserX, cls: 'amber', tint: 'tint-warm', path: '/settings/users' },
    { label: 'RBAC Roles', value: kpis.totalRoles, sub: 'Access profiles', icon: ShieldCheck, cls: 'gold', tint: 'tint-cream', path: '/settings/roles' },
    { label: 'Branches', value: `${kpis.activeBranches} / ${kpis.totalBranches}`, sub: 'Active locations', icon: Store, cls: 'gold', tint: 'tint-warm', path: '/settings/branches' },
    { label: 'Recent Logins', value: kpis.recentLogins, sub: 'Last 24h', icon: KeyRound, cls: 'bronze', tint: 'tint-sand', path: '/settings/audit-logs' },
    { label: 'Last Backup', value: formatBackupTime(kpis.lastBackupDate), sub: kpis.lastBackupStatus, icon: Database, cls: kpis.lastBackupDate ? 'green' : 'amber', tint: 'tint-cream', path: '/settings/backup-restore', small: true },
    { label: 'System Status', value: isHealthy ? '● Healthy' : '● Maintenance', sub: formatUptime(kpis.uptimeSeconds), icon: Activity, cls: isHealthy ? 'green' : 'red', tint: isHealthy ? 'tint-green' : 'tint-red', path: '/settings/system', small: true },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span>Settings</span>
        <span>›</span>
        <strong>Overview</strong>
      </div>

      {/* Horizontal Settings Nav */}
      <SettingsNav />

      {/* Executive Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">Administration Dashboard</h1>
          <div className="mbd-subtitle">Central control centre — House of Tailors, Since 1977</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/settings/backup-restore')}>
            <Database size={14} color="#C49A3A" /> Run Backup
          </button>
          <button type="button" className="btn-outline" onClick={() => navigate('/settings/users')}>
            <Users size={14} color="#C49A3A" /> Manage Users
          </button>
          <button type="button" className="btn-outline" onClick={() => navigate('/settings/system')}>
            <Settings size={14} /> System Health
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: isHealthy ? '#22A03A' : '#DC2626', display: 'inline-block', marginLeft: 2 }} />
          </button>
        </div>
      </div>

      {/* 8 Full-Width Tinted KPI Cards */}
      <div className="mbm-kpi-row">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} type="button" className={`mbm-kpi ${c.tint}`} onClick={() => navigate(c.path)}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div
                  className="mbm-kpi-value"
                  style={{
                    fontSize: c.small ? '0.94rem' : '1.22rem',
                    color: c.label === 'System Status' ? (isHealthy ? '#1B7A2C' : '#B42318') : '#171717',
                  }}
                >
                  {c.value}
                </div>
                <div className="mbm-kpi-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {c.label === 'Last Backup' && kpis.lastBackupDate && <CheckCircle2 size={10} color="#1B7A2C" />}
                  {c.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Middle 2-Column Row: Company Information | Recent Audit Activities */}
      <div className="mbd-bot-grid" style={{ gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)' }}>
        {/* Company Information Card */}
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Building2 size={17} color="#9B7520" /> Company Information</h3>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/settings/company')}>
              <Edit3 size={12} /> Edit
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(185px, 0.9fr) minmax(0, 1.1fr)', gap: '1rem', alignItems: 'center' }}>
            {/* Official Atelier Visual Banner */}
            <div
              style={{
                borderRadius: 12,
                overflow: 'hidden',
                position: 'relative',
                minHeight: 170,
                backgroundImage: `linear-gradient(180deg, rgba(20,18,14,0.42) 0%, rgba(16,14,10,0.82) 100%), url(${tailorBg})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                border: '1px solid #D8C79B',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
                textAlign: 'center',
                color: '#FFFFFF',
              }}
            >
              <BrandLogo size={46} />
              <div style={{ marginTop: 8, fontWeight: 800, letterSpacing: '0.12em', fontSize: '0.88rem', color: '#F0C95A' }}>
                {settings.company_name || 'HOUSE OF TAILORS'}
              </div>
              <div style={{ fontSize: '0.62rem', letterSpacing: '0.18em', color: '#E6DFCE', marginTop: 2 }}>
                SINCE {settings.established || '1977'} • SRI LANKA
              </div>
            </div>

            {/* Company Contact Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.52rem', fontSize: '0.82rem', color: '#2E2C27' }}>
              <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#171717' }}>
                {settings.company_name} <span style={{ fontWeight: 600, color: '#7D786E', fontSize: '0.84rem' }}>(Est. {settings.established})</span>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
                <MapPin size={14} color="#9B7520" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{settings.company_address}</span>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                <Phone size={14} color="#9B7520" />
                <span>{settings.company_phone}</span>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                <Mail size={14} color="#9B7520" />
                <span>{settings.company_email}</span>
              </div>
              <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                <Globe size={14} color="#9B7520" />
                <span>{String(settings.company_website || 'www.houseoftailors.lk').replace(/^https?:\/\//, '')}</span>
              </div>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', paddingTop: '0.35rem', borderTop: '1px solid #EFECE3', fontSize: '0.77rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Coins size={13} color="#9B7520" /> <strong>Currency:</strong> {settings.default_currency}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Clock size={13} color="#9B7520" /> <strong>Timezone:</strong> {settings.timezone}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Audit Activities */}
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 7 }}><FileText size={17} color="#9B7520" /> Recent Audit Activities</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/settings/audit-logs')}>
              View All
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {recentLogs.length === 0 ? (
              <div style={{ padding: '1rem', color: '#6B6A65', fontSize: '0.82rem' }}>No audit entries recorded yet.</div>
            ) : recentLogs.slice(0, 5).map((l) => {
              const meta = auditBadgeMeta(l.module, l.action);
              const Icon = meta.icon;
              return (
                <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.62rem', borderRadius: 10, border: '1px solid #F0ECE1', background: '#FDFBF6' }}>
                  <div className={`mbd-kpi-icon ${meta.iconCls}`} style={{ width: 32, height: 32, borderRadius: 8 }}><Icon size={15} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.79rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {l.action} <span style={{ color: '#6B6A65', fontWeight: 600 }}>({l.module})</span>{l.details ? ` — ${l.details}` : ''}
                    </div>
                    <div style={{ fontSize: '0.69rem', color: '#7D786E' }}>{l.actor} • {String(l.created_at).replace('T', ' ').slice(0, 16)}</div>
                  </div>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.2rem 0.55rem', borderRadius: 999, background: meta.bg, color: meta.color, whiteSpace: 'nowrap' }}>
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Row: Active Branches | System Quick Actions */}
      <div className="mbd-bot-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)' }}>
        {/* Active Branches */}
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Store size={17} color="#9B7520" /> Active Branches ({branches.length})</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/settings/branches')}>
              View All
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: '0.65rem' }}>
            {branches.map((b) => (
              <div
                key={b.id}
                onClick={() => navigate('/settings/branches')}
                style={{
                  border: '1px solid #E9E4D8',
                  borderRadius: 12,
                  padding: '0.75rem',
                  background: '#FDFBF6',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  cursor: 'pointer',
                }}
              >
                <div className="mbd-kpi-icon gold" style={{ width: 42, height: 42, borderRadius: 10 }}>
                  <Store size={20} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#171717' }}>{b.branch_code || b.id}</div>
                  <div style={{ fontSize: '0.74rem', color: '#5D5A52', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</div>
                  <div style={{ marginTop: 4 }}>
                    <span className={`mbm-status-pill ${(b.status || 'Active').toLowerCase() === 'active' ? 'active' : 'expired'}`}>
                      <span className="mbm-status-dot" />
                      <span>{b.status || 'Active'}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* System Quick Actions */}
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Zap size={17} color="#C49A3A" /> System Quick Actions</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.65rem', flex: 1 }}>
            {[
              { title: 'Run Backup', desc: 'Create & download system backup', icon: Database, path: '/settings/backup-restore' },
              { title: 'Add User', desc: 'Create a new system user', icon: UserPlus, path: '/settings/users' },
              { title: 'Manage Roles', desc: 'Configure RBAC permissions', icon: ShieldCheck, path: '/settings/roles' },
              { title: 'System Settings', desc: 'General & module configurations', icon: Settings, path: '/settings/general' },
            ].map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.title}
                  type="button"
                  onClick={() => navigate(qa.path)}
                  style={{
                    border: '1px solid #EAE4D7',
                    borderRadius: 12,
                    background: '#FAF8F2',
                    padding: '0.95rem 0.65rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: '0.35rem',
                    cursor: 'pointer',
                    transition: 'all 0.14s ease',
                  }}
                >
                  <div className="mbd-kpi-icon gold" style={{ width: 38, height: 38 }}><Icon size={19} /></div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#171717' }}>{qa.title}</div>
                  <div style={{ fontSize: '0.68rem', color: '#6B6A65', lineHeight: 1.25 }}>{qa.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
