import { useRouter } from '../../router';
import '../orders/orders.css';

export const DELIVERY_NAV_ITEMS = [
  { label: 'Dashboard', path: '/deliveries/dashboard' },
  { label: 'All Deliveries', path: '/deliveries' },
  { label: 'Create Delivery', path: '/deliveries/create' },
  { label: 'Schedule', path: '/deliveries/schedule' },
  { label: 'Assign Staff', path: '/deliveries/assign-staff' },
  { label: 'Tracking', path: '/deliveries/tracking' },
  { label: 'Pickups', path: '/deliveries/pickups' },
  { label: 'Doorstep', path: '/deliveries/doorstep' },
  { label: 'Charges', path: '/deliveries/charges' },
  { label: 'History', path: '/deliveries/history' },
];

export default function DeliveryNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/deliveries/dashboard') return path === '/deliveries/dashboard' || path === '/deliveries/overview';
    if (p === '/deliveries/create') return path === '/deliveries/create' || path === '/deliveries/new';
    return path === p;
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {DELIVERY_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
