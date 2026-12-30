import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  Lock,
  MapPin,
  MoreVertical,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Store,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import SupplierNav from './SupplierNav';

function supCatStyle(cat = '') {
  const c = String(cat).toLowerCase();
  if (c.includes('fabric')) return { color: '#C49A3A', bg: '#F1ECFB', text: '#6D28D9' };
  if (c.includes('access')) return { color: '#D9AC3E', bg: '#E8F0FE', text: '#1D4ED8' };
  if (c.includes('thread')) return { color: '#1F7A2B', bg: '#EAF7EC', text: '#1B7A2C' };
  if (c.includes('button') || c.includes('zip')) return { color: '#9AA3AE', bg: '#FEF6E5', text: '#A16207' };
  if (c.includes('lining')) return { color: '#5B4616', bg: '#FAF2DC', text: '#7C5A0B' };
  return { color: '#171717', bg: '#F4F1E9', text: '#4E4A42' };
}

function SupplierCategoryDonut({ rows = [], total = 0 }) {
  const R = 48;
  const C = 2 * Math.PI * R;
  const denom = total || 1;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="134" height="134" viewBox="0 0 134 134">
        <circle cx="67" cy="67" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
        {rows.filter((r) => r.amount > 0).map((b) => {
          const frac = b.amount / denom;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.category}
              cx="67"
              cy="67"
              r={R}
              fill="none"
              stroke={supCatStyle(b.category).color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 67 67)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="67" y="61" textAnchor="middle" fontSize="11" fontWeight="800" fill="#171717">{formatLKR(total).replace('LKR ', '')}</text>
        <text x="67" y="76" textAnchor="middle" fontSize="9" fill="#7D786E">LKR Total</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.76rem', minWidth: 160 }}>
        {rows.map((b) => {
          const pct = total > 0 ? Math.round((b.amount / total) * 100) : 0;
          return (
            <div key={b.category} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: supCatStyle(b.category).color }} />
                <strong>{b.category}</strong>
              </span>
              <span style={{ color: '#5D5A52', whiteSpace: 'nowrap' }}>{pct}% · {formatLKR(b.amount)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- ALL SUPPLIERS ----------------
export function AllSuppliersScreen() {
  const { navigate } = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  const [dash, setDash] = useState(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [locFilter, setLocFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    api.get('/api/suppliers-mgmt/suppliers').then((d) => setSuppliers(d.suppliers || [])).catch(() => {});
    api.get('/api/suppliers-mgmt/dashboard').then(setDash).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const categories = useMemo(() => [...new Set(suppliers.map((s) => s.category).filter(Boolean))], [suppliers]);
  const locations = useMemo(() => [...new Set(suppliers.map((s) => s.city || s.address).filter(Boolean))], [suppliers]);

  const filtered = useMemo(() => suppliers.filter((s) => {
    if (search.trim() && !`${s.supplier_code} ${s.name} ${s.contact_person || ''} ${s.phone} ${s.email || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && s.category !== catFilter) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (locFilter && (s.city || s.address) !== locFilter) return false;
    return true;
  }), [suppliers, search, catFilter, statusFilter, locFilter]);

  const totalPurchases = filtered.reduce((s, x) => s + Number(x.total_purchases || 0), 0);
  const totalOutstanding = filtered.reduce((s, x) => s + Number(x.balance_due || 0), 0);
  const activeCount = filtered.filter((s) => s.status === 'Active').length;
  const preferredCount = filtered.filter((s) => s.is_preferred).length;
  const awaitingCount = filtered.filter((s) => s.approval_status === 'Pending Approval').length;
  const pct = (n, d) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : '0.0%');

  const purchaseByCat = useMemo(() => {
    const m = {};
    for (const s of filtered) {
      const k = s.category || 'Other';
      m[k] = (m[k] || 0) + Number(s.total_purchases || 0);
    }
    return Object.entries(m).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  }, [filtered]);

  const topByPurchase = useMemo(() => [...filtered].sort((a, b) => Number(b.total_purchases || 0) - Number(a.total_purchases || 0)).slice(0, 5), [filtered]);
  const maxSupPurchase = Math.max(1, ...topByPurchase.map((s) => Number(s.total_purchases || 0)));

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  async function archive(s) {
    setOpenMenuId(null);
    if (!window.confirm(`Archive supplier "${s.name}"? Historical purchases & payments are preserved.`)) return;
    await api.post(`/api/suppliers-mgmt/suppliers/${s.id}/archive`, { reason: 'Archived from directory' });
    load();
  }

  function resetFilters() {
    setSearch(''); setCatFilter(''); setStatusFilter(''); setLocFilter(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Suppliers', value: filtered.length, sub: 'Vendor directory', icon: Store, cls: 'gold', tint: 'tint-cream' },
    { label: 'Active Suppliers', value: activeCount, sub: `(${pct(activeCount, filtered.length)})`, icon: CheckCircle2, cls: 'green', tint: 'tint-green' },
    { label: 'Total Purchases', value: formatLKR(totalPurchases), sub: 'All orders', icon: ShoppingCart, cls: 'gold', tint: 'tint-warm', small: true },
    { label: 'Outstanding', value: formatLKR(totalOutstanding), sub: `(${pct(totalOutstanding, totalPurchases)})`, icon: AlertTriangle, cls: 'red', tint: 'tint-red', small: true },
    { label: 'Active POs', value: dash?.kpis?.activePOs ?? 0, sub: 'Open orders', icon: FileText, cls: 'bronze', tint: 'tint-yellow' },
    { label: 'Preferred Suppliers', value: preferredCount, sub: 'Starred vendors', icon: Star, cls: 'gold', tint: 'tint-cream' },
    { label: 'Awaiting Approval', value: awaitingCount, sub: 'Verification', icon: AlertTriangle, cls: 'amber', tint: 'tint-sand' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/suppliers/dashboard')}>Suppliers</span>
        <span>›</span>
        <strong>All Suppliers</strong>
      </div>

      {/* Horizontal Nav */}
      <SupplierNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Suppliers</h1>
          <div className="mbd-subtitle">Manage approved fabric mills, thread, button, zipper, lining & accessory vendors</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/suppliers/performance')}><Award size={14} /> Supplier Performance</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('hot-suppliers.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/suppliers/create')}><Plus size={14} /> Add New Supplier</button>
        </div>
      </div>

      {/* 7 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(156px, 1fr))', gap: '0.62rem', marginBottom: '0.95rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: c.small ? '0.98rem' : '1.2rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Purchases by Supplier</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>Live POs</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.62rem', justifyContent: 'center', flex: 1 }}>
            {topByPurchase.map((s) => {
              const barPct = Math.max(Number(s.total_purchases || 0) > 0 ? 8 : 0, Math.round((Number(s.total_purchases || 0) / maxSupPurchase) * 100));
              return (
                <div key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                    <strong style={{ color: '#171717' }}>{s.name}</strong>
                    <strong style={{ color: '#9B7520' }}>{formatLKR(s.total_purchases)}</strong>
                  </div>
                  <div style={{ height: 10, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${barPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg, #B5841D, #E2BC5A)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Purchases by Category</h3></div>
          <SupplierCategoryDonut rows={purchaseByCat} total={totalPurchases} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Top Suppliers by Purchase</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/suppliers/performance')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.52rem', justifyContent: 'center', flex: 1 }}>
            {topByPurchase.slice(0, 4).map((s) => (
              <div
                key={s.id}
                onClick={() => navigate(`/suppliers/${s.id}`)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', padding: '0.48rem 0.6rem', borderRadius: 10, border: '1px solid #EFECE2', background: '#FDFBF6', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <div className="mbd-kpi-icon gold" style={{ width: 32, height: 32, borderRadius: 8 }}><Store size={15} /></div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
                    {s.is_preferred ? <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#9B7520', background: '#FAF2DC', padding: '0.08rem 0.4rem', borderRadius: 5 }}>★ Preferred</span> : <span style={{ fontSize: '0.68rem', color: '#7D786E' }}>{s.category}</span>}
                  </div>
                </div>
                <strong style={{ fontSize: '0.79rem', color: '#171717', whiteSpace: 'nowrap' }}>{formatLKR(s.total_purchases)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search ID, supplier, contact, email..." />
          </div>
          <select className="mbm-filter-select" value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }}>
            <option value="">Category: All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="mbm-filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Status: All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select className="mbm-filter-select" value={locFilter} onChange={(e) => { setLocFilter(e.target.value); setPage(1); }}>
            <option value="">Location: All Locations</option>
            {locations.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Luxury Data Table */}
      <div className="mbm-table-card">
        <div className="mbm-table-wrap">
          <table className="mbm-table">
            <thead>
              <tr>
                <th style={{ width: 34 }} className="no-print">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() => setSelectedIds(allVisibleSelected ? [] : pageRows.map((r) => r.id))}
                    style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                  />
                </th>
                <th>ID</th>
                <th>Supplier</th>
                <th>Contact Person</th>
                <th>Category</th>
                <th>Phone</th>
                <th>Location</th>
                <th style={{ textAlign: 'right' }}>Purchases</th>
                <th style={{ textAlign: 'right' }}>Outstanding</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr><td colSpan={11} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No suppliers matching your current filters.</td></tr>
              ) : pageRows.map((s) => {
                const cst = supCatStyle(s.category);
                return (
                  <tr key={s.id} className={selectedIds.includes(s.id) ? 'selected' : ''}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => setSelectedIds((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))}
                        style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/suppliers/${s.id}`)}>
                        {s.supplier_code}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => navigate(`/suppliers/${s.id}`)}>
                        <span style={{ width: 32, height: 32, borderRadius: 8, background: '#FAF4E3', color: '#9B7520', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #EAE0C4' }}>
                          <Store size={15} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, color: '#171717', lineHeight: 1.2 }}>{s.name}</div>
                          {s.is_preferred ? <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#9B7520', background: '#FAF2DC', padding: '0.06rem 0.38rem', borderRadius: 5 }}>★ Preferred</span> : null}
                        </div>
                      </div>
                    </td>
                    <td>{s.contact_person || '—'}</td>
                    <td>
                      <span style={{ padding: '0.2rem 0.56rem', borderRadius: 7, fontSize: '0.71rem', fontWeight: 700, background: cst.bg, color: cst.text, whiteSpace: 'nowrap' }}>
                        {s.category}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', color: '#4E4A42' }}>
                        <Phone size={12} color="#9B7520" /> {s.phone || '—'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem' }}>
                        <MapPin size={12} color="#7D786E" /> {s.city || s.address || '—'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(s.total_purchases)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <span style={{ padding: '0.18rem 0.52rem', borderRadius: 7, fontSize: '0.73rem', fontWeight: 800, background: Number(s.balance_due) > 0 ? '#FDECEC' : '#EAF7EC', color: Number(s.balance_due) > 0 ? '#B42318' : '#1B7A2C' }}>
                        {formatLKR(s.balance_due)}
                      </span>
                    </td>
                    <td>
                      <span className={`mbm-status-pill ${s.status === 'Active' ? 'active' : 'expired'}`}>
                        <span className="mbm-status-dot" />
                        <span>{s.status}</span>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="no-print">
                      <div className="mbm-actions" onClick={(ev) => ev.stopPropagation()}>
                        <button type="button" className="mbm-icon-btn" title="View Supplier" onClick={() => navigate(`/suppliers/${s.id}`)}><Eye size={14} /></button>
                        <button type="button" className="mbm-icon-btn" title="Edit Supplier" onClick={() => navigate(`/suppliers/${s.id}/edit`)}><Edit3 size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="Archive Supplier" style={{ color: '#B42318' }} onClick={() => archive(s)}><Archive size={13} /></button>
                        <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === s.id ? null : s.id))}><MoreVertical size={14} /></button>
                        {openMenuId === s.id && (
                          <div className="mbm-popover">
                            <button type="button" onClick={() => navigate(`/suppliers/${s.id}`)}><Eye size={13} /> View Profile</button>
                            <button type="button" onClick={() => navigate(`/suppliers/${s.id}/edit`)}><Edit3 size={13} /> Edit Supplier</button>
                            <button type="button" onClick={() => archive(s)} style={{ color: '#B42318' }}><Archive size={13} /> Archive Supplier</button>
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

        {/* Pagination Footer */}
        <div className="mbm-footer no-print">
          <div>
            Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> supplier{filtered.length === 1 ? '' : 's'}
          </div>
          <div className="mbm-pager">
            <span>Rows per page:</span>
            <select className="mbm-filter-select" style={{ height: 30, fontSize: '0.74rem' }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <button type="button" className="mbm-page-btn" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft size={14} /></button>
            <button type="button" className="mbm-page-btn active">{safePage}</button>
            <button type="button" className="mbm-page-btn" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}><ChevronRight size={14} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- ADD / EDIT SUPPLIER ----------------
export function SupplierFormScreen({ supplierId }) {
  const { navigate } = useRouter();
  const [form, setForm] = useState({
    name: '', tradingName: '', supplierType: 'Company', brNumber: '', category: 'Fabrics', website: '',
    contactPerson: '', designation: '', phone: '', landline: '', whatsapp: '', email: '',
    address: '', city: 'Colombo', district: 'Colombo', province: 'Western', country: 'Sri Lanka',
    materialTypes: '', minOrderQty: 0, leadTimeDays: 7, paymentTerms: 'Net 30', creditPeriodDays: 30, creditLimit: 250000,
    bankName: '', bankBranch: '', bankAccountHolder: '', bankAccountNumber: '', isPreferred: false, notes: '',
  });
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!supplierId) return;
    api.get(`/api/suppliers-mgmt/suppliers/${supplierId}`).then((d) => {
      const s = d.supplier;
      setForm({
        name: s.name || '', tradingName: s.trading_name || '', supplierType: s.supplier_type || 'Company', brNumber: s.br_number || '', category: s.category || 'Fabrics', website: s.website || '',
        contactPerson: s.contact_person || '', designation: s.designation || '', phone: s.phone || '', landline: s.landline || '', whatsapp: s.whatsapp || '', email: s.email || '',
        address: s.address || '', city: s.city || 'Colombo', district: s.district || 'Colombo', province: s.province || 'Western', country: s.country || 'Sri Lanka',
        materialTypes: s.material_types || '', minOrderQty: s.min_order_qty || 0, leadTimeDays: s.lead_time_days || 7, paymentTerms: s.payment_terms || 'Net 30', creditPeriodDays: s.credit_period_days || 30, creditLimit: s.credit_limit || 250000,
        bankName: s.bank_name === 'Restricted' ? '' : (s.bank_name || ''), bankBranch: s.bank_branch === 'Restricted' ? '' : (s.bank_branch || ''), bankAccountHolder: s.bank_account_holder === 'Restricted' ? '' : (s.bank_account_holder || ''), bankAccountNumber: '', isPreferred: Boolean(s.is_preferred), notes: s.notes || '',
      });
    }).catch((e) => setErr(e.message));
  }, [supplierId]);

  async function submit(saveDraft = false) {
    setErr('');
    try {
      if (supplierId) {
        await api.put(`/api/suppliers-mgmt/suppliers/${supplierId}`, form);
        navigate(`/suppliers/${supplierId}`);
      } else {
        const res = await api.post('/api/suppliers-mgmt/suppliers', { ...form, saveDraft });
        navigate(`/suppliers/${res.supplier.id}`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title={supplierId ? 'Edit Supplier' : 'Add New Supplier'} subtitle="Complete vendor registration including business, contact, financial & restricted bank details" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>A. Basic & Business Information</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Company / Business Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Trading Name</label><input value={form.tradingName} onChange={(e) => setForm({ ...form, tradingName: e.target.value })} /></div>
          <div className="hot-field"><label>Supplier Type</label><select value={form.supplierType} onChange={(e) => setForm({ ...form, supplierType: e.target.value })}><option>Company</option><option>Mill / Manufacturer</option><option>Distributor</option><option>Individual Artisan</option></select></div>
          <div className="hot-field"><label>Business Reg. No (BR)</label><input value={form.brNumber} onChange={(e) => setForm({ ...form, brNumber: e.target.value })} /></div>
          <div className="hot-field"><label>Primary Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Fabrics</option><option>Threads</option><option>Buttons</option><option>Zippers</option><option>Linings</option><option>Accessories</option><option>Packaging</option><option>Equipment</option></select></div>
          <div className="hot-field"><label>Website</label><input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
        </div>

        <h3>B. Contact & Address</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Primary Contact Person</label><input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></div>
          <div className="hot-field"><label>Mobile Phone *</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="hot-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / 3' }}><label>Street Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="hot-field"><label>City / District</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value, district: e.target.value })} /></div>
        </div>

        <h3>C. Terms, Credit & Bank Details (Restricted)</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '1rem' }}>
          <div className="hot-field"><label>Payment Terms</label><select value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}><option>Cash on Delivery</option><option>Net 15</option><option>Net 30</option><option>Net 45</option><option>Net 60</option></select></div>
          <div className="hot-field"><label>Credit Limit (LKR)</label><input type="number" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Lead Time (Days)</label><input type="number" value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Bank Name</label><input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
          <div className="hot-field"><label>Bank Branch</label><input value={form.bankBranch} onChange={(e) => setForm({ ...form, bankBranch: e.target.value })} /></div>
          <div className="hot-field"><label>Account Number (stored masked)</label><input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} placeholder="Only last 4 digits stored" /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={form.isPreferred} onChange={(e) => setForm({ ...form, isPreferred: e.target.checked })} /> Mark as Preferred Supplier</label></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Internal Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/suppliers')}>Cancel</button>
          {!supplierId && <button type="button" className="btn-outline" onClick={() => submit(true)}>Save Draft</button>}
          <button type="button" className="btn-gold" onClick={() => submit(false)}>{supplierId ? 'Save Changes' : 'Submit for Approval'}</button>
        </div>
      </div>
    </div>
  );
}

// ---------------- SUPPLIER PROFILE (12 Tabs) ----------------
const SUP_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'materials', label: 'Materials' },
  { id: 'pos', label: 'Purchase Orders' },
  { id: 'grns', label: 'Goods Received' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'payments', label: 'Payments' },
  { id: 'returns', label: 'Returns' },
  { id: 'performance', label: 'Performance' },
  { id: 'documents', label: 'Documents' },
  { id: 'bank', label: 'Bank Details' },
  { id: 'activity', label: 'Activity Log' },
];

export function SupplierProfileScreen({ supplierId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');

  const load = () => api.get(`/api/suppliers-mgmt/suppliers/${supplierId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [supplierId]);

  if (!data) return <div className="hot-card">Loading supplier profile...</div>;
  const { supplier: s, canViewBank, summary, materials, purchaseOrders, goodsReceipts, invoices, payments, returns, evaluations, documents, activities } = data;

  async function approveSupplier() {
    await api.put(`/api/suppliers-mgmt/suppliers/${s.id}`, { approvalStatus: 'Approved', status: 'Active' });
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader
        title={`${s.name} (${s.supplier_code})`}
        subtitle={`${s.category} • ${s.contact_person || 'No primary contact'} • ${s.phone}`}
        actions={
          <>
            {s.approval_status !== 'Approved' && <button type="button" className="btn-gold" onClick={approveSupplier}>Approve Supplier</button>}
            <button type="button" className="btn-outline" onClick={() => navigate(`/suppliers/${s.id}/edit`)}><Edit3 size={14} /> Edit</button>
            <button type="button" className="btn-dark" onClick={() => navigate('/suppliers/payments')}>Record Payment</button>
          </>
        }
      />

      <div className="hot-grid-4" style={{ marginBottom: '1rem' }}>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Purchases</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(summary.totalPurchases)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Total Invoiced</div><div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{formatLKR(summary.totalInvoiced)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Outstanding Balance</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: summary.outstandingBalance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(summary.outstandingBalance)}</div></div>
        <div className="hot-card"><div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>Available Credit</div><div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#9B7520' }}>{formatLKR(summary.availableCredit)}</div></div>
      </div>

      <div className="hot-subnav" style={{ marginBottom: '1rem' }}>
        {SUP_TABS.map((t) => <button key={t.id} type="button" className={`hot-subnav-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {tab === 'overview' && (
          <div style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
            <div><strong>Status:</strong> <StatusBadge status={s.status} /> • <strong>Approval:</strong> <StatusBadge status={s.approval_status} /></div>
            <div><strong>Business Reg:</strong> {s.br_number || '—'} • <strong>Type:</strong> {s.supplier_type}</div>
            <div><strong>Email:</strong> {s.email || '—'} • <strong>Address:</strong> {s.address || '—'}</div>
            <div><strong>Payment Terms:</strong> {s.payment_terms} • <strong>Lead Time:</strong> {s.lead_time_days} days</div>
          </div>
        )}
        {tab === 'materials' && (
          <table className="hot-table">
            <thead><tr><th>Vendor Code</th><th>Material</th><th>Master Stock</th><th>Unit Price</th><th>MOQ</th><th>Lead Time</th></tr></thead>
            <tbody>{materials.map((m) => <tr key={m.id}><td>{m.supplier_product_code}</td><td><strong>{m.product_name}</strong></td><td>{m.master_code ? `${m.master_code} (${m.stock_qty} ${m.unit})` : 'Not linked'}</td><td>{formatLKR(m.unit_price)}</td><td>{m.min_order_qty}</td><td>{m.lead_time_days} days</td></tr>)}</tbody>
          </table>
        )}
        {tab === 'pos' && (
          <table className="hot-table">
            <thead><tr><th>PO #</th><th>Date</th><th>Expected</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{purchaseOrders.map((p) => <tr key={p.id}><td><strong>{p.po_number}</strong></td><td>{p.order_date}</td><td>{p.expected_date || '—'}</td><td>{formatLKR(p.total_amount)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'grns' && (
          <table className="hot-table">
            <thead><tr><th>GRN #</th><th>Date</th><th>Location</th><th>Inspection</th><th>Status</th></tr></thead>
            <tbody>{goodsReceipts.map((g) => <tr key={g.id}><td><strong>{g.grn_no}</strong></td><td>{g.received_date}</td><td>{g.location}</td><td>{g.inspection_status}</td><td><StatusBadge status={g.status === 'Confirmed' ? 'Completed' : 'Pending'} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'invoices' && (
          <table className="hot-table">
            <thead><tr><th>Internal #</th><th>Supplier Inv #</th><th>Date</th><th>Due</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{invoices.map((i) => <tr key={i.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/suppliers/invoices/${i.id}`)}><td><span className="om-link">{i.internal_inv_no}</span></td><td>{i.supplier_invoice_no}</td><td>{i.invoice_date}</td><td>{i.due_date || '—'}</td><td>{formatLKR(i.total_amount)}</td><td><StatusBadge status={i.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'payments' && (
          <table className="hot-table">
            <thead><tr><th>Voucher #</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>{payments.length === 0 ? <tr><td colSpan={5} style={{ color: '#6B6A65' }}>No supplier payments recorded yet.</td></tr> : payments.map((p) => <tr key={p.id}><td>{p.receipt_no}</td><td>{p.method}</td><td>{formatLKR(p.amount)}</td><td>{String(p.paid_at).slice(0, 10)}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
        )}
        {tab === 'returns' && (returns.length === 0 ? <p style={{ color: '#6B6A65' }}>No material returns recorded.</p> : returns.map((r) => <div key={r.id}>{r.return_no} — {r.material_name} ({r.quantity} {r.unit})</div>))}
        {tab === 'performance' && (evaluations.length === 0 ? <p style={{ color: '#6B6A65' }}>No evaluations recorded yet (scores are never invented without evidence).</p> : evaluations.map((e) => <div key={e.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.5rem 0' }}><strong>{e.overall_score}/5.0</strong> — {e.notes} ({e.evaluated_date} by {e.evaluated_by})</div>))}
        {tab === 'documents' && (documents.length === 0 ? <p style={{ color: '#6B6A65' }}>No compliance documents attached.</p> : documents.map((d) => <div key={d.id}>{d.doc_type}: {d.doc_name} ({d.status})</div>))}
        {tab === 'bank' && (
          <div style={{ lineHeight: 1.9, fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9B7520', fontWeight: 700, marginBottom: '0.4rem' }}><Lock size={14} /> Restricted Finance Information {canViewBank ? '(Authorized Access)' : '(Masked)'}</div>
            <div><strong>Bank:</strong> {s.bank_name || '—'}</div>
            <div><strong>Branch:</strong> {s.bank_branch || '—'}</div>
            <div><strong>Account Holder:</strong> {s.bank_account_holder || '—'}</div>
            <div><strong>Account Number:</strong> {s.bank_account_masked || '—'}</div>
          </div>
        )}
        {tab === 'activity' && activities.map((a) => <div key={a.id} style={{ borderBottom: '1px solid #ECEAE3', padding: '0.45rem 0', fontSize: '0.84rem' }}><strong>{a.action}</strong> — {a.details} <span style={{ color: '#6B6A65', fontSize: '0.73rem' }}>({String(a.created_at).slice(0, 16)})</span></div>)}
      </div>
    </div>
  );
}

// ---------------- ARCHIVED SUPPLIERS ----------------
export function ArchivedSuppliersScreen() {
  const [suppliers, setSuppliers] = useState([]);
  const load = () => api.get('/api/suppliers-mgmt/suppliers?archived=1').then((d) => setSuppliers(d.suppliers || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function restore(id) {
    await api.post(`/api/suppliers-mgmt/suppliers/${id}/restore`, {});
    load();
  }

  return (
    <div>
      <SupplierNav />
      <PageHeader title="Archived Suppliers" subtitle="Historical purchase and payment records are permanently preserved — never deleted" />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>ID</th><th>Supplier</th><th>Category</th><th>Outstanding</th><th>Archive Date</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>
            {suppliers.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No archived suppliers.</td></tr> : suppliers.map((s) => (
              <tr key={s.id}>
                <td>{s.supplier_code}</td><td><strong>{s.name}</strong></td><td>{s.category}</td><td>{formatLKR(s.balance_due)}</td><td>{String(s.archived_at || '').slice(0, 10)}</td><td>{s.archive_reason}</td>
                <td><button type="button" className="btn-gold btn-sm" onClick={() => restore(s.id)}><RotateCcw size={12} /> Restore</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
