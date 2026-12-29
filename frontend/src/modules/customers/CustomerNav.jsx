import { useRouter } from '../../router';
import '../orders/orders.css';

export const CUSTOMER_NAV_ITEMS = [
  { label: 'Customer Dashboard', path: '/customers/dashboard' },
  { label: 'All Customers', path: '/customers' },
  { label: 'Add New Customer', path: '/customers/new' },
  { label: 'Customer Directory', path: '/customers/directory' },
  { label: 'Measurements', path: '/customers/measurements' },
  { label: 'Customer Orders', path: '/customers/orders' },
  { label: 'Payments', path: '/customers/payments' },
  { label: 'Alterations', path: '/customers/alterations' },
  { label: 'Appointments', path: '/customers/appointments' },
  { label: 'Customer History', path: '/customers/history' },
  { label: 'Archived Customers', path: '/customers/archived' },
];

export default function CustomerNav() {
  const { path, navigate } = useRouter();

  const isActive = (itemPath) => {
    if (itemPath === '/customers/dashboard') return path === '/customers/dashboard' || path === '/customers/overview';
    if (itemPath === '/customers/new') return path === '/customers/new' || path === '/customers/create';
    return path === itemPath;
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {CUSTOMER_NAV_ITEMS.map((item) => (
          <button
            key={item.path}
            type="button"
            className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
