import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit,
  Eye,
  Filter,
  Layers,
  MoreVertical,
  PlusCircle,
  Printer,
  RotateCcw,
  Ruler,
  Search,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { api, exportCSV } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import MeasurementNav from './MeasurementNav';

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'C';
}

function parseValues(row) {
  if (!row) return [];
  let obj = row.measurements || row.values || null;
  if (!obj && row.values_json) {
    try { obj = JSON.parse(row.values_json); } catch { obj = null; }
  }
  if (!obj && row.data_json) {
    try { obj = JSON.parse(row.data_json); } catch { obj = null; }
  }
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj).filter(([, v]) => v !== '' && v !== null && v !== undefined).slice(0, 7);
}

// Clean SVG tailored silhouette preview (gold guide lines matching mockup!)
function TailoredSilhouette() {
  return (
    <svg width="86" height="148" viewBox="0 0 86 148" fill="none" style={{ flexShrink: 0 }}>
      <circle cx="43" cy="14" r="9" fill="#FAF6EC" stroke="#C49A3A" strokeWidth="1.4" />
      <path d="M22 36 C26 28 60 28 64 36 L74 74 L64 78 L58 50 L58 86 L62 140 L48 140 L43 96 L38 140 L24 140 L28 86 L28 50 L22 78 L12 74 Z" fill="#FDF9EE" stroke="#9B7520" strokeWidth="1.5" strokeLinejoin="round" />
      <line x1="28" y1="49" x2="58" y2="49" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
      <line x1="28" y1="68" x2="58" y2="68" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
      <line x1="27" y1="84" x2="59" y2="84" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx="28" cy="49" r="2" fill="#C49A3A" />
      <circle cx="58" cy="49" r="2" fill="#C49A3A" />
      <circle cx="28" cy="68" r="2" fill="#C49A3A" />
      <circle cx="58" cy="68" r="2" fill="#C49A3A" />
      <circle cx="27" cy="84" r="2" fill="#C49A3A" />
      <circle cx="59" cy="84" r="2" fill="#C49A3A" />
    </svg>
  );
}

