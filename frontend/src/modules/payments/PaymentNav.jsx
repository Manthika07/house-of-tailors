import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CreditCard,
  FileCheck2,
  HandCoins,
  LayoutDashboard,
  Receipt,
  RotateCcw,
  Users,
  Wallet,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const PAY_ADDRESS = 'No. 195, High-Level Road, Nugegoda, Sri Lanka.';

export const PAYMENT_NAV_ITEMS = [
  { label: 'Dashboard', path: '/payments/dashboard', icon: LayoutDashboard },
  { label: 'Payment Ledger', path: '/payments/ledger', icon: BookOpen },
  { label: 'Receive Payments', path: '/payments/receive', icon: ArrowDownLeft },
  { label: 'Customer Payments', path: '/payments/customer-payments', icon: Users },
  { label: 'Advances', path: '/payments/advance', icon: Wallet },
  { label: 'Outstanding', path: '/payments/outstanding', icon: HandCoins },
  { label: 'Supplier Payments', path: '/payments/supplier-payments', icon: ArrowUpRight },
  { label: 'Refunds', path: '/payments/refunds', icon: RotateCcw },
  { label: 'Receipts', path: '/payments/receipts', icon: Receipt },
  { label: 'Reconciliation', path: '/payments/reconciliation', icon: FileCheck2 },
  { label: 'Methods', path: '/payments/methods', icon: CreditCard },
  { label: 'Reports', path: '/payments/reports', icon: BarChart3 },
];

export default function PaymentNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/payments/dashboard') return path === '/payments/dashboard' || path === '/payments/overview';
    if (p === '/payments/ledger') return path === '/payments' || path === '/payments/ledger' || path === '/payments/history' || path.startsWith('/payments/transactions/');
    if (p === '/payments/receive') return path === '/payments/receive' || path === '/payments/new';
    if (p === '/payments/outstanding') return path === '/payments/outstanding' || path === '/payments/pending';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {PAYMENT_NAV_ITEMS.map((item) => {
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
