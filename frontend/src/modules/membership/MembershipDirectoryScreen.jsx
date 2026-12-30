import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CalendarX2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  CreditCard,
  Crown,
  Download,
  Eye,
  Filter,
  Gem,
  Hourglass,
  LayoutGrid,
  List,
  Mail,
  MoreVertical,
  PauseCircle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { MembershipNav } from './MembershipScreens';

const DEFAULT_COLUMNS = {
  memberNo: true,
  plan: true,
  tier: true,
  discount: true,
  startDate: true,
  endDate: true,
  status: true,
  cardStatus: true,
  orders: true,
  spending: true,
};

const COLUMN_LABELS = [
  { key: 'memberNo', label: 'Member #' },
  { key: 'plan', label: 'Plan' },
  { key: 'tier', label: 'Tier' },
  { key: 'discount', label: 'Discount' },
  { key: 'startDate', label: 'Start Date' },
  { key: 'endDate', label: 'Expiry Date' },
  { key: 'status', label: 'Status' },
  { key: 'cardStatus', label: 'Card Status' },
  { key: 'orders', label: 'Orders' },
  { key: 'spending', label: 'Total Spending' },
];

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'M';
}

function tierClass(tier = '') {
  const t = String(tier).toLowerCase();
  if (t.includes('vip')) return 'vip';
  if (t.includes('plat')) return 'platinum';
  if (t.includes('gold')) return 'gold';
  return 'silver';
}

function statusClass(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('active')) return 'active';
  if (s.includes('expir')) return 'expired';
  if (s.includes('suspend')) return 'suspended';
  if (s.includes('cancel')) return 'cancelled';
  return 'pending';
}

function cardClass(cardStatus = '') {
  if (!cardStatus) return 'none';
  const s = String(cardStatus).toLowerCase();
  if (s.includes('active')) return 'active';
  if (s.includes('expir')) return 'expired';
  if (s.includes('suspend')) return 'suspended';
  if (s.includes('revok') || s.includes('lost')) return 'revoked';
  return 'none';
}

function TierBadge({ tier }) {
  const cls = tierClass(tier);
  const Icon = cls === 'gold' ? Crown : cls === 'platinum' ? Gem : cls === 'vip' ? Crown : Star;
  return (
    <span className={`mbm-tier-badge ${cls}`}>
      <Icon size={12} />
      <span>{tier || 'Silver'}</span>
    </span>
  );
}

