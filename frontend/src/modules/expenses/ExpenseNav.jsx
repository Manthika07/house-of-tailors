import {
  Archive,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  Plus,
  Receipt,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const EXPENSE_NAV_ITEMS = [
  { label: 'Dashboard', path: '/expenses/dashboard', icon: LayoutDashboard },
  { label: 'Expense List', path: '/expenses', icon: FileText },
  { label: 'Add Expense', path: '/expenses/create', icon: Plus },
  { label: 'Categories', path: '/expenses/categories', icon: Layers },
  { label: 'Receipts', path: '/expenses/receipts', icon: Receipt },
  { label: 'Approvals', path: '/expenses/approvals', icon: CheckCircle2 },
  { label: 'Payments', path: '/expenses/payments', icon: CreditCard },
  { label: 'Reports', path: '/expenses/reports', icon: BarChart3 },
  { label: 'History', path: '/expenses/history', icon: History },
  { label: 'Archived', path: '/expenses/archived', icon: Archive },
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
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {EXPENSE_NAV_ITEMS.map((item) => {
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
