import {
  Archive,
  Award,
  CreditCard,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  PackageCheck,
  Plus,
  ShoppingCart,
  Store,
  Tag,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const SUPPLIER_NAV_ITEMS = [
  { label: 'Dashboard', path: '/suppliers/dashboard', icon: LayoutDashboard },
  { label: 'All Suppliers', path: '/suppliers', icon: Store },
  { label: 'Add Supplier', path: '/suppliers/create', icon: Plus },
  { label: 'Categories', path: '/suppliers/categories', icon: Tag },
  { label: 'Materials', path: '/suppliers/materials', icon: Layers },
  { label: 'Purchase Orders', path: '/suppliers/purchase-orders', icon: ShoppingCart },
  { label: 'Goods Received', path: '/suppliers/goods-received', icon: PackageCheck },
  { label: 'Invoices', path: '/suppliers/invoices', icon: FileText },
  { label: 'Payments', path: '/suppliers/payments', icon: CreditCard },
  { label: 'Performance', path: '/suppliers/performance', icon: Award },
  { label: 'History', path: '/suppliers/history', icon: History },
  { label: 'Archived', path: '/suppliers/archived', icon: Archive },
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
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {SUPPLIER_NAV_ITEMS.map((item) => {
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
