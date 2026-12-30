import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Layers,
  LayoutDashboard,
  PackageCheck,
  PlusCircle,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Warehouse,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const MATERIAL_NAV_ITEMS = [
  { label: 'WMS Dashboard', path: '/inventory/dashboard', icon: Warehouse },
  { label: 'Inventory Dashboard', path: '/materials/dashboard', icon: LayoutDashboard },
  { label: 'All Materials', path: '/materials', icon: Boxes },
  { label: 'Add Material', path: '/materials/new', icon: PlusCircle },
  { label: 'Categories', path: '/materials/categories', icon: Tag },
  { label: 'Warehouses', path: '/inventory/warehouses', icon: Warehouse },
  { label: 'Purchase Orders', path: '/inventory/purchases/orders', icon: ShoppingCart },
  { label: 'GRN Receiving', path: '/inventory/grn', icon: PackageCheck },
  { label: 'Transfers', path: '/inventory/transfers', icon: ArrowLeftRight },
  { label: 'Stock In', path: '/materials/stock-in', icon: ArrowDownLeft },
  { label: 'Stock Out', path: '/materials/stock-out', icon: ArrowUpRight },
  { label: 'Adjustments', path: '/materials/adjustments', icon: SlidersHorizontal },
  { label: 'Low Stock', path: '/materials/low-stock', icon: AlertTriangle },
  { label: 'Reports', path: '/materials/reports', icon: BarChart3 },
];

export default function MaterialNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/materials/dashboard') return path === '/materials/dashboard' || path === '/materials/overview';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {MATERIAL_NAV_ITEMS.map((item) => {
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
