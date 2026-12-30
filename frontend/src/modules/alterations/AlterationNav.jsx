import {
  Activity,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  History,
  LayoutDashboard,
  PlusCircle,
  Scissors,
  UserCheck,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../membership/membership.css';

export const ALTERATION_NAV_ITEMS = [
  { label: 'Dashboard', path: '/alterations/dashboard', icon: LayoutDashboard },
  { label: 'All Alterations', path: '/alterations', icon: Scissors },
  { label: 'Create Alteration', path: '/alterations/create', icon: PlusCircle },
  { label: 'Assessment', path: '/alterations/assessment', icon: ClipboardCheck },
  { label: 'Assign Tailor', path: '/alterations/assign-tailor', icon: UserCheck },
  { label: 'Tracking', path: '/alterations/tracking', icon: Activity },
  { label: 'Charges', path: '/alterations/charges', icon: Coins },
  { label: 'Schedule', path: '/alterations/schedule', icon: Calendar },
  { label: 'Quality Inspection', path: '/alterations/quality-inspection', icon: CheckCircle2 },
  { label: 'History', path: '/alterations/history', icon: History },
];

export default function AlterationNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/alterations/create') return path === '/alterations/create' || path === '/alterations/new';
    return path === p;
  };
  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {ALTERATION_NAV_ITEMS.map((item) => {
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
