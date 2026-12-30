import { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Crown,
  DollarSign,
  Factory,
  Home,
  Layers,
  LogOut,
  Menu,
  PackageCheck,
  Receipt,
  Ruler,
  Scissors,
  Search,
  Settings,
  Shirt,
  Store,
  Tag,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useRouter } from '../router';
import { MODULE_SCREENS } from '../routes/screenInventory';

const SIDEBAR_MODULES = [
  { label: 'Dashboard', path: '/dashboard', icon: Home },
  { label: 'Orders', path: '/orders', icon: ClipboardList },
  { label: 'Customers', path: '/customers', icon: Users },
  { label: 'Measurements', path: '/measurements', icon: Ruler },
  { label: 'Designs & Styles', path: '/designs', icon: Shirt },
  { label: 'Materials & Stock', path: '/materials', icon: Layers },
  { label: 'Production', path: '/production', icon: Factory },
  { label: 'Alterations', path: '/alterations', icon: Scissors },
  { label: 'Deliveries', path: '/deliveries', icon: Truck },
  { label: 'POS & Billing', path: '/pos', icon: Receipt },
  { label: 'Payments', path: '/payments', icon: CreditCard },
  { label: 'Suppliers', path: '/suppliers', icon: Store },
  { label: 'Employees', path: '/employees', icon: UserCog },
  { label: 'Expenses', path: '/expenses', icon: DollarSign },
  { label: 'Reports & Analytics', path: '/reports', icon: BarChart3 },
  { label: 'Appointments', path: '/appointments', icon: Calendar },
  { label: 'Settings', path: '/settings', icon: Settings },
  { section: 'CUSTOMER GROWTH & RETENTION' },
  { label: 'Promotions', path: '/promotions', icon: Tag },
  { label: 'Loyalty', path: '/loyalty', icon: Award },
  { label: 'Membership', path: '/membership', icon: Crown },
];

