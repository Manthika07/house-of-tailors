import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Edit,
  Eye,
  Filter,
  Layers,
  LayoutGrid,
  List,
  Lock,
  MoreVertical,
  Package,
  PlusCircle,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Warehouse,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import MaterialNav from './MaterialNav';

const CAT_SPECS = {
  Fabrics: ['Width', 'GSM', 'Composition', 'Pattern', 'Roll Number'],
  Threads: ['Thread Type', 'Thickness', 'Spool Size', 'Brand'],
  Buttons: ['Button Type', 'Diameter', 'Material', 'Hole Count'],
  Zippers: ['Zipper Type', 'Length', 'Teeth Material', 'Closure Style'],
  Linings: ['Lining Type', 'Composition', 'Width', 'Texture'],
  Accessories: ['Accessory Type', 'Size', 'Material', 'Specifications'],
};

const CAT_UNITS = {
  Fabrics: 'meters',
  Threads: 'spools',
  Buttons: 'pcs',
  Zippers: 'pcs',
  Linings: 'meters',
  Accessories: 'pcs',
};

function swatchColor(colour = '') {
  const c = String(colour).toLowerCase();
  if (c.includes('navy') || c.includes('midnight')) return '#1B2A4A';
  if (c.includes('gold') || c.includes('brass')) return '#C49A3A';
  if (c.includes('ivory') || c.includes('cream') || c.includes('white')) return '#EDE8DA';
  if (c.includes('charcoal') || c.includes('grey') || c.includes('gray')) return '#42474E';
  if (c.includes('black')) return '#171717';
  if (c.includes('blue')) return '#2B5B84';
  if (c.includes('red') || c.includes('maroon')) return '#7F1D1D';
  if (c.includes('green')) return '#1F5F35';
  if (c.includes('brown') || c.includes('tan')) return '#6E4C2E';
  return '#B7A98B';
}

function matCatBadge(cat = '') {
  const c = String(cat).toLowerCase();
  if (c.includes('fabric')) return { bg: '#F1ECFB', color: '#6D28D9' };
  if (c.includes('button')) return { bg: '#FEF6E5', color: '#A16207' };
  if (c.includes('thread')) return { bg: '#E8F0FE', color: '#1D4ED8' };
  if (c.includes('lining')) return { bg: '#E6F5FB', color: '#0369A1' };
  if (c.includes('zip')) return { bg: '#EAF7EC', color: '#1B7A2C' };
  return { bg: '#F4F1E9', color: '#4E4A42' };
}

function StockUnitsDonut({ available = 0, reserved = 0, lowUnits = 0, outCount = 0 }) {
  const total = Math.max(1, available + reserved + lowUnits);
  const items = [
    { label: 'Available', val: available, color: '#1F7A2B' },
    { label: 'Reserved', val: reserved, color: '#C49A3A' },
    { label: 'Low-Stock Items', val: lowUnits, color: '#B42318' },
  ];
  const R = 46;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      <svg width="128" height="128" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r={R} fill="none" stroke="#F1EFE8" strokeWidth="17" />
        {items.filter((i) => i.val > 0).map((b) => {
          const frac = b.val / total;
          const dash = frac * C;
          const seg = (
            <circle
              key={b.label}
              cx="64"
              cy="64"
              r={R}
              fill="none"
              stroke={b.color}
              strokeWidth="17"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 64 64)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text x="64" y="61" textAnchor="middle" fontSize="15" fontWeight="800" fill="#171717">{(available + reserved).toLocaleString()}</text>
        <text x="64" y="75" textAnchor="middle" fontSize="8.5" fill="#7D786E">Total Units</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem', fontSize: '0.75rem', minWidth: 155 }}>
        {items.map((b) => {
          const pct = ((b.val / total) * 100).toFixed(1);
          return (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color }} />
                <strong>{b.label}</strong>
              </span>
              <span style={{ color: '#5D5A52', fontWeight: 600 }}>{b.val.toLocaleString()} ({pct}%)</span>
            </div>
          );
        })}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#9AA3AE' }} />
            <strong>Out of Stock</strong>
          </span>
          <span style={{ color: '#5D5A52', fontWeight: 600 }}>{outCount} SKUs</span>
        </div>
      </div>
    </div>
  );
}

