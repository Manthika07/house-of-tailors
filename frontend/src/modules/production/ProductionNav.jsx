import {
  Activity,
  Calendar,
  ClipboardList,
  LayoutDashboard,
  UserCheck,
  Users,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const PRODUCTION_NAV_ITEMS = [
  { label: 'Production Dashboard', path: '/production/dashboard', icon: LayoutDashboard },
  { label: 'Production Orders', path: '/production/orders', icon: ClipboardList },
  { label: 'Production Schedule', path: '/production/schedule', icon: Calendar },
  { label: 'Assign Tailor', path: '/production/assign-tailor', icon: UserCheck },
  { label: '7-Stage Tracking', path: '/production/tracking', icon: Activity },
  { label: 'Tailor Workload', path: '/production/workload', icon: Users },
];

export default function ProductionNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/production/dashboard') return path === '/production/dashboard' || path === '/production/overview';
    if (p === '/production/orders') return path === '/production/orders' || path === '/production';
    if (p === '/production/assign-tailor') return path === '/production/assign-tailor' || path === '/production/assign';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {PRODUCTION_NAV_ITEMS.map((item) => {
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
