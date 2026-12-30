import {
  Archive,
  BookOpen,
  Calendar,
  CreditCard,
  History,
  LayoutDashboard,
  Ruler,
  Scissors,
  ShoppingBag,
  UserPlus,
  Users,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const CUSTOMER_NAV_ITEMS = [
  { label: 'Customer Dashboard', path: '/customers/dashboard', icon: LayoutDashboard },
  { label: 'All Customers', path: '/customers', icon: Users },
  { label: 'Add New Customer', path: '/customers/new', icon: UserPlus },
  { label: 'Customer Directory', path: '/customers/directory', icon: BookOpen },
  { label: 'Measurements', path: '/customers/measurements', icon: Ruler },
  { label: 'Customer Orders', path: '/customers/orders', icon: ShoppingBag },
  { label: 'Payments', path: '/customers/payments', icon: CreditCard },
  { label: 'Alterations', path: '/customers/alterations', icon: Scissors },
  { label: 'Appointments', path: '/customers/appointments', icon: Calendar },
  { label: 'Customer History', path: '/customers/history', icon: History },
  { label: 'Archived Customers', path: '/customers/archived', icon: Archive },
];

export default function CustomerNav() {
  const { path, navigate } = useRouter();

  const isActive = (itemPath) => {
    if (itemPath === '/customers/dashboard') return path === '/customers/dashboard' || path === '/customers/overview';
    if (itemPath === '/customers/new') return path === '/customers/new' || path === '/customers/create';
    return path === itemPath;
  };

  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {CUSTOMER_NAV_ITEMS.map((item) => {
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
