import {
  Activity,
  Archive,
  Clock,
  History,
  LayoutDashboard,
  PlusCircle,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../membership/membership.css';

export const ORDER_NAV_ITEMS = [
  { label: 'Order Dashboard', path: '/orders/dashboard', icon: LayoutDashboard },
  { label: 'All Orders', path: '/orders', icon: ShoppingBag },
  { label: 'Create New Order', path: '/orders/create', icon: PlusCircle },
  { label: 'Workflow & Tracking', path: '/orders/tracking/dashboard', icon: Activity },
  { label: 'Due & Overdue', path: '/orders/due', icon: Clock },
  { label: 'Order History', path: '/orders/history', icon: History },
  { label: 'Archived Orders', path: '/orders/archived', icon: Archive },
  { label: 'Categories & Pricing', path: '/orders/categories/dashboard', icon: Star },
];

export const ORDER_STATUS_FILTERS = [
  'Draft',
  'Pending',
  'Confirmed',
  'In Production',
  'Quality Checking',
  'Ready for Delivery',
  'Delivered',
  'Completed',
  'Cancelled',
];

export default function OrderNav({ activeStatus = '', onSelectStatus = null }) {
  const { path, navigate } = useRouter();

  const isActive = (itemPath) => {
    if (itemPath === '/orders/dashboard') return path === '/orders/dashboard' || path === '/orders/overview';
    if (itemPath === '/orders/create') return path === '/orders/create' || path === '/orders/new';
    if (itemPath === '/orders/due') return path === '/orders/due' || path === '/orders/overdue';
    return path === itemPath;
  };

  return (
    <div className="no-print" style={{ marginBottom: '0.85rem' }}>
      <div className="mbd-tab-bar" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem', marginBottom: onSelectStatus ? '0.5rem' : 0 }}>
        {ORDER_NAV_ITEMS.map((item) => {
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

      {onSelectStatus && (
        <div className="om-status-pills">
          <button
            type="button"
            className={`om-pill ${activeStatus === '' ? 'active' : ''}`}
            onClick={() => onSelectStatus('')}
          >
            All Statuses
          </button>
          {ORDER_STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              className={`om-pill ${activeStatus === st ? 'active' : ''}`}
              onClick={() => onSelectStatus(st)}
            >
              {st}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
