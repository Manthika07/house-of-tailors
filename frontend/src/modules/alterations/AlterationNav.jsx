import { useRouter } from '../../router';
import '../orders/orders.css';

export const ALTERATION_NAV_ITEMS = [
  { label: 'Dashboard', path: '/alterations/dashboard' },
  { label: 'All Alterations', path: '/alterations' },
  { label: 'Create Alteration', path: '/alterations/create' },
  { label: 'Assessment', path: '/alterations/assessment' },
  { label: 'Assign Tailor', path: '/alterations/assign-tailor' },
  { label: 'Tracking', path: '/alterations/tracking' },
  { label: 'Charges', path: '/alterations/charges' },
  { label: 'Schedule', path: '/alterations/schedule' },
  { label: 'Quality Inspection', path: '/alterations/quality-inspection' },
  { label: 'History', path: '/alterations/history' },
];

export default function AlterationNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/alterations/create') return path === '/alterations/create' || path === '/alterations/new';
    return path === p;
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {ALTERATION_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
