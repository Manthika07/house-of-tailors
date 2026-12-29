import { useRouter } from '../../router';
import '../orders/orders.css';

export const MATERIAL_NAV_ITEMS = [
  { label: 'Inventory Dashboard', path: '/materials/dashboard' },
  { label: 'All Materials', path: '/materials' },
  { label: 'Add Material', path: '/materials/new' },
  { label: 'Categories', path: '/materials/categories' },
  { label: 'Stock In (GRN)', path: '/materials/stock-in' },
  { label: 'Stock Out (Issue)', path: '/materials/stock-out' },
  { label: 'Adjustments', path: '/materials/adjustments' },
  { label: 'Movement History', path: '/materials/history' },
  { label: 'Low Stock & Reorder', path: '/materials/low-stock' },
  { label: 'Purchases', path: '/materials/purchases' },
  { label: 'Locations', path: '/materials/locations' },
  { label: 'Reports', path: '/materials/reports' },
  { label: 'Archived', path: '/materials/archived' },
];

export default function MaterialNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/materials/dashboard') return path === '/materials/dashboard' || path === '/materials/overview';
    return path === p;
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {MATERIAL_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