export function AllMeasurementsScreen({ genderFilter = '' }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState(genderFilter);
  const [garment, setGarment] = useState('');
  const [status, setStatus] = useState('');
  const [recordedBy, setRecordedBy] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [checkedIds, setCheckedIds] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => { setGender(genderFilter); }, [genderFilter]);

  const load = () => {
    const q = genderFilter ? `?gender=${encodeURIComponent(genderFilter)}` : '';
    api.get(`/api/measurements${q}`).then((d) => {
      const list = d.measurements || [];
      setRows(list);
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id);
    }).catch(() => {});
  };
  useEffect(() => { load(); }, [genderFilter]);
  useEffect(() => {
    const close = () => setOpenMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const garments = useMemo(() => [...new Set(rows.map((r) => r.garment_type).filter(Boolean))], [rows]);
  const recorders = useMemo(() => [...new Set(rows.map((r) => r.recorded_by).filter(Boolean))], [rows]);

  const filtered = useMemo(() => rows.filter((r) => {
    if (search.trim() && !`${r.measurement_code} ${r.customer_name} ${r.garment_type} ${r.profile_name} ${r.recorded_by || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (gender && r.gender !== gender) return false;
    if (garment && r.garment_type !== garment) return false;
    if (status && (r.status || 'Active') !== status) return false;
    if (recordedBy && r.recorded_by !== recordedBy) return false;
    return true;
  }), [rows, search, gender, garment, status, recordedBy]);

  const activePreview = filtered.find((r) => r.id === selectedId) || filtered[0] || null;
  const previewPairs = parseValues(activePreview);

  const total = filtered.length;
  const menCnt = filtered.filter((r) => r.gender === 'Men').length;
  const womenCnt = filtered.filter((r) => r.gender === 'Women').length;
  const thisMonthPrefix = new Date().toISOString().slice(0, 7);
  const monthCnt = filtered.filter((r) => String(r.measured_date || '').startsWith(thisMonthPrefix)).length;
  const multiVerCnt = filtered.filter((r) => Number(r.current_version || 1) > 1).length;
  const reviewCnt = filtered.filter((r) => /review|pending/i.test(r.status || '')).length;
  const pct = (n) => (total ? `${((n / total) * 100).toFixed(1)}%` : '0.0%');

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allVisibleChecked = pageRows.length > 0 && pageRows.every((r) => checkedIds.includes(r.id));

  async function duplicate(m) {
    setOpenMenuId(null);
    await api.post(`/api/measurements/${m.id}/duplicate`, {});
    setFeedback(`Duplicated ${m.profile_name}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  async function archive(m) {
    setOpenMenuId(null);
    await api.patch(`/api/measurements/${m.id}/archive`, { reason: 'Archived from list' });
    setFeedback(`Archived ${m.measurement_code}.`);
    setTimeout(() => setFeedback(''), 2500);
    load();
  }

  function resetFilters() {
    setSearch(''); setGender(genderFilter); setGarment(''); setStatus(''); setRecordedBy(''); setPage(1);
  }

  const kpiCards = [
    { label: 'Total Profiles', value: total, sub: 'Saved profiles', icon: Users, cls: 'gold', tint: 'tint-cream' },
    { label: "Men's Profiles", value: menCnt, sub: `(${pct(menCnt)})`, icon: User, cls: 'purple', tint: 'tint-warm' },
    { label: "Women's Profiles", value: womenCnt, sub: `(${pct(womenCnt)})`, icon: Sparkles, cls: 'red', tint: 'tint-red' },
    { label: 'This Month', value: monthCnt, sub: thisMonthPrefix, icon: Ruler, cls: 'gold', tint: 'tint-yellow' },
    { label: 'Multiple Versions', value: multiVerCnt, sub: `(${pct(multiVerCnt)})`, icon: Copy, cls: 'bronze', tint: 'tint-sand' },
    { label: 'Due for Review', value: reviewCnt, sub: 'Needs check', icon: Clock, cls: 'amber', tint: 'tint-cream' },
    { label: 'Garment Types', value: garments.length, sub: 'Templates used', icon: Layers, cls: 'green', tint: 'tint-green' },
  ];

  const title = genderFilter === 'Men' ? "Men's Garment Measurements" : genderFilter === 'Women' ? "Women's Garment Measurements" : 'All Measurements';

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/measurements/dashboard')}>Measurements</span>
        <span>›</span>
        <strong>{title}</strong>
      </div>

      {/* Horizontal Nav */}
      <MeasurementNav />

      {/* Header */}
      <div className="mbd-header">
        <div>
          <h1 className="mbd-title">{title}</h1>
          <div className="mbd-subtitle">Central register of customer body measurement profiles</div>
        </div>
        <div style={{ display: 'flex', gap: '0.48rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => navigate('/measurements/dashboard')}><BarChart3 size={14} /> Measurement Report</button>
          <button type="button" className="btn-outline" onClick={() => exportCSV('measurements-register.csv', filtered)}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-outline" onClick={() => window.print()}><Printer size={14} /> Print</button>
          <button type="button" className="btn-gold" onClick={() => navigate('/measurements/new')}><PlusCircle size={15} /> Create Measurement Profile</button>
        </div>
      </div>

      {feedback && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{feedback}</div>}

      {/* 7 Full-Width Tinted KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(152px, 1fr))', gap: '0.6rem', marginBottom: '0.9rem' }}>
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className={`mbm-kpi ${c.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${c.cls}`}><Icon size={17} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label">{c.label}</div>
                <div className="mbm-kpi-value">{c.value}</div>
                <div className="mbm-kpi-sub">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by ID, customer, garment, profile name..." />
          </div>
          <select className="mbm-filter-select" value={gender} onChange={(e) => { setGender(e.target.value); setPage(1); }}>
            <option value="">Gender: All</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
          </select>
          <select className="mbm-filter-select" value={garment} onChange={(e) => { setGarment(e.target.value); setPage(1); }}>
            <option value="">Garment: All</option>
            {garments.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <select className="mbm-filter-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Status: All</option>
            <option value="Active">Active</option>
            <option value="Review">Review</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select className="mbm-filter-select" value={recordedBy} onChange={(e) => { setRecordedBy(e.target.value); setPage(1); }}>
            <option value="">Recorded By: All</option>
            {recorders.map((rb) => <option key={rb} value={rb}>{rb}</option>)}
          </select>
          <button type="button" className="btn-gold btn-sm" onClick={load}><Filter size={13} /> Apply Filter</button>
          <button type="button" className="mbm-more-btn" onClick={resetFilters}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* Main 2-Column Split: Luxury Table | Measurement Profile Preview + Recent */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 310px', gap: '0.88rem', alignItems: 'start' }}>
        <div className="mbm-table-card">
          <div className="mbm-table-wrap">
            <table className="mbm-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }} className="no-print">
                    <input
                      type="checkbox"
                      checked={allVisibleChecked}
                      onChange={() => setCheckedIds(allVisibleChecked ? [] : pageRows.map((r) => r.id))}
                      style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                    />
                  </th>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Gender</th>
                  <th>Garment</th>
                  <th>Profile Name</th>
                  <th>Unit</th>
                  <th>Ver.</th>
                  <th>Recorded By</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }} className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr><td colSpan={12} style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No measurement profiles matching current filters.</td></tr>
                ) : pageRows.map((r) => {
                  const isActiveRow = activePreview?.id === r.id;
                  const isMen = r.gender === 'Men';
                  return (
                    <tr
                      key={r.id}
                      className={isActiveRow ? 'selected' : ''}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedId(r.id)}
                    >
                      <td className="no-print" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checkedIds.includes(r.id)}
                          onChange={() => setCheckedIds((p) => (p.includes(r.id) ? p.filter((x) => x !== r.id) : [...p, r.id]))}
                          style={{ width: 15, height: 15, accentColor: '#C49A3A', cursor: 'pointer' }}
                        />
                      </td>
                      <td>
                        <button type="button" className="mbm-code-pill" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); navigate(`/measurements/${r.id}`); }}>
                          {r.measurement_code || r.id}
                        </button>
                      </td>
                      <td>
                        <div className="mbm-member-cell" style={{ minWidth: 140 }}>
                          <span className="mbm-avatar" style={{ width: 29, height: 29, fontSize: '0.68rem' }}>{getInitials(r.customer_name)}</span>
                          <strong style={{ color: '#171717', fontSize: '0.8rem' }}>{r.customer_name}</strong>
                        </div>
                      </td>
                      <td>
                        <span style={{ padding: '0.18rem 0.52rem', borderRadius: 7, fontSize: '0.7rem', fontWeight: 700, background: isMen ? '#E8F0FE' : '#FCE7F3', color: isMen ? '#1D4ED8' : '#BE185D' }}>
                          {r.gender || '—'}
                        </span>
                      </td>
                      <td>{r.garment_type}</td>
                      <td style={{ fontWeight: 600 }}>{r.profile_name}</td>
                      <td>{r.unit || 'inches'}</td>
                      <td><strong>V{r.current_version || 1}</strong></td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>{r.recorded_by || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Calendar size={12} color="#7D786E" /> {r.measured_date || '—'}
                        </span>
                      </td>
                      <td>
                        <span className={`mbm-status-pill ${(r.status || 'Active') === 'Active' ? 'active' : 'suspended'}`}>
                          <span className="mbm-status-dot" />
                          <span>{r.status || 'Active'}</span>
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }} className="no-print" onClick={(e) => e.stopPropagation()}>
                        <div className="mbm-actions">
                          <button type="button" className="mbm-icon-btn" title="View" onClick={() => navigate(`/measurements/${r.id}`)}><Eye size={13} /></button>
                          <button type="button" className="mbm-icon-btn" title="Edit" onClick={() => navigate(`/measurements/${r.id}/edit`)}><Edit size={13} /></button>
                          <button type="button" className="mbm-icon-btn" title="Duplicate" onClick={() => duplicate(r)}><Copy size={13} /></button>
                          <button type="button" className="mbm-icon-btn" title="More Actions" onClick={() => setOpenMenuId((cur) => (cur === r.id ? null : r.id))}><MoreVertical size={13} /></button>
                          {openMenuId === r.id && (
                            <div className="mbm-popover">
                              <button type="button" onClick={() => navigate(`/measurements/${r.id}`)}><Eye size={13} /> View Profile</button>
                              <button type="button" onClick={() => navigate(`/measurements/${r.id}/print`)}><Printer size={13} /> Print Sheet</button>
                              <button type="button" onClick={() => duplicate(r)}><Copy size={13} /> Duplicate</button>
                              <button type="button" onClick={() => archive(r)} style={{ color: '#B42318' }}><Archive size={13} /> Archive</button>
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
              Showing <strong>{filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}</strong> – <strong>{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong>{filtered.length}</strong> profile{filtered.length === 1 ? '' : 's'}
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

        {/* Right Side: Live Measurement Profile Preview + Recent Measurements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }} className="no-print">
          <div className="mbd-panel">
            <div className="mbd-panel-head">
              <h3>Measurement Profile Preview</h3>
              {activePreview && (
                <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate(`/measurements/${activePreview.id}`)}>View Full</button>
              )}
            </div>
            {activePreview ? (
              <div style={{ display: 'flex', gap: '0.7rem', alignItems: 'center' }}>
                <TailoredSilhouette />
                <div style={{ flex: 1, minWidth: 0, fontSize: '0.76rem' }}>
                  <div style={{ fontWeight: 800, color: '#171717', fontSize: '0.82rem', marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activePreview.profile_name} (V{activePreview.current_version || 1})
                  </div>
                  {previewPairs.length > 0 ? previewPairs.map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px dashed #F1EDE2' }}>
                      <span style={{ color: '#6B6A65', textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</span>
                      <strong style={{ color: '#171717' }}>{String(v)} {activePreview.unit === 'cm' ? 'cm' : 'in'}</strong>
                    </div>
                  )) : (
                    <div style={{ color: '#7D786E', fontSize: '0.74rem' }}>Click "View Full" to inspect all garment measurements for {activePreview.customer_name}.</div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>Select a row to preview measurements.</div>
            )}
          </div>

          <div className="mbd-panel">
            <div className="mbd-panel-head">
              <h3>Recent Measurements</h3>
              <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/measurements/history')}>View All</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {rows.slice(0, 4).map((r) => (
                <div key={r.id} onClick={() => setSelectedId(r.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.52rem', padding: '0.46rem 0.56rem', borderRadius: 10, border: selectedId === r.id ? '1.5px solid #C49A3A' : '1px solid #F0ECE1', background: '#FDFBF6', cursor: 'pointer' }}>
                  <span className="mbm-avatar" style={{ width: 30, height: 30, fontSize: '0.68rem' }}>{getInitials(r.customer_name)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.measurement_code} · {r.customer_name}</div>
                    <div style={{ fontSize: '0.67rem', color: '#7D786E' }}>{r.garment_type} • {r.measured_date}</div>
                  </div>
                  <span className="mbm-status-pill active" style={{ fontSize: '0.65rem', padding: '0.14rem 0.42rem' }}><span>{r.status || 'Active'}</span></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CustomerMeasurementProfilesScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [profiles, setProfiles] = useState([]);

  useEffect(() => {
    api.get('/api/customers').then((d) => {
      setCustomers(d.customers || []);
      if (d.customers?.[0]) setSelectedId(d.customers[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.get(`/api/measurements?customerId=${selectedId}`).then((d) => setProfiles(d.measurements || []));
  }, [selectedId]);

  return (
    <div>
      <PageHeader title="Customer Measurement Profiles" subtitle="Select a customer to view and reuse all their garment-specific measurement profiles" />
      <MeasurementNav />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ fontWeight: 600, fontSize: '0.86rem' }}>Select Customer:</label>
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} style={{ height: 38, minWidth: 280, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E8E5DE' }}>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} · {c.full_name} ({c.phone})</option>)}
        </select>
        <button type="button" className="btn-gold btn-sm" onClick={() => navigate('/measurements/new')}>+ Add Profile</button>
      </div>

      <div className="hot-grid-3">
        {profiles.length === 0 ? (
          <div className="hot-card">No measurement profiles saved for this customer yet.</div>
        ) : profiles.map((p) => (
          <div key={p.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}>{p.measurement_code}</strong>
              <StatusBadge status={`V${p.current_version || 1}`} />
            </div>
            <h3 style={{ margin: '0 0 0.3rem', fontSize: '1rem' }}>{p.profile_name}</h3>
            <div style={{ fontSize: '0.82rem', color: '#6B6A65', marginBottom: 10 }}>{p.gender} · {p.garment_type} · {p.unit}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/measurements/${p.id}`)}>Open</button>
              <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${p.id}/print`)}>Print</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
