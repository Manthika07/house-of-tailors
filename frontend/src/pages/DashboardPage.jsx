import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Factory,
  Home,
  Layers,
  LogOut,
  Menu,
  PlusCircle,
  Ruler,
  Scissors,
  Search,
  Settings,
  Shirt,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import tailorBg from '../assets/tailor-bg.jpg';
import './DashboardPage.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'measurements', label: 'Measurements', icon: Ruler },
  { id: 'designs', label: 'Designs & Styles', icon: Shirt },
  {
    id: 'materials',
    label: 'Materials & Stock',
    icon: Layers,
    children: ['Fabric Inventory', 'Trims & Buttons', 'Suppliers'],
  },
  {
    id: 'production',
    label: 'Production',
    icon: Factory,
    children: ['Cutting Queue', 'Stitching Floor', 'Quality Check'],
  },
  { id: 'alterations', label: 'Alterations', icon: Scissors },
  { id: 'deliveries', label: 'Deliveries', icon: Truck },
  {
    id: 'reports',
    label: 'Reports',
    icon: BarChart3,
    children: ['Sales Summary', 'Order Turnaround'],
  },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const FALLBACK_DATA = {
  stats: {
    totalOrders: 248,
    monthlyGrowth: '+12% This Month',
    inProduction: 86,
    readyForDelivery: 52,
    totalCustomers: 1296,
  },
  orderStatus: [
    { label: 'In Production', count: 86, percentage: 34.7, color: '#B48728' },
    { label: 'Ready for Delivery', count: 52, percentage: 21.0, color: '#3B9B3F' },
    { label: 'Completed', count: 92, percentage: 37.1, color: '#2F8BE6' },
    { label: 'Alteration', count: 18, percentage: 7.3, color: '#A8ADB5' },
  ],
  monthlyOrders: [
    { month: 'Jul', count: 62 },
    { month: 'Aug', count: 95 },
    { month: 'Sep', count: 124 },
    { month: 'Oct', count: 155 },
    { month: 'Nov', count: 182 },
    { month: 'Dec', count: 230 },
  ],
  recentOrders: [
    {
      orderNo: 'HOT-2026-1048',
      customer: 'Nimal Perera',
      item: 'Formal Suit (2-Piece)',
      status: 'In Production',
      dueDate: '2027-01-05',
    },
    {
      orderNo: 'HOT-2026-1047',
      customer: 'Tharushi Silva',
      item: 'Designer Dress',
      status: 'Ready for Delivery',
      dueDate: '2027-01-02',
    },
    {
      orderNo: 'HOT-2026-1046',
      customer: 'Ruwan Karunaratne',
      item: 'Formal Trousers',
      status: 'In Production',
      dueDate: '2027-01-06',
    },
    {
      orderNo: 'HOT-2026-1045',
      customer: 'Malsha Jayasinghe',
      item: 'Blouse (Custom)',
      status: 'Completed',
      dueDate: '2026-12-29',
    },
  ],
};

function OrderStatusDonut({ segments, total }) {
  const size = 156;
  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = 3;

  let cumulative = 0;
  const arcs = segments.map((seg) => {
    const segLen = (seg.percentage / 100) * circumference;
    const dashArray = `${Math.max(segLen - gap, 0)} ${circumference}`;
    const dashOffset = -cumulative;
    cumulative += segLen;
    return { ...seg, dashArray, dashOffset };
  });

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
            />
          ))}
        </g>
      </svg>
      <div className="donut-center">
        <span className="donut-total">{total}</span>
        <span className="donut-label">Orders</span>
      </div>
    </div>
  );
}

