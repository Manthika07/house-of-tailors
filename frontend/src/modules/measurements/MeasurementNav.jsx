import {
  Archive,
  FileSpreadsheet,
  GitCompare,
  History,
  Layers,
  LayoutDashboard,
  PlusCircle,
  Ruler,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const MEASUREMENT_NAV_ITEMS = [
  { label: 'Dashboard', path: '/measurements/dashboard', icon: LayoutDashboard },
  { label: 'All Measurements', path: '/measurements', icon: Ruler },
  { label: 'Create Profile', path: '/measurements/new', icon: PlusCircle },
  { label: 'Customer Profiles', path: '/measurements/customers', icon: Users },
  { label: "Men's Garments", path: '/measurements/men', icon: User },
  { label: "Women's Garments", path: '/measurements/women', icon: Sparkles },
  { label: 'Templates', path: '/measurements/templates', icon: Layers },
  { label: 'History', path: '/measurements/history', icon: History },
  { label: 'Compare', path: '/measurements/compare', icon: GitCompare },
  { label: 'Sheets', path: '/measurements/sheets', icon: FileSpreadsheet },
  { label: 'Archived', path: '/measurements/archived', icon: Archive },
];

export default function MeasurementNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/measurements/new') return path === '/measurements/new' || path === '/measurements/create';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {MEASUREMENT_NAV_ITEMS.map((item) => {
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
