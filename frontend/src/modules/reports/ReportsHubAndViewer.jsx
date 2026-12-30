import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Coins,
  Download,
  FileText,
  Percent,
  Printer,
  RotateCcw,
  Search,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader } from '../../components/ui';
import { useRouter } from '../../router';
import ReportsNav from './ReportsNav';

const ADDR = 'No. 195, High-Level Road, Nugegoda, Sri Lanka.';

function isMoneyKey(key = '') {
  return /amount|total|sales|revenue|paid|balance|cost|value|subtotal|discount|tax|cogs|profit|outstanding|original|allocated|available|avg|gross|net|return/i.test(key) &&
    !/\b(count|days|months|orders|items|tailors|records|entries|categories|customers|pct|margin|qty|quantity)\b/i.test(key);
}

function isCountKey(key = '') {
  return /count|orders|items|tailors|records|entries|categories|customers|qty|quantity|days|months/i.test(key) &&
    !/discount/i.test(key);
}

function formatKpiVal(k, v) {
  if (v === null || v === undefined) return 'N/A';
  if (typeof v === 'number' && /pct|margin|rate/i.test(k)) return `${v}%`;
  if (typeof v === 'number' && isMoneyKey(k) && !isCountKey(k)) return formatLKR(v);
  if (typeof v === 'number') return v.toLocaleString();
  return String(v);
}

function kpiMeta(k = '') {
  const s = k.toLowerCase();
  if (s.includes('discount')) return { icon: Percent, cls: 'amber', tint: 'tint-yellow' };
  if (s.includes('return') || s.includes('refund')) return { icon: RotateCcw, cls: 'red', tint: 'tint-red' };
  if (s.includes('net') || s.includes('profit')) return { icon: Wallet, cls: 'green', tint: 'tint-green' };
  if (s.includes('gross') || s.includes('sales') || s.includes('revenue')) return { icon: TrendingUp, cls: 'gold', tint: 'tint-cream' };
  if (s.includes('count') || s.includes('orders')) return { icon: FileText, cls: 'bronze', tint: 'tint-warm' };
  return { icon: Coins, cls: 'gold', tint: 'tint-cream' };
}

function statusPillClass(val = '') {
  const s = String(val).toLowerCase();
  if (['paid', 'completed', 'active', 'delivered', 'approved', 'verified'].some((w) => s.includes(w))) return 'active';
  if (['partial', 'pending', 'scheduled', 'processing', 'in production'].some((w) => s.includes(w))) return 'pending';
  if (['overdue', 'cancelled', 'rejected', 'failed', 'unpaid'].some((w) => s.includes(w))) return 'cancelled';
  if (['draft', 'expired', 'suspended'].some((w) => s.includes(w))) return 'expired';
  return null;
}