export default function DashboardPage({ user, onLogout }) {
  const [data, setData] = useState(FALLBACK_DATA);
  const [activeNav, setActiveNav] = useState('dashboard');
  const [expandedMenus, setExpandedMenus] = useState({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const token =
      localStorage.getItem('hot_token') || sessionStorage.getItem('hot_token');
    if (!token) return;

    fetch('/api/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.stats) setData(json);
      })
      .catch(() => {
        // Keep fallback data if request fails
      });
  }, []);

  const firstName = useMemo(() => {
    if (user?.firstName) return user.firstName;
    if (user?.fullName) return user.fullName.split(' ')[0];
    return 'Sinethyaa';
  }, [user]);

  const initials = useMemo(() => {
    if (user?.initials) return user.initials;
    if (user?.fullName) {
      return user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    }
    return 'SK';
  }, [user]);

  function toggleSubmenu(id) {
    setExpandedMenus((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function triggerQuickAction(label) {
    setToastMessage(`${label} workspace will open here.`);
    window.clearTimeout(window.__hotToastTimer);
    window.__hotToastTimer = window.setTimeout(() => setToastMessage(''), 2800);
  }

  function getStatusClass(status) {
    if (status === 'In Production') return 'status-pill status-production';
    if (status === 'Ready for Delivery') return 'status-pill status-ready';
    if (status === 'Completed') return 'status-pill status-completed';
    return 'status-pill';
  }

  return (
    <div className={`dash-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Left Dark Sidebar */}
      <aside className="dash-sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <BrandLogo size={48} />
          <div className="sidebar-brand-title">HOUSE OF TAILORS</div>
          <div className="sidebar-brand-since">SINCE 1977</div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            const hasChildren = Boolean(item.children);
            const isExpanded = Boolean(expandedMenus[item.id]);

            return (
              <div key={item.id} className="nav-group">
                <button
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    setActiveNav(item.id);
                    if (hasChildren) toggleSubmenu(item.id);
                  }}
                >
                  <span className="nav-item-left">
                    <Icon size={18} strokeWidth={1.85} />
                    <span>{item.label}</span>
                  </span>
                  {hasChildren && (
                    <ChevronDown
                      size={16}
                      className={`nav-chevron ${isExpanded ? 'rotated' : ''}`}
                    />
                  )}
                </button>

                {hasChildren && isExpanded && (
                  <div className="nav-submenu">
                    {item.children.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        className="nav-subitem"
                        onClick={() => triggerQuickAction(sub)}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Main Area */}
      <div className="dash-main-wrap">
        {/* Top Bar */}
        <header className="dash-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label="Toggle navigation sidebar"
            >
              <Menu size={20} />
            </button>
            <h1 className="topbar-title">Tailoring Management System</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              aria-label="Search"
              onClick={() => triggerQuickAction('Global Search')}
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Notifications"
              onClick={() => triggerQuickAction('Notifications')}
            >
              <Bell size={19} />
            </button>

            <div className="profile-dropdown-wrap">
              <button
                type="button"
                className="profile-trigger"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
              >
                <span className="profile-avatar">{initials}</span>
                <span className="profile-meta">
                  <span className="profile-name">
                    {user?.fullName || 'Sinethyaa K.'}
                  </span>
                  <span className="profile-role">{user?.role || 'Admin'}</span>
                </span>
                <ChevronDown size={15} className="profile-chevron" />
              </button>

              {profileMenuOpen && (
                <div className="profile-menu">
                  <button
                    type="button"
                    className="profile-menu-item logout-item"
                    onClick={onLogout}
                  >
                    <LogOut size={16} />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="dash-content">
          {toastMessage && (
            <div className="dash-toast" role="status">
              {toastMessage}
            </div>
          )}

          {/* Welcome Hero Banner */}
          <section className="hero-banner">
            <img
              src={tailorBg}
              alt=""
              className="hero-banner-bg"
              aria-hidden="true"
            />
            <div className="hero-banner-overlay" />
            <div className="hero-banner-text">
              <h2>Welcome Back, {firstName}! 👋</h2>
              <p>House of Tailors Tailoring Management System</p>
            </div>
          </section>

          {/* 4 KPI Stat Cards */}
          <section className="kpi-grid" aria-label="Key metrics">
            <div className="kpi-card kpi-orders">
              <div className="kpi-icon-box icon-gold">
                <ClipboardList size={22} strokeWidth={1.9} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">Total Orders</div>
                <div className="kpi-value">{data.stats.totalOrders}</div>
                <div className="kpi-growth">↑ {data.stats.monthlyGrowth}</div>
              </div>
            </div>

            <div className="kpi-card kpi-production">
              <div className="kpi-icon-box icon-amber">
                <Factory size={22} strokeWidth={1.9} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">In Production</div>
                <div className="kpi-value">{data.stats.inProduction}</div>
              </div>
            </div>

            <div className="kpi-card kpi-ready">
              <div className="kpi-icon-box icon-green">
                <CheckSquare size={22} strokeWidth={1.9} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">Ready for Delivery</div>
                <div className="kpi-value">{data.stats.readyForDelivery}</div>
              </div>
            </div>

            <div className="kpi-card kpi-customers">
              <div className="kpi-icon-box icon-purple">
                <Users size={22} strokeWidth={1.9} />
              </div>
              <div className="kpi-info">
                <div className="kpi-label">Total Customers</div>
                <div className="kpi-value">
                  {data.stats.totalCustomers.toLocaleString()}
                </div>
              </div>
            </div>
          </section>

          {/* Middle Analytics & Quick Actions */}
          <section className="mid-grid">
            {/* Order Status Donut */}
            <div className="panel-card">
              <h3 className="panel-title">Order Status</h3>
              <div className="order-status-body">
                <OrderStatusDonut
                  segments={data.orderStatus}
                  total={data.stats.totalOrders}
                />
                <ul className="status-legend">
                  {data.orderStatus.map((item) => (
                    <li key={item.label} className="legend-row">
                      <span className="legend-left">
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="legend-val">
                        {item.count} ({item.percentage.toFixed(1)}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Monthly Orders Bar Chart */}
            <div className="panel-card">
              <h3 className="panel-title">Monthly Orders</h3>
              <div className="bar-chart-wrap">
                <div className="bar-y-axis">
                  {[250, 200, 150, 100, 50, 0].map((tick) => (
                    <div key={tick} className="y-tick-row">
                      <span className="y-tick-label">{tick}</span>
                      <span className="y-tick-line" />
                    </div>
                  ))}
                </div>
                <div className="bar-columns">
                  {data.monthlyOrders.map((item) => {
                    const heightPct = Math.min((item.count / 250) * 100, 100);
                    return (
                      <div key={item.month} className="bar-col">
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ height: `${heightPct}%` }}
                            title={`${item.month}: ${item.count} orders`}
                          />
                        </div>
                        <span className="bar-month">{item.month}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="panel-card">
              <h3 className="panel-title">Quick Actions</h3>
              <div className="quick-actions-list">
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => triggerQuickAction('New Order')}
                >
                  <PlusCircle size={19} className="qa-icon" />
                  <span>New Order</span>
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => triggerQuickAction('New Customer')}
                >
                  <UserPlus size={19} className="qa-icon" />
                  <span>New Customer</span>
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => triggerQuickAction('Add Measurement')}
                >
                  <Ruler size={19} className="qa-icon" />
                  <span>Add Measurement</span>
                </button>
                <button
                  type="button"
                  className="quick-action-btn"
                  onClick={() => triggerQuickAction('Create Alteration')}
                >
                  <Scissors size={19} className="qa-icon" />
                  <span>Create Alteration</span>
                </button>
              </div>
            </div>
          </section>

          {/* Bottom Recent Orders & Promo Card */}
          <section className="bottom-grid">
            <div className="panel-card recent-orders-card">
              <div className="panel-header-row">
                <h3 className="panel-title">Recent Orders</h3>
                <button
                  type="button"
                  className="view-all-link"
                  onClick={() => setActiveNav('orders')}
                >
                  View All Orders →
                </button>
              </div>

              <div className="table-scroll">
                <table className="orders-table">
                  <thead>
                    <tr>
                      <th>Order No.</th>
                      <th>Customer</th>
                      <th>Item / Style</th>
                      <th>Status</th>
                      <th>Due Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((order) => (
                      <tr key={order.orderNo}>
                        <td className="order-no-cell">{order.orderNo}</td>
                        <td>{order.customer}</td>
                        <td>{order.item}</td>
                        <td>
                          <span className={getStatusClass(order.status)}>
                            {order.status}
                          </span>
                        </td>
                        <td>{order.dueDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="promo-card">
              <img
                src={tailorBg}
                alt=""
                className="promo-bg-img"
                aria-hidden="true"
              />
              <div className="promo-overlay" />
              <div className="promo-content">
                <p>
                  Premium Tailoring
                  <br />
                  &amp; Personalised Care
                  <br />
                  Since 1977
                </p>
                <span className="promo-gold-bar" />
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
