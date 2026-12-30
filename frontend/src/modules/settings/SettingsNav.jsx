import {
  Bell,
  Building2,
  Database,
  FileText,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Users,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const SETTINGS_NAV_ITEMS = [
  { label: 'Overview', path: '/settings', icon: LayoutDashboard },
  { label: 'Company', path: '/settings/company', icon: Building2 },
  { label: 'Users', path: '/settings/users', icon: Users },
  { label: 'Roles & RBAC', path: '/settings/roles', icon: ShieldCheck },
  { label: 'Branches', path: '/settings/branches', icon: Store },
  { label: 'Invoice & Payment', path: '/settings/invoice-payment', icon: Receipt },
  { label: 'Audit Logs', path: '/settings/audit-logs', icon: FileText },
  { label: 'Backup & Restore', path: '/settings/backup-restore', icon: Database },
  { label: 'General', path: '/settings/general', icon: SlidersHorizontal },
  { label: 'Notifications', path: '/settings/notifications', icon: Bell },
  { label: 'System', path: '/settings/system', icon: Settings },
];

export default function SettingsNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/settings') return path === '/settings';
    if (p === '/settings/invoice-payment') return path === '/settings/invoice-payment' || path === '/settings/billing';
    if (p === '/settings/audit-logs') return path === '/settings/audit-logs' || path === '/settings/audit';
    if (p === '/settings/backup-restore') return path === '/settings/backup-restore' || path === '/settings/backup';
    return path === p || path.startsWith(`${p}/`);
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {SETTINGS_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.path}
            type="button"
            className={`mbd-tab ${isActive(item.path) ? 'active' : ''}`}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => navigate(item.path)}
          >
            <Icon size={13} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