// Dynamic SVG Bar Chart for numeric report rows (shows Grand Total vs Paid when both exist)
function DynamicReportBarChart({ rows = [], cols = [] }) {
  const labelCol = cols.find((c) => /customer|name|invoice|order|title|category|item|month|date|code/i.test(c)) || cols[0];
  const primaryCol = cols.find((c) => /grand_total|total_amount|total_sales|revenue|net_sales|amount|value|subtotal/i.test(c)) ||
    cols.find((c) => typeof rows[0]?.[c] === 'number' && isMoneyKey(c));
  const secondaryCol = primaryCol !== 'paid' && cols.find((c) => /^(paid|paid_amount|collected|amount_paid)$/i.test(c));

  if (!rows.length || !primaryCol) return null;
  const chartRows = rows.slice(0, 8);
  const maxVal = Math.max(1, ...chartRows.map((r) => Math.max(Number(r[primaryCol] || 0), secondaryCol ? Number(r[secondaryCol] || 0) : 0)));

  return (
    <div className="mbd-panel">
      <div className="mbd-panel-head">
        <h3>
          {primaryCol.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
          {secondaryCol ? ` vs ${secondaryCol.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}` : ' Breakdown'}
        </h3>
        <div style={{ display: 'flex', gap: '0.7rem', fontSize: '0.72rem', color: '#5D5A52', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: '#C49A3A' }} /> {primaryCol.replace(/_/g, ' ')}</span>
          {secondaryCol && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 2, background: '#1F7A2B' }} /> {secondaryCol.replace(/_/g, ' ')}</span>}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem', justifyContent: 'center', flex: 1 }}>
        {chartRows.map((r, i) => {
          const pVal = Number(r[primaryCol] || 0);
          const sVal = secondaryCol ? Number(r[secondaryCol] || 0) : 0;
          const pPct = Math.max(pVal > 0 ? 4 : 0, Math.round((pVal / maxVal) * 100));
          const sPct = secondaryCol ? Math.max(sVal > 0 ? 4 : 0, Math.round((sVal / maxVal) * 100)) : 0;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                <span style={{ fontWeight: 700, color: '#171717' }}>{String(r[labelCol] || `Row ${i + 1}`)}</span>
                <span style={{ color: '#5D5A52', fontWeight: 700 }}>
                  {isMoneyKey(primaryCol) ? formatLKR(pVal) : pVal}
                  {secondaryCol ? <span style={{ color: '#1F7A2B' }}> · Paid {formatLKR(sVal)}</span> : ''}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ height: 9, borderRadius: 99, background: '#F2EFE6', overflow: 'hidden' }}>
                  <div style={{ width: `${pPct}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg, #B5841D, #D9AC3E)' }} />
                </div>
                {secondaryCol && (
                  <div style={{ height: 7, borderRadius: 99, background: '#EFF6F0', overflow: 'hidden' }}>
                    <div style={{ width: `${sPct}%`, height: '100%', borderRadius: 99, background: '#22A03A' }} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Dynamic SVG Status / Category Donut Chart
function DynamicReportDonut({ rows = [], cols = [] }) {
  const groupCol = cols.find((c) => /^status$/i.test(c)) || cols.find((c) => /category|payment_method|method|type|tier/i.test(c));
  if (!rows.length || !groupCol) return null;

  const counts = {};
  for (const r of rows) {
    const k = String(r[groupCol] || 'Other');
    counts[k] = (counts[k] || 0) + 1;
  }
  const palette = ['#1F7A2B', '#C49A3A', '#1D4ED8', '#5B3FA0', '#B42318', '#6B7280'];
  const entries = Object.entries(counts).map(([label, count], idx) => ({ label, count, color: palette[idx % palette.length] }));
  const total = rows.length;
  const R = 48;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="mbd-panel">
      <div className="mbd-panel-head">
        <h3>By {groupCol.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</h3>
        <span style={{ fontSize: '0.72rem', color: '#6B6A65', background: '#F6F3EC', padding: '0.2rem 0.55rem', borderRadius: 6, fontWeight: 600 }}>{total} Rows</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
        <svg width="136" height="136" viewBox="0 0 136 136">
          <circle cx="68" cy="68" r={R} fill="none" stroke="#F1EFE8" strokeWidth="18" />
          {entries.map((b) => {
            const frac = b.count / total;
            const dash = frac * C;
            const seg = (
              <circle
                key={b.label}
                cx="68"
                cy="68"
                r={R}
                fill="none"
                stroke={b.color}
                strokeWidth="18"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 68 68)"
              />
            );
            offset += dash;
            return seg;
          })}
          <text x="68" y="65" textAnchor="middle" fontSize="19" fontWeight="800" fill="#171717">{total}</text>
          <text x="68" y="80" textAnchor="middle" fontSize="9.5" fill="#7D786E">Records</text>
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.79rem', minWidth: 130 }}>
          {entries.map((b) => {
            const pct = ((b.count / total) * 100).toFixed(0);
            return (
              <div key={b.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color }} />
                  <strong>{b.label}</strong>
                </span>
                <span style={{ color: '#5D5A52', fontWeight: 600 }}>{b.count} ({pct}%)</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ReportsHubScreen() {
  const { navigate } = useRouter();
  const [catalog, setCatalog] = useState([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');

  const load = () => api.get('/api/reports-mgmt/catalog').then((d) => setCatalog(d.catalog || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function toggleFav(id, e) {
    e.stopPropagation();
    await api.post(`/api/reports-mgmt/favourites/${id}`, {});
    load();
  }

  const categories = [...new Set(catalog.map((r) => r.category))];
  const filtered = catalog.filter((r) => (!cat || r.category === cat) && (!search.trim() || `${r.title} ${r.desc} ${r.category}`.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span>Reports</span>
        <span>›</span>
        <strong>All 20 Reports</strong>
      </div>
      <ReportsNav />
      <PageHeader title="Reports Hub (All 20 Reports)" subtitle="Search, favourite, filter and run every business, financial, production & inventory report" />
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box">
            <Search size={15} />
            <input className="mbm-search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search 20 reports..." />
          </div>
          <select className="mbm-filter-select" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="hot-grid-3">
        {filtered.map((r) => (
          <div key={r.id} className="mbd-panel" style={{ cursor: 'pointer', gap: '0.45rem' }} onClick={() => navigate(r.route)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-gold">#{r.num} • {r.category}</span>
              <button type="button" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={(e) => toggleFav(r.id, e)}>
                <Star size={16} fill={r.isFavourite ? '#C49A3A' : 'none'} color="#C49A3A" />
              </button>
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem', color: '#171717' }}>{r.title}</div>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', flex: 1 }}>{r.desc}</div>
            <button type="button" className="btn-outline btn-sm" style={{ alignSelf: 'flex-start', marginTop: '0.3rem' }}>Generate Report →</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportViewerScreen({ reportId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rowSearch, setRowSearch] = useState('');
  const [msg, setMsg] = useState('');

  const load = (overrides = {}) => {
    const f = overrides.from !== undefined ? overrides.from : from;
    const t = overrides.to !== undefined ? overrides.to : to;
    const qs = new URLSearchParams({ ...(f ? { from: f } : {}), ...(t ? { to: t } : {}) }).toString();
    api.get(`/api/reports-mgmt/run/${reportId}${qs ? `?${qs}` : ''}`).then(setData).catch(() => {});
  };
  useEffect(() => { setRowSearch(''); load(); }, [reportId]);

  const filteredRows = useMemo(() => {
    const rows = data?.rows || [];
    if (!rowSearch.trim()) return rows;
    const q = rowSearch.toLowerCase();
    return rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)));
  }, [data, rowSearch]);

  if (!data) return <div className="hot-card">Generating report...</div>;
  const cols = filteredRows.length ? Object.keys(filteredRows[0]) : (data.rows?.length ? Object.keys(data.rows[0]) : []);
  const kpiEntries = Object.entries(data.kpis || {});

  const colTotals = {};
  cols.forEach((c) => {
    if (isMoneyKey(c) && !isCountKey(c) && filteredRows.some((r) => typeof r[c] === 'number')) {
      colTotals[c] = filteredRows.reduce((s, r) => s + Number(r[c] || 0), 0);
    }
  });

  function applyQuickRange(kind) {
    const now = new Date();
    const toStr = now.toISOString().slice(0, 10);
    let fromStr = '';
    if (kind === 'month') fromStr = `${toStr.slice(0, 7)}-01`;
    else if (kind === '30d') fromStr = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    else if (kind === 'year') fromStr = `${toStr.slice(0, 4)}-01-01`;
    setFrom(fromStr);
    setTo(kind === 'all' ? '' : toStr);
    load({ from: fromStr, to: kind === 'all' ? '' : toStr });
  }

  async function doExport(format) {
    if (format === 'CSV') exportCSV(`hot-${reportId}.csv`, filteredRows);
    else window.print();
    await api.post('/api/reports-mgmt/exports', {
      reportId,
      reportName: data.title,
      fileFormat: format,
      dateRange: from || to ? `${from || 'Start'} to ${to || 'Now'}` : 'All Time',
      rowCount: filteredRows.length,
    });
    setMsg(`Logged ${format} export in Export History.`);
    setTimeout(() => setMsg(''), 3500);
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/reports')}>Reports</span>
        <span>›</span>
        <strong>{data.title}</strong>
      </div>

      {/* Horizontal Luxury Nav */}
      <ReportsNav />

      {/* Executive Header */}
      <div className="mbd-header">
        <div className="mbd-title-wrap">
          <div className="mbd-crown-badge"><BarChart3 size={21} /></div>
          <div>
            <h1 className="mbd-title">{data.title}</h1>
            <div className="mbd-subtitle">{data.note}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} className="no-print">
          <button type="button" className="btn-outline" onClick={() => doExport('CSV')}><Download size={14} /> Export CSV</button>
          <button type="button" className="btn-gold" onClick={() => doExport('PDF / Print')}><Printer size={14} /> Print / PDF</button>
        </div>
      </div>

      {msg && <div className="hot-alert-success no-print" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {/* Filter Toolbar Card */}
      <div className="mbm-filter-card no-print">
        <div className="mbm-filter-row">
          <div className="mbm-search-box" style={{ flex: '1 1 200px' }}>
            <Search size={15} />
            <input className="mbm-search-input" placeholder="Search rows (invoice, customer, status)..." value={rowSearch} onChange={(e) => setRowSearch(e.target.value)} />
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', fontWeight: 700, color: '#5D5A52' }}>
            <Calendar size={13} color="#9B7520" /> From
            <input type="date" className="mbm-filter-select" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', fontWeight: 700, color: '#5D5A52' }}>
            To
            <input type="date" className="mbm-filter-select" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="button" className="btn-dark btn-sm" onClick={() => load()}>Apply Filter</button>
          <button type="button" className="mbm-clear-btn" onClick={() => applyQuickRange('all')}>Reset</button>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.55rem', paddingTop: '0.5rem', borderTop: '1px dashed #ECE7DA', alignItems: 'center' }}>
          <span style={{ fontSize: '0.71rem', fontWeight: 700, color: '#7D786E', marginRight: 4 }}>Quick Range:</span>
          {[
            { id: 'all', label: 'All Time' },
            { id: 'month', label: 'This Month' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'year', label: 'This Year' },
          ].map((q) => (
            <button key={q.id} type="button" className="mbm-bulk-btn" style={{ height: 26, fontSize: '0.71rem' }} onClick={() => applyQuickRange(q.id)}>
              {q.label}
            </button>
          ))}
          <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#7D786E' }}>
            Generated: <strong>{String(data.generatedAt || '').replace('T', ' ').slice(0, 16)}</strong>
          </span>
        </div>
      </div>

      {/* Print header */}
      <div className="print-only" style={{ marginBottom: '1rem', borderBottom: '2px solid #171717', paddingBottom: '0.7rem' }}>
        <BrandLogo variant="full" size={38} />
        <div style={{ fontSize: '0.78rem' }}>{ADDR} • Generated {String(data.generatedAt).slice(0, 16)}</div>
      </div>

      {/* Full-Width Tinted KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.68rem', marginBottom: '1rem' }}>
        {kpiEntries.map(([k, v]) => {
          const meta = kpiMeta(k);
          const Icon = meta.icon;
          return (
            <div key={k} className={`mbm-kpi ${meta.tint}`} style={{ cursor: 'default' }}>
              <div className={`mbm-kpi-icon ${meta.cls}`}><Icon size={18} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="mbm-kpi-label" style={{ textTransform: 'capitalize' }}>{k.replace(/([A-Z])/g, ' $1')}</div>
                <div className="mbm-kpi-value" style={{ fontSize: '1.12rem' }}>{formatKpiVal(k, v)}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Visual Analytics Row (Bar Chart + Status/Category Donut) */}
      {filteredRows.length > 0 && (
        <div className="mbd-bot-grid" style={{ gridTemplateColumns: 'minmax(0, 1.35fr) minmax(260px, 0.85fr)' }}>
          <DynamicReportBarChart rows={filteredRows} cols={cols} />
          <DynamicReportDonut rows={filteredRows} cols={cols} />
        </div>
      )}

      {/* Upgraded Data Table with Totals Footer */}
      <div className="mbm-table-card">
        <div className="mbm-bulk-bar">
          <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#171717' }}>
            Detailed Report Records <span style={{ color: '#7D786E', fontWeight: 600 }}>({filteredRows.length})</span>
          </div>
          <div style={{ fontSize: '0.73rem', color: '#6B6A65' }}>
            {from || to ? `Filtered: ${from || 'Start'} → ${to || 'Present'}` : 'Showing all recorded entries'}
          </div>
        </div>
        {filteredRows.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6B6A65', padding: '2rem' }}>No records match this reporting period.</p>
        ) : (
          <div className="mbm-table-wrap">
            <table className="mbm-table">
              <thead>
                <tr>
                  {cols.map((c) => {
                    const right = isMoneyKey(c) && !isCountKey(c);
                    return <th key={c} style={{ textAlign: right ? 'right' : 'left' }}>{c.replace(/_/g, ' ').toUpperCase()}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r, i) => (
                  <tr key={i}>
                    {cols.map((c) => {
                      const val = r[c];
                      const isMoney = typeof val === 'number' && isMoneyKey(c) && !isCountKey(c);
                      const isStatus = /^status$/i.test(c) && statusPillClass(val);
                      if (isStatus) {
                        return (
                          <td key={c}>
                            <span className={`mbm-status-pill ${statusPillClass(val)}`}>
                              <span className="mbm-status-dot" />
                              <span>{String(val)}</span>
                            </span>
                          </td>
                        );
                      }
                      const isId = /invoice_no|order_no|code|receipt_no/i.test(c);
                      if (isId) {
                        return <td key={c}><span className="mbm-code-pill">{String(val ?? '—')}</span></td>;
                      }
                      return (
                        <td key={c} style={{ textAlign: isMoney ? 'right' : 'left', fontWeight: isMoney ? 700 : undefined, whiteSpace: isMoney ? 'nowrap' : undefined }}>
                          {isMoney ? formatLKR(val) : String(val ?? '—')}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              {Object.keys(colTotals).length > 0 && (
                <tfoot>
                  <tr style={{ background: '#FAF6EC', borderTop: '2px solid #E5D9B9', fontWeight: 800 }}>
                    {cols.map((c, idx) => (
                      <td key={c} style={{ textAlign: colTotals[c] !== undefined ? 'right' : 'left', color: '#171717', whiteSpace: 'nowrap' }}>
                        {idx === 0 ? `Totals (${filteredRows.length} rows)` : colTotals[c] !== undefined ? formatLKR(colTotals[c]) : ''}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
