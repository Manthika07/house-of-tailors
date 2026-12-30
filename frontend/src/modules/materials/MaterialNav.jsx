import { useRouter } from '../../router';
import '../orders/orders.css';

export const MATERIAL_NAV_ITEMS = [
  { label: 'WMS Dashboard', path: '/inventory/dashboard' },
  { label: 'Inventory Dashboard', path: '/materials/dashboard' },
  { label: 'All Materials', path: '/materials' },
  { label: 'Add Material', path: '/materials/new' },
  { label: 'Categories', path: '/materials/categories' },
  { label: 'Warehouses', path: '/inventory/warehouses' },
  { label: 'Purchase Orders', path: '/inventory/purchases/orders' },
  { label: 'GRN Receiving', path: '/inventory/grn' },
  { label: 'Transfers', path: '/inventory/transfers' },
  { label: 'Stock In', path: '/materials/stock-in' },
  { label: 'Stock Out', path: '/materials/stock-out' },
  { label: 'Adjustments', path: '/materials/adjustments' },
  { label: 'Low Stock', path: '/materials/low-stock' },
  { label: 'Reports', path: '/materials/reports' },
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