export default function LayoutShell({ user, onLogout, children }) {
  const { path, navigate } = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const mod of MODULE_SCREENS) {
      for (const scr of mod.screens) {
        if (
          !scr.path.includes(':') &&
          (scr.title.toLowerCase().includes(q) || mod.module.toLowerCase().includes(q))
        ) {
          results.push({ module: mod.module, title: scr.title, path: scr.path });
        }
      }
    }
    return results.slice(0, 8);
  }, [searchQuery]);

  const activeModule = useMemo(() => {
    if (path === '/' || path.startsWith('/dashboard') || path === '/screens') return '/dashboard';
    if (path.startsWith('/inventory')) return '/materials';
    const found = SIDEBAR_MODULES.find((m) => m.path && m.path !== '/dashboard' && path.startsWith(m.path));
    return found ? found.path : '/dashboard';
  }, [path]);

  const breadcrumbs = useMemo(() => {
    const parts = path.split('/').filter(Boolean);
    if (parts.length === 0) return [{ label: 'Dashboard', path: '/dashboard' }];
    return parts.map((p, idx) => ({
      label: p.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      path: '/' + parts.slice(0, idx + 1).join('/'),
    }));
  }, [path]);

  return (
    <div className={`hot-shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className="hot-sidebar">
        <div className="hot-brand" onClick={() => navigate('/dashboard')}>
          <BrandLogo size={46} />
          <div className="hot-brand-title">HOUSE OF TAILORS</div>
          <div className="hot-brand-since">SINCE 1977</div>
        </div>

        <nav className="hot-nav-scroll" aria-label="Primary modules">
          {SIDEBAR_MODULES.map((mod, idx) => {
            if (mod.section) {
              return (
                <div
                  key={`sec-${idx}`}
                  style={{
                    fontSize: '0.6rem',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: '#C49A3A',
                    padding: '0.8rem 0.9rem 0.3rem',
                    marginTop: '0.35rem',
                    borderTop: '1px solid #2A2823',
                  }}
                >
                  {collapsed ? '•••' : mod.section}
                </div>
              );
            }
            const Icon = mod.icon;
            const isActive = activeModule === mod.path;
            const showMembershipSubs = mod.path === '/membership' && isActive && !collapsed;
            return (
              <div key={mod.path}>
                <button
                  type="button"
                  className={`hot-nav-btn ${isActive ? 'active' : ''}`}
                  onClick={() => navigate(mod.path === '/promotions' ? '/promotions/dashboard' : mod.path === '/loyalty' ? '/loyalty/dashboard' : mod.path === '/membership' ? '/membership/dashboard' : mod.path)}
                >
                  <Icon size={17} strokeWidth={1.85} />
                  <span>{mod.label}</span>
                </button>
                {showMembershipSubs && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.12rem', padding: '0.25rem 0 0.35rem 1.85rem' }}>
                    {[
                      ['Dashboard', '/membership/dashboard'],
                      ['All Members', '/membership/members'],
                      ['Register Member', '/membership/register'],
                      ['Membership Plans', '/membership/plans'],
                      ['Membership Tiers', '/membership/tiers'],
                      ['Membership Cards', '/membership/cards'],
                      ['Renewals', '/membership/renewals'],
                      ['Approvals', '/membership/approvals'],
                      ['Automation & Fraud', '/membership/automation'],
                      ['Family & Corporate', '/membership/family-corporate'],
                      ['Referrals', '/membership/referrals'],
                      ['Settings', '/membership/settings'],
                    ].map(([lbl, subPath]) => {
                      const subActive = subPath === '/membership/cards' ? path.startsWith('/membership/cards') : path === subPath;
                      return (
                        <button
                          key={subPath}
                          type="button"
                          onClick={() => navigate(subPath)}
                          style={{
                            textAlign: 'left',
                            background: 'transparent',
                            border: 0,
                            color: subActive ? '#C49A3A' : '#B8B3A7',
                            fontSize: '0.73rem',
                            fontWeight: subActive ? 700 : 500,
                            padding: '0.28rem 0.5rem',
                            borderRadius: 6,
                            cursor: 'pointer',
                          }}
                        >
                          {subActive ? '• ' : ''}{lbl}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="hot-main-col">
        <header className="hot-topbar">
          <div className="hot-topbar-left">
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => setCollapsed((p) => !p)}
              aria-label="Toggle sidebar"
            >
              <Menu size={17} />
            </button>

            <div className="hot-global-search">
              <Search size={15} className="hot-search-icon" />
              <input
                type="text"
                placeholder="Search screens or modules..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchResults.length > 0 && (
                <div className="hot-search-dropdown">
                  {searchResults.map((res) => (
                    <button
                      key={res.path + res.title}
                      type="button"
                      className="hot-search-item"
                      onClick={() => {
                        navigate(res.path);
                        setSearchQuery('');
                      }}
                    >
                      <span>{res.title}</span>
                      <span style={{ fontSize: '0.72rem', color: '#9B7520', fontWeight: 600 }}>
                        {res.module}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', position: 'relative' }}>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => navigate('/screens')}
              title="All Screens Inventory"
            >
              <PackageCheck size={15} /> Screens
            </button>

            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => {
                setNotifOpen((p) => !p);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
            >
              <Bell size={16} />
            </button>

            {notifOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 120,
                  top: 44,
                  width: 280,
                  background: '#FFFFFF',
                  border: '1px solid #E8E5DE',
                  borderRadius: 10,
                  padding: '0.85rem',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.12)',
                  zIndex: 40,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                  Notification Centre
                </div>
                <div style={{ fontSize: '0.8rem', color: '#6B6A65', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div>• Low stock alert: Gutermann Navy Thread & Bemberg Lining</div>
                  <div>• HOT-2026-1047 is Ready for Delivery</div>
                  <div>• Fitting scheduled for Nimal Perera (2027-01-02)</div>
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => {
                setProfileOpen((p) => !p);
                setNotifOpen(false);
              }}
              style={{ gap: '0.5rem' }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: '#C49A3A',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                }}
              >
                {user?.initials || 'SK'}
              </span>
              <span>{user?.fullName || 'Sinethyaa K.'}</span>
              <ChevronDown size={14} />
            </button>

            {profileOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 44,
                  width: 190,
                  background: '#FFFFFF',
                  border: '1px solid #E8E5DE',
                  borderRadius: 10,
                  padding: '0.4rem',
                  boxShadow: '0 12px 28px rgba(0,0,0,0.12)',
                  zIndex: 40,
                }}
              >
                <div style={{ padding: '0.45rem 0.65rem', fontSize: '0.76rem', color: '#6B6A65', borderBottom: '1px solid #E8E5DE' }}>
                  Signed in as <strong>{user?.role || 'Admin'}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/settings');
                  }}
                  style={{ width: '100%', textAlign: 'left', padding: '0.5rem 0.65rem', border: 'none', background: 'transparent', fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  Settings & RBAC
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '0.5rem 0.65rem', border: 'none', background: 'transparent', color: '#991B1B', fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  <LogOut size={14} /> Log Out
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="hot-breadcrumbs">
          <button type="button" className="hot-crumb-link" onClick={() => navigate('/dashboard')}>
            House of Tailors
          </button>
          {breadcrumbs.map((b) => (
            <span key={b.path} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ChevronRight size={13} />
              <button type="button" className="hot-crumb-link" onClick={() => navigate(b.path)}>
                {b.label}
              </button>
            </span>
          ))}
        </div>

        <main className="hot-content">{children}</main>

        <footer className="hot-footer">
          <span>HOUSE OF TAILORS — Since 1977 · Sri Lanka</span>
          <span>Tailoring Management System · Enterprise Edition</span>
        </footer>
      </div>
    </div>
  );
}
