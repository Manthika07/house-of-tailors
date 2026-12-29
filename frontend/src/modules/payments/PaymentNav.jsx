import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const PAY_ADDRESS = 'No. 195, High-Level Road, Nugegoda, Sri Lanka.';

export const PAYMENT_NAV_ITEMS = [
  { label: 'Dashboard', path: '/payments/dashboard' },
  { label: 'Payment Ledger', path: '/payments/ledger' },
  { label: 'Receive Payments', path: '/payments/receive' },
  { label: 'Customer Payments', path: '/payments/customer-payments' },
  { label: 'Advances', path: '/payments/advance' },
  { label: 'Outstanding', path: '/payments/outstanding' },
  { label: 'Supplier Payments', path: '/payments/supplier-payments' },
  { label: 'Refunds', path: '/payments/refunds' },
  { label: 'Receipts', path: '/payments/receipts' },
  { label: 'Reconciliation', path: '/payments/reconciliation' },
  { label: 'Methods', path: '/payments/methods' },
  { label: 'Reports', path: '/payments/reports' },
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
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {PAYMENT_NAV_ITEMS.map((item) => (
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
