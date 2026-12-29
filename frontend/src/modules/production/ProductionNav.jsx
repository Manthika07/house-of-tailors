import { useRouter } from '../../router';
import '../orders/orders.css';

export const PRODUCTION_NAV_ITEMS = [
  { label: 'Production Dashboard', path: '/production/dashboard' },
  { label: 'Production Orders', path: '/production/orders' },
  { label: 'Production Schedule', path: '/production/schedule' },
  { label: 'Assign Tailor', path: '/production/assign-tailor' },
  { label: '7-Stage Tracking', path: '/production/tracking' },
  { label: 'Tailor Workload', path: '/production/workload' },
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
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {PRODUCTION_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
