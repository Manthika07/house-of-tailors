import {
  BarChart3,
  Bookmark,
  CalendarClock,
  CreditCard,
  Download,
  Factory,
  GitCompare,
  Layers,
  LayoutDashboard,
  Package,
  PieChart,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const REPORTS_NAV_ITEMS = [
  { label: 'Dashboard', path: '/reports/dashboard', icon: LayoutDashboard },
  { label: 'All 20 Reports', path: '/reports', icon: Layers },
  { label: 'Sales', path: '/reports/sales', icon: TrendingUp },
  { label: 'Profit & Loss', path: '/reports/profit-loss', icon: PieChart },
  { label: 'Production', path: '/reports/production', icon: Factory },
  { label: 'Inventory', path: '/reports/inventory', icon: Package },
  { label: 'Customers', path: '/reports/customers', icon: Users },
  { label: 'Orders', path: '/reports/orders', icon: ShoppingBag },
  { label: 'Expenses', path: '/reports/expenses', icon: Wallet },
  { label: 'Payments', path: '/reports/payments', icon: CreditCard },
  { label: 'Delivery', path: '/reports/delivery', icon: Truck },
  { label: 'Employees', path: '/reports/employees', icon: UserCheck },
  { label: 'Custom Builder', path: '/reports/custom', icon: SlidersHorizontal },
  { label: 'Comparison', path: '/reports/comparison', icon: GitCompare },
  { label: 'Financial Summary', path: '/reports/financial-summary', icon: Receipt },
  { label: 'Saved', path: '/reports/saved', icon: Bookmark },
  { label: 'Scheduled', path: '/reports/scheduled', icon: CalendarClock },
  { label: 'Exports', path: '/reports/exports', icon: Download },
];

export default function ReportsNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/reports') return path === '/reports';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {REPORTS_NAV_ITEMS.map((item) => {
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