export default function MembershipDirectoryScreen({ statusFilter = '', title = 'All Members' }) {
  const { navigate } = useRouter();
  const [members, setMembers] = useState([]);
  const [summary, setSummary] = useState({
    totalMembers: 0,
    activeMembers: 0,
    newThisMonth: 0,
    expiringNext30: 0,
    expiredMembers: 0,
    suspendedMembers: 0,
    pendingApprovals: 0,
    membershipRevenue: 0,
  });
  const [filterOptions, setFilterOptions] = useState({ tiers: [], plans: [], branches: [] });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [tierId, setTierId] = useState('');
  const [planId, setPlanId] = useState('');
  const [status, setStatus] = useState(statusFilter);
  const [cardStatus, setCardStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branchName, setBranchName] = useState('');
  const [autoRenew, setAutoRenew] = useState('');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // UI state
  const [viewMode, setViewMode] = useState('list');
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [showColsMenu, setShowColsMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showBulkStatusMenu, setShowBulkStatusMenu] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [copiedId, setCopiedId] = useState('');
  const [sortBy, setSortBy] = useState({ key: 'start_date', dir: 'desc' });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const searchTimer = useRef(null);

  useEffect(() => {
    setStatus(statusFilter);
  }, [statusFilter]);

  function load(overrides = {}) {
    const params = new URLSearchParams();
    const vals = {
      status,
      tierId,
      planId,
      cardStatus,
      startDate,
      endDate,
      branchName,
      autoRenew,
      search,
      ...overrides,
    };
    Object.entries(vals).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) params.set(k, v);
    });
    setLoading(true);
    api
      .get(`/api/membership/members?${params.toString()}`)
      .then((d) => {
        setMembers(d.members || []);
        if (d.summary) setSummary(d.summary);
        if (d.filterOptions) setFilterOptions(d.filterOptions);
        setPage(1);
      })
      .catch((e) => setErr(e.message || 'Failed to load members'))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, tierId, planId, cardStatus, startDate, endDate, branchName, autoRenew]);

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      load({ search });
    }, 260);
    return () => clearTimeout(searchTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const onDocClick = () => {
      setOpenRowMenuId(null);
      setShowColsMenu(false);
      setShowExportMenu(false);
      setShowBulkStatusMenu(false);
    };
    window.addEventListener('click', onDocClick);
    return () => window.removeEventListener('click', onDocClick);
  }, []);

  const sortedMembers = useMemo(() => {
    const copy = [...members];
    const dir = sortBy.dir === 'asc' ? 1 : -1;
    copy.sort((a, b) => {
      const k = sortBy.key;
      if (k === 'orders_count' || k === 'total_spending') {
        return (Number(a[k] || 0) - Number(b[k] || 0)) * dir;
      }
      return String(a[k] || '').localeCompare(String(b[k] || '')) * dir;
    });
    return copy;
  }, [members, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedMembers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sortedMembers.slice((safePage - 1) * pageSize, safePage * pageSize);
  const startIdx = sortedMembers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(safePage * pageSize, sortedMembers.length);

  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  function toggleSort(key) {
    setSortBy((prev) => ({
      key,
      dir: prev.key === key && prev.dir === 'desc' ? 'asc' : 'desc',
    }));
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageRows.some((r) => r.id === id)));
    } else {
      const add = pageRows.map((r) => r.id);
      setSelectedIds((prev) => [...new Set([...prev, ...add])]);
    }
  }

  function toggleRow(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function clearFilters() {
    setSearch('');
    setTierId('');
    setPlanId('');
    setStatus(statusFilter);
    setCardStatus('');
    setStartDate('');
    setEndDate('');
    setBranchName('');
    setAutoRenew('');
  }

  function copyText(text, key) {
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(''), 1400);
  }

  function notifySuccess(text) {
    setErr('');
    setMsg(text);
    setTimeout(() => setMsg(''), 4000);
  }

  async function runBulkRenew() {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await api.post('/api/membership/members/bulk-renew', { memberIds: selectedIds, months: 12 });
      notifySuccess(`Renewed ${res.renewed} selected membership(s) for 12 months.`);
      setSelectedIds([]);
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function runBulkStatus(nextStatus) {
    if (selectedIds.length === 0) return;
    setShowBulkStatusMenu(false);
    setBusy(true);
    try {
      const res = await api.post('/api/membership/members/bulk-status', {
        memberIds: selectedIds,
        status: nextStatus,
        reason: `Bulk updated to ${nextStatus} from All Members directory`,
      });
      notifySuccess(`Updated ${res.updated} member(s) to ${nextStatus}.`);
      setSelectedIds([]);
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function runBulkGenerateCards() {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await api.post('/api/membership/members/bulk-generate-cards', { memberIds: selectedIds });
      notifySuccess(`Cards created: ${res.created}. Skipped (already have active card): ${res.skipped}.`);
      setSelectedIds([]);
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  function handleSendNotification() {
    setMsg('');
    setErr('SMS / Email / WhatsApp gateways are not configured yet. Configure credentials in Settings → Notifications to send bulk member alerts.');
    setTimeout(() => setErr(''), 5000);
  }

  async function handleExportCsv() {
    setShowExportMenu(false);
    try {
      const token = localStorage.getItem('hot_token');
      const res = await fetch('/api/membership/enterprise/members-csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'house-of-tailors-members.csv';
      a.click();
      URL.revokeObjectURL(url);
      notifySuccess('Exported members CSV.');
    } catch (e) {
      setErr(e.message);
    }
  }

  async function quickRenewOne(m) {
    setOpenRowMenuId(null);
    try {
      const res = await api.post('/api/membership/renewals', { memberId: m.id, months: 12, feeLkr: m.fee_lkr || 0, paymentMethod: 'Card' });
      notifySuccess(`Renewed ${m.member_no} (${res.renewalNo}) through ${res.newEndDate}.`);
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function quickToggleStatus(m) {
    setOpenRowMenuId(null);
    const nextStatus = m.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await api.put(`/api/membership/members/${m.id}/status`, { status: nextStatus, reason: `Quick action from directory (${nextStatus})` });
      notifySuccess(`${m.member_no} changed to ${nextStatus}.`);
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  const kpiCards = [
    { label: 'Total Members', value: summary.totalMembers.toLocaleString(), sub: 'Directory total', icon: Users, iconCls: 'gold', tint: 'tint-cream', onClick: () => setStatus('') },
    { label: 'Active Members', value: summary.activeMembers.toLocaleString(), sub: 'Currently valid', icon: UserCheck, iconCls: 'green', tint: 'tint-green', active: status === 'Active', onClick: () => setStatus(status === 'Active' ? '' : 'Active') },
    { label: 'New Members This Month', value: summary.newThisMonth.toLocaleString(), sub: 'Current month', icon: UserPlus, iconCls: 'gold', tint: 'tint-warm', onClick: () => setStatus('') },
    { label: 'Expiring (Next 30 Days)', value: summary.expiringNext30.toLocaleString(), sub: 'Needs follow-up', icon: CalendarClock, iconCls: 'amber', tint: 'tint-yellow', active: status === 'Expiring', onClick: () => setStatus(status === 'Expiring' ? '' : 'Expiring') },
    { label: 'Expired Members', value: summary.expiredMembers.toLocaleString(), sub: 'Past validity', icon: CalendarX2, iconCls: 'red', tint: 'tint-red', active: status === 'Expired', onClick: () => setStatus(status === 'Expired' ? '' : 'Expired') },
    { label: 'Suspended', value: summary.suspendedMembers.toLocaleString(), sub: 'Paused accounts', icon: PauseCircle, iconCls: 'bronze', tint: 'tint-sand', active: status === 'Suspended', onClick: () => setStatus(status === 'Suspended' ? '' : 'Suspended') },
    { label: 'Pending Approvals', value: summary.pendingApprovals.toLocaleString(), sub: 'Applications', icon: Hourglass, iconCls: 'bronze', tint: 'tint-warm', onClick: () => navigate('/membership/approvals') },
    { label: 'Membership Revenue', value: formatLKR(summary.membershipRevenue), sub: 'Live ledger', icon: Coins, iconCls: 'gold', tint: 'tint-cream', onClick: () => navigate('/membership/payments') },
  ];

  const colCount = 2 + Object.values(columns).filter(Boolean).length;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/membership/dashboard')}>Membership</span>
        <span>›</span>
        <strong>Members</strong>
      </div>

      {/* Horizontal Module Nav */}
      <MembershipNav />

      {/* Page Title Row */}
      <div className="mbm-header">
        <div>
          <h1>{title}</h1>
          <div className="mbm-header-sub">Central directory linked to master Customer Management records</div>
        </div>
        <button type="button" className="btn-gold no-print" onClick={() => navigate('/membership/register')}>
          <Plus size={15} /> Register New Member
        </button>
      </div>

      {err && <div className="hot-alert-error" style={{ marginBottom: '0.75rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.75rem' }}>{msg}</div>}

      {/* 8 Tinted KPI Cards */}
      <div className="mbm-kpi-row">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className={`mbm-kpi ${card.tint} ${card.active ? 'active-filter' : ''}`}
              onClick={card.onClick}
            >
              <div className={`mbm-kpi-icon ${card.iconCls}`}>
                <Icon size={17} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{card.label}</div>
                <div className="mbm-kpi-value" style={card.label === 'Membership Revenue' ? { fontSize: '0.96rem' } : undefined}>
                  {card.value}
                </div>
                <div className="mbm-kpi-sub">{card.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar Card */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input
              className="mbm-search-input"
              placeholder="Search by member #, name, phone, email, card #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') load(); }}
            />
          </div>

          <select className="mbm-filter-select" value={tierId} onChange={(e) => setTierId(e.target.value)} aria-label="Filter by tier">
            <option value="">Tier: All Tiers</option>
            {filterOptions.tiers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>

          <select className="mbm-filter-select" value={planId} onChange={(e) => setPlanId(e.target.value)} aria-label="Filter by plan">
            <option value="">Plan: All Plans</option>
            {filterOptions.plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select className="mbm-filter-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">Status: All Status</option>
            <option value="Active">Active</option>
            <option value="Expiring">Expiring (30d)</option>
            <option value="Expired">Expired</option>
            <option value="Suspended">Suspended</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Pending Approval">Pending Approval</option>
          </select>

          <select className="mbm-filter-select" value={cardStatus} onChange={(e) => setCardStatus(e.target.value)} aria-label="Filter by card status">
            <option value="">Card: All Cards</option>
            <option value="Active">Active</option>
            <option value="Expired">Expired</option>
            <option value="Suspended">Suspended</option>
            <option value="Revoked">Revoked</option>
            <option value="None">No Card</option>
          </select>

          <button
            type="button"
            className={`mbm-more-btn ${showMoreFilters ? 'open' : ''}`}
            onClick={() => setShowMoreFilters((v) => !v)}
          >
            <Filter size={13} /> More Filters
          </button>

          <button type="button" className="mbm-clear-btn" onClick={clearFilters}>
            Clear
          </button>
        </div>

        {showMoreFilters && (
          <div className="mbm-extra-filters">
            <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#5D5A52', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Start From:
              <input type="date" className="mbm-filter-select" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </label>
            <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#5D5A52', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              Expiry To:
              <input type="date" className="mbm-filter-select" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </label>
            <select className="mbm-filter-select" value={branchName} onChange={(e) => setBranchName(e.target.value)}>
              <option value="">All Branches</option>
              {filterOptions.branches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
            <select className="mbm-filter-select" value={autoRenew} onChange={(e) => setAutoRenew(e.target.value)}>
              <option value="">Auto-Renew: Any</option>
              <option value="1">Auto-Renew Enabled</option>
              <option value="0">Manual Renewal</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Directory Table Card */}
      <div className="mbm-table-card">
        {/* Bulk Actions & View Toolbar */}
        <div className="mbm-bulk-bar no-print">
          <div className="mbm-bulk-left">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              aria-label="Select all visible members"
              style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#C49A3A' }}
            />
            <span className="mbm-sel-count">{selectedIds.length} selected</span>

            <button type="button" className="mbm-bulk-btn" disabled={selectedIds.length === 0 || busy} onClick={runBulkRenew}>
              <RefreshCw size={13} /> Bulk Renew
            </button>

            <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="mbm-bulk-btn"
                disabled={selectedIds.length === 0 || busy}
                onClick={() => setShowBulkStatusMenu((v) => !v)}
              >
                <Check size={13} /> Bulk Update Status <ChevronDown size={12} />
              </button>
              {showBulkStatusMenu && (
                <div className="mbm-popover" style={{ left: 0, right: 'auto' }}>
                  <button type="button" onClick={() => runBulkStatus('Active')}>Set Active</button>
                  <button type="button" onClick={() => runBulkStatus('Suspended')}>Set Suspended</button>
                  <button type="button" onClick={() => runBulkStatus('Expired')}>Set Expired</button>
                  <button type="button" onClick={() => runBulkStatus('Cancelled')} style={{ color: '#B42318' }}>Set Cancelled</button>
                </div>
              )}
            </div>

            <button type="button" className="mbm-bulk-btn" disabled={selectedIds.length === 0 || busy} onClick={runBulkGenerateCards}>
              <CreditCard size={13} /> Generate Cards
            </button>

            <button type="button" className="mbm-bulk-btn" disabled={selectedIds.length === 0} onClick={handleSendNotification}>
              <Mail size={13} /> Send Notification
            </button>

            <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="mbm-bulk-btn" onClick={() => setShowExportMenu((v) => !v)}>
                <Download size={13} /> Export <ChevronDown size={12} />
              </button>
              {showExportMenu && (
                <div className="mbm-popover" style={{ left: 0, right: 'auto' }}>
                  <button type="button" onClick={handleExportCsv}><Download size={13} /> Export CSV</button>
                  <button type="button" onClick={() => { setShowExportMenu(false); window.print(); }}><Printer size={13} /> Print Directory</button>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div className="mbm-view-toggle">
              <button type="button" className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')} title="List View" aria-label="List View">
                <List size={15} />
              </button>
              <button type="button" className={viewMode === 'grid' ? 'active' : ''} onClick={() => setViewMode('grid')} title="Grid View" aria-label="Grid View">
                <LayoutGrid size={15} />
              </button>
            </div>

            <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="mbm-bulk-btn" onClick={() => setShowColsMenu((v) => !v)}>
                <SlidersHorizontal size={13} /> Columns
              </button>
              {showColsMenu && (
                <div className="mbm-popover" style={{ minWidth: 190, padding: '0.45rem 0.6rem' }}>
                  <div style={{ fontSize: '0.69rem', fontWeight: 800, color: '#7D786E', marginBottom: 4, textTransform: 'uppercase' }}>Toggle Columns</div>
                  {COLUMN_LABELS.map((c) => (
                    <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.76rem', padding: '0.25rem 0', cursor: 'pointer', color: '#24221D' }}>
                      <input
                        type="checkbox"
                        checked={columns[c.key]}
                        onChange={() => setColumns((prev) => ({ ...prev, [c.key]: !prev[c.key] }))}
                        style={{ accentColor: '#C49A3A' }}
                      />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Table or Grid Body */}
        {loading ? (
          <div style={{ padding: '2.2rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.86rem' }}>Loading members directory...</div>
        ) : pageRows.length === 0 ? (
          <div style={{ padding: '2.4rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.88rem' }}>No members matching your current filters.</div>
        ) : viewMode === 'list' ? (
          <div className="mbm-table-wrap">
            <table className="mbm-table">
              <thead>
                <tr>
                  <th style={{ width: 34 }} className="no-print">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all rows"
                      style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#C49A3A' }}
                    />
                  </th>
                  <th className="sortable" onClick={() => toggleSort('full_name')}>
                    Member {sortBy.key === 'full_name' ? (sortBy.dir === 'asc' ? '↑' : '↓') : '↕'}
                  </th>
                  {columns.memberNo && <th>Member #</th>}
                  {columns.plan && <th>Plan</th>}
                  {columns.tier && <th>Tier</th>}
                  {columns.discount && <th>Discount</th>}
                  {columns.startDate && (
                    <th className="sortable" onClick={() => toggleSort('start_date')}>
                      Start Date {sortBy.key === 'start_date' ? (sortBy.dir === 'asc' ? '↑' : '↓') : '↕'}
                    </th>
                  )}
                  {columns.endDate && (
                    <th className="sortable" onClick={() => toggleSort('end_date')}>
                      Expiry Date {sortBy.key === 'end_date' ? (sortBy.dir === 'asc' ? '↑' : '↓') : '↕'}
                    </th>
                  )}
                  {columns.status && <th>Status</th>}
                  {columns.cardStatus && <th>Card Status</th>}
                  {columns.orders && (
                    <th className="sortable" onClick={() => toggleSort('orders_count')} style={{ textAlign: 'center' }}>
                      Orders {sortBy.key === 'orders_count' ? (sortBy.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  )}
                  {columns.spending && (
                    <th className="sortable" onClick={() => toggleSort('total_spending')} style={{ textAlign: 'right' }}>
                      Total Spending {sortBy.key === 'total_spending' ? (sortBy.dir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  )}
                  <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((m) => {
                  const isSel = selectedIds.includes(m.id);
                  const sCls = statusClass(m.status);
                  const cCls = cardClass(m.card_status);
                  return (
                    <tr key={m.id} className={isSel ? 'selected' : ''}>
                      <td className="no-print">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => toggleRow(m.id)}
                          aria-label={`Select ${m.full_name}`}
                          style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#C49A3A' }}
                        />
                      </td>
                      <td>
                        <div className="mbm-member-cell" style={{ cursor: 'pointer' }} onClick={() => navigate(`/membership/members/${m.id}`)}>
                          <div className="mbm-avatar">{getInitials(m.full_name)}</div>
                          <div>
                            <div className="mbm-member-name">{m.full_name}</div>
                            <div className="mbm-member-phone">{m.phone || '—'}</div>
                          </div>
                        </div>
                      </td>
                      {columns.memberNo && (
                        <td>
                          <span className="mbm-code-pill">
                            <span>{m.member_no}</span>
                            <button
                              type="button"
                              className="mbm-copy-btn"
                              title="Copy Member #"
                              onClick={(e) => { e.stopPropagation(); copyText(m.member_no, m.id); }}
                            >
                              {copiedId === m.id ? <Check size={12} color="#1F7A2B" /> : <Copy size={12} />}
                            </button>
                          </span>
                        </td>
                      )}
                      {columns.plan && (
                        <td style={{ maxWidth: 165, lineHeight: 1.25 }}>
                          <span style={{ fontWeight: 600 }}>{m.plan_name || '—'}</span>
                        </td>
                      )}
                      {columns.tier && (
                        <td><TierBadge tier={m.tier_name} /></td>
                      )}
                      {columns.discount && (
                        <td><strong>{Number(m.discount_pct || 0)}%</strong></td>
                      )}
                      {columns.startDate && <td style={{ whiteSpace: 'nowrap' }}>{m.start_date || '—'}</td>}
                      {columns.endDate && <td style={{ whiteSpace: 'nowrap' }}>{m.end_date || '—'}</td>}
                      {columns.status && (
                        <td>
                          <span className={`mbm-status-pill ${sCls}`}>
                            <span className="mbm-status-dot" />
                            <span>{m.status}</span>
                          </span>
                        </td>
                      )}
                      {columns.cardStatus && (
                        <td>
                          <span className={`mbm-card-pill ${cCls}`}>
                            <CreditCard size={12} />
                            <span>{m.card_status || 'No Card'}</span>
                          </span>
                        </td>
                      )}
                      {columns.orders && (
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{Number(m.orders_count || 0)}</td>
                      )}
                      {columns.spending && (
                        <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(m.total_spending || 0)}</td>
                      )}
                      <td style={{ textAlign: 'right' }} className="no-print">
                        <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="mbm-icon-btn"
                            title="View Member Profile"
                            onClick={() => navigate(`/membership/members/${m.id}`)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="mbm-icon-btn"
                            title="More Actions"
                            onClick={() => setOpenRowMenuId((cur) => (cur === m.id ? null : m.id))}
                          >
                            <MoreVertical size={14} />
                          </button>
                          {openRowMenuId === m.id && (
                            <div className="mbm-popover">
                              <button type="button" onClick={() => navigate(`/membership/members/${m.id}`)}>
                                <Eye size={13} /> View Profile
                              </button>
                              {m.card_id && (
                                <button type="button" onClick={() => navigate(`/membership/cards/preview/${m.card_id}`)}>
                                  <CreditCard size={13} /> Preview Card
                                </button>
                              )}
                              <button type="button" onClick={() => quickRenewOne(m)}>
                                <RefreshCw size={13} /> Renew 12 Months
                              </button>
                              <button type="button" onClick={() => copyText(m.member_no, m.id)}>
                                <Copy size={13} /> Copy Member #
                              </button>
                              <button type="button" onClick={() => quickToggleStatus(m)}>
                                <PauseCircle size={13} /> {m.status === 'Active' ? 'Suspend Member' : 'Activate Member'}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mbm-grid">
            {pageRows.map((m) => (
              <div key={m.id} className="mbm-grid-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div className="mbm-member-cell" style={{ minWidth: 0, cursor: 'pointer' }} onClick={() => navigate(`/membership/members/${m.id}`)}>
                    <div className="mbm-avatar">{getInitials(m.full_name)}</div>
                    <div style={{ minWidth: 0 }}>
                      <div className="mbm-member-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.full_name}</div>
                      <div className="mbm-member-phone">{m.phone || '—'}</div>
                    </div>
                  </div>
                  <TierBadge tier={m.tier_name} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="mbm-code-pill">
                    <span>{m.member_no}</span>
                    <button type="button" className="mbm-copy-btn" onClick={() => copyText(m.member_no, m.id)}>
                      {copiedId === m.id ? <Check size={11} color="#1F7A2B" /> : <Copy size={11} />}
                    </button>
                  </span>
                  <span className={`mbm-status-pill ${statusClass(m.status)}`}>
                    <span className="mbm-status-dot" />
                    <span>{m.status}</span>
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#4E4A42', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.32rem' }}>
                  <div><strong>Plan:</strong> {m.plan_name || '—'}</div>
                  <div><strong>Discount:</strong> {Number(m.discount_pct || 0)}%</div>
                  <div><strong>Start:</strong> {m.start_date}</div>
                  <div><strong>Expiry:</strong> {m.end_date}</div>
                  <div><strong>Orders:</strong> {Number(m.orders_count || 0)}</div>
                  <div><strong>Spend:</strong> {formatLKR(m.total_spending || 0)}</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.4rem', borderTop: '1px solid #F2EFE7' }}>
                  <span className={`mbm-card-pill ${cardClass(m.card_status)}`}>
                    <CreditCard size={12} /> {m.card_status || 'No Card'}
                  </span>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/membership/members/${m.id}`)}>
                    <Eye size={13} /> View Profile
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <div className="mbm-footer no-print">
          <div>
            Showing <strong>{startIdx}</strong> – <strong>{endIdx}</strong> of <strong>{sortedMembers.length}</strong> member{sortedMembers.length === 1 ? '' : 's'}
          </div>
          <div className="mbm-pager">
            <span>Rows per page:</span>
            <select
              className="mbm-filter-select"
              style={{ height: 30, fontSize: '0.74rem' }}
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button type="button" className="mbm-page-btn" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">
              <ChevronLeft size={14} />
            </button>
            <button type="button" className="mbm-page-btn active">{safePage}</button>
            <button type="button" className="mbm-page-btn" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} aria-label="Next page">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Unused colCount guard (keeps columns toggle reactive) */}
      <span style={{ display: 'none' }}>{colCount}</span>
    </div>
  );
}
