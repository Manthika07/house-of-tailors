import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const SUPPLIER_NAV_ITEMS = [
  { label: 'Dashboard', path: '/suppliers/dashboard' },
  { label: 'All Suppliers', path: '/suppliers' },
  { label: 'Add Supplier', path: '/suppliers/create' },
  { label: 'Categories', path: '/suppliers/categories' },
  { label: 'Materials', path: '/suppliers/materials' },
  { label: 'Purchase Orders', path: '/suppliers/purchase-orders' },
  { label: 'Goods Received', path: '/suppliers/goods-received' },
  { label: 'Invoices', path: '/suppliers/invoices' },
  { label: 'Payments', path: '/suppliers/payments' },
  { label: 'Performance', path: '/suppliers/performance' },
  { label: 'History', path: '/suppliers/history' },
  { label: 'Archived', path: '/suppliers/archived' },
];

export default function SupplierNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/suppliers/dashboard') return path === '/suppliers/dashboard' || path === '/suppliers/overview';
    if (p === '/suppliers/create') return path === '/suppliers/create' || path === '/suppliers/new';
    if (p === '/suppliers') return path === '/suppliers';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {SUPPLIER_NAV_ITEMS.map((item) => (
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