export function AllMaterialsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [view, setView] = useState('table');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [location, setLocation] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);

  const load = () => {
    const p = new URLSearchParams();
    if (search) p.set('search', search);
    if (category) p.set('category', category);
    if (status) p.set('status', status);
    api.get(`/api/materials?${p.toString()}`).then((d) => setRows(d.materials || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const locations = useMemo(() => [...new Set(rows.map((r) => r.location).filter(Boolean))], [rows]);
  const filtered = useMemo(() => rows.filter((m) => {
    if (search.trim() && !`${m.material_code} ${m.name} ${m.colour || ''} ${m.category}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (category && m.category !== category) return false;
    if (status && m.stock_status !== status) return false;
    if (location && m.location !== location) return false;
    return true;
  }), [rows, search, category, status, location]);

  const totalPhysical = filtered.reduce((s, m) => s + Number(m.quantity || 0), 0);
  const totalReserved = filtered.reduce((s, m) => s + Number(m.reserved_qty || 0), 0);
  const totalAvailable = filtered.reduce((s, m) => s + Number(m.available_qty || 0), 0);
  const totalValue = filtered.reduce((s, m) => s + Number(m.stock_value || 0), 0);
  const lowRows = filtered.filter((m) => m.stock_status === 'Low Stock');
  const outRows = filtered.filter((m) => m.stock_status === 'Out of Stock');
  const lowUnits = lowRows.reduce((s, m) => s + Number(m.available_qty || 0), 0);
  const pct = (n, d) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : '0.0%');

  const valByCat = useMemo(() => {
    const map = {};
    for (const m of filtered) {
      const k = m.category || 'Other';
      map[k] = (map[k] || 0) + Number(m.stock_value || 0);
    }
    return Object.entries(map).map(([cat, val]) => ({ cat, val })).sort((a, b) => b.val - a.val);
  }, [filtered]);
  const maxCatVal = Math.max(1, ...valByCat.map((v) => v.val));

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleSelected = pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  async function archive(m) {
    setOpenMenuId(null);
    await api.patch(`/api/materials/${m.id}/archive`, {});
    load();
  }

  function resetFilters() {
    setSearch(''); setCategory(''); setStatus(''); setLocation(''); setPage(1);
    api.get('/api/materials').then((d) => setRows(d.materials || [])).catch(() => {});
  }

  const kpiCards = [
    { label: 'Total Materials', value: filtered.length, sub: 'Active SKUs', icon: Boxes, cls: 'gold', tint: 'tint-cream' },
    { label: 'Total Stock (Physical)', value: totalPhysical.toLocaleString(), sub: 'All units', icon: Layers, cls: 'gold', tint: 'tint-warm' },
    { label: 'Available Stock', value: totalAvailable.toLocaleString(), sub: `(${pct(totalAvailable, totalPhysical)})`, icon: Package, cls: 'green', tint: 'tint-green' },
    { label: 'Reserved Stock', value: totalReserved.toLocaleString(), sub: `(${pct(totalReserved, totalPhysical)})`, icon: Lock, cls: 'bronze', tint: 'tint-sand' },
    { label: 'Reorder Required', value: lowRows.length + outRows.length, sub: 'Action needed', icon: ShoppingCart, cls: 'red', tint: 'tint-red' },
    { label: 'Low Stock', value: lowRows.length, sub: `(${pct(lowRows.length, filtered.length)})`, icon: AlertTriangle, cls: 'amber', tint: 'tint-yellow' },
    { label: 'Inventory Value', value: formatLKR(totalValue), sub: 'Current valuation', icon: Coins, cls: 'gold', tint: 'tint-cream', small: true },
    { label: 'Locations', value: locations.length || 1, sub: 'Storage sites', icon: Warehouse, cls: 'bronze', tint: 'tint-warm' },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/materials/dashboard')}>Materials</span>
        <span>›</span>
        <strong>All Materials</strong>
      </div>

      {/* Horizontal Nav */}
      <MaterialNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">All Materials</h1>
          <div className="mbd-subtitle">Physical, reserved, and available tailoring inventory across all categories</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/materials/stock-in')}><ArrowLeftRight size={14} /> Stock Movement</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('materials.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/materials/new')}><PlusCircle size={15} /> Add New Material</button>
        </div>
      </div>

      {/* 8 Full-Width Tinted KPI Cards */}
      <div className="mbm-kpi-row">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value" style={{ fontSize: c.small ? '0.94rem' : '1.18rem' }}>{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle 3-Column Analytics Row */}
      <div className="mbd-mid-grid">
        <div className="mbd-panel">
          <div className="mbd-panel-head"><h3>Stock Status (Units)</h3></div>
          <StockUnitsDonut available={totalAvailable} reserved={totalReserved} lowUnits={lowUnits} outCount={outRows.length} />
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Inventory Value by Category</h3>
            <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>Live Valuation</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem', justifyContent: 'center', flex: 1 }}>
            {valByCat.map((v, idx) => {
              const barPct = Math.max(v.val > 0 ? 10 : 0, Math.round((v.val / maxCatVal) * 100));
              const fills = ['#C49A3A', '#D9AC3E', '#DFC278', '#E7D39C', '#9AA3AE'];
              return (
                <div key={v.cat} style={{ display: 'grid', gridTemplateColumns: '88px 1fr 92px', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                  <strong style={{ color: '#3E3B34' }}>{v.cat}</strong>
                  <div style={{ height: 10, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                    <div style={{ width: `${barPct}%`, height: '100%', borderRadius: 99, background: fills[idx % fills.length] }} />
                  </div>
                  <strong style={{ textAlign: 'right', color: '#171717', whiteSpace: 'nowrap' }}>{formatLKR(v.val)}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mbd-panel">
          <div className="mbd-panel-head">
            <h3>Low Stock Materials</h3>
            <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/materials/low-stock')}>View All</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.46rem' }}>
            {lowRows.length === 0 && outRows.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: '#1B7A2C', fontSize: '0.82rem', fontWeight: 600 }}>All materials are healthy above reorder levels.</div>
            ) : [...outRows, ...lowRows].slice(0, 5).map((m) => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.55rem', padding: '0.42rem 0.55rem', borderRadius: 9, border: '1px solid #F0ECE1', background: '#FDFBF6' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span style={{ width: 22, height: 22, borderRadius: 6, background: swatchColor(m.colour), border: '1px solid #D8D1C2', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.77rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '0.14rem 0.45rem', borderRadius: 6, background: '#FDECEC', color: '#B42318' }}>{m.available_qty} {m.unit}</span>
                  <span style={{ fontSize: '0.68rem', color: '#7D786E' }}>Reorder: {m.reorder_level}</span>
                  <button type="button" className="mbm-icon-btn" style={{ width: 26, height: 24 }} title="Create Purchase Order" onClick={() => navigate('/inventory/purchases/orders')}><ShoppingCart size={12} color="#9B7520" /></button>
                </div>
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
            <input className="mbm-search-input" placeholder="Search code, name, colour..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <select className="mbm-filter-select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">Category: All Categories</option>
            {Object.keys(CAT_SPECS).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="mbm-filter-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Stock Status: All</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
          <select className="mbm-filter-select" value={location} onChange={(e) => { setLocation(e.target.value); setPage(1); }}>
            <option value="">Location: All Locations</option>
            {locations.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
          <div className="mbm-view-toggle">
            <button type="button" className={view === 'table' ? 'active' : ''} onClick={() => setView('table')} title="Table View"><List size={15} /></button>
            <button type="button" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} title="Grid View"><LayoutGrid size={15} /></button>
          </div>
        </div>
      </div>

      {/* Grid or Luxury Table View */}
      {view === 'grid' ? (
        <div className="hot-grid-3">
          {pageRows.map((m) => (
            <div key={m.id} className="mbd-panel" style={{ gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mbm-code-pill">{m.material_code}</span>
                <span className={`mbm-status-pill ${m.stock_status === 'In Stock' ? 'active' : m.stock_status === 'Low Stock' ? 'cancelled' : 'expired'}`}>
                  <span className="mbm-status-dot" /><span>{m.stock_status}</span>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span style={{ width: 28, height: 28, borderRadius: 7, background: swatchColor(m.colour), border: '1px solid #D8D1C2', flexShrink: 0 }} />
                <strong style={{ fontSize: '0.96rem', color: '#171717' }}>{m.name}</strong>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#6B6A65' }}>{m.category} · {m.colour || '—'} · {m.location || 'Main'}</div>
              <div style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Available: <strong>{m.available_qty} {m.unit}</strong></span>
                <span style={{ color: '#9B7520', fontWeight: 800 }}>{formatLKR(m.stock_value)}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: '0.3rem' }}>
                <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/materials/${m.id}`)}>Details</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}/edit`)}>Edit</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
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
                  <th>Code</th>
                  <th>Material Name</th>
                  <th>Category</th>
                  <th>Colour</th>
                  <th>Unit</th>
                  <th style={{ textAlign: 'right' }}>Physical</th>
                  <th style={{ textAlign: 'right' }}>Reserved</th>
                  <th style={{ textAlign: 'right' }}>Available</th>
                  <th style={{ textAlign: 'right' }}>Reorder</th>
                  <th style={{ textAlign: 'right' }}>Unit Cost</th>
                  <th style={{ textAlign: 'right' }}>Value</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td colSpan={14} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No materials matching current filters.</td></tr>
                ) : pageRows.map((m) => {
                  const cs = matCatBadge(m.category);
                  const stCls = m.stock_status === 'In Stock' ? 'active' : m.stock_status === 'Low Stock' ? 'cancelled' : 'expired';
                  return (
                    <tr key={m.id} className={selectedIds.includes(m.id) ? 'selected' : ''}>
                      <td className="no-print">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(m.id)}
                          onChange={() => setSelectedIds((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))}
                          style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                        />
                      </td>
                      <td>
                        <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={() => navigate(`/materials/${m.id}`)}>
                          {m.material_code}
                        </button>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => navigate(`/materials/${m.id}`)}>
                          <span style={{ width: 24, height: 24, borderRadius: 6, background: swatchColor(m.colour), border: '1px solid #D8D1C2', flexShrink: 0 }} />
                          <strong style={{ color: '#171717' }}>{m.name}</strong>
                        </div>
                      </td>
                      <td>
                        <span style={{ padding: '0.18rem 0.52rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: cs.bg, color: cs.color }}>
                          {m.category}
                        </span>
                      </td>
                      <td>{m.colour || '—'}</td>
                      <td>{m.unit}</td>
                      <td style={{ textAlign: 'right' }}>{m.quantity}</td>
                      <td style={{ textAlign: 'right', color: '#7D786E' }}>{m.reserved_qty}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#171717' }}>{m.available_qty}</td>
                      <td style={{ textAlign: 'right', color: '#6B6A65' }}>{m.reorder_level}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatLKR(m.unit_cost)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#9B7520', whiteSpace: 'nowrap' }}>{formatLKR(m.stock_value)}</td>
                      <td>
                        <span className={`mbm-status-pill ${stCls}`}>
                          <span className="mbm-status-dot" />
                          <span>{m.stock_status}</span>
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }} className="no-print">
                        <div className="mbm-actions" onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="mbm-icon-btn" title="View Material" onClick={() => navigate(`/materials/${m.id}`)}><Eye size={14} /></button>
                          <button type="button" className="mbm-icon-btn" title="Edit Material" onClick={() => navigate(`/materials/${m.id}/edit`)}><Edit size={13} /></button>
                          <button type="button" className="mbm-icon-btn" title="Archive Material" style={{ color: '#B42318' }} onClick={() => archive(m)}><Archive size={13} /></button>
                          <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === m.id ? null : m.id))}><MoreVertical size={14} /></button>
                          {openMenuId === m.id && (
                            <div className="mbm-popover">
                              <button type="button" onClick={() => navigate(`/materials/${m.id}`)}><Eye size={13} /> Details</button>
                              <button type="button" onClick={() => navigate(`/materials/${m.id}/edit`)}><Edit size={13} /> Edit Material</button>
                              <button type="button" onClick={() => archive(m)} style={{ color: '#B42318' }}><Archive size={13} /> Archive</button>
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
              Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> material{filtered.length === 1 ? '' : 's'}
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
      )}
    </div>
  );
}

export function MaterialFormScreen({ materialId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(materialId);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    materialCode: '',
    name: '',
    category: 'Fabrics',
    subcategory: '',
    colour: '',
    unit: 'meters',
    quantity: 0,
    reorderLevel: 10,
    maxLevel: 200,
    reorderQty: 30,
    unitCost: 0,
    supplierName: '',
    location: 'Fabric Store',
    binRef: '',
    specs: {},
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/api/materials/${materialId}`).then(({ material: m }) => {
        setForm({
          materialCode: m.material_code || '',
          name: m.name || '',
          category: m.category || 'Fabrics',
          subcategory: m.subcategory || '',
          colour: m.colour || '',
          unit: m.unit || 'meters',
          quantity: m.quantity || 0,
          reorderLevel: m.reorder_level || 10,
          maxLevel: m.max_level || 200,
          reorderQty: m.reorder_qty || 30,
          unitCost: m.unit_cost || 0,
          supplierName: m.supplier_name || '',
          location: m.location || 'Main Store',
          binRef: m.bin_ref || '',
          specs: m.specs || {},
        });
      });
    }
  }, [materialId, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const res = isEdit
        ? await api.put(`/api/materials/${materialId}`, form)
        : await api.post('/api/materials', form);
      navigate(`/materials/${res.material.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Material' : 'Add New Material'} subtitle="Dynamic category-specific specifications and unit of measure" />
      <MaterialNav />
      {error && <div className="hot-alert-error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">A</span>Basic Information</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Material Code (blank = auto)</label><input value={form.materialCode} disabled={isEdit} onChange={(e) => setForm({ ...form, materialCode: e.target.value })} /></div>
            <div className="hot-field"><label>Material Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value, unit: CAT_UNITS[e.target.value] || 'pcs', specs: {} })}>
                {Object.keys(CAT_SPECS).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Subcategory</label><input value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} /></div>
            <div className="hot-field"><label>Colour</label><input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} /></div>
            <div className="hot-field"><label>Unit of Measurement</label>
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                <option value="meters">Meters</option><option value="yards">Yards</option><option value="rolls">Rolls</option><option value="spools">Spools</option><option value="cones">Cones</option><option value="pcs">Pieces</option><option value="packs">Packs</option>
              </select>
            </div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">B</span>{form.category} Specifications</span></h3>
          <div className="hot-grid-3">
            {(CAT_SPECS[form.category] || []).map((field) => {
              const key = field.toLowerCase().replace(/\s+/g, '_');
              return (
                <div key={key} className="hot-field">
                  <label>{field}</label>
                  <input value={form.specs[key] || ''} onChange={(e) => setForm({ ...form, specs: { ...form.specs, [key]: e.target.value } })} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">C</span>Stock & Purchase Information</span></h3>
          <div className="hot-form-grid">
            {!isEdit && <div className="hot-field"><label>Opening Stock ({form.unit})</label><input type="number" step="0.1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div>}
            <div className="hot-field"><label>Minimum / Reorder Level</label><input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></div>
            <div className="hot-field"><label>Suggested Reorder Qty</label><input type="number" value={form.reorderQty} onChange={(e) => setForm({ ...form, reorderQty: e.target.value })} /></div>
            <div className="hot-field"><label>Unit Cost (LKR)</label><input type="number" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></div>
            <div className="hot-field"><label>Supplier</label><input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></div>
            <div className="hot-field"><label>Stock Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          </div>
        </div>

        <button type="submit" className="btn-gold">{isEdit ? 'Save Material Changes' : 'Register Material'}</button>
      </form>
    </div>
  );
}

export function MaterialDetailScreen({ materialId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');
  useEffect(() => {
    api.get(`/api/materials/${materialId}`).then(setData).catch(() => {});
  }, [materialId]);
  if (!data) return <div className="hot-card">Loading material profile...</div>;
  const { material: m, movements } = data;
  const tabs = ['Overview', 'Specifications', 'Stock Info', 'Stock Movements', 'Suppliers'];

  return (
    <div>
      <PageHeader
        title={`${m.name} (${m.material_code})`}
        subtitle={`${m.category} · ${m.location} · ${m.supplier_name || 'No supplier'}`}
        actions={
          <div className="hot-actions-row">
            <StatusBadge status={m.stock_status} />
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/materials/${m.id}/edit`)}>Edit</button>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/materials/stock-in')}>Stock In</button>
            <button type="button" className="btn-dark btn-sm" onClick={() => navigate('/materials/stock-out')}>Issue Stock</button>
          </div>
        }
      />
      <MaterialNav />
      <div className="hot-grid-4">
        <div className="hot-card"><div className="om-kpi-label">Physical Stock</div><div className="om-kpi-value">{m.quantity} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Reserved</div><div className="om-kpi-value">{m.reserved_qty} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Available</div><div className="om-kpi-value">{m.available_qty} {m.unit}</div></div>
        <div className="hot-card"><div className="om-kpi-label">Stock Value</div><div className="om-kpi-value" style={{ fontSize: '1.05rem' }}>{formatLKR(m.stock_value)}</div></div>
      </div>
      <div className="hot-subnav">
        {tabs.map((t) => <button key={t} type="button" className={`hot-subnav-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Overview' && <div className="hot-card"><p><strong>Colour:</strong> {m.colour || '—'}</p><p><strong>Subcategory:</strong> {m.subcategory || '—'}</p><p><strong>Unit Cost:</strong> {formatLKR(m.unit_cost)}</p></div>}
      {tab === 'Specifications' && <div className="hot-card">{Object.entries(m.specs || {}).map(([k, v]) => <p key={k} style={{ textTransform: 'capitalize' }}><strong>{k.replace(/_/g, ' ')}:</strong> {v}</p>)}</div>}
      {tab === 'Stock Info' && <div className="hot-card"><p><strong>Reorder Level:</strong> {m.reorder_level} {m.unit}</p><p><strong>Max Level:</strong> {m.max_level} {m.unit}</p><p><strong>Location:</strong> {m.location}</p></div>}
      {tab === 'Suppliers' && <div className="hot-card"><p><strong>Preferred Supplier:</strong> {m.supplier_name || '—'}</p></div>}
      {tab === 'Stock Movements' && (
        <div className="hot-card">
          <table className="hot-table">
            <thead><tr><th>Ref</th><th>Type</th><th>Qty</th><th>Prev → New</th><th>Reason</th><th>By</th><th>Date</th></tr></thead>
            <tbody>{movements.map((x) => <tr key={x.id}><td>{x.reference_no || x.id}</td><td><StatusBadge status={x.movement_type} /></td><td>{x.quantity}</td><td>{x.previous_qty ?? '-'} → {x.new_qty ?? '-'}</td><td>{x.reason}</td><td>{x.recorded_by}</td><td>{x.created_at}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function MaterialCategoriesScreen() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/materials').then((d) => setRows(d.materials || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Material Categories" subtitle="Category-specific inventory fields and units" />
      <MaterialNav />
      <div className="hot-grid-3">
        {Object.entries(CAT_SPECS).map(([cat, fields]) => (
          <div key={cat} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><Layers size={16} color="#C49A3A" /> {cat}</h3>
              <span className="badge badge-gold">{rows.filter((m) => m.category === cat).length} items</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: 8 }}>Default unit: <strong>{CAT_UNITS[cat]}</strong></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{fields.map((f) => <span key={f} className="badge badge-gray">{f}</span>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
