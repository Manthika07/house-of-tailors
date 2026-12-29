import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const REPORTS_NAV_ITEMS = [
  { label: 'Dashboard', path: '/reports/dashboard' },
  { label: 'All 20 Reports', path: '/reports' },
  { label: 'Sales', path: '/reports/sales' },
  { label: 'Profit & Loss', path: '/reports/profit-loss' },
  { label: 'Production', path: '/reports/production' },
  { label: 'Inventory', path: '/reports/inventory' },
  { label: 'Customers', path: '/reports/customers' },
  { label: 'Orders', path: '/reports/orders' },
  { label: 'Expenses', path: '/reports/expenses' },
  { label: 'Payments', path: '/reports/payments' },
  { label: 'Delivery', path: '/reports/delivery' },
  { label: 'Employees', path: '/reports/employees' },
  { label: 'Custom Builder', path: '/reports/custom' },
  { label: 'Comparison', path: '/reports/comparison' },
  { label: 'Financial Summary', path: '/reports/financial-summary' },
  { label: 'Saved', path: '/reports/saved' },
  { label: 'Scheduled', path: '/reports/scheduled' },
  { label: 'Exports', path: '/reports/exports' },
];

export default function ReportsNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/reports') return path === '/reports';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {REPORTS_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
