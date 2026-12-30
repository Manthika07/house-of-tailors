import {
  Archive,
  FolderOpen,
  History,
  Image,
  Layers,
  LayoutDashboard,
  Palette,
  PlusCircle,
  Shirt,
  Sparkles,
  Star,
  Tag,
  User,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const DESIGN_NAV_ITEMS = [
  { label: 'Catalogue Dashboard', path: '/designs/dashboard', icon: LayoutDashboard },
  { label: 'All Designs', path: '/designs', icon: Shirt },
  { label: 'Add New Design', path: '/designs/new', icon: PlusCircle },
  { label: 'For Him', path: '/designs/for-him', icon: User },
  { label: 'For Her', path: '/designs/for-her', icon: Sparkles },
  { label: 'Collections', path: '/designs/collections', icon: FolderOpen },
  { label: 'Categories', path: '/designs/categories', icon: Tag },
  { label: 'Fabrics', path: '/designs/fabrics', icon: Layers },
  { label: 'Colours', path: '/designs/colours', icon: Palette },
  { label: 'Gallery', path: '/designs/gallery', icon: Image },
  { label: 'Featured', path: '/designs/featured', icon: Star },
  { label: 'History', path: '/designs/history', icon: History },
  { label: 'Archived', path: '/designs/archived', icon: Archive },
];

export default function DesignNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/designs/new') return path === '/designs/new' || path === '/designs/create';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {DESIGN_NAV_ITEMS.map((item) => {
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
