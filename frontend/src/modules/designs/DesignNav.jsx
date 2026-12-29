import { useRouter } from '../../router';
import '../orders/orders.css';

export const DESIGN_NAV_ITEMS = [
  { label: 'Catalogue Dashboard', path: '/designs/dashboard' },
  { label: 'All Designs', path: '/designs' },
  { label: 'Add New Design', path: '/designs/new' },
  { label: 'For Him', path: '/designs/for-him' },
  { label: 'For Her', path: '/designs/for-her' },
  { label: 'Collections', path: '/designs/collections' },
  { label: 'Categories', path: '/designs/categories' },
  { label: 'Fabrics', path: '/designs/fabrics' },
  { label: 'Colours', path: '/designs/colours' },
  { label: 'Gallery', path: '/designs/gallery' },
  { label: 'Featured', path: '/designs/featured' },
  { label: 'History', path: '/designs/history' },
  { label: 'Archived', path: '/designs/archived' },
];

export default function DesignNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/designs/new') return path === '/designs/new' || path === '/designs/create';
    return path === p;
  };
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {DESIGN_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
