import { useRouter } from '../../router';
import '../orders/orders.css';

export const MEASUREMENT_NAV_ITEMS = [
  { label: 'Dashboard', path: '/measurements/dashboard' },
  { label: 'All Measurements', path: '/measurements' },
  { label: 'Create Profile', path: '/measurements/new' },
  { label: 'Customer Profiles', path: '/measurements/customers' },
  { label: "Men's Garments", path: '/measurements/men' },
  { label: "Women's Garments", path: '/measurements/women' },
  { label: 'Templates', path: '/measurements/templates' },
  { label: 'History', path: '/measurements/history' },
  { label: 'Compare', path: '/measurements/compare' },
  { label: 'Sheets', path: '/measurements/sheets' },
  { label: 'Archived', path: '/measurements/archived' },
];

export default function MeasurementNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/measurements/new') return path === '/measurements/new' || path === '/measurements/create';
    return path === p;
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {MEASUREMENT_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
