import { useRouter } from '../../router';

export const ORDER_NAV_ITEMS = [
  { label: 'Order Dashboard', path: '/orders/dashboard' },
  { label: 'All Orders', path: '/orders' },
  { label: 'Create New Order', path: '/orders/create' },
  { label: 'Workflow & Tracking', path: '/orders/tracking/dashboard' },
  { label: 'Due & Overdue', path: '/orders/due' },
  { label: 'Order History', path: '/orders/history' },
  { label: 'Archived Orders', path: '/orders/archived' },
  { label: '★ Categories & Pricing', path: '/orders/categories/dashboard' },
];

export const ORDER_STATUS_FILTERS = [
  'Draft',
  'Pending',
  'Confirmed',
  'In Production',
  'Quality Checking',
  'Ready for Delivery',
  'Delivered',
  'Completed',
  'Cancelled',
];

export default function OrderNav({ activeStatus = '', onSelectStatus = null }) {
  const { path, navigate } = useRouter();

  const isActive = (itemPath) => {
    if (itemPath === '/orders/dashboard') return path === '/orders/dashboard' || path === '/orders/overview';
    if (itemPath === '/orders/create') return path === '/orders/create' || path === '/orders/new';
    if (itemPath === '/orders/due') return path === '/orders/due' || path === '/orders/overdue';
    return path === itemPath;
  };

  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {ORDER_NAV_ITEMS.map((item) => (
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

      {onSelectStatus && (
        <div className="om-status-pills">
          <button
            type="button"
            className={`om-pill ${activeStatus === '' ? 'active' : ''}`}
            onClick={() => onSelectStatus('')}
          >
            All Statuses
          </button>
          {ORDER_STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              className={`om-pill ${activeStatus === st ? 'active' : ''}`}
              onClick={() => onSelectStatus(st)}
            >
              {st}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
