import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

export const EMPLOYEE_NAV_ITEMS = [
  { label: 'Dashboard', path: '/employees/dashboard' },
  { label: 'Employee List', path: '/employees' },
  { label: 'Add Employee', path: '/employees/create' },
  { label: 'Attendance', path: '/employees/attendance' },
  { label: 'Leave', path: '/employees/leave' },
  { label: 'Salaries & Payroll', path: '/employees/salaries' },
  { label: 'Tailor Performance', path: '/employees/tailor-performance' },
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
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {EMPLOYEE_NAV_ITEMS.map((item) => (
          <button key={item.path} type="button" className={`om-nav-tab ${isActive(item.path) ? 'active' : ''}`} onClick={() => navigate(item.path)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
