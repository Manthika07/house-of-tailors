import { useRouter } from '../../router';
import '../orders/orders.css';
import './pos.css';

export const POS_ADDRESS = 'No. 195, High-Level Road, Nugegoda, Sri Lanka.';

export const POS_NAV_ITEMS = [
  { label: 'POS Dashboard', path: '/pos/dashboard' },
  { label: 'POS Terminal', path: '/pos/terminal' },
  { label: 'All Invoices', path: '/pos/invoices' },
  { label: 'Held Sales', path: '/pos/held-sales' },
  { label: 'Payment Hub', path: '/pos/payment-hub' },
  { label: 'Payments', path: '/pos/payments' },
  { label: 'Advances', path: '/pos/advance-payments/dashboard' },
  { label: 'Credit', path: '/pos/credit/dashboard' },
  { label: 'Vouchers', path: '/pos/vouchers' },
  { label: 'Discounts', path: '/pos/discounts' },
  { label: 'Tax Config', path: '/pos/taxes' },
  { label: 'Refunds', path: '/pos/refunds' },
  { label: 'Cash Register', path: '/pos/register' },
  { label: 'Cash In/Out', path: '/pos/cash-movements' },
  { label: 'Shifts', path: '/pos/shifts' },
  { label: 'Sales History', path: '/pos/history' },
  { label: 'Receipts', path: '/pos/receipts' },
];

export default function PosNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/pos/dashboard') return path === '/pos/dashboard' || path === '/pos/overview';
    if (p === '/pos/terminal') return path === '/pos' || path === '/pos/terminal' || path === '/pos/new';
    if (p === '/pos/invoices') return path === '/pos/invoices' || path.startsWith('/pos/invoices/') || path.startsWith('/pos/checkout/');
    if (p === '/pos/payments') return path === '/pos/payments' || path.startsWith('/pos/payments/');
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {POS_NAV_ITEMS.map((item) => (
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
