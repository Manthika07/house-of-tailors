import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const EXPENSE_NAV_ITEMS = [
  { label: 'Dashboard', path: '/expenses/dashboard' },
  { label: 'Expense List', path: '/expenses' },
  { label: 'Add Expense', path: '/expenses/create' },
  { label: 'Categories', path: '/expenses/categories' },
  { label: 'Receipts', path: '/expenses/receipts' },
  { label: 'Approvals', path: '/expenses/approvals' },
  { label: 'Payments', path: '/expenses/payments' },
  { label: 'Reports', path: '/expenses/reports' },
  { label: 'History', path: '/expenses/history' },
  { label: 'Archived', path: '/expenses/archived' },
];

export default function ExpenseNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/expenses/dashboard') return path === '/expenses/dashboard' || path === '/expenses/overview';
    if (p === '/expenses/create') return path === '/expenses/create' || path === '/expenses/new';
    if (p === '/expenses') return path === '/expenses';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {EXPENSE_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
