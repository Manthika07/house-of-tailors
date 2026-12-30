import {
  Award,
  CalendarCheck,
  CalendarOff,
  LayoutDashboard,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';
import '../membership/membership.css';

export const EMPLOYEE_NAV_ITEMS = [
  { label: 'Dashboard', path: '/employees/dashboard', icon: LayoutDashboard },
  { label: 'Employee List', path: '/employees', icon: Users },
  { label: 'Add Employee', path: '/employees/create', icon: UserPlus },
  { label: 'Attendance', path: '/employees/attendance', icon: CalendarCheck },
  { label: 'Leave', path: '/employees/leave', icon: CalendarOff },
  { label: 'Salaries & Payroll', path: '/employees/salaries', icon: Wallet },
  { label: 'Tailor Performance', path: '/employees/tailor-performance', icon: Award },
];

export default function EmployeeNav() {
  const { path, navigate } = useRouter();
  const isActive = (p) => {
    if (p === '/employees/dashboard') return path === '/employees/dashboard' || path === '/employees/overview';
    if (p === '/employees/create') return path === '/employees/create' || path === '/employees/new';
    if (p === '/employees') return path === '/employees';
    return path === p || path.startsWith(`${p}/`);
  };

  return (
    <div className="mbd-tab-bar no-print" style={{ overflowX: 'auto', flexWrap: 'nowrap', paddingBottom: '0.2rem' }}>
      {EMPLOYEE_NAV_ITEMS.map((item) => {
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
