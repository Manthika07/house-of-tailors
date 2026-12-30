import {
  Calendar,
  Coins,
  History,
  Home,
  LayoutDashboard,
  MapPin,
  Package,
  PlusCircle,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const DELIVERY_NAV_ITEMS = [
  { label: 'Dashboard', path: '/deliveries/dashboard', icon: LayoutDashboard },
  { label: 'All Deliveries', path: '/deliveries', icon: Truck },
  { label: 'Create Delivery', path: '/deliveries/create', icon: PlusCircle },
  { label: 'Schedule', path: '/deliveries/schedule', icon: Calendar },
  { label: 'Assign Staff', path: '/deliveries/assign-staff', icon: UserCheck },
  { label: 'Tracking', path: '/deliveries/tracking', icon: MapPin },
  { label: 'Pickups', path: '/deliveries/pickups', icon: Package },
  { label: 'Doorstep', path: '/deliveries/doorstep', icon: Home },
  { label: 'Charges', path: '/deliveries/charges', icon: Coins },
  { label: 'History', path: '/deliveries/history', icon: History },
];

export default function DeliveryNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/deliveries/dashboard') return path === '/deliveries/dashboard' || path === '/deliveries/overview';
    if (p === '/deliveries/create') return path === '/deliveries/create' || path === '/deliveries/new';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {DELIVERY_NAV_ITEMS.map((item) => {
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
