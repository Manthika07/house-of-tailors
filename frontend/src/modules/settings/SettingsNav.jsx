import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const SETTINGS_NAV_ITEMS = [
  { label: 'Overview', path: '/settings' },
  { label: 'Company', path: '/settings/company' },
  { label: 'Users', path: '/settings/users' },
  { label: 'Roles & RBAC', path: '/settings/roles' },
  { label: 'Branches', path: '/settings/branches' },
  { label: 'Invoice & Payment', path: '/settings/invoice-payment' },
  { label: 'Audit Logs', path: '/settings/audit-logs' },
  { label: 'Backup & Restore', path: '/settings/backup-restore' },
  { label: 'General', path: '/settings/general' },
  { label: 'Notifications', path: '/settings/notifications' },
  { label: 'System', path: '/settings/system' },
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
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {SETTINGS_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
