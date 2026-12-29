import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const APPOINTMENT_NAV_ITEMS = [
  { label: 'Dashboard', path: '/appointments/dashboard' },
  { label: 'Calendar', path: '/appointments/calendar' },
  { label: 'All Appointments', path: '/appointments' },
  { label: 'Create', path: '/appointments/create' },
  { label: 'Customers', path: '/appointments/customers' },
  { label: 'Staff Availability', path: '/appointments/staff-availability' },
  { label: 'Reminders', path: '/appointments/reminders' },
  { label: 'History', path: '/appointments/history' },
];

export default function AppointmentNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/appointments/dashboard') return path === '/appointments/dashboard' || path === '/appointments/overview';
    if (p === '/appointments/create') return path === '/appointments/create' || path === '/appointments/new';
    if (p === '/appointments') return path === '/appointments';
    return path === p || path.startsWith(`${p}/`);
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {APPOINTMENT_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
